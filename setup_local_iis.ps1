param(
    [string]$ConnectionString = [Environment]::GetEnvironmentVariable("ConnectionStrings__DefaultConnection", "Process")
)

# Setup Local IIS Test Site for Adzona (Separate Frontend + API)
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($identity)
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw "Run PowerShell as Administrator before executing setup_local_iis.ps1."
}

$root = $PSScriptRoot
$localIisPath = Join-Path $root "local_iis_publish"
$siteName = "AdzonaTest"
$port = 8085

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    $envDeployPath = Join-Path $root ".env.deploy"
    if (Test-Path -LiteralPath $envDeployPath) {
        Get-Content -LiteralPath $envDeployPath | ForEach-Object {
            $parts = $_.Trim().Split("=", 2)
            if ($parts.Length -eq 2 -and $parts[0] -eq "ConnectionStrings__DefaultConnection") {
                $ConnectionString = $parts[1].Trim()
            }
        }
    }
}

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    throw "Set ConnectionStrings__DefaultConnection or pass -ConnectionString before configuring IIS."
}

Write-Host "1/4 Building Frontend and Publishing Backend..." -ForegroundColor Cyan
Invoke-Expression "npm run build"
$projectPath = Join-Path $root "backend\Adzona.API.csproj"
$publishBackendPath = Join-Path $root "publish_backend"
dotnet publish $projectPath -c Release -r win-x64 --self-contained true -o $publishBackendPath
Get-ChildItem -LiteralPath $publishBackendPath -Filter "appsettings*.json" | Remove-Item -Force

Write-Host "2/4 Structuring local IIS directory at $localIisPath..." -ForegroundColor Cyan
Import-Module WebAdministration -ErrorAction SilentlyContinue
if (-not (Get-PSProvider -PSProvider WebAdministration -ErrorAction SilentlyContinue)) {
    throw "IIS Management Scripts and Tools is not installed. Enable it in Windows Features > IIS > Web Management Tools."
}

# app_offline to release locked files
$localApiPath = Join-Path $localIisPath "api"
if (Test-Path -LiteralPath $localApiPath) {
    [IO.File]::WriteAllText(
        (Join-Path $localApiPath "app_offline.htm"),
        "The local IIS application is being updated.")
    Start-Sleep -Seconds 2
}

$existingSite = Get-Website -Name $siteName -ErrorAction SilentlyContinue
if ($existingSite -and $existingSite.State -ne "Stopped") {
    Stop-Website -Name $siteName
}
if (Test-Path "IIS:\AppPools\$siteName") {
    if ((Get-WebAppPoolState -Name $siteName).Value -ne "Stopped") {
        Stop-WebAppPool -Name $siteName
    }
    foreach ($attempt in 1..30) {
        if ((Get-WebAppPoolState -Name $siteName).Value -eq "Stopped") {
            break
        }
        Start-Sleep -Milliseconds 500
    }
}

# Kill any orphaned out-of-process Adzona.API.exe from the local path
Get-CimInstance Win32_Process -Filter "Name = 'Adzona.API.exe'" -ErrorAction SilentlyContinue |
    Where-Object {
        $_.ExecutablePath -and
        $_.ExecutablePath.StartsWith($localApiPath, [StringComparison]::OrdinalIgnoreCase)
    } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

if (Test-Path -LiteralPath $localIisPath) {
    $removed = $false
    foreach ($attempt in 1..20) {
        try {
            Remove-Item -LiteralPath $localIisPath -Recurse -Force -ErrorAction Stop
            $removed = $true
            break
        }
        catch [System.IO.IOException] { Start-Sleep -Milliseconds 500 }
        catch [System.UnauthorizedAccessException] { Start-Sleep -Milliseconds 500 }
    }
    if (-not $removed -and (Test-Path -LiteralPath $localIisPath)) {
        throw "IIS did not release $localIisPath. Stop the AdzonaTest application pool, wait a few seconds, then run the script again."
    }
}

New-Item -ItemType Directory -Path $localIisPath -Force | Out-Null
New-Item -ItemType Directory -Path $localApiPath -Force | Out-Null

# Copy Frontend to root
Copy-Item -Path (Join-Path $root "dist\*") -Destination $localIisPath -Recurse -Force

# Copy Backend to /api
Copy-Item -Path (Join-Path $publishBackendPath "*") -Destination $localApiPath -Recurse -Force

