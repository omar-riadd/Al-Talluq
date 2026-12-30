<#
.SYNOPSIS
  Checks the Windows host scripts on real Windows PowerShell 5.1 (the version on the client PC).

.DESCRIPTION
  Needs no administrator rights, no database, no network, and installs nothing. It loads single
  functions out of the scripts and runs them against a temporary folder, then removes it.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File tests\windows\host-scripts.test.ps1
#>
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$scriptsDir = Join-Path $PSScriptRoot "..\..\scripts\windows"
$failures = 0

function Test-Case([string]$Title, [scriptblock]$Body) {
  try {
    & $Body
    Write-Host "PASS  $Title" -ForegroundColor Green
  } catch {
    $script:failures += 1
    Write-Host "FAIL  $Title -> $($_.Exception.Message)" -ForegroundColor Red
  }
}

function Assert-True([bool]$Condition, [string]$Message) {
  if (-not $Condition) { throw $Message }
}

function Get-ScriptAst([string]$FileName) {
  $errors = $null
  $path = (Resolve-Path (Join-Path $scriptsDir $FileName)).Path
  $ast = [System.Management.Automation.Language.Parser]::ParseFile($path, [ref]$null, [ref]$errors)
  if ($errors.Count -gt 0) { throw "$FileName does not parse: $($errors[0].Message)" }
  return $ast
}

function Get-FunctionSource([string]$FileName, [string[]]$Names) {
  $ast = Get-ScriptAst $FileName
  $found = $ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $true)
  return (@($found | Where-Object { $Names -contains $_.Name }) | ForEach-Object { $_.Extent.Text }) -join "`n"
}

$allScripts = @("setup-host.ps1", "backup-db.ps1", "restore-drill.ps1", "restore-prod.ps1")
$work = Join-Path ([System.IO.Path]::GetTempPath()) ("altalluq-host-test-" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $work | Out-Null

try {
  foreach ($name in $allScripts) {
    Test-Case "$name parses in this PowerShell" { [void](Get-ScriptAst $name) }

    # A redirected stderr line of a native program is a terminating error here under "Stop"
    Test-Case "$name redirects native stderr only inside the safe helper" {
      $ast = Get-ScriptAst $name
      $redirects = $ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.FileRedirectionAst] }, $true)
      foreach ($redirect in $redirects) {
        $parent = $redirect.Parent
        while ($parent -and -not ($parent -is [System.Management.Automation.Language.FunctionDefinitionAst])) { $parent = $parent.Parent }
        Assert-True ($parent -and $parent.Name -eq "Invoke-NativeExpectingFailure") "unsafe redirect on line $($redirect.Extent.StartLineNumber)"
      }
    }
  }

  Test-Case "an expected native failure does not stop the script" {
    . ([scriptblock]::Create((Get-FunctionSource "restore-drill.ps1" @("Invoke-NativeExpectingFailure"))))
    $code = Invoke-NativeExpectingFailure { & cmd.exe /c "echo expected failure 1>&2 & exit 3" }
    Assert-True ($code -eq 3) "expected exit code 3, got $code"
    Assert-True ($ErrorActionPreference -eq "Stop") "error preference was not restored"
  }

  # Runs the real CI check statement from setup-host.ps1
  $ciCheck = (Get-ScriptAst "setup-host.ps1").Find({
      param($n) $n -is [System.Management.Automation.Language.IfStatementAst] -and $n.Extent.Text -match '\^\\s\*CI\\s\*='
    }, $true).Extent.Text
  $envFile = Join-Path $work ".env.production.local"

  Test-Case "setup accepts an env file without a CI line" {
    Set-Content -LiteralPath $envFile -Value "NODE_ENV=production" -Encoding UTF8
    . ([scriptblock]::Create($ciCheck))
  }
  Test-Case "setup refuses an env file that sets CI" {
    Set-Content -LiteralPath $envFile -Value "NODE_ENV=production`nCI=true" -Encoding UTF8
    $refused = $false
    try { . ([scriptblock]::Create($ciCheck)) } catch { $refused = $_.Exception.Message -match "SECURITY FAILURE" }
    Assert-True $refused "CI=true was accepted"
  }

  Test-Case "the pre-restore snapshot name is already lower case" {
    $source = Get-Content -LiteralPath (Join-Path $scriptsDir "restore-prod.ps1") -Raw
    Assert-True ($source -match 'ToString\("(?<f>yyyyMMdd_HHmmss[^"]*)"\)') "snapshot name format not found"
    $tag = (Get-Date).ToUniversalTime().ToString($Matches["f"])
    Assert-True ($tag -ceq $tag.ToLowerInvariant()) "PostgreSQL would fold '$tag' to lower case"
  }

  Test-Case "ordinary Windows users lose write access to the app folder" {
    . ([scriptblock]::Create((Get-FunctionSource "setup-host.ps1" @("Write-Step", "Write-Ok", "Invoke-Checked", "Set-DirectoryHardening"))))
    $app = Join-Path $work "app"
    New-Item -ItemType Directory -Path (Join-Path $app "scripts") -Force | Out-Null
    Set-Content -LiteralPath (Join-Path $app "scripts\backup-db.ps1") -Value "# placeholder"
    Set-Content -LiteralPath (Join-Path $app ".env.production.local") -Value "SECRET=x"
    # What a folder created directly under C:\ inherits by default
    & icacls $work /grant "*S-1-5-11:(OI)(CI)(M)" | Out-Null
    # The real script runs elevated; give this unelevated test its own explicit access instead
    $me = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    & icacls $app /grant "*${me}:(OI)(CI)(F)" | Out-Null
    $target = Join-Path $app "scripts\backup-db.ps1"
    $users = New-Object System.Security.Principal.SecurityIdentifier "S-1-5-11"
    $rules = { @((Get-Acl -LiteralPath $args[0]).GetAccessRules($true, $true, [System.Security.Principal.SecurityIdentifier]) | Where-Object { $_.IdentityReference -eq $users }) }
    Assert-True (@(& $rules $target).Count -gt 0) "test setup failed: no inherited access to begin with"

    # TrustedInstaller stands in for the web service: a virtual account that exists on every Windows
    Set-DirectoryHardening -TargetAppDir $app -SvcName "TrustedInstaller" *> $null

    foreach ($path in @($app, $target, (Join-Path $app ".env.production.local"))) {
      Assert-True (@(& $rules $path).Count -eq 0) "Authenticated Users still have access to $path"
    }
  }
} finally {
  & icacls $work /reset /T /C /Q | Out-Null
  & icacls $work /reset /T /C /Q | Out-Null
  Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}

if ($failures -gt 0) {
  Write-Host "`n$failures check(s) failed." -ForegroundColor Red
  exit 1
}
Write-Host "`nAll host script checks passed." -ForegroundColor Green
