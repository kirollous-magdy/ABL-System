param(
    [switch]$Force
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# ── Load .env.deploy ──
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

function Get-RequiredEnv([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name, "Process")
    if ([string]::IsNullOrWhiteSpace($value)) {
        throw "Required environment variable '$Name' is not set. Create a .env.deploy file."
    }
    return $value
}

$FtpHost = Get-RequiredEnv "ADZONA_FTP_HOST"
$FtpUser = Get-RequiredEnv "ADZONA_FTP_USERNAME"
$FtpPass = Get-RequiredEnv "ADZONA_FTP_PASSWORD"
$FtpCredential = New-Object System.Net.NetworkCredential($FtpUser, $FtpPass)
$FtpRoot = "ftp://$FtpHost"

# Accept any SSL certificate (Plesk self-signed)
[System.Net.ServicePointManager]::ServerCertificateValidationCallback = { $true }

# ── Ensure FTPS connection ──
$UseSsl = $true
try {
    $testReq = [System.Net.FtpWebRequest]::Create("$FtpRoot/")
    $testReq.Credentials = $FtpCredential
    $testReq.Method = [System.Net.WebRequestMethods+Ftp]::ListDirectory
    $testReq.EnableSsl = $true
    $testReq.UseBinary = $true
    $testReq.UsePassive = $true
    $testReq.KeepAlive = $false
    $testResp = $testReq.GetResponse()
    $testResp.Dispose()
    Write-Host "FTPS connection OK." -ForegroundColor Green
}
catch {
    Write-Host "FTPS connection failed, falling back to plain FTP..." -ForegroundColor Yellow
    $UseSsl = $false
}

function New-FtpRequest([string]$Url, [string]$Method) {
    $request = [System.Net.FtpWebRequest]::Create($Url)
    $request.Credentials = $FtpCredential
    $request.Method = $Method
    $request.EnableSsl = $UseSsl
    $request.UseBinary = $true
    $request.UsePassive = $true
    $request.KeepAlive = $false
    $request.Timeout = 60000
    return $request
}

# ── Retry wrapper ──
function Invoke-WithRetry([scriptblock]$Action, [int]$MaxRetries = 5, [string]$Label = "") {
    for ($attempt = 1; $attempt -le $MaxRetries; $attempt++) {
        try {
            return (& $Action)
        }
        catch {
            if ($attempt -eq $MaxRetries) {
                Write-Host "FAILED after $MaxRetries attempts: $Label" -ForegroundColor Red
                throw
            }
            Write-Host "Retry $attempt/$MaxRetries for: $Label" -ForegroundColor Yellow
            Start-Sleep -Seconds 3
        }
    }
}

# ── Directory creation (silent if exists) ──
function Ensure-FtpDir([string]$Url) {
    try {
        $resp = (New-FtpRequest $Url ([System.Net.WebRequestMethods+Ftp]::MakeDirectory)).GetResponse()
        $resp.Dispose()
    }
    catch [System.Net.WebException] {
        # 550 = already exists, that's fine
        $ftpResp = $_.Exception.Response -as [System.Net.FtpWebResponse]
        if ($null -ne $ftpResp) { $ftpResp.Dispose() }
    }
    catch {}
}

# ── Local Deployment Manifest (Firebase-style differential deployment) ──
$manifestFile = Join-Path $PSScriptRoot ".deploy_manifest.json"
$manifest = [ordered]@{}
if (Test-Path -LiteralPath $manifestFile) {
    try {
        $json = Get-Content -LiteralPath $manifestFile -Raw
        if (-not [string]::IsNullOrWhiteSpace($json)) {
            $parsed = ConvertFrom-Json $json
            foreach ($prop in $parsed.PSObject.Properties) {
                $manifest[$prop.Name] = [string]$prop.Value
            }
        }
    } catch {}
}

# ── Upload single file with Firebase-style local differential checking ──
function Upload-File([string]$LocalFile, [string]$FtpUrl, [string]$RelKey, [bool]$ForceUpload = $false) {
    if (-not (Test-Path -LiteralPath $LocalFile)) {
        return $false
    }
    $fileInfo = Get-Item -LiteralPath $LocalFile
    $name = $fileInfo.Name.ToLower()

    # Appsettings contain deployment secrets (DB connection, Sentry DSN) and we manage them in-code.
    # ALWAYS overwrite remote appsettings with our local publish output so the live config matches.
    # (Previous behavior skipped these; that caused drift when we added Sentry:Dsn to Production.)

    # Differential deployment signature using MD5 content hash + file size
    $md5 = [System.Security.Cryptography.MD5]::Create()
    $stream = [System.IO.File]::OpenRead($LocalFile)
    try {
        $hashBytes = $md5.ComputeHash($stream)
        $hashHex = [System.BitConverter]::ToString($hashBytes) -replace '-'
        $sig = "$($fileInfo.Length)_$hashHex"
    }
    finally {
        $stream.Dispose()
        $md5.Dispose()
    }

    # Fast local skip (0 ms network call) if file content hash has not changed since last deployment
    if (-not $ForceUpload -and $manifest.Contains($RelKey) -and $manifest[$RelKey] -eq $sig) {
        return $false
    }

    Invoke-WithRetry -Label $LocalFile -Action {
        $req = New-FtpRequest $FtpUrl ([System.Net.WebRequestMethods+Ftp]::UploadFile)
        $fs = [System.IO.File]::OpenRead($LocalFile)
        try {
            $req.ContentLength = $fs.Length
            $rs = $req.GetRequestStream()
            try { $fs.CopyTo($rs) } finally { $rs.Dispose() }
            $resp = $req.GetResponse()
            $resp.Dispose()
        }
        finally { $fs.Dispose() }
    }
    
    # Update local manifest on successful upload
    $manifest[$RelKey] = $sig
    Start-Sleep -Milliseconds 50
    return $true
}

# ── Upload entire directory ──
function Publish-Dir([string]$LocalPath, [string]$RemotePath) {
    if (-not (Test-Path -LiteralPath $LocalPath -PathType Container)) {
        throw "Directory does not exist: $LocalPath"
    }

    $localRoot = (Get-Item -LiteralPath $LocalPath).FullName
    if ($RemotePath) {
        Ensure-FtpDir "$FtpRoot/$RemotePath"
    }

    $items = Get-ChildItem -LiteralPath $localRoot -Recurse
    $totalFiles = ($items | Where-Object { -not $_.PSIsContainer }).Count
    $uploaded = 0
    $skipped = 0

    foreach ($item in $items) {
        $rel = $item.FullName.Substring($localRoot.Length).TrimStart("\", "/") -replace '\\', '/'
        $prefix = if ($RemotePath) { "$RemotePath/" } else { "" }
        $remoteUrl = "$FtpRoot/$prefix$rel" -replace '(?<!:)//+', '/'
        $relKey = "$prefix$rel"

        if ($item.PSIsContainer) {
            Ensure-FtpDir $remoteUrl
        }
        else {
            $parentUrl = $remoteUrl.Substring(0, $remoteUrl.LastIndexOf('/'))
            if ($parentUrl -ne $FtpRoot) {
                Ensure-FtpDir $parentUrl
            }
            $didUpload = Upload-File $item.FullName $remoteUrl $relKey $Force
            if ($didUpload) {
                $uploaded++
                Write-Host "[$uploaded] Uploaded: $relKey" -ForegroundColor Cyan
            }
            else {
                $skipped++
            }
        }
    }

    Write-Host "  $RemotePath -> Uploaded: $uploaded, Skipped (unchanged): $skipped / $totalFiles total" -ForegroundColor Green
}

# ── Main ──
Write-Host ""
Write-Host "=== Deploying to $FtpHost (Differential Sync) ===" -ForegroundColor Green
Write-Host ""

Publish-Dir (Join-Path $PSScriptRoot "dist") ""
Publish-Dir (Join-Path $PSScriptRoot "publish_backend") "api"

# Save updated manifest locally
try {
    $manifest | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $manifestFile -Encoding UTF8
} catch {}

Write-Host ""
Write-Host "=== Deployment completed successfully! ===" -ForegroundColor Green
