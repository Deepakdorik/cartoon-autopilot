# One time only: lets the daily job upload to Munchy Meadow (@MunchyMeadow).
# It opens Google's own permission page. You sign in there; this script never sees a password. The permission is saved
# in the secrets folder (never uploaded) and put on the clipboard, ready to paste into GitHub's secrets page.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = Split-Path $PSScriptRoot -Parent
$client = (Get-Content (Join-Path $root 'secrets\client_secret.json') -Raw | ConvertFrom-Json).installed
if (-not $client) { throw 'secrets\client_secret.json is not a desktop app key' }

# Chrome, because that is where the user is signed in; the PC's default browser only if there is no Chrome
function Open-Page($address) {
    $chrome = 'HKCU:', 'HKLM:' | ForEach-Object { (Get-ItemProperty "$_\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" -ErrorAction SilentlyContinue).'(default)' } |
        Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
    if ($chrome) { Start-Process $chrome "`"$address`"" } else { Start-Process $address }
}

# This PC's connection drops names now and then (25 Dec 2026: right after "Allow", and the permission was lost)
function Invoke-Patiently([string]$Address, [string]$Method = 'Get', $Body, $Headers) {
    foreach ($try in 1..40) {
        try { return Invoke-RestMethod $Address -Method $Method -Body $Body -Headers $Headers -TimeoutSec 30 }
        catch [Net.WebException] {
            if ($_.Exception.Response -or $try -eq 40) { throw }  # Google did answer: trying again would not help
            Write-Host 'No internet for a moment, trying again...'; Start-Sleep 3
        }
    }
}

$scopes = 'https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly'
$back = 'http://localhost:8791/'
$state = [guid]::NewGuid().ToString('N')
$bytes = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$verifier = [Convert]::ToBase64String($bytes).Replace('+', '-').Replace('/', '_').TrimEnd('=')
$hash = [Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::ASCII.GetBytes($verifier))
$challenge = [Convert]::ToBase64String($hash).Replace('+', '-').Replace('/', '_').TrimEnd('=')

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add($back)
$listener.Start()
try {
    $question = @{ client_id = $client.client_id; redirect_uri = $back; response_type = 'code'; scope = ($scopes -join ' ')
        access_type = 'offline'; prompt = 'select_account consent'; state = $state; code_challenge = $challenge; code_challenge_method = 'S256' }
    $page = 'https://accounts.google.com/o/oauth2/v2/auth?' + (($question.GetEnumerator() | ForEach-Object { $_.Key + '=' + [uri]::EscapeDataString($_.Value) }) -join '&')
    Write-Host 'Chrome opens now. Choose the Northfin Studio account, then the channel Munchy Meadow, then Allow.' -ForegroundColor Cyan
    Open-Page $page
    $code = $null
    while (-not $code) {
        $visit = $listener.GetContext()
        $answer = $visit.Request.QueryString
        $good = $answer['code'] -and $answer['state'] -eq $state
        $text = if ($good) { 'Permission received. Please wait: the GitHub page opens in a moment.' } elseif ($answer['error']) { 'Not allowed. Close this tab and start the script again.' } else { '' }
        $body = [Text.Encoding]::UTF8.GetBytes("<!doctype html><meta charset=utf-8><body style='font:22px sans-serif;margin:3em'>$text")
        $visit.Response.ContentType = 'text/html; charset=utf-8'
        $visit.Response.OutputStream.Write($body, 0, $body.Length); $visit.Response.Close()
        if ($good) { $code = $answer['code'] } elseif ($answer['error']) { throw "Google said: $($answer['error'])" }
    }
} finally { $listener.Close() }

$token = Invoke-Patiently 'https://oauth2.googleapis.com/token' -Method Post -Body @{ code = $code; client_id = $client.client_id
    client_secret = $client.client_secret; redirect_uri = $back; grant_type = 'authorization_code'; code_verifier = $verifier }
if (-not $token.refresh_token) { throw 'Google gave no lasting permission. Start the script again.' }
$mine = Invoke-Patiently 'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true' -Headers @{ Authorization = "Bearer $($token.access_token)" }
$handle = "$($mine.items[0].snippet.customUrl)"
if ($handle -ne '@munchymeadow') { throw "That is the channel '$handle', not @munchymeadow. Nothing was saved. Start again and choose Munchy Meadow." }

$saved = @{ refresh_token = $token.refresh_token; token_uri = 'https://oauth2.googleapis.com/token'; client_id = $client.client_id
    client_secret = $client.client_secret; scopes = $scopes } | ConvertTo-Json -Compress
[IO.File]::WriteAllText((Join-Path $root 'secrets\token-kids.json'), $saved, (New-Object Text.UTF8Encoding $false))
Set-Clipboard $saved
Write-Host 'Connected to @munchymeadow.' -ForegroundColor Green
Write-Host 'Last step, on the GitHub page that opens now:'
Write-Host '  Name:    KIDS_TOKEN_JSON'
Write-Host '  Secret:  press Ctrl+V (it is already on your clipboard)'
Write-Host '  then click "Add secret".'
Open-Page 'https://github.com/Deepakdorik/cartoon-autopilot/settings/secrets/actions/new'
