#!/bin/sh
set -eu
target=${1-}
local_port=${2-18080}
ssh_port=${3-22}
valid_port() {
    case "$1" in ''|0*|*[!0-9]*|??????*) return 1 ;; esac
    [ "$1" -le 65535 ]
}
case "$target" in ''|-*|*[!a-zA-Z0-9_.@-]*) echo 'Usage: sh connect.sh USER@HOST [18080 [SSH_PORT]]' >&2; exit 2 ;; esac
[ "$local_port" = 18080 ] || { echo 'Use local port 18080. Update the launcher and browser address.' >&2; exit 2; }
valid_port "$ssh_port" || { echo 'Invalid SSH port' >&2; exit 2; }
dir=$(dirname "$0")
payload=$(iconv -f UTF-8 -t UTF-16LE < "$dir/find-port.ps1" | base64 | tr -d '\r\n')
[ -n "$payload" ] || exit 1
result=$(ssh -T -p "$ssh_port" "$target" "powershell.exe -NoProfile -NonInteractive -OutputFormat Text -EncodedCommand $payload")
port=${result%"$(printf '\r')"}
valid_port "$port" || { echo 'DSH port discovery failed. No tunnel opened.' >&2; exit 1; }
echo "DSH port: $port. After SSH connects open http://127.0.0.1:$local_port/ (Ctrl+C to stop)."
exec ssh -N -o ExitOnForwardFailure=yes -p "$ssh_port" -L "127.0.0.1:$local_port:127.0.0.1:$port" "$target"
