$FtpUser = "adzonaa_Planing"
$FtpPass = "Mina_2003@"
$cred = New-Object System.Net.NetworkCredential($FtpUser, $FtpPass)
[System.Net.ServicePointManager]::ServerCertificateValidationCallback = { $true }

# List log files
$req = [System.Net.FtpWebRequest]::Create("ftp://195.250.26.22/api/logs/")
$req.Credentials = $cred
$req.Method = [System.Net.WebRequestMethods+Ftp]::ListDirectory
$req.EnableSsl = $true
$req.UsePassive = $true
$req.UseBinary = $false
try {
    $resp = $req.GetResponse()
    $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
    $files = $reader.ReadToEnd()
    $reader.Close()
    $resp.Close()
    Write-Host "Log files found:" -ForegroundColor Cyan
    Write-Host $files
    
    # Download the latest log file
    $logFiles = $files -split "`n" | Where-Object { $_.Trim() -ne "" }
    if ($logFiles.Count -gt 0) {
        $latestLog = $logFiles[-1].Trim()
        Write-Host "Downloading: $latestLog" -ForegroundColor Yellow
        $dlReq = [System.Net.FtpWebRequest]::Create("ftp://195.250.26.22/api/logs/$latestLog")
        $dlReq.Credentials = $cred
        $dlReq.Method = [System.Net.WebRequestMethods+Ftp]::DownloadFile
        $dlReq.EnableSsl = $true
        $dlReq.UsePassive = $true
        $dlReq.UseBinary = $true
        $dlResp = $dlReq.GetResponse()
        $dlReader = New-Object System.IO.StreamReader($dlResp.GetResponseStream())
        $content = $dlReader.ReadToEnd()
        $dlReader.Close()
        $dlResp.Close()
        Write-Host "=== Log Content (last 100 lines) ===" -ForegroundColor Green
        $content -split "`n" | Select-Object -Last 100 | ForEach-Object { Write-Host $_ }
    }
} catch {
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
}
