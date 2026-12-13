#!/usr/bin/env bash
set -Eeuo pipefail

SERVICE_NAME="memorize"
APP_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
SERVICE_USER="$(id -un)"
NODE_BIN="$(command -v node || true)"
GITHUB_REPOSITORY="mackojar/memorizer2"

fail() {
  printf 'Error: %s\n' "$1" >&2
  exit 1
}

if [[ $# -ne 1 ]]; then
  fail "Usage: bash scripts/install-systemd.sh <version> (for example: 1.0.1 or v1.0.1)."
fi

RELEASE_TAG="v${1#v}"
RELEASE_ARCHIVE="memorizer-${RELEASE_TAG}.tar.gz"
RELEASE_URL="https://github.com/${GITHUB_REPOSITORY}/releases/download/${RELEASE_TAG}/${RELEASE_ARCHIVE}"

if [[ "$(uname -s)" != "Linux" || ! -d /run/systemd/system ]]; then
  fail "Run this installer on Raspberry Pi OS with systemd."
fi

if [[ "$EUID" -eq 0 ]]; then
  fail "Run this script as your normal user; it uses sudo when needed."
fi

[[ -n "$NODE_BIN" ]] || fail "Node.js is required."

printf 'Downloading Memorize %s...\n' "$RELEASE_TAG"
ARCHIVE_PATH="$APP_DIR/$RELEASE_ARCHIVE"
curl -fL "$RELEASE_URL" -o "$ARCHIVE_PATH"
tar -xzf "$ARCHIVE_PATH" -C "$APP_DIR"
rm -f "$ARCHIVE_PATH"
printf 'Installing production dependencies...\n'
cd "$APP_DIR"
npm ci --omit=dev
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
sudo systemctl enable "$SERVICE_NAME.service"
if sudo systemctl is-active --quiet "$SERVICE_NAME.service"; then
  sudo systemctl restart "$SERVICE_NAME.service"
else
  sudo systemctl start "$SERVICE_NAME.service"
fi

printf '\nMemorize %s is installed and running on port 3001.\n' "$RELEASE_TAG"
printf 'Open http://<raspberry-pi-ip>:3001 on your private network.\n'
printf 'Status: sudo systemctl status %s\n' "$SERVICE_NAME"
printf 'Logs:   sudo journalctl -u %s -f\n' "$SERVICE_NAME"
