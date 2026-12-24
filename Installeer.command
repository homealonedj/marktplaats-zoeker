#!/bin/bash
# Zet Marktplaats Zoeker op je Mac (Apple Silicon + Intel) en start hem.
set -euo pipefail
cd "$(dirname "$0")"
V=45.8.2
NAAM="Marktplaats Zoeker"
fout() { echo; echo "Niet gelukt: $1"; exit 1; }
[ "$(sw_vers -productVersion | cut -d. -f1)" -ge 13 ] || fout "je hebt macOS 13 of nieuwer nodig."
if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ]; then
  A=arm64; SOM=4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e
else
  A=x64; SOM=5f24b6b10fdc4c40ca1ff4927cc4f7f29a3743f63230a4970d10c282f5b8ab2f
fi
W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
echo "1/3 Onderdelen downloaden (ongeveer 120 MB)..."
curl -fL --retry 3 --progress-bar -o "$W/e.zip" "https://github.com/electron/electron/releases/download/v$V/electron-v$V-darwin-$A.zip" || fout "downloaden lukte niet. Controleer je internet en probeer opnieuw."
echo "$SOM  $W/e.zip" | shasum -a 256 -c - >/dev/null || fout "de download is beschadigd. Probeer opnieuw."
echo "2/3 App maken..."
unzip -q "$W/e.zip" -d "$W/e"
APP="$W/$NAAM.app"; mv "$W/e/Electron.app" "$APP"
R="$APP/Contents/Resources"; P="$APP/Contents/Info.plist"
rm -f "$R/default_app.asar"; cp -R app "$R/app"; cp icoon.icns "$R/electron.icns"
plutil -replace CFBundleName -string "$NAAM" "$P"
plutil -replace CFBundleDisplayName -string "$NAAM" "$P"
plutil -replace CFBundleIdentifier -string "nl.homealone.zoeker" "$P"
plutil -replace CFBundleShortVersionString -string "1.2.1" "$P"
plutil -remove ElectronAsarIntegrity "$P" 2>/dev/null || true
xattr -cr "$APP"
codesign --force --deep --sign - "$APP" 2>/dev/null || fout "ondertekenen lukte niet."
echo "3/3 Installeren..."
DOEL=/Applications; [ -w "$DOEL" ] || { DOEL="$HOME/Applications"; mkdir -p "$DOEL"; }
if pgrep -f "$NAAM.app/Contents/MacOS/Electron" >/dev/null; then osascript -e 'tell application id "nl.homealone.zoeker" to quit' >/dev/null 2>&1 || true; sleep 2; fi
rm -rf "$DOEL/$NAAM.app"; mv "$APP" "$DOEL/"
open "$DOEL/$NAAM.app"
echo "Klaar. $NAAM staat in $DOEL en is gestart. Je mag dit venster sluiten."
