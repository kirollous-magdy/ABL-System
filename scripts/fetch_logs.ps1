Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$envDeployPath = Join-Path $PSScriptRoot "..\.env.deploy"
if (Test-Path -LiteralPath $envDeployPath) {
    Get-Content -LiteralPath $envDeployPath | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $parts = $line.Split("=", 2)
            [Environment]::SetEnvironmentVariable($parts[0].Trim(), $parts[1].Trim(), "Process")
        }
    }
}

$FtpHost = [Environment]::GetEnvironmentVariable("ADZONA_FTP_HOST", "Process")
$FtpUser = [Environment]::GetEnvironmentVariable("ADZONA_FTP_USERNAME", "Process")
$FtpPass = [Environment]::GetEnvironmentVariable("ADZONA_FTP_PASSWORD", "Process")

$FtpCredential = New-Object System.Net.NetworkCredential($FtpUser, $FtpPass)
[System.Net.ServicePointManager]::ServerCertificateValidationCallback = { $true }

function Get-FtpList([string]$Url) {
    $req = [System.Net.FtpWebRequest]::Create($Url)
    $req.Credentials = $FtpCredential
    $req.Method = [System.Net.WebRequestMethods+Ftp]::ListDirectory
    $req.EnableSsl = $true
    $req.UseBinary = $true
    $req.UsePassive = $true
    $req.KeepAlive = $false
    try {
        $resp = $req.GetResponse()
        $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
        $content = $sr.ReadToEnd()
        $sr.Dispose()
        $resp.Dispose()
        return $content -split "`r`n?|\n"
    }
    catch {
        return @()
    }
}

function Get-FtpFileContent([string]$Url) {
    $req = [System.Net.FtpWebRequest]::Create($Url)
    $req.Credentials = $FtpCredential
    $req.Method = [System.Net.WebRequestMethods+Ftp]::DownloadFile
    $req.EnableSsl = $true
    $req.UseBinary = $true
    $req.UsePassive = $true
    $req.KeepAlive = $false
    try {
        $resp = $req.GetResponse()
        $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
        $content = $sr.ReadToEnd()
        $sr.Dispose()
        $resp.Dispose()
        return $content
    }
    catch {
        return "Failed to download: $_"
    }
}

Write-Host "Fetching logs from ftp://$FtpHost/api/logs/ ..." -ForegroundColor Cyan
$files = @(Get-FtpList "ftp://$FtpHost/api/logs/")

if ($files.Count -eq 0 -or [string]::IsNullOrWhiteSpace($files[0])) {
    Write-Host "No log files found in /api/logs/ on server." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Checking /api/web.config on server..." -ForegroundColor Cyan
    $webConfig = Get-FtpFileContent "ftp://$FtpHost/api/web.config"
    Write-Host $webConfig
    Write-Host ""
    Write-Host "Listing /api/ contents..." -ForegroundColor Cyan
    $apiFiles = @(Get-FtpList "ftp://$FtpHost/api/")
    $apiFiles | Where-Object { $_.Trim() } | ForEach-Object { Write-Host " - $_" }
} else {
    foreach ($file in $files) {
        if ($file.Trim()) {
            Write-Host "`n--- Log File: $file ---" -ForegroundColor Green
            $logText = Get-FtpFileContent "ftp://$FtpHost/api/logs/$file"
            Write-Host $logText
        }
    }
}
