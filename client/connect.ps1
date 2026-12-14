param(
    [Parameter(Mandatory)][ValidatePattern('^[a-zA-Z0-9_][a-zA-Z0-9_.@-]*$')][string]$Target,
    [ValidateRange(1,65535)][int]$LocalPort = 18080,
    [ValidateRange(1,65535)][int]$SshPort = 22
)
$ErrorActionPreference = 'Stop'
$scriptText = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'find-port.ps1'))
$encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($scriptText))
$result = ssh -T -p $SshPort $Target "powershell.exe -NoProfile -NonInteractive -OutputFormat Text -EncodedCommand $encoded"
if ($LASTEXITCODE -ne 0 -or @($result).Count -ne 1 -or $result -cnotmatch '^[1-9][0-9]{0,4}$' -or [int]$result -gt 65535) {
    throw 'DSH port discovery failed. No tunnel opened.'
}
Write-Host "DSH port: $result. After SSH connects open http://127.0.0.1:$LocalPort/ (Ctrl+C to stop)."
ssh -N -o ExitOnForwardFailure=yes -p $SshPort -L "127.0.0.1:${LocalPort}:127.0.0.1:$result" $Target
exit $LASTEXITCODE
