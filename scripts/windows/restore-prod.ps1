#Requires -RunAsAdministrator
<#
.SYNOPSIS
  Performs a controlled production disaster-recovery restore of `altalluq_prod`
  from an age-encrypted Cloudflare R2 EU backup, re-applying all off-PC Oman
  PDPL erasure tombstones BEFORE bringing the site back online.

.DESCRIPTION
  Recovery sequence (fail-closed at every step):
  1. Requires -ConfirmProductionRestore and typed confirmation ("RESTORE altalluq_prod").
  2. Stops `cloudflared` and `AlTalluqWeb` FIRST so the site stays offline until
     recovery and PDPL erasure re-application succeed.
  3. Accepts the off-PC age private key via -IdentityFile (refuses keys inside
     C:\srv\altalluq) or masked interactive prompt (zero-overwritten in `finally`).
  4. Downloads the specified (or latest) `.dump.age` from `altalluq-backups-eu/daily/`
     and decrypts with `age` (authenticated ChaCha20-Poly1305; rejects tampered files).
  5. Restores into a staging database (`altalluq_restore_stage`) via
     `pg_restore --exit-on-error`, reassigning all object ownership to `altalluq_app`.
  6. MANDATORILY syncs `pdpl-erasures/*.json` from `altalluq-private-eu` and atomically
     re-applies every `cv_purge` and `inquiry_erasure` tombstone against the staging DB.
     Aborts BEFORE swapping production if the erasure ledger cannot be synced or applied.
  7. Atomically renames existing `altalluq_prod` -> `altalluq_prod_pre_restore_<UTC>`
     (keeping a rollback snapshot) and renames `altalluq_restore_stage` -> `altalluq_prod`.
  8. Starts `AlTalluqWeb`, verifies `http://127.0.0.1:3000/api/health` returns HTTP 200,
     and ONLY THEN starts `cloudflared` to bring `https://al-talluq.com` back online.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\restore-prod.ps1 `
    -ConfirmProductionRestore `
    -AdminDatabaseUrl "postgresql://postgres:SUPERUSER_PASS@127.0.0.1:5432/postgres" `
    -IdentityFile E:\keys\altalluq-backup-identity.txt
#>
[CmdletBinding()]
param(
  [switch]$ConfirmProductionRestore,
  [Parameter(Mandatory = $true)][string]$AdminDatabaseUrl,
  [string]$AppDir = "C:\srv\altalluq",
  [string]$BackupEnvFile = "C:\srv\altalluq\.env.backup.local",
  [string]$ProdEnvFile = "C:\srv\altalluq\.env.production.local",
  [string]$IdentityFile = "",
  [string]$BackupKey = "",
  [string]$BackupPrefix = "daily",
  [string]$TargetDbName = "altalluq_prod",
  [string]$AppDbOwner = "altalluq_app",
  [string]$WebServiceName = "AlTalluqWeb",
  [string]$CloudflaredServiceName = "cloudflared",
  [int]$AppPort = 3000,
  [string]$BackupR2AccessKeyId = "",
  [string]$BackupR2SecretAccessKey = "",
  [string]$ErasureLedgerBucket = "",
  [string]$ErasureLedgerPrefix = "pdpl-erasures",
  [string]$ErasureLedgerR2AccessKeyId = "",
  [string]$ErasureLedgerR2SecretAccessKey = "",
  [switch]$LeaveCloudflaredStopped
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not $ConfirmProductionRestore) {
  throw "Refusing to run production disaster recovery without -ConfirmProductionRestore. For non-destructive testing, run scripts/windows/restore-drill.ps1 instead."
}

function Read-DotEnvFile([string]$Path) {
  $map = @{}
  if (-not (Test-Path -LiteralPath $Path)) { return $map }
  foreach ($rawLine in (Get-Content -LiteralPath $Path -Encoding UTF8)) {
    $line = $rawLine.Trim()
    if (-not $line -or $line.StartsWith("#")) { continue }
    $eqIdx = $line.IndexOf("=")
    if ($eqIdx -lt 1) { continue }
    $key = $line.Substring(0, $eqIdx).Trim()
    $val = $line.Substring($eqIdx + 1).Trim()
    if (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'"))) {
      $val = $val.Substring(1, $val.Length - 2)
    }
    $map[$key] = $val
  }
  return $map
}

function Get-ConfigValue([hashtable]$FileVars, [string]$Name, [string]$Explicit = "", [string]$DefaultValue = "", [switch]$Required) {
  if ($Explicit -and $Explicit.Trim().Length -gt 0) { return $Explicit.Trim() }
  $envVal = [System.Environment]::GetEnvironmentVariable($Name, "Process")
  if ($envVal -and $envVal.Trim().Length -gt 0) { return $envVal.Trim() }
  if ($FileVars.ContainsKey($Name) -and $FileVars[$Name].Trim().Length -gt 0) { return $FileVars[$Name].Trim() }
  if ($Required) { throw "Missing required setting '$Name'." }
  return $DefaultValue
}

function Assert-ToolExists([string]$ToolName) {
  if (-not (Get-Command $ToolName -ErrorAction SilentlyContinue)) {
    throw "Required CLI tool '$ToolName' not found on PATH."
  }
}

function Replace-DatabaseNameInUrl([string]$Url, [string]$NewDbName) {
  $uriBuilder = New-Object System.UriBuilder($Url)
  $uriBuilder.Path = "/$NewDbName"
  return $uriBuilder.Uri.AbsoluteUri
}

function Remove-FileWithOverwrite([string]$Path) {
  if (-not $Path -or -not (Test-Path -LiteralPath $Path)) { return }
  try {
    $len = (Get-Item -LiteralPath $Path).Length
    if ($len -gt 0 -and $len -le 1048576) {
      $zeros = New-Object byte[] $len
      [System.IO.File]::WriteAllBytes($Path, $zeros)
    }
  } catch {
    # Best-effort overwrite before forced delete
  }
  Remove-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
}

function Stop-ServiceAndVerify([string]$SvcName) {
  $svc = Get-Service -Name $SvcName -ErrorAction SilentlyContinue
  if (-not $svc) {
    Write-Host "  [WARN] Service '$SvcName' not installed; skipping stop." -ForegroundColor Yellow
    return $false
  }
  if ($svc.Status -ne "Stopped") {
    Stop-Service -Name $SvcName -Force
    $svc.WaitForStatus("Stopped", (New-TimeSpan -Seconds 30))
  }
  $svc.Refresh()
  if ($svc.Status -ne "Stopped") {
    throw "Failed to stop service '$SvcName' (Status=$($svc.Status)). Aborting restore."
  }
  Write-Host "  [OK] Stopped service '$SvcName'" -ForegroundColor Green
  return $true
}

Assert-ToolExists "age"
Assert-ToolExists "aws"
Assert-ToolExists "psql"
Assert-ToolExists "pg_restore"

if ($TargetDbName -notmatch "^[a-z][a-z0-9_]{1,40}$" -or $TargetDbName -in @("postgres", "template0", "template1")) {
  throw "Invalid -TargetDbName '$TargetDbName'."
}
if ($AppDbOwner -notmatch "^[a-z_][a-z0-9_]{0,62}$") {
  throw "Invalid -AppDbOwner '$AppDbOwner'."
}

Write-Host "==================================================================" -ForegroundColor Yellow
Write-Host " PRODUCTION DISASTER RECOVERY RESTORE: $TargetDbName" -ForegroundColor Yellow
Write-Host " This will stop $CloudflaredServiceName & $WebServiceName, replace $TargetDbName" -ForegroundColor Yellow
Write-Host " (preserving a pre-restore copy), and re-apply all PDPL erasures." -ForegroundColor Yellow
Write-Host "==================================================================" -ForegroundColor Yellow
$typed = Read-Host "Type exactly 'RESTORE $TargetDbName' to continue"
if ($typed -ne "RESTORE $TargetDbName") {
  throw "Confirmation did not match 'RESTORE $TargetDbName'. Aborted cleanly without changes."
}

$backupCfg = Read-DotEnvFile -Path $BackupEnvFile
$prodCfg   = Read-DotEnvFile -Path $ProdEnvFile

$r2AccountId     = Get-ConfigValue -FileVars $backupCfg -Name "BACKUP_R2_ACCOUNT_ID" -DefaultValue (Get-ConfigValue -FileVars $prodCfg -Name "R2_ACCOUNT_ID") -Required
$backupKeyId     = Get-ConfigValue -FileVars $backupCfg -Name "BACKUP_R2_ACCESS_KEY_ID" -Explicit $BackupR2AccessKeyId -Required
$backupSecret    = Get-ConfigValue -FileVars $backupCfg -Name "BACKUP_R2_SECRET_ACCESS_KEY" -Explicit $BackupR2SecretAccessKey -Required
$backupBucket    = Get-ConfigValue -FileVars $backupCfg -Name "BACKUP_R2_BUCKET" -DefaultValue "altalluq-backups-eu"
$cleanBackupPref = (Get-ConfigValue -FileVars $backupCfg -Name "BACKUP_R2_PREFIX" -DefaultValue $BackupPrefix).Trim("/")

# Off-PC PDPL erasure ledger lives in R2_PRIVATE_BUCKET (altalluq-private-eu) under pdpl-erasures/
$ledgerBucket    = Get-ConfigValue -FileVars $prodCfg -Name "R2_PRIVATE_BUCKET" -Explicit $ErasureLedgerBucket -Required
$ledgerKeyId     = Get-ConfigValue -FileVars $prodCfg -Name "R2_ACCESS_KEY_ID" -Explicit $ErasureLedgerR2AccessKeyId -Required
$ledgerSecret    = Get-ConfigValue -FileVars $prodCfg -Name "R2_SECRET_ACCESS_KEY" -Explicit $ErasureLedgerR2SecretAccessKey -Required
$cleanLedgerPref = $ErasureLedgerPrefix.Trim("/")

$endpointUrl     = "https://$r2AccountId.eu.r2.cloudflarestorage.com"
# Lower-case only: PowerShell 5.1 drops the inner double quotes of native arguments, PostgreSQL
# then folds the name to lower case, and a "Z" here would make the clean-up command miss the database.
$utcTag          = (Get-Date).ToUniversalTime().ToString("yyyyMMdd_HHmmss'z'")
$stageDbName     = "altalluq_restore_stage"
$rollbackDbName  = "${TargetDbName}_pre_restore_${utcTag}"
$stageDbUrl      = Replace-DatabaseNameInUrl -Url $AdminDatabaseUrl -NewDbName $stageDbName

$workDir = Join-Path ([System.IO.Path]::GetTempPath()) ("altalluq-prod-restore-" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $workDir -Force | Out-Null
if ($env:OS -eq "Windows_NT") {
  & icacls $workDir /inheritance:r /grant:r "*S-1-5-18:(OI)(CI)(F)" /grant:r "*S-1-5-32-544:(OI)(CI)(F)" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Could not lock down the temporary folder $workDir." }
}

$tempIdentityPath = $null
$resolvedIdentity = $null
$stageCreated     = $false
$swapped          = $false
$servicesStopped  = $false
$hadCloudflared   = $false

$prevAwsKey    = $env:AWS_ACCESS_KEY_ID
$prevAwsSecret = $env:AWS_SECRET_ACCESS_KEY
$prevAwsRegion = $env:AWS_DEFAULT_REGION
$prevAwsImds   = $env:AWS_EC2_METADATA_DISABLED

try {
  # 1. Obtain off-PC age decryption key BEFORE stopping services (fail fast on bad input)
  if ($IdentityFile) {
    if (-not (Test-Path -LiteralPath $IdentityFile)) {
      throw "Identity file not found: $IdentityFile"
    }
    $fullIdentity = [System.IO.Path]::GetFullPath($IdentityFile)
    $fullAppDir   = [System.IO.Path]::GetFullPath($AppDir)
    if ($fullIdentity.StartsWith($fullAppDir, [System.StringComparison]::OrdinalIgnoreCase)) {
      throw "SECURITY REFUSAL: Do not store the age private decryption key inside $AppDir."
    }
    $resolvedIdentity = $fullIdentity
  } else {
    Write-Host "Paste your off-PC age private key (AGE-SECRET-KEY-1...) when prompted." -ForegroundColor Yellow
    $secKey = Read-Host -Prompt "age private identity key" -AsSecureString
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secKey)
    try {
      $plainKey = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr).Trim()
    } finally {
      [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
    if ($plainKey -notmatch "^AGE-SECRET-KEY-1[0-9A-Z]{50,}$") {
      throw "Invalid age private key format."
    }
    $tempIdentityPath = Join-Path $workDir "ephemeral-identity.txt"
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($tempIdentityPath, $plainKey + "`n", $utf8NoBom)
    $plainKey = ""
    $resolvedIdentity = $tempIdentityPath
  }

  # 2. Stop public ingress and web app FIRST (keep site strictly offline during recovery)
  Write-Host "`n==> Step 1: Stopping $CloudflaredServiceName and $WebServiceName..." -ForegroundColor Cyan
  $servicesStopped = $true
  $hadCloudflared = Stop-ServiceAndVerify -SvcName $CloudflaredServiceName
  [void](Stop-ServiceAndVerify -SvcName $WebServiceName)

  # 3. Download and authenticate-decrypt target backup archive from R2 EU
  $env:AWS_ACCESS_KEY_ID         = $backupKeyId
  $env:AWS_SECRET_ACCESS_KEY     = $backupSecret
  $env:AWS_DEFAULT_REGION        = "auto"
  $env:AWS_EC2_METADATA_DISABLED = "true"

  $targetKey = $BackupKey.Trim()
  if (-not $targetKey) {
    Write-Host "`n==> Step 2: Locating latest .dump.age backup in s3://$backupBucket/$cleanBackupPref/..." -ForegroundColor Cyan
    $latestKeyRaw = (& aws s3api list-objects-v2 `
      --endpoint-url $endpointUrl `
      --bucket $backupBucket `
      --prefix "$cleanBackupPref/" `
      --query "reverse(sort_by(Contents[?ends_with(Key, '.dump.age')], &LastModified))[0].Key" `
      --output text)
    if ($LASTEXITCODE -ne 0) { throw "Failed to list R2 backup bucket (exit code $LASTEXITCODE)." }
    $targetKey = $latestKeyRaw.Trim()
    if (-not $targetKey -or $targetKey -eq "None") {
      throw "No .dump.age backups found in s3://$backupBucket/$cleanBackupPref/."
    }
  }

  $encPath  = Join-Path $workDir "backup.dump.age"
  $dumpPath = Join-Path $workDir "backup.dump"
  Write-Host "  Downloading s3://$backupBucket/$targetKey..."
  & aws s3 cp "s3://$backupBucket/$targetKey" $encPath --endpoint-url $endpointUrl --no-progress
  if ($LASTEXITCODE -ne 0) { throw "Failed to download backup archive (exit code $LASTEXITCODE)." }

  Write-Host "`n==> Step 3: Decrypting backup with off-PC age key (authenticated)..." -ForegroundColor Cyan
  & age --decrypt --identity $resolvedIdentity --output $dumpPath $encPath
  if ($LASTEXITCODE -ne 0) {
    throw "age decryption failed (wrong key or tampered/corrupted backup). Production database was NOT modified."
  }
  Write-Host "  [OK] Authenticated decryption succeeded." -ForegroundColor Green

  # 4. Restore into isolated staging database first & fix object ownership for altalluq_app
  Write-Host "`n==> Step 4: Restoring into staging database '$stageDbName'..." -ForegroundColor Cyan
  & psql $AdminDatabaseUrl -v ON_ERROR_STOP=1 `
    -c "DROP DATABASE IF EXISTS `"$stageDbName`" WITH (FORCE);" `
    -c "CREATE DATABASE `"$stageDbName`" OWNER `"$AppDbOwner`" ENCODING 'UTF8';"
  if ($LASTEXITCODE -ne 0) { throw "Failed to create staging database '$stageDbName'." }
  $stageCreated = $true

  & pg_restore --exit-on-error --no-owner --no-privileges --dbname=$stageDbUrl $dumpPath
  if ($LASTEXITCODE -ne 0) { throw "pg_restore failed into '$stageDbName'. Production database was NOT modified." }

  $fixOwnerSql = @"
DO `$`$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT nspname FROM pg_namespace WHERE nspname IN ('public', 'drizzle') LOOP
    EXECUTE format('ALTER SCHEMA %I OWNER TO %I', r.nspname, '$AppDbOwner');
  END LOOP;
  FOR r IN SELECT schemaname, tablename FROM pg_tables WHERE schemaname IN ('public', 'drizzle') LOOP
    EXECUTE format('ALTER TABLE %I.%I OWNER TO %I', r.schemaname, r.tablename, '$AppDbOwner');
  END LOOP;
  FOR r IN SELECT schemaname, sequencename FROM pg_sequences WHERE schemaname IN ('public', 'drizzle') LOOP
    EXECUTE format('ALTER SEQUENCE %I.%I OWNER TO %I', r.schemaname, r.sequencename, '$AppDbOwner');
  END LOOP;
END
`$`$;
"@
  & psql $stageDbUrl -v ON_ERROR_STOP=1 -c $fixOwnerSql | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Failed to reassign restored object ownership to '$AppDbOwner'." }
  Write-Host "  [OK] Staging restore + ownership reassignment to '$AppDbOwner' succeeded." -ForegroundColor Green

  # 5. MANDATORY off-PC PDPL erasure ledger re-application BEFORE swapping production
  Write-Host "`n==> Step 5: Syncing & re-applying off-PC PDPL erasure ledger from s3://$ledgerBucket/$cleanLedgerPref/..." -ForegroundColor Cyan
  $env:AWS_ACCESS_KEY_ID     = $ledgerKeyId
  $env:AWS_SECRET_ACCESS_KEY = $ledgerSecret

  $ledgerDir = Join-Path $workDir "pdpl-erasures"
  New-Item -ItemType Directory -Path $ledgerDir -Force | Out-Null
  & aws s3 sync "s3://$ledgerBucket/$cleanLedgerPref/" $ledgerDir --endpoint-url $endpointUrl --no-progress
  if ($LASTEXITCODE -ne 0) {
    throw "ABORTED: Could not sync off-PC PDPL erasure ledger from s3://$ledgerBucket/$cleanLedgerPref/. Refusing to bring restored database online without re-applying erasures."
  }

  $tombstones = @(Get-ChildItem -LiteralPath $ledgerDir -Filter "*.json" -File)
  $uuidRegex  = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  $parsedRecords = New-Object System.Collections.Generic.List[object]

  foreach ($file in $tombstones) {
    $rec = Get-Content -LiteralPath $file.FullName -Raw | ConvertFrom-Json
    $kind = if ($rec.PSObject.Properties.Name -contains "kind" -and $rec.kind) { [string]$rec.kind } else { "inquiry_erasure" }
    $inqId = [string]$rec.inquiryId
    if ($inqId -notmatch $uuidRegex) { throw "Invalid inquiryId UUID in tombstone '$($file.Name)'." }
    $attId = $null
    if ($rec.PSObject.Properties.Name -contains "attachmentMediaId" -and $rec.attachmentMediaId) {
      $attId = [string]$rec.attachmentMediaId
      if ($attId -notmatch $uuidRegex) { throw "Invalid attachmentMediaId UUID in tombstone '$($file.Name)'." }
    }
    if ($kind -notin @("cv_purge", "inquiry_erasure")) {
      throw "Unknown tombstone kind '$kind' in '$($file.Name)'."
    }
    if ($kind -eq "cv_purge" -and -not $attId) {
      throw "cv_purge tombstone '$($file.Name)' is missing attachmentMediaId."
    }
    $parsedRecords.Add([PSCustomObject]@{ Kind = $kind; InquiryId = $inqId; AttachmentMediaId = $attId })
  }

  $orderedRecords = @(
    $parsedRecords | Where-Object { $_.Kind -eq "cv_purge" }
    $parsedRecords | Where-Object { $_.Kind -eq "inquiry_erasure" }
  )

  $sqlLines = New-Object System.Collections.Generic.List[string]
  $sqlLines.Add("BEGIN;")
  $cvPurgeCount = 0
  $inquiryErasureCount = 0
  foreach ($item in $orderedRecords) {
    if ($item.Kind -eq "cv_purge") {
      $sqlLines.Add("UPDATE public.inquiries SET attachment_media_id = NULL WHERE id = '$($item.InquiryId)'::uuid AND attachment_media_id = '$($item.AttachmentMediaId)'::uuid;")
      $sqlLines.Add("DELETE FROM public.media_assets WHERE id = '$($item.AttachmentMediaId)'::uuid AND bucket_visibility = 'private';")
      $sqlLines.Add("UPDATE public.audit_logs SET summary = 'Redacted via 12-month archived CV retention purge.' WHERE entity_type = 'media_assets' AND entity_id = '$($item.AttachmentMediaId)';")
      $cvPurgeCount += 1
    } else {
      $sqlLines.Add("DELETE FROM public.inquiries WHERE id = '$($item.InquiryId)'::uuid;")
      $sqlLines.Add("UPDATE public.audit_logs SET summary = 'Redacted via Oman PDPL data subject erasure.' WHERE entity_type = 'inquiries' AND entity_id = '$($item.InquiryId)';")
      if ($item.AttachmentMediaId) {
        $sqlLines.Add("DELETE FROM public.media_assets WHERE id = '$($item.AttachmentMediaId)'::uuid AND bucket_visibility = 'private';")
        $sqlLines.Add("UPDATE public.audit_logs SET summary = 'Redacted via Oman PDPL data subject erasure.' WHERE entity_type = 'media_assets' AND entity_id = '$($item.AttachmentMediaId)';")
      }
      $inquiryErasureCount += 1
    }
  }
  $sqlLines.Add("COMMIT;")

  if (($cvPurgeCount + $inquiryErasureCount) -gt 0) {
    $reapplySqlPath = Join-Path $workDir "reapply-erasures.sql"
    [System.IO.File]::WriteAllLines($reapplySqlPath, $sqlLines)
    & psql $stageDbUrl -v ON_ERROR_STOP=1 -f $reapplySqlPath | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Failed to re-apply PDPL erasure tombstones against '$stageDbName'." }
  }
  Write-Host "  [OK] PDPL erasure ledger verified & re-applied: $inquiryErasureCount inquiry erasure(s), $cvPurgeCount CV purge(s)." -ForegroundColor Green

  # 6. Atomic database swap (preserves previous DB as rollback snapshot)
  Write-Host "`n==> Step 6: Swapping '$stageDbName' into '$TargetDbName'..." -ForegroundColor Cyan
  $existsRaw = (& psql $AdminDatabaseUrl -Atq -c "SELECT count(*) FROM pg_database WHERE datname = '$TargetDbName';").Trim()
  if ($existsRaw -eq "1") {
    & psql $AdminDatabaseUrl -v ON_ERROR_STOP=1 `
      -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$TargetDbName' AND pid <> pg_backend_pid();" `
      -c "ALTER DATABASE `"$TargetDbName`" RENAME TO `"$rollbackDbName`";"
    if ($LASTEXITCODE -ne 0) { throw "Failed to rename existing '$TargetDbName' to rollback snapshot '$rollbackDbName'." }
  }

  & psql $AdminDatabaseUrl -v ON_ERROR_STOP=1 `
    -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$stageDbName' AND pid <> pg_backend_pid();" `
    -c "ALTER DATABASE `"$stageDbName`" RENAME TO `"$TargetDbName`";"
  if ($LASTEXITCODE -ne 0) {
    throw "CRITICAL: Failed to rename '$stageDbName' to '$TargetDbName'. Previous DB preserved as '$rollbackDbName'."
  }
  $swapped = $true
  Write-Host "  [OK] '$TargetDbName' is now active (previous DB preserved as '$rollbackDbName')." -ForegroundColor Green

  # 7. Start AlTalluqWeb ONLY and verify local /api/health BEFORE re-opening Cloudflare Tunnel
  Write-Host "`n==> Step 7: Starting '$WebServiceName' and verifying local /api/health..." -ForegroundColor Cyan
  Start-Service -Name $WebServiceName
  $healthUrl = "http://127.0.0.1:${AppPort}/api/health"
  $healthy = $false
  $lastErr = ""
  for ($i = 1; $i -le 15; $i++) {
    try {
      $resp = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 5
      if ($resp.StatusCode -eq 200 -and $resp.Content -match '"status"\s*:\s*"ok"' -and $resp.Content -match '"database"\s*:\s*"connected"') {
        $healthy = $true
        Write-Host "  [OK] GET $healthUrl -> HTTP 200 ($($resp.Content))" -ForegroundColor Green
        break
      }
      $lastErr = "HTTP $($resp.StatusCode): $($resp.Content)"
    } catch {
      $lastErr = $_.Exception.Message
    }
    Start-Sleep -Seconds 2
  }
  if (-not $healthy) {
    throw "Local health check failed ($lastErr). Leaving '$CloudflaredServiceName' STOPPED so broken site is not exposed."
  }

  # 8. Bring site back online via cloudflared
  if ($hadCloudflared -and -not $LeaveCloudflaredStopped) {
    Write-Host "`n==> Step 8: Starting '$CloudflaredServiceName' (bringing site back online)..." -ForegroundColor Cyan
    Start-Service -Name $CloudflaredServiceName
    Start-Sleep -Seconds 2
    Write-Host "  [OK] '$CloudflaredServiceName' started." -ForegroundColor Green
  } elseif ($LeaveCloudflaredStopped) {
    Write-Host "`n==> Step 8: Leaving '$CloudflaredServiceName' stopped as requested (-LeaveCloudflaredStopped)." -ForegroundColor Yellow
  }

  Write-Host "`nProduction restore COMPLETED cleanly from s3://$backupBucket/$targetKey." -ForegroundColor Green
  Write-Host "IMPORTANT: Once you verify https://al-talluq.com, drop the old pre-restore snapshot so erased data does not linger locally:" -ForegroundColor Yellow
  Write-Host "  psql `"<ADMIN_DATABASE_URL>`" -c `"DROP DATABASE $rollbackDbName WITH (FORCE);`""
}
finally {
  $env:AWS_ACCESS_KEY_ID         = $prevAwsKey
  $env:AWS_SECRET_ACCESS_KEY     = $prevAwsSecret
  $env:AWS_DEFAULT_REGION        = $prevAwsRegion
  $env:AWS_EC2_METADATA_DISABLED = $prevAwsImds

  if ($servicesStopped -and -not $swapped) {
    Write-Host "`nThe restore did not finish. '$TargetDbName' was not replaced and the website is still OFFLINE." -ForegroundColor Yellow
    Write-Host "Fix the error and run this script again, or bring the old site back with:" -ForegroundColor Yellow
    Write-Host "  Start-Service $WebServiceName; Start-Service $CloudflaredServiceName" -ForegroundColor Yellow
  }
  if ($stageCreated -and -not $swapped) {
    & psql $AdminDatabaseUrl -v ON_ERROR_STOP=0 -c "DROP DATABASE IF EXISTS `"$stageDbName`" WITH (FORCE);" | Out-Null
  }
  if ($tempIdentityPath) {
    Remove-FileWithOverwrite -Path $tempIdentityPath
  }
  if (Test-Path -LiteralPath $workDir) {
    Remove-Item -LiteralPath $workDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}
