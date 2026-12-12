#!/usr/bin/env bash
set -Eeuo pipefail

SERVICE_NAME="memorize"
APP_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
SERVICE_USER="$(id -un)"
NODE_BIN="$(command -v node || true)"

fail() {
  printf 'Error: %s\n' "$1" >&2
  exit 1
}

if [[ "$(uname -s)" != "Linux" || ! -d /run/systemd/system ]]; then
  fail "Run this installer on Raspberry Pi OS with systemd."
fi

if [[ "$EUID" -eq 0 ]]; then
  fail "Run this script as your normal user; it uses sudo when needed."
fi

command -v sudo >/dev/null || fail "sudo is required."
command -v npm >/dev/null || fail "npm is required."
[[ -n "$NODE_BIN" ]] || fail "Node.js is required."
[[ -f "$APP_DIR/package-lock.json" ]] || fail "Run this script from a project with package-lock.json."

if [[ "$APP_DIR" =~ [[:space:]] || "$NODE_BIN" =~ [[:space:]] ]]; then
  fail "The project and Node.js paths must not contain spaces."
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if (( NODE_MAJOR < 20 )); then
  fail "Node.js 20 or newer is required (found $(node --version))."
fi

printf 'Installing dependencies and building Memorize...\n'
cd "$APP_DIR"
npm ci
npm run build
mkdir -p "$APP_DIR/data/sets"

UNIT_FILE="$(mktemp)"
trap 'rm -f -- "$UNIT_FILE"' EXIT

cat > "$UNIT_FILE" <<EOF
[Unit]
Description=Memorize vocabulary app
After=network.target

[Service]
Type=simple
User=$SERVICE_USER
WorkingDirectory=$APP_DIR
Environment=NODE_ENV=production
Environment=PORT=3001
Environment=DATA_DIR=$APP_DIR/data/sets
ExecStart=$NODE_BIN $APP_DIR/dist/server/index.js
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

sudo install -o root -g root -m 0644 "$UNIT_FILE" "/etc/systemd/system/$SERVICE_NAME.service"
sudo systemctl daemon-reload
sudo systemctl enable --now "$SERVICE_NAME.service"

printf '\nMemorize is installed and running on port 3001.\n'
printf 'Open http://<raspberry-pi-ip>:3001 on your private network.\n'
printf 'Status: sudo systemctl status %s\n' "$SERVICE_NAME"
printf 'Logs:   sudo journalctl -u %s -f\n' "$SERVICE_NAME"
