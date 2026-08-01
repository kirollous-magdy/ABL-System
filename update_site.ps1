param(
    [switch]$NoBackup,
    [switch]$Force,
    [switch]$Quick  # Alias accepted but no-op: kept for backward compatibility with prior invocations.
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$envDeployPath = Join-Path $PSScriptRoot ".env.deploy"
if ((Test-Path -LiteralPath $envDeployPath)) {
    Get-Content -LiteralPath $envDeployPath | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $parts = $line.Split("=", 2)
            $k = $parts[0].Trim()
            $v = $parts[1].Trim()
            if (-not [Environment]::GetEnvironmentVariable($k, "Process")) {
                [Environment]::SetEnvironmentVariable($k, $v, "Process")
            }
        }
    }
}

foreach ($name in "ADZONA_FTP_HOST", "ADZONA_FTP_USERNAME", "ADZONA_FTP_PASSWORD") {
    if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name, "Process"))) {
        throw "Required process environment variable '$name' is not set (you can create a .env.deploy file)."
    }
}

function Invoke-CheckedCommand([scriptblock]$Command, [string]$Description) {
    # Execute and route stderr to the success stream so PS 5.1 doesn't raise RemoteException.
    & $Command 2>&1 | Out-Host
    # For native commands, $LASTEXITCODE reflects the real exit status.
    $exit = $LASTEXITCODE
    if ($null -ne $exit -and $exit -ne 0) {
        throw "$Description failed with exit code $exit."
    }
}

if (-not $NoBackup.IsPresent) {
    $distPath = Join-Path $PSScriptRoot "dist"
    $publishPath = Join-Path $PSScriptRoot "publish_backend"
    if ((Test-Path -LiteralPath $distPath) -and (Test-Path -LiteralPath $publishPath)) {
        $backupDirectory = Join-Path $PSScriptRoot "backups"
        if (-not (Test-Path -LiteralPath $backupDirectory)) {
            New-Item -ItemType Directory -Path $backupDirectory | Out-Null
        }
        $backupPath = Join-Path $backupDirectory "backup-$(Get-Date -Format 'yyyy-MM-dd_HH-mm-ss').zip"
        Compress-Archive -LiteralPath $distPath, $publishPath -DestinationPath $backupPath
    }
}

Write-Host "1/3 Building frontend..." -ForegroundColor Cyan
$distPath2 = Join-Path $PSScriptRoot "dist"
if (Test-Path -LiteralPath $distPath2) {
    Remove-Item -LiteralPath $distPath2 -Recurse -Force -ErrorAction SilentlyContinue
}
# Switch to Continue locally so native tools writing ANSI to stderr don't abort the script.
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = "Continue"
& npm run build
$fe = $LASTEXITCODE
$ErrorActionPreference = $prevEAP
if ($fe -ne 0) { throw "Frontend build failed with exit code $fe." }

Write-Host "2/3 Publishing backend..." -ForegroundColor Cyan
$projectPath = Join-Path $PSScriptRoot "backend\Adzona.API.csproj"
$publishPath = Join-Path $PSScriptRoot "publish_backend"
if (Test-Path -LiteralPath $publishPath) {
    Remove-Item -LiteralPath $publishPath -Recurse -Force -ErrorAction SilentlyContinue
}
$ErrorActionPreference = "Continue"
& dotnet publish $projectPath -c Release -r win-x64 --self-contained true -o $publishPath
$be = $LASTEXITCODE
$ErrorActionPreference = $prevEAP
if ($be -ne 0) { throw "Backend publish failed with exit code $be." }
# Keep appsettings.Production.json in publish output — it carries Sentry:Dsn and BootstrapAdmin
# config which must land on the server. Remove other appsettings*.json to avoid clobbering secrets
# from the default template (CHANGE_ME placeholders).
Get-ChildItem -LiteralPath $publishPath -Filter "appsettings*.json" |
    Where-Object { $_.Name -ne "appsettings.Production.json" } |
    Remove-Item -Force
$connectionString = [Environment]::GetEnvironmentVariable("ConnectionStrings__DefaultConnection", "Process")
if ([string]::IsNullOrWhiteSpace($connectionString)) {
    throw "Required process environment variable 'ConnectionStrings__DefaultConnection' is not set."
}
$webConfigPath = Join-Path $publishPath "web.config"
$webConfig = Get-Content -LiteralPath $webConfigPath -Raw
$escapedConnectionString = [System.Security.SecurityElement]::Escape($connectionString)
$webConfig = $webConfig.Replace("__ADZONA_CONNECTION_STRING__", $escapedConnectionString)
Set-Content -LiteralPath $webConfigPath -Value $webConfig -Encoding UTF8
New-Item -ItemType Directory -Path (Join-Path $publishPath "App_Data\DataProtection-Keys") -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $publishPath "logs") -Force | Out-Null

Write-Host "3/3 Uploading with FTPS..." -ForegroundColor Cyan
if ($Force) {
    & (Join-Path $PSScriptRoot "deploy.ps1") -Force
} else {
    & (Join-Path $PSScriptRoot "deploy.ps1")
}
