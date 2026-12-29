<#
.SYNOPSIS
  Creates an authenticated-encrypted (age) daily PostgreSQL backup and uploads it
  to the private Cloudflare R2 EU backup bucket.

.DESCRIPTION
  Security invariants:
  - Uses `age` (ChaCha20-Poly1305 authenticated encryption) so ciphertext tampering
    is detected on decryption.
  - Encrypts ONLY to an `age1...` PUBLIC recipient key. Refuses to run if a private
    identity key (`AGE-SECRET-KEY-...`) is configured on the client PC.
  - Reads backup credentials from a separate ACL-locked `.env.backup.local` file
    (readable only by SYSTEM and Administrators, NOT by the web app service) or
    process environment variables.
  - Deletes the plaintext dump immediately after encryption and removes all temporary
    files + process-scoped credentials inside a `finally` block.
  - Verifies the uploaded object size in R2 via `aws s3api head-object`.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\backup-db.ps1
#>
[CmdletBinding()]
param(
  [string]$EnvFile = "C:\srv\altalluq\.env.backup.local",
  [string]$Prefix = "daily"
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

function Get-ConfigValue([hashtable]$FileVars, [string]$Name, [string]$DefaultValue = "", [switch]$Required) {
  $envVal = [System.Environment]::GetEnvironmentVariable($Name, "Process")
  if ($envVal -and $envVal.Trim().Length -gt 0) {
    return $envVal.Trim()
  }
  if ($FileVars.ContainsKey($Name) -and $FileVars[$Name].Trim().Length -gt 0) {
    return $FileVars[$Name].Trim()
  }
  if ($Required) {
    throw "Missing required backup setting '$Name' (set in $EnvFile or environment)."
  }
  return $DefaultValue
}

function Assert-ToolExists([string]$ToolName) {
  if (-not (Get-Command $ToolName -ErrorAction SilentlyContinue)) {
    throw "Required CLI tool '$ToolName' not found on PATH."
  }
}

Assert-ToolExists "pg_dump"
Assert-ToolExists "age"
Assert-ToolExists "aws"

$cfg = Read-DotEnvFile -Path $EnvFile

$dbUrl          = Get-ConfigValue -FileVars $cfg -Name "BACKUP_DATABASE_URL" -Required
$agePublicKey   = Get-ConfigValue -FileVars $cfg -Name "BACKUP_AGE_PUBLIC_KEY" -Required
$r2AccountId    = Get-ConfigValue -FileVars $cfg -Name "BACKUP_R2_ACCOUNT_ID" -Required
$r2AccessKeyId  = Get-ConfigValue -FileVars $cfg -Name "BACKUP_R2_ACCESS_KEY_ID" -Required
$r2SecretKey    = Get-ConfigValue -FileVars $cfg -Name "BACKUP_R2_SECRET_ACCESS_KEY" -Required
$r2Bucket       = Get-ConfigValue -FileVars $cfg -Name "BACKUP_R2_BUCKET" -DefaultValue "altalluq-backups-eu"
$configuredPref = Get-ConfigValue -FileVars $cfg -Name "BACKUP_R2_PREFIX" -DefaultValue $Prefix
$cleanPrefix    = $configuredPref.Trim("/")

# Enforce public-key-only invariant on the client PC
if ($agePublicKey -match "AGE-SECRET-KEY-") {
  throw "SECURITY FAILURE: BACKUP_AGE_PUBLIC_KEY contains a private age identity key. Store ONLY the public 'age1...' recipient key on the client PC; keep the decryption key strictly off-PC."
}
if ($agePublicKey -notmatch "^age1[0-9a-z]{50,}$") {
  throw "Invalid BACKUP_AGE_PUBLIC_KEY format. Expected an 'age1...' public recipient key from age-keygen."
}
if ($r2AccountId -notmatch "^[0-9a-fA-F]{16,}$") {
  throw "Invalid BACKUP_R2_ACCOUNT_ID format."
}
if (-not $cleanPrefix) {
  throw "Backup R2 prefix must not be empty (expected 'daily' to match the 30-day R2 lifecycle rule)."
}

$timestampUtc = (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd-HHmmss'Z'")
$baseName     = "altalluq-$timestampUtc.dump"
$encFileName  = "$baseName.age"
$objectKey    = "$cleanPrefix/$encFileName"
$endpointUrl  = "https://$r2AccountId.eu.r2.cloudflarestorage.com"

$workDir = Join-Path ([System.IO.Path]::GetTempPath()) ("altalluq-backup-" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $workDir -Force | Out-Null

# Restrict temp working directory ACL to current user/SYSTEM and Administrators (on Windows)
if ($env:OS -eq "Windows_NT") {
  & icacls $workDir /inheritance:r /grant:r "SYSTEM:(OI)(CI)(F)" /grant:r "Administrators:(OI)(CI)(F)" | Out-Null
}

$dumpPath = Join-Path $workDir $baseName
$encPath  = Join-Path $workDir $encFileName

$prevAwsKey    = $env:AWS_ACCESS_KEY_ID
$prevAwsSecret = $env:AWS_SECRET_ACCESS_KEY
$prevAwsRegion = $env:AWS_DEFAULT_REGION
$prevAwsImds   = $env:AWS_EC2_METADATA_DISABLED

try {
  Write-Host "[$(Get-Date -Format 'u')] Starting PostgreSQL custom-format dump..."
  & pg_dump --format=custom --compress=9 --no-owner --no-privileges --file=$dumpPath $dbUrl
  if ($LASTEXITCODE -ne 0) {
    throw "pg_dump failed with exit code $LASTEXITCODE."
  }
  if (-not (Test-Path -LiteralPath $dumpPath) -or (Get-Item -LiteralPath $dumpPath).Length -le 0) {
    throw "pg_dump produced an empty or missing dump file."
  }

  Write-Host "[$(Get-Date -Format 'u')] Encrypting dump with age (authenticated ChaCha20-Poly1305)..."
  & age --encrypt --recipient $agePublicKey --output $encPath $dumpPath
  if ($LASTEXITCODE -ne 0) {
    throw "age encryption failed with exit code $LASTEXITCODE."
  }
  if (-not (Test-Path -LiteralPath $encPath) -or (Get-Item -LiteralPath $encPath).Length -le 0) {
    throw "age produced an empty or missing encrypted archive."
  }

  # Remove plaintext dump immediately before network upload
  Remove-Item -LiteralPath $dumpPath -Force

  $encFileInfo = Get-Item -LiteralPath $encPath
  $sha256      = (Get-FileHash -LiteralPath $encPath -Algorithm SHA256).Hash.ToLowerInvariant()

  $env:AWS_ACCESS_KEY_ID         = $r2AccessKeyId
  $env:AWS_SECRET_ACCESS_KEY     = $r2SecretKey
  $env:AWS_DEFAULT_REGION        = "auto"
  $env:AWS_EC2_METADATA_DISABLED = "true"

  Write-Host "[$(Get-Date -Format 'u')] Uploading s3://$r2Bucket/$objectKey ($($encFileInfo.Length) bytes)..."
  & aws s3 cp $encPath "s3://$r2Bucket/$objectKey" `
    --endpoint-url $endpointUrl `
    --no-progress `
    --metadata "sha256=$sha256,created_utc=$timestampUtc,cipher=age"
  if ($LASTEXITCODE -ne 0) {
    throw "aws s3 cp upload to R2 failed with exit code $LASTEXITCODE."
  }

  # Confirm object landed with exact expected byte length
  $remoteBytesRaw = (& aws s3api head-object `
    --endpoint-url $endpointUrl `
    --bucket $r2Bucket `
    --key $objectKey `
    --query "ContentLength" `
    --output text)
  if ($LASTEXITCODE -ne 0) {
    throw "aws s3api head-object verification failed with exit code $LASTEXITCODE."
  }
  $remoteBytes = [int64]($remoteBytesRaw.Trim())
  if ($remoteBytes -ne $encFileInfo.Length) {
    throw "Uploaded backup size mismatch: local=$($encFileInfo.Length), remote=$remoteBytes."
  }

  Write-Host "[$(Get-Date -Format 'u')] Backup verified OK: s3://$r2Bucket/$objectKey ($remoteBytes bytes, sha256=$sha256)" -ForegroundColor Green
}
finally {
  $env:AWS_ACCESS_KEY_ID         = $prevAwsKey
  $env:AWS_SECRET_ACCESS_KEY     = $prevAwsSecret
  $env:AWS_DEFAULT_REGION        = $prevAwsRegion
  $env:AWS_EC2_METADATA_DISABLED = $prevAwsImds

  if (Test-Path -LiteralPath $workDir) {
    Remove-Item -LiteralPath $workDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}
