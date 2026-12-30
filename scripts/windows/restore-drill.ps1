<#
.SYNOPSIS
  Performs a non-destructive restore drill from an age-encrypted Cloudflare R2 EU
  backup into a temporary PostgreSQL database, verifies tamper detection, and
  optionally tests re-applying off-PC PDPL erasure tombstones.

.DESCRIPTION
  Security invariants:
  - Accepts the off-PC age private decryption key via -IdentityFile (e.g., removable USB
    or temporary operator path — refuses keys stored inside C:\srv\altalluq) OR via an
    interactive masked prompt (written to an ACL-locked temp file, zero-overwritten and
    deleted in `finally`).
  - Runs an authenticated tamper-detection self-test (flips 1 byte in a copy of the
    .dump.age archive and asserts `age --decrypt` fails closed).
  - Strictly refuses to overwrite `altalluq_prod`, `postgres`, `template0`, or `template1`.
  - Drops the temporary drill database and shreds/removes all temp files in `finally`.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\restore-drill.ps1 -IdentityFile E:\keys\altalluq-backup-identity.txt

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\restore-drill.ps1 -AdminDatabaseUrl "postgresql://postgres:PASS@127.0.0.1:5432/postgres"
#>
[CmdletBinding()]
param(
  [string]$EnvFile = "C:\srv\altalluq\.env.backup.local",
  [string]$AppDir = "C:\srv\altalluq",
  [string]$IdentityFile = "",
  [string]$BackupKey = "",
  [string]$Prefix = "daily",
  [string]$TestDbName = "altalluq_restore_test",
  [string]$AdminDatabaseUrl = "",
  [string]$R2AccessKeyId = "",
  [string]$R2SecretAccessKey = "",
  [string]$ErasureLedgerBucket = "",
  [string]$ErasureLedgerPrefix = "pdpl-erasures",
  [string]$ErasureLedgerR2AccessKeyId = "",
  [string]$ErasureLedgerR2SecretAccessKey = "",
  [switch]$SkipTamperSelfTest,
  [switch]$KeepTestDb
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Read-DotEnvFile([string]$Path) {
  $map = @{}
  if (-not (Test-Path -LiteralPath $Path)) {
    return $map
  }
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
  if ($Explicit -and $Explicit.Trim().Length -gt 0) {
    return $Explicit.Trim()
  }
  $envVal = [System.Environment]::GetEnvironmentVariable($Name, "Process")
  if ($envVal -and $envVal.Trim().Length -gt 0) {
    return $envVal.Trim()
  }
  if ($FileVars.ContainsKey($Name) -and $FileVars[$Name].Trim().Length -gt 0) {
    return $FileVars[$Name].Trim()
  }
  if ($Required) {
    throw "Missing required setting '$Name' (pass parameter, set env var, or add to $EnvFile)."
  }
  return $DefaultValue
}

function Assert-ToolExists([string]$ToolName) {
  if (-not (Get-Command $ToolName -ErrorAction SilentlyContinue)) {
    throw "Required CLI tool '$ToolName' not found on PATH."
  }
}

# Windows PowerShell 5.1 turns ANY redirected stderr line of a native program into a terminating
# error while $ErrorActionPreference is "Stop", even when that failure is the expected result.
function Invoke-NativeExpectingFailure([scriptblock]$Command) {
  $previous = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & $Command 2>$null | Out-Null
    return $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previous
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

Assert-ToolExists "age"
Assert-ToolExists "aws"
Assert-ToolExists "psql"
Assert-ToolExists "pg_restore"

# Strict validation of temporary drill database name
if ($TestDbName -notmatch "^[a-z][a-z0-9_]{1,40}$") {
  throw "Invalid -TestDbName '$TestDbName'. Use lowercase letters, digits, and underscores only."
}
if ($TestDbName -in @("altalluq_prod", "postgres", "template0", "template1")) {
  throw "SAFETY REFUSAL: restore-drill.ps1 will never drop or overwrite '$TestDbName'."
}

$cfg = Read-DotEnvFile -Path $EnvFile

$r2AccountId   = Get-ConfigValue -FileVars $cfg -Name "BACKUP_R2_ACCOUNT_ID" -Required
$r2KeyId       = Get-ConfigValue -FileVars $cfg -Name "BACKUP_R2_ACCESS_KEY_ID" -Explicit $R2AccessKeyId -Required
$r2Secret      = Get-ConfigValue -FileVars $cfg -Name "BACKUP_R2_SECRET_ACCESS_KEY" -Explicit $R2SecretAccessKey -Required
$r2Bucket      = Get-ConfigValue -FileVars $cfg -Name "BACKUP_R2_BUCKET" -DefaultValue "altalluq-backups-eu"
$cleanPrefix   = (Get-ConfigValue -FileVars $cfg -Name "BACKUP_R2_PREFIX" -DefaultValue $Prefix).Trim("/")
$endpointUrl   = "https://$r2AccountId.eu.r2.cloudflarestorage.com"

# Resolve maintenance DB URL (defaults to same host/port/creds as BACKUP_DATABASE_URL targeting /postgres)
$resolvedAdminUrl = Get-ConfigValue -FileVars $cfg -Name "RESTORE_ADMIN_DATABASE_URL" -Explicit $AdminDatabaseUrl
if (-not $resolvedAdminUrl) {
  $backupDbUrl = Get-ConfigValue -FileVars $cfg -Name "BACKUP_DATABASE_URL" -Required
  $resolvedAdminUrl = Replace-DatabaseNameInUrl -Url $backupDbUrl -NewDbName "postgres"
}
$testDbUrl = Replace-DatabaseNameInUrl -Url $resolvedAdminUrl -NewDbName $TestDbName

$workDir = Join-Path ([System.IO.Path]::GetTempPath()) ("altalluq-restore-drill-" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $workDir -Force | Out-Null
if ($env:OS -eq "Windows_NT") {
  & icacls $workDir /inheritance:r /grant:r "*S-1-5-18:(OI)(CI)(F)" /grant:r "*S-1-5-32-544:(OI)(CI)(F)" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Could not lock down the temporary folder $workDir." }
}

$tempIdentityPath = $null
$resolvedIdentity = $null
$createdTestDb    = $false

$prevAwsKey    = $env:AWS_ACCESS_KEY_ID
$prevAwsSecret = $env:AWS_SECRET_ACCESS_KEY
$prevAwsRegion = $env:AWS_DEFAULT_REGION
$prevAwsImds   = $env:AWS_EC2_METADATA_DISABLED

try {
  # 1. Obtain off-PC age decryption identity (file parameter OR masked interactive prompt)
  if ($IdentityFile) {
    if (-not (Test-Path -LiteralPath $IdentityFile)) {
      throw "Identity file not found: $IdentityFile"
    }
    $fullIdentity = [System.IO.Path]::GetFullPath($IdentityFile)
    $fullAppDir   = [System.IO.Path]::GetFullPath($AppDir)
    if ($fullIdentity.StartsWith($fullAppDir, [System.StringComparison]::OrdinalIgnoreCase)) {
      throw "SECURITY REFUSAL: Do not store the age private decryption key inside $AppDir. Supply it from off-PC media (e.g., removable USB) or omit -IdentityFile to paste interactively."
    }
    $resolvedIdentity = $fullIdentity
  } else {
    Write-Host "No -IdentityFile supplied. Paste your off-PC age private key (AGE-SECRET-KEY-1...) when prompted." -ForegroundColor Yellow
    $secKey = Read-Host -Prompt "age private identity key" -AsSecureString
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secKey)
    try {
      $plainKey = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr).Trim()
    } finally {
      [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
    if ($plainKey -notmatch "^AGE-SECRET-KEY-1[0-9A-Z]{50,}$") {
      throw "Invalid age private key format. Expected a single line starting with 'AGE-SECRET-KEY-1...'."
    }
    $tempIdentityPath = Join-Path $workDir "ephemeral-identity.txt"
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($tempIdentityPath, $plainKey + "`n", $utf8NoBom)
    $plainKey = ""
    $resolvedIdentity = $tempIdentityPath
  }

  $env:AWS_ACCESS_KEY_ID         = $r2KeyId
  $env:AWS_SECRET_ACCESS_KEY     = $r2Secret
  $env:AWS_DEFAULT_REGION        = "auto"
  $env:AWS_EC2_METADATA_DISABLED = "true"

  # 2. Locate target encrypted backup object in R2 EU
  $targetKey = $BackupKey.Trim()
  if (-not $targetKey) {
    Write-Host "`n==> Querying latest .dump.age archive in s3://$r2Bucket/$cleanPrefix/..." -ForegroundColor Cyan
    $latestKeyRaw = (& aws s3api list-objects-v2 `
      --endpoint-url $endpointUrl `
      --bucket $r2Bucket `
      --prefix "$cleanPrefix/" `
      --query "reverse(sort_by(Contents[?ends_with(Key, '.dump.age')], &LastModified))[0].Key" `
      --output text)
    if ($LASTEXITCODE -ne 0) {
      throw "Failed to list objects in s3://$r2Bucket/$cleanPrefix/ (exit code $LASTEXITCODE)."
    }
    $targetKey = $latestKeyRaw.Trim()
    if (-not $targetKey -or $targetKey -eq "None") {
      throw "No .dump.age backup files found under s3://$r2Bucket/$cleanPrefix/."
    }
  }

  $encPath  = Join-Path $workDir "backup.dump.age"
  $dumpPath = Join-Path $workDir "backup.dump"

  Write-Host "==> Downloading s3://$r2Bucket/$targetKey..." -ForegroundColor Cyan
  & aws s3 cp "s3://$r2Bucket/$targetKey" $encPath --endpoint-url $endpointUrl --no-progress
  if ($LASTEXITCODE -ne 0) {
    throw "Failed to download s3://$r2Bucket/$targetKey (exit code $LASTEXITCODE)."
  }

  # 3. Tamper-detection verification (proves authenticated encryption rejects 1-byte modification)
  if (-not $SkipTamperSelfTest) {
    Write-Host "==> Verifying authenticated encryption tamper detection..." -ForegroundColor Cyan
    $tamperedPath = Join-Path $workDir "tampered.dump.age"
    $tamperedOut  = Join-Path $workDir "tampered.out"
    $bytes = [System.IO.File]::ReadAllBytes($encPath)
    if ($bytes.Length -lt 64) {
      throw "Downloaded archive is unexpectedly small ($($bytes.Length) bytes)."
    }
    $bytes[$bytes.Length - 1] = ($bytes[$bytes.Length - 1] -bxor 0x01)
    [System.IO.File]::WriteAllBytes($tamperedPath, $bytes)

    $tamperExit = Invoke-NativeExpectingFailure {
      & age --decrypt --identity $resolvedIdentity --output $tamperedOut $tamperedPath
    }
    if ($tamperExit -eq 0) {
      throw "SECURITY FAILURE: age decrypted a tampered ciphertext without error!"
    }
    Remove-Item -LiteralPath $tamperedPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $tamperedOut -Force -ErrorAction SilentlyContinue
    Write-Host "  [OK] Tampered archive rejected as expected (authenticated decryption enforced)." -ForegroundColor Green
  }

  # 4. Decrypt real archive
  Write-Host "==> Decrypting archive with off-PC age identity..." -ForegroundColor Cyan
  & age --decrypt --identity $resolvedIdentity --output $dumpPath $encPath
  if ($LASTEXITCODE -ne 0) {
    throw "age decryption failed with exit code $LASTEXITCODE. Verify the key matches the backup recipient and that the file was not corrupted."
  }
  if (-not (Test-Path -LiteralPath $dumpPath) -or (Get-Item -LiteralPath $dumpPath).Length -le 0) {
    throw "Decrypted dump file is empty."
  }
  Write-Host "  [OK] Decrypted dump size: $((Get-Item -LiteralPath $dumpPath).Length) bytes" -ForegroundColor Green

  # 5. Create fresh temporary PostgreSQL drill database and restore
  Write-Host "==> Creating temporary drill database '$TestDbName' and running pg_restore..." -ForegroundColor Cyan
  & psql $resolvedAdminUrl -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS `"$TestDbName`" WITH (FORCE);" -c "CREATE DATABASE `"$TestDbName`" ENCODING 'UTF8';"
  if ($LASTEXITCODE -ne 0) {
    throw "Failed to create temporary database '$TestDbName'. Ensure -AdminDatabaseUrl has CREATEDB privileges."
  }
  $createdTestDb = $true

  & pg_restore --exit-on-error --no-owner --no-privileges --dbname=$testDbUrl $dumpPath
  if ($LASTEXITCODE -ne 0) {
    throw "pg_restore failed with exit code $LASTEXITCODE."
  }
  Write-Host "  [OK] pg_restore completed cleanly into '$TestDbName'." -ForegroundColor Green

  # 6. Optional: re-apply off-PC PDPL erasure ledger tombstones (if bucket configured)
  if ($ErasureLedgerBucket) {
    Write-Host "==> Checking off-PC PDPL erasure ledger in s3://$ErasureLedgerBucket/$ErasureLedgerPrefix/..." -ForegroundColor Cyan
    if ($ErasureLedgerR2AccessKeyId)     { $env:AWS_ACCESS_KEY_ID     = $ErasureLedgerR2AccessKeyId }
    if ($ErasureLedgerR2SecretAccessKey) { $env:AWS_SECRET_ACCESS_KEY = $ErasureLedgerR2SecretAccessKey }

    $ledgerDir = Join-Path $workDir "pdpl-erasures"
    New-Item -ItemType Directory -Path $ledgerDir -Force | Out-Null
    $cleanLedgerPref = $ErasureLedgerPrefix.Trim("/")

    & aws s3 sync "s3://$ErasureLedgerBucket/$cleanLedgerPref/" $ledgerDir --endpoint-url $endpointUrl --no-progress
    if ($LASTEXITCODE -ne 0) {
      throw "Failed to sync PDPL erasure ledger from s3://$ErasureLedgerBucket/$cleanLedgerPref/ (exit code $LASTEXITCODE)."
    }

    $tombstones = @(Get-ChildItem -LiteralPath $ledgerDir -Filter "*.json" -File)
    $uuidRegex = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    $parsedRecords = New-Object System.Collections.Generic.List[object]

    foreach ($file in $tombstones) {
      $rec = Get-Content -LiteralPath $file.FullName -Raw | ConvertFrom-Json
      $kind = if ($rec.PSObject.Properties.Name -contains "kind" -and $rec.kind) { [string]$rec.kind } else { "inquiry_erasure" }
      $inqId = [string]$rec.inquiryId
      if ($inqId -notmatch $uuidRegex) {
        throw "Invalid inquiryId UUID in erasure tombstone '$($file.Name)'."
      }
      $attId = $null
      if ($rec.PSObject.Properties.Name -contains "attachmentMediaId" -and $rec.attachmentMediaId) {
        $attId = [string]$rec.attachmentMediaId
        if ($attId -notmatch $uuidRegex) {
          throw "Invalid attachmentMediaId UUID in erasure tombstone '$($file.Name)'."
        }
      }
      if ($kind -notin @("cv_purge", "inquiry_erasure")) {
        throw "Unknown tombstone kind '$kind' in '$($file.Name)'."
      }
      if ($kind -eq "cv_purge" -and -not $attId) {
        throw "cv_purge tombstone '$($file.Name)' is missing attachmentMediaId."
      }
      $parsedRecords.Add([PSCustomObject]@{ Kind = $kind; InquiryId = $inqId; AttachmentMediaId = $attId })
    }

    # Apply cv_purge tombstones first, then full inquiry_erasure tombstones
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

    $appliedCount = $cvPurgeCount + $inquiryErasureCount
    if ($appliedCount -gt 0) {
      $reapplySqlPath = Join-Path $workDir "reapply-erasures.sql"
      [System.IO.File]::WriteAllLines($reapplySqlPath, $sqlLines)
      & psql $testDbUrl -v ON_ERROR_STOP=1 -f $reapplySqlPath | Out-Null
      if ($LASTEXITCODE -ne 0) {
        throw "Failed to re-apply PDPL erasure ledger SQL."
      }
      Write-Host "  [OK] Re-applied $inquiryErasureCount inquiry erasure(s) and $cvPurgeCount CV purge(s) against restored database." -ForegroundColor Green
    } else {
      Write-Host "  [OK] Erasure ledger reachable; 0 tombstones currently recorded." -ForegroundColor Green
    }
  }

  # 7. Verify restored row counts across key tables
  Write-Host "`n==> Verifying restored table row counts in '$TestDbName':" -ForegroundColor Cyan
  $verifySql = @"
SELECT tbl, cnt FROM (
  SELECT 1 AS ord, 'site_settings'       AS tbl, count(*) AS cnt FROM public.site_settings
  UNION ALL SELECT 2, 'content_blocks',      count(*) FROM public.content_blocks
  UNION ALL SELECT 3, 'services',            count(*) FROM public.services
  UNION ALL SELECT 4, 'projects',            count(*) FROM public.projects
  UNION ALL SELECT 5, 'client_entities',     count(*) FROM public.client_entities
  UNION ALL SELECT 6, 'awards',              count(*) FROM public.awards
  UNION ALL SELECT 7, 'timeline_milestones', count(*) FROM public.timeline_milestones
  UNION ALL SELECT 8, 'org_nodes',           count(*) FROM public.org_nodes
  UNION ALL SELECT 9, 'gallery_items',       count(*) FROM public.gallery_items
  UNION ALL SELECT 10, 'media_assets_public',  count(*) FROM public.media_assets WHERE bucket_visibility = 'public'
  UNION ALL SELECT 11, 'media_assets_private', count(*) FROM public.media_assets WHERE bucket_visibility = 'private'
  UNION ALL SELECT 12, 'inquiries',          count(*) FROM public.inquiries
  UNION ALL SELECT 13, 'user',               count(*) FROM public."user"
) s ORDER BY ord;
"@
  & psql $testDbUrl -v ON_ERROR_STOP=1 -c $verifySql
  if ($LASTEXITCODE -ne 0) {
    throw "Verification query failed on '$TestDbName'."
  }

  Write-Host "`nRestore drill PASSED for s3://$r2Bucket/$targetKey." -ForegroundColor Green
}
finally {
  $env:AWS_ACCESS_KEY_ID         = $prevAwsKey
  $env:AWS_SECRET_ACCESS_KEY     = $prevAwsSecret
  $env:AWS_DEFAULT_REGION        = $prevAwsRegion
  $env:AWS_EC2_METADATA_DISABLED = $prevAwsImds

  if ($createdTestDb -and -not $KeepTestDb) {
    Write-Host "==> Cleaning up temporary database '$TestDbName'..." -ForegroundColor Cyan
    & psql $resolvedAdminUrl -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS `"$TestDbName`" WITH (FORCE);" | Out-Null
  } elseif ($createdTestDb -and $KeepTestDb) {
    Write-Host "==> Keeping '$TestDbName' as requested (-KeepTestDb). Drop it manually after inspection." -ForegroundColor Yellow
  }

  if ($tempIdentityPath) {
    Remove-FileWithOverwrite -Path $tempIdentityPath
  }
  if (Test-Path -LiteralPath $workDir) {
    Remove-Item -LiteralPath $workDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}
