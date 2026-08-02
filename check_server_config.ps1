$FtpUser = "adzonaa_Planing"
$FtpPass = "Mina_2003@"
$cred = New-Object System.Net.NetworkCredential($FtpUser, $FtpPass)
[System.Net.ServicePointManager]::ServerCertificateValidationCallback = { $true }

function Download-FtpFile($url) {
    $req = [System.Net.FtpWebRequest]::Create($url)
    $req.Credentials = $cred
    $req.Method = [System.Net.WebRequestMethods+Ftp]::DownloadFile
    $req.EnableSsl = $true
    $req.UsePassive = $true
    $req.UseBinary = $true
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

Write-Host "=== api/web.config ===" -ForegroundColor Cyan
Write-Host (Download-FtpFile "ftp://195.250.26.22/api/web.config")

Write-Host ""
Write-Host "=== api/appsettings.Production.json ===" -ForegroundColor Cyan
Write-Host (Download-FtpFile "ftp://195.250.26.22/api/appsettings.Production.json")
