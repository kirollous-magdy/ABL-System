$FtpUser = "adzonaa_Planing"
$FtpPass = "Mina_2003@"
$cred = New-Object System.Net.NetworkCredential($FtpUser, $FtpPass)
[System.Net.ServicePointManager]::ServerCertificateValidationCallback = { $true }

function List-FtpDir($url) {
    $req = [System.Net.FtpWebRequest]::Create($url)
    $req.Credentials = $cred
    $req.Method = [System.Net.WebRequestMethods+Ftp]::ListDirectoryDetails
    $req.EnableSsl = $true
    $req.UsePassive = $true
    $req.UseBinary = $false
    try {
        $resp = $req.GetResponse()
        $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
        $content = $reader.ReadToEnd()
        $reader.Close()
        $resp.Close()
        return $content
    } catch {
        return "ERROR: $($_.Exception.Message)"
    }
}

Write-Host "=== Files in /api/ root ===" -ForegroundColor Cyan
List-FtpDir "ftp://195.250.26.22/api/" | Select-String -Pattern "Adzona|web.config|appsettings" | ForEach-Object { Write-Host $_ }

Write-Host ""
Write-Host "=== Files in /api/logs/ ===" -ForegroundColor Yellow
Write-Host (List-FtpDir "ftp://195.250.26.22/api/logs/")

Write-Host ""
Write-Host "=== Files in /api/App_Data/ ===" -ForegroundColor Yellow
Write-Host (List-FtpDir "ftp://195.250.26.22/api/App_Data/")
