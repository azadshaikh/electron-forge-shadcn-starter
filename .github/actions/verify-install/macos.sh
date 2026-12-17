#!/usr/bin/env bash
set -euo pipefail
[[ "$RUNNER_ENVIRONMENT" == github-hosted && "$RUNNER_OS" == macOS ]]
dmg=$(find out/make -name '*.dmg' -type f -print -quit)
name=$(node -p "require('./package.json').productName")
id=$(node -p "require('./app.config.json').id")
temp=$(mktemp -d "$RUNNER_TEMP/forge-dmg.XXXXXX")
hdiutil verify "$dmg"
hdiutil attach -readonly -nobrowse -mountpoint "$temp/volume" "$dmg"
trap 'hdiutil detach "$temp/volume"' EXIT
app="$temp/$name.app"
ditto "$temp/volume/$name.app" "$app"
test -x "$app/Contents/MacOS/$name"
test "$(plutil -extract CFBundleIdentifier raw "$app/Contents/Info.plist")" = "$id"
icon=$(plutil -extract CFBundleIconFile raw "$app/Contents/Info.plist")
cmp assets/generated/icon.icns "$app/Contents/Resources/$icon"
scheme=$(node -p "const c = require('./app.config.json'); c.features.deepLinks ? c.scheme : ''")
if [[ -n "$scheme" ]]; then
  test "$(plutil -extract CFBundleURLTypes.0.CFBundleURLSchemes.0 raw "$app/Contents/Info.plist")" = "$scheme"
fi
test "$(plutil -extract ElectronSquirrelPreventDowngrades raw "$app/Contents/Info.plist")" = true
# Only the disposable copy is signed here. Developer ID and notarization
# require the protected release workflow.
codesign --force --deep --sign - "$app"
codesign --verify --deep --strict --verbose=2 "$app"
echo "Mounted DMG, copied app and verified ad hoc signature"
