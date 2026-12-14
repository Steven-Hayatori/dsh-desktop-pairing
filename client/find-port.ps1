# Executed on the Windows host as the SSH user. Only print a verified port.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$paths = @($env:LOCALAPPDATA + '\Programs\DeepSeek Harness\DeepSeek Harness.exe'
           $env:ProgramFiles + '\DeepSeek Harness\DeepSeek Harness.exe')
$owners = @(Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -in $paths } | ForEach-Object { $_.Id })
if (!$owners.Count) { throw 'DSH Desktop not found. Check the SSH user and installation path.' }
$ports = @(Get-NetTCPConnection -State Listen -LocalAddress 127.0.0.1 -ErrorAction SilentlyContinue |
    Where-Object { $_.OwningProcess -in $owners } | ForEach-Object {
        $port = $_.LocalPort
        $request = [Net.HttpWebRequest]::Create("http://127.0.0.1:$port/")
        $request.Proxy = $null
        $request.AllowAutoRedirect = $false
        $request.Timeout = 2500
        $request.ReadWriteTimeout = 2500
        $response = $null
        try {
            try { $response = $request.GetResponse() }
            catch [Net.WebException] { $response = $_.Exception.Response }
            if ($response -and [int]$response.StatusCode -eq 401 -and $response.ContentType -like 'text/html*') {
                $reader = [IO.StreamReader]::new($response.GetResponseStream())
                try {
                    $body = $reader.ReadToEnd()
                    if ($body.Contains('<dsh-device-pairing') -and $body.Contains('pairing/client.js')) { $port }
                } finally { $reader.Dispose() }
            }
        } catch [IO.IOException] { } finally { if ($response) { $response.Dispose() } }
    })
if ($ports.Count -ne 1) { throw 'Expected exactly one DSH pairing page. Check the desktop app or use manual forwarding.' }
$ports[0]
