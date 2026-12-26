#!/bin/sh
# Installs Yaad on a Mac, for the person running it only, and opens it. No sudo.
# It downloads the app from this project's latest release, checks it against the published checksum,
# and copies it into your own Applications folder. It does not touch any macOS security setting.
set -eu

BASE="https://github.com/thealrightkid1/haq-mehr/releases/latest/download"
PAGE="https://github.com/thealrightkid1/haq-mehr/releases/latest"

say() { printf '%s\n' "$*"; }
stop() { printf '%s\n' "$*" >&2; exit 1; }

[ "$(uname -s)" = "Darwin" ] || stop "This script is for Mac. On Windows, run install\\install.ps1 in PowerShell."
[ "$(id -u)" != "0" ] || stop "Run this as yourself, without sudo."
major=$(sw_vers -productVersion | cut -d. -f1)
[ "$major" -ge 13 ] || stop "Yaad needs macOS 13 or newer. This Mac has $(sw_vers -productVersion)."

# A terminal running under Rosetta calls an Apple chip x86_64, so the hardware is asked too.
if [ "$(uname -m)" = "arm64" ] || [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = "1" ]; then
  FILE="Yaad-Mac-AppleSilicon.dmg"
else
  FILE="Yaad-Mac-Intel.dmg"
fi

TMP=$(mktemp -d "${TMPDIR:-/tmp}/yaad.XXXXXX")
MOUNT="$TMP/disk"
STAGED=""
cleanup() {
  hdiutil detach "$MOUNT" -quiet >/dev/null 2>&1 || true
  if [ -n "$STAGED" ]; then rm -rf "$STAGED"; fi
  rm -rf "$TMP"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

fetch() { curl -fL --proto '=https' --proto-redir '=https' --retry 3 --connect-timeout 20 "$@"; }

say "Downloading $FILE"
fetch --progress-bar -o "$TMP/$FILE" "$BASE/$FILE" || stop "The download did not work. You can get it by hand from $PAGE"
fetch -sS -o "$TMP/SHA256SUMS" "$BASE/SHA256SUMS" || stop "The checksum list could not be downloaded, so nothing was installed."

want=$(awk -v f="$FILE" '$2 == f || $2 == "*" f { print $1; exit }' "$TMP/SHA256SUMS")
have=$(shasum -a 256 "$TMP/$FILE" | awk '{ print $1 }')
[ -n "$want" ] || stop "The checksum list does not mention $FILE, so nothing was installed."
[ "$want" = "$have" ] || stop "The download does not match its published checksum, so nothing was installed. Try again."
say "Checksum matches."

mkdir "$MOUNT"
hdiutil attach "$TMP/$FILE" -nobrowse -readonly -quiet -mountpoint "$MOUNT" || stop "The disk image could not be opened."
[ -d "$MOUNT/Yaad.app" ] || stop "The disk image does not contain Yaad."

# Replace a copy that is already in the shared Applications folder, otherwise use your own.
DIR="$HOME/Applications"
if [ -d "/Applications/Yaad.app" ] && [ -w "/Applications/Yaad.app" ] && [ -w "/Applications" ]; then DIR="/Applications"; fi
APP="$DIR/Yaad.app"
mkdir -p "$DIR"

# Copy first and swap at the end, so a failed copy cannot break a working app.
STAGED="$DIR/.Yaad-new.$$"
rm -rf "$STAGED"
ditto "$MOUNT/Yaad.app" "$STAGED"
codesign --verify --deep --strict "$STAGED" || stop "The copied app is damaged, so nothing was changed."

# Ask a running Yaad to quit. Its window process has no arguments; helpers and memory servers do.
if pkill -TERM -f "^$APP/Contents/MacOS/Yaad\$" 2>/dev/null; then sleep 2; fi
if [ -d "$APP" ]; then mv "$APP" "$TMP/old.app"; fi
if ! mv "$STAGED" "$APP"; then
  if [ -d "$TMP/old.app" ]; then mv "$TMP/old.app" "$APP"; fi
  stop "Yaad could not be put into $DIR."
fi
STAGED=""

say "Installed in $APP"
if open "$APP"; then
  say "Yaad is opening. If macOS says it cannot check the app: System Settings, Privacy & Security, scroll down, Open Anyway."
else
  say "Open it from $DIR."
fi
