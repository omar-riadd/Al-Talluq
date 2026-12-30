#Requires -RunAsAdministrator
<#
.SYNOPSIS
  Hardens the client Windows host and configures Al-Ta'lluq Golden's Next.js
  service under a dedicated low-privilege Windows Virtual Service Account.

.DESCRIPTION
  1. Disables sleep, hibernation, and disk spindown while plugged in (unless -SkipPowerConfig).
  2. Verifies required runtimes (Node.js 24 LTS, pnpm 10.34.6, Git, PostgreSQL CLI, NSSM,
     cloudflared, age, AWS CLI).
  3. Verifies PostgreSQL listens on localhost (127.0.0.1 / ::1) ONLY and starts automatically
     on reboot (fails closed if bound to 0.0.0.0, ::, or any LAN interface).
  4. Configures the AlTalluqWeb Windows service via NSSM running node.exe directly under
     the low-privilege virtual account "NT SERVICE\AlTalluqWeb" (never LocalSystem or Admin),
     depends on the PostgreSQL service, auto-starts on reboot, and restarts on failure.
  5. Applies least-privilege NTFS ACLs: removes inherited access for ordinary Windows users,
     read/execute only on app code, modify only on logs/tmp/.next/cache/.next/server/app, and locks .env.production.local to SYSTEM, Administrators,
     and NT SERVICE\AlTalluqWeb (read-only).
  6. Probes http://127.0.0.1:3000/api/health and audits reboot auto-start for all three
     services (AlTalluqWeb, PostgreSQL, cloudflared).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\setup-host.ps1

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\setup-host.ps1 -VerifyOnly
#>
[CmdletBinding()]
param(
  [string]$AppDir = "C:\srv\altalluq",
  [string]$ServiceName = "AlTalluqWeb",
  [string]$PostgresServiceName = "",
  [string]$CloudflaredServiceName = "cloudflared",
  [int]$AppPort = 3000,
  [int]$PostgresPort = 5432,
  [switch]$SkipPowerConfig,
  [switch]$VerifyOnly,
  [switch]$RequireCloudflared,
  [switch]$RequireBackupTools
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Write-Step([string]$Message) {
  Write-Host "`n==> $Message" -ForegroundColor Cyan
}

function Write-Ok([string]$Message) {
  Write-Host "  [OK] $Message" -ForegroundColor Green
}

function Write-Warn([string]$Message) {
  Write-Host "  [WARN] $Message" -ForegroundColor Yellow
}

function Invoke-Checked {
  param(
    [Parameter(Mandatory = $true)][string]$FilePath,
    [Parameter(Mandatory = $true)][string[]]$Arguments,
    [string]$Context = ""
  )
  & $FilePath @Arguments
  if ($LASTEXITCODE -ne 0) {
    $label = if ($Context) { $Context } else { "$FilePath $($Arguments -join ' ')" }
    throw "Command failed with exit code ${LASTEXITCODE}: $label"
  }
}

function Get-ServiceCim([string]$Name) {
  return Get-CimInstance -ClassName Win32_Service -Filter ("Name='{0}'" -f $Name.Replace("'", "''")) -ErrorAction SilentlyContinue
}

function Resolve-PostgresServiceName([string]$ExplicitName) {
  if ($ExplicitName) {
    $svc = Get-ServiceCim -Name $ExplicitName
    if (-not $svc) {
      throw "PostgreSQL service '$ExplicitName' was not found. Check services.msc or pass -PostgresServiceName."
    }
    return $svc.Name
  }

  $pgServices = @(Get-CimInstance -ClassName Win32_Service -Filter "Name LIKE 'postgresql-%'" -ErrorAction SilentlyContinue)
  if ($pgServices.Count -eq 0) {
    throw "No PostgreSQL Windows service (postgresql-*) found. Install PostgreSQL 17+ first."
  }
  if ($pgServices.Count -gt 1) {
    $names = ($pgServices | ForEach-Object { $_.Name }) -join ", "
    throw "Multiple PostgreSQL services found ($names). Pass -PostgresServiceName explicitly."
  }
  return $pgServices[0].Name
}

function Test-LoopbackAddress([string]$Address) {
  return ($Address -eq "127.0.0.1" -or $Address -eq "::1")
}

function Assert-Prerequisites {
  Write-Step "Checking required CLI tools"

  $coreTools = @(
    @{ Name = "node";        Install = "winget install --exact --id OpenJS.NodeJS.24" },
    @{ Name = "git";         Install = "winget install --exact --id Git.Git" },
    @{ Name = "psql";        Install = "winget install --exact --id PostgreSQL.PostgreSQL.17 (add PostgreSQL bin to PATH)" },
    @{ Name = "pg_dump";     Install = "winget install --exact --id PostgreSQL.PostgreSQL.17 (add PostgreSQL bin to PATH)" },
    @{ Name = "pg_restore";  Install = "winget install --exact --id PostgreSQL.PostgreSQL.17 (add PostgreSQL bin to PATH)" },
    @{ Name = "nssm";        Install = "winget install --exact --id NSSM.NSSM" }
  )

  $missingCore = @()
  foreach ($tool in $coreTools) {
    $cmd = Get-Command $tool.Name -ErrorAction SilentlyContinue
    if (-not $cmd) {
      $missingCore += "$($tool.Name) -> $($tool.Install)"
    } else {
      Write-Ok "$($tool.Name) found at $($cmd.Source)"
    }
  }

  if ($missingCore.Count -gt 0) {
    throw ("Missing required tools:`n  - " + ($missingCore -join "`n  - "))
  }

  $nodeVer = (& node -v).Trim()
  if ($nodeVer -notmatch "^v24\.") {
    throw "Expected Node.js v24.x LTS, found '$nodeVer'."
  }
  Write-Ok "Node.js version verified: $nodeVer"

  $pnpmCmd = Get-Command "pnpm" -ErrorAction SilentlyContinue
  if ($pnpmCmd) {
    $pnpmVer = (& pnpm -v).Trim()
    if ($pnpmVer -ne "10.34.6") {
      Write-Warn "Expected pnpm 10.34.6 (pinned in package.json), found '$pnpmVer'. Run: corepack prepare pnpm@10.34.6 --activate"
    } else {
      Write-Ok "pnpm version verified: $pnpmVer"
    }
  } else {
    Write-Warn "pnpm not on PATH (only needed for builds/migrations; service runs node.exe directly)."
  }

  $optionalTools = @(
    @{ Name = "cloudflared"; Required = [bool]$RequireCloudflared; Install = "winget install --exact --id Cloudflare.cloudflared" },
    @{ Name = "age";         Required = [bool]$RequireBackupTools; Install = "winget install --exact --id FiloSottile.age" },
    @{ Name = "aws";         Required = [bool]$RequireBackupTools; Install = "winget install --exact --id Amazon.AWSCLI" }
  )
  foreach ($tool in $optionalTools) {
    $cmd = Get-Command $tool.Name -ErrorAction SilentlyContinue
    if ($cmd) {
      Write-Ok "$($tool.Name) found at $($cmd.Source)"
    } elseif ($tool.Required) {
      throw "Missing required tool '$($tool.Name)'. Install via: $($tool.Install)"
    } else {
      Write-Warn "$($tool.Name) not installed yet. Install via: $($tool.Install)"
    }
  }
}

function Set-AlwaysOnPowerPolicy {
  if ($SkipPowerConfig -or $VerifyOnly) {
    Write-Step "Skipping powercfg changes (SkipPowerConfig/VerifyOnly set)"
    return
  }
  Write-Step "Configuring Windows power policy (disable sleep, hibernate, and disk spindown on AC)"
  Invoke-Checked -FilePath "powercfg" -Arguments @("/change", "standby-timeout-ac", "0") -Context "disable AC standby"
  Invoke-Checked -FilePath "powercfg" -Arguments @("/change", "hibernate-timeout-ac", "0") -Context "disable AC hibernate"
  Invoke-Checked -FilePath "powercfg" -Arguments @("/change", "disk-timeout-ac", "0") -Context "disable AC disk spindown"
  # powercfg /h off may fail on VMs without hibernation support. Redirecting stderr would turn that
  # into a terminating error in Windows PowerShell 5.1, so relax the preference instead.
  $ErrorActionPreference = "Continue"
  & powercfg /h off
  $ErrorActionPreference = "Stop"
  Write-Ok "AC standby, hibernation, and disk spindown timeouts set to 0"
}

function Assert-PostgresLocalhostAndAutoStart([string]$PgSvcName) {
  Write-Step "Auditing PostgreSQL service ($PgSvcName) for localhost-only binding and reboot auto-start"

  $pgCim = Get-ServiceCim -Name $PgSvcName
  if (-not $pgCim) {
    throw "PostgreSQL service '$PgSvcName' not found."
  }

  if ($pgCim.StartMode -ne "Auto") {
    if ($VerifyOnly) {
      throw "PostgreSQL service '$PgSvcName' StartMode is '$($pgCim.StartMode)' (expected 'Auto')."
    }
    Set-Service -Name $PgSvcName -StartupType Automatic
    Write-Ok "Set PostgreSQL service '$PgSvcName' StartupType to Automatic"
  } else {
    Write-Ok "PostgreSQL service '$PgSvcName' StartMode is Auto"
  }

  if ($pgCim.State -ne "Running") {
    if ($VerifyOnly) {
      throw "PostgreSQL service '$PgSvcName' is not running (State=$($pgCim.State))."
    }
    Start-Service -Name $PgSvcName
    Start-Sleep -Seconds 2
    Write-Ok "Started PostgreSQL service '$PgSvcName'"
  } else {
    Write-Ok "PostgreSQL service '$PgSvcName' is Running"
  }

  # 1. Inspect postgresql.conf if data directory can be extracted from service PathName
  if ($pgCim.PathName -match '-D\s+"([^"]+)"' -or $pgCim.PathName -match '-D\s+(\S+)') {
    $dataDir = $Matches[1]
    $pgConfPath = Join-Path $dataDir "postgresql.conf"
    if (Test-Path -LiteralPath $pgConfPath) {
      $activeListenLines = @(
        Get-Content -LiteralPath $pgConfPath |
          Where-Object { $_ -match '^\s*listen_addresses\s*=' }
      )
      if ($activeListenLines.Count -gt 0) {
        $lastLine = $activeListenLines[$activeListenLines.Count - 1]
        if ($lastLine -match "listen_addresses\s*=\s*'([^']+)'") {
          $val = $Matches[1].Trim()
          $tokens = @($val.Split(",") | ForEach-Object { $_.Trim().ToLowerInvariant() } | Where-Object { $_ })
          foreach ($tok in $tokens) {
            if ($tok -notin @("localhost", "127.0.0.1", "::1")) {
              throw "Refusing insecure PostgreSQL config: listen_addresses = '$val' in $pgConfPath. Restrict it to 'localhost' (127.0.0.1) and restart PostgreSQL."
            }
          }
          Write-Ok "postgresql.conf listen_addresses='$val' (localhost-only)"
        }
      } else {
        Write-Ok "postgresql.conf uses default listen_addresses ('localhost')"
      }
    }
  }

  # 2. Verify live TCP sockets on port 5432 are strictly loopback
  $listeners = @(Get-NetTCPConnection -LocalPort $PostgresPort -State Listen -ErrorAction SilentlyContinue)
  if ($listeners.Count -eq 0) {
    throw "No process is listening on TCP port $PostgresPort. Verify PostgreSQL is running and configured on port $PostgresPort."
  }
  foreach ($conn in $listeners) {
    if (-not (Test-LoopbackAddress -Address $conn.LocalAddress)) {
      throw "SECURITY FAILURE: Port $PostgresPort is bound to non-loopback address '$($conn.LocalAddress)' (PID $($conn.OwningProcess)). Restrict PostgreSQL listen_addresses to 'localhost' and restart PostgreSQL."
    }
  }
  $boundAddrs = ($listeners | ForEach-Object { $_.LocalAddress } | Sort-Object -Unique) -join ", "
  Write-Ok "Port $PostgresPort is bound strictly to loopback: $boundAddrs"
}

function Set-DirectoryHardening([string]$TargetAppDir, [string]$SvcName) {
  Write-Step "Applying least-privilege NTFS ACLs for NT SERVICE\$SvcName"

  $svcPrincipal = "NT SERVICE\$SvcName"
  $envFile = Join-Path $TargetAppDir ".env.production.local"
  $logsDir = Join-Path $TargetAppDir "logs"
  $tmpDir = Join-Path $TargetAppDir "tmp"
  $nextCacheDir = Join-Path $TargetAppDir ".next\cache"
  # Next.js rewrites the prerendered pages here whenever an admin publishes a change
  $nextPagesDir = Join-Path $TargetAppDir ".next\server\app"

  foreach ($dir in @($logsDir, $tmpDir, $nextCacheDir, $nextPagesDir)) {
    if (-not (Test-Path -LiteralPath $dir)) {
      New-Item -ItemType Directory -Path $dir -Force | Out-Null
    }
  }

  # Folders created under C:\ inherit "Authenticated Users: Modify". Without cutting that off, any
  # local user (and the web service itself) could edit backup-db.ps1, which runs nightly as SYSTEM.
  Invoke-Checked -FilePath "icacls" -Arguments @(
    $TargetAppDir,
    "/inheritance:r",
    "/grant:r", "*S-1-5-18:(OI)(CI)(F)",
    "/grant:r", "*S-1-5-32-544:(OI)(CI)(F)"
  ) -Context "remove inherited write access on $TargetAppDir"

  # Read + Execute ONLY on application root (service cannot alter scripts, dependencies, or config)
  Invoke-Checked -FilePath "icacls" -Arguments @($TargetAppDir, "/grant", "${svcPrincipal}:(OI)(CI)(RX)") -Context "grant RX on $TargetAppDir"

  # Modify ONLY on explicit runtime write directories
  foreach ($dir in @($logsDir, $tmpDir, $nextCacheDir, $nextPagesDir)) {
    Invoke-Checked -FilePath "icacls" -Arguments @($dir, "/grant", "${svcPrincipal}:(OI)(CI)(M)") -Context "grant M on $dir"
  }

  # Lock .env.production.local so standard Windows desktop users cannot read secrets
  Invoke-Checked -FilePath "icacls" -Arguments @(
    $envFile,
    "/inheritance:r",
    "/grant:r", "*S-1-5-18:(F)",
    "/grant:r", "*S-1-5-32-544:(F)",
    "/grant:r", "${svcPrincipal}:(R)"
  ) -Context "lock down .env.production.local"

  # If .env.backup.local exists, ensure the web app service CANNOT read backup credentials
  $backupEnvFile = Join-Path $TargetAppDir ".env.backup.local"
  if (Test-Path -LiteralPath $backupEnvFile) {
    Invoke-Checked -FilePath "icacls" -Arguments @(
      $backupEnvFile,
      "/inheritance:r",
      "/grant:r", "*S-1-5-18:(F)",
      "/grant:r", "*S-1-5-32-544:(F)"
    ) -Context "lock down .env.backup.local (Administrators + SYSTEM only)"
    Write-Ok "Locked .env.backup.local to SYSTEM and Administrators only (excluded $svcPrincipal)"
  }

  Write-Ok "NTFS ACLs locked: no other local users, RX on app root, M on logs/tmp/.next/cache/.next/server/app, R-only on .env.production.local"
}

function Install-OrUpdateWebService([string]$TargetAppDir, [string]$SvcName, [string]$PgSvcName) {
  Write-Step "Configuring $SvcName Windows Service via NSSM (low-privilege virtual account)"

  $envFile = Join-Path $TargetAppDir ".env.production.local"
  $buildIdFile = Join-Path $TargetAppDir ".next\BUILD_ID"
  $nextBin = Join-Path $TargetAppDir "node_modules\next\dist\bin\next"
  $nodePath = (Get-Command "node" -ErrorAction Stop).Source

  if (-not (Test-Path -LiteralPath $envFile)) {
    throw "Missing $envFile. Create .env.production.local BEFORE running pnpm build and setup-host.ps1."
  }
  # @(...) is required: with no match the pipeline is $null and StrictMode rejects $null.Count
  if (@(Get-Content -LiteralPath $envFile -Encoding UTF8 | Where-Object { $_ -match '^\s*CI\s*=\s*\S+' }).Count -gt 0) {
    throw "SECURITY FAILURE: $envFile sets CI=... Unset CI in production because CI=true disables fail-closed rate limiting, R2 enforcement, and Turnstile."
  }
  $machineCi = [System.Environment]::GetEnvironmentVariable("CI", "Machine")
  if ($machineCi -and $machineCi.Trim().Length -gt 0) {
    throw "SECURITY FAILURE: Windows Machine environment variable 'CI' is set. Remove it before running production."
  }
  if (-not (Test-Path -LiteralPath $buildIdFile)) {
    throw "Missing $buildIdFile. Run 'pnpm build' inside $TargetAppDir first."
  }
  if (-not (Test-Path -LiteralPath $nextBin)) {
    throw "Missing $nextBin. Run 'pnpm install --frozen-lockfile' inside $TargetAppDir first."
  }

  $existing = Get-ServiceCim -Name $SvcName
  $appArgs = "`"$nextBin`" start -H 127.0.0.1 -p $AppPort"

  if (-not $existing) {
    Invoke-Checked -FilePath "nssm" -Arguments @("install", $SvcName, $nodePath, $appArgs) -Context "nssm install $SvcName"
  } else {
    if ($existing.State -eq "Running") {
      & nssm stop $SvcName | Out-Null
      Start-Sleep -Seconds 2
    }
    Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "Application", $nodePath) -Context "nssm set Application"
    Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "AppParameters", $appArgs) -Context "nssm set AppParameters"
  }

  $logsDir = Join-Path $TargetAppDir "logs"
  $tmpDir = Join-Path $TargetAppDir "tmp"
  if (-not (Test-Path -LiteralPath $logsDir)) { New-Item -ItemType Directory -Path $logsDir -Force | Out-Null }
  if (-not (Test-Path -LiteralPath $tmpDir)) { New-Item -ItemType Directory -Path $tmpDir -Force | Out-Null }

  $svcPrincipal = "NT SERVICE\$SvcName"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "DisplayName", "Al-Ta'lluq Website (Next.js)") -Context "nssm DisplayName"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "Description", "Al-Ta'lluq Golden corporate website served locally on 127.0.0.1:$AppPort behind Cloudflare Tunnel") -Context "nssm Description"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "AppDirectory", $TargetAppDir) -Context "nssm AppDirectory"
  # sc.exe accepts virtual accounts without a password; not every NSSM release does
  Invoke-Checked -FilePath "sc.exe" -Arguments @("config", $SvcName, "obj=", $svcPrincipal) -Context "run $SvcName as $svcPrincipal (virtual low-privilege account)"
  Invoke-Checked -FilePath "sc.exe" -Arguments @("sidtype", $SvcName, "unrestricted") -Context "enable per-service SID for $SvcName"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "Start", "SERVICE_AUTO_START") -Context "nssm Start SERVICE_AUTO_START"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "DependOnService", $PgSvcName) -Context "nssm DependOnService $PgSvcName"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "AppEnvironmentExtra", "NODE_ENV=production", "TEMP=$tmpDir", "TMP=$tmpDir") -Context "nssm AppEnvironmentExtra"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "AppExit", "Default", "Restart") -Context "nssm AppExit Default Restart"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "AppThrottle", "5000") -Context "nssm AppThrottle"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "AppRestartDelay", "3000") -Context "nssm AppRestartDelay"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "AppStdout", (Join-Path $logsDir "stdout.log")) -Context "nssm AppStdout"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "AppStderr", (Join-Path $logsDir "stderr.log")) -Context "nssm AppStderr"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "AppRotateFiles", "1") -Context "nssm AppRotateFiles"
  Invoke-Checked -FilePath "nssm" -Arguments @("set", $SvcName, "AppRotateBytes", "10485760") -Context "nssm AppRotateBytes"

  # Grant ACLs AFTER service + sidtype exist so Windows resolves NT SERVICE\<SvcName>
  Set-DirectoryHardening -TargetAppDir $TargetAppDir -SvcName $SvcName

  Invoke-Checked -FilePath "nssm" -Arguments @("start", $SvcName) -Context "start $SvcName"
  Write-Ok "$SvcName started under low-privilege account '$svcPrincipal'"
}

function Assert-WebHealthAndBinding([string]$SvcName) {
  Write-Step "Verifying $SvcName logon account, loopback binding, and /api/health"

  $webCim = Get-ServiceCim -Name $SvcName
  if (-not $webCim) {
    throw "Service '$SvcName' is not installed."
  }

  $expectedAccount = "NT SERVICE\$SvcName"
  if ($webCim.StartName -ine $expectedAccount) {
    throw "SECURITY FAILURE: '$SvcName' runs as '$($webCim.StartName)' instead of low-privilege account '$expectedAccount'."
  }
  Write-Ok "$SvcName logon account verified: $($webCim.StartName)"

  if ($webCim.StartMode -ne "Auto") {
    throw "Service '$SvcName' StartMode is '$($webCim.StartMode)' (expected 'Auto')."
  }
  Write-Ok "$SvcName StartMode verified: Auto"

  $healthUrl = "http://127.0.0.1:${AppPort}/api/health"
  $healthy = $false
  $lastErr = ""
  for ($i = 1; $i -le 15; $i++) {
    try {
      $resp = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 5
      if ($resp.StatusCode -eq 200 -and $resp.Content -match '"status"\s*:\s*"ok"' -and $resp.Content -match '"database"\s*:\s*"connected"') {
        $healthy = $true
        Write-Ok "GET $healthUrl -> HTTP 200 ($($resp.Content))"
        break
      }
      $lastErr = "HTTP $($resp.StatusCode): $($resp.Content)"
    } catch {
      $lastErr = $_.Exception.Message
    }
    Start-Sleep -Seconds 2
  }
  if (-not $healthy) {
    throw "Health check failed on $healthUrl after 15 attempts. Last error: $lastErr. Inspect $AppDir\logs\stderr.log."
  }

  $appListeners = @(Get-NetTCPConnection -LocalPort $AppPort -State Listen -ErrorAction SilentlyContinue)
  if ($appListeners.Count -eq 0) {
    throw "No listener detected on TCP port $AppPort."
  }
  foreach ($conn in $appListeners) {
    if (-not (Test-LoopbackAddress -Address $conn.LocalAddress)) {
      throw "SECURITY FAILURE: App port $AppPort is bound to non-loopback address '$($conn.LocalAddress)'. Next.js MUST bind to 127.0.0.1 only."
    }
  }
  $boundAddrs = ($appListeners | ForEach-Object { $_.LocalAddress } | Sort-Object -Unique) -join ", "
  Write-Ok "Port $AppPort is bound strictly to loopback: $boundAddrs"
}

function Assert-CloudflaredAutoStart([string]$CfSvcName) {
  Write-Step "Auditing Cloudflare Tunnel service ($CfSvcName) for reboot auto-start"

  $cfCim = Get-ServiceCim -Name $CfSvcName
  if (-not $cfCim) {
    $msg = "Cloudflare Tunnel service '$CfSvcName' is not installed yet. Run: cloudflared service install <TOKEN>, then re-run setup-host.ps1 -VerifyOnly -RequireCloudflared."
    if ($RequireCloudflared) {
      throw $msg
    }
    Write-Warn $msg
    return
  }

  if ($cfCim.StartMode -ne "Auto") {
    if ($VerifyOnly) {
      throw "Service '$CfSvcName' StartMode is '$($cfCim.StartMode)' (expected 'Auto')."
    }
    Set-Service -Name $CfSvcName -StartupType Automatic
    Write-Ok "Set '$CfSvcName' StartupType to Automatic"
  } else {
    Write-Ok "'$CfSvcName' StartMode verified: Auto"
  }

  if ($cfCim.State -ne "Running") {
    if ($VerifyOnly) {
      throw "Service '$CfSvcName' is not Running (State=$($cfCim.State))."
    }
    Start-Service -Name $CfSvcName
    Start-Sleep -Seconds 2
    Write-Ok "Started '$CfSvcName'"
  } else {
    Write-Ok "'$CfSvcName' is Running"
  }
}

# ---- Main execution ----
Assert-Prerequisites
Set-AlwaysOnPowerPolicy

$pgSvc = Resolve-PostgresServiceName -ExplicitName $PostgresServiceName
Assert-PostgresLocalhostAndAutoStart -PgSvcName $pgSvc

if (-not $VerifyOnly) {
  Install-OrUpdateWebService -TargetAppDir $AppDir -SvcName $ServiceName -PgSvcName $pgSvc
}
Assert-WebHealthAndBinding -SvcName $ServiceName
Assert-CloudflaredAutoStart -CfSvcName $CloudflaredServiceName

Write-Host "`nHost setup/audit completed cleanly." -ForegroundColor Green
Write-Host "Next verification step after cloudflared is installed: reboot the Windows PC, then re-run:" -ForegroundColor Cyan
Write-Host "  powershell -ExecutionPolicy Bypass -File $AppDir\scripts\windows\setup-host.ps1 -VerifyOnly -RequireCloudflared -RequireBackupTools"