# Remove app_offline
$offlineFile = Join-Path $localApiPath "app_offline.htm"
if (Test-Path -LiteralPath $offlineFile) {
    Remove-Item -LiteralPath $offlineFile -Force -ErrorAction SilentlyContinue
}

# Configure the IIS test application without storing deployment credentials in source.
$webConfigPath = Join-Path $localApiPath "web.config"
New-Item -ItemType Directory -Path (Join-Path $localApiPath "logs") -Force | Out-Null
if (Test-Path -LiteralPath $webConfigPath) {
    $content = Get-Content -LiteralPath $webConfigPath -Raw
    $escapedConnStr = [System.Security.SecurityElement]::Escape($ConnectionString)
    $cookieSetting = '          <environmentVariable name="Security__RequireHttpsCookies" value="false" />'
    $connectionSetting = '          <environmentVariable name="ConnectionStrings__DefaultConnection" value="' + $escapedConnStr + '" />'
    $content = $content.Replace('          <environmentVariable name="ConnectionStrings__DefaultConnection" value="__ADZONA_CONNECTION_STRING__" />', "$cookieSetting`r`n$connectionSetting")
    $content = $content.Replace('stdoutLogEnabled="false"', 'stdoutLogEnabled="true"')
    Set-Content -LiteralPath $webConfigPath -Value $content -Encoding UTF8
}

Write-Host "3/4 Configuring IIS Site '$siteName' on port 8085..." -ForegroundColor Cyan
if (Get-Website -Name $siteName -ErrorAction SilentlyContinue) {
    Remove-Website -Name $siteName -ErrorAction SilentlyContinue
}

if (-not (Test-Path "IIS:\AppPools\$siteName")) {
    New-WebAppPool -Name $siteName | Out-Null
}
Set-ItemProperty "IIS:\AppPools\$siteName" -Name "managedRuntimeVersion" -Value ""
Set-ItemProperty "IIS:\AppPools\$siteName" -Name "enable32BitAppOnWin64" -Value $false
New-Website -Name $siteName -Port $port -PhysicalPath $localIisPath -ApplicationPool $siteName -Force | Out-Null

# Ensure /api is an IIS Application
if (-not (Get-WebApplication -Site $siteName -Name "api" -ErrorAction SilentlyContinue)) {
    New-WebApplication -Site $siteName -Name "api" -PhysicalPath $localApiPath -ApplicationPool $siteName | Out-Null
}

Set-WebConfigurationProperty -PSPath "IIS:\" -Location "$siteName/api" -Filter "system.webServer/security/authentication/anonymousAuthentication" -Name enabled -Value $true

# Ensure App Pool is started
if ((Get-WebAppPoolState -Name $siteName).Value -ne "Started") {
    Start-WebAppPool -Name $siteName
}

$readyUrl = "http://localhost:$port/api/health/ready"
$csrfUrl = "http://localhost:$port/api/auth/csrf"
$isReady = $false
$lastError = ""
foreach ($attempt in 1..60) {
    Start-Sleep -Seconds 1
    try {
        $readyResponse = Invoke-WebRequest -UseBasicParsing -Uri $readyUrl -TimeoutSec 5
        if ($readyResponse.StatusCode -eq 200) {
            $isReady = $true
            break
        }
    }
    catch {
        $lastError = $_.Exception.Message
    }
}
if (-not $isReady) {
    # Check for stdout logs
    $logDir = Join-Path $localApiPath "logs"
    $logContent = ""
    if (Test-Path -LiteralPath $logDir) {
        $latestLog = Get-ChildItem -LiteralPath $logDir -Filter "stdout*" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if ($latestLog) {
            $logContent = Get-Content -LiteralPath $latestLog.FullName -Raw -ErrorAction SilentlyContinue
        }
    }
    throw "IIS started, but the API readiness check failed after 60s: $readyUrl`nLast error: $lastError`nStdout log: $logContent"
}

$csrfResponse = Invoke-WebRequest -UseBasicParsing -Uri $csrfUrl -TimeoutSec 5
if ($csrfResponse.StatusCode -ne 200) {
    throw "The API started, but the CSRF endpoint failed: $csrfUrl"
}

Write-Host ""
Write-Host "=== Local IIS Setup Complete! ===" -ForegroundColor Green
Write-Host "API readiness and CSRF checks returned HTTP 200." -ForegroundColor Green
Write-Host "Open your browser at: http://localhost:$port/" -ForegroundColor Yellow
Write-Host "Or test API health at: http://localhost:$port/api/health/ready" -ForegroundColor Yellow
