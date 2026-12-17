#!/usr/bin/env bash
set -euo pipefail
[[ "$RUNNER_ENVIRONMENT" == github-hosted && "$RUNNER_OS" == Linux ]]
binary=$(node -p "require('./package.json').name")
id=$(node -p "require('./app.config.json').id")
[[ "$binary" =~ ^[a-z0-9-]+$ && "$id" =~ ^[a-zA-Z0-9.-]+$ ]]
shopt -s globstar nullglob
deb=(out/make/**/*.deb)
rpm=(out/make/**/*.rpm)
bundle=(out/make/**/*.flatpak)
[[ ${#deb[@]} == 1 && ${#rpm[@]} == 1 && ${#bundle[@]} == 1 ]]

# Use each package manager's database to check both ownership and removal.
name=$(dpkg-deb -f "${deb[0]}" Package)
[[ "$name" == "$binary" && ! -e "/usr/bin/$binary" ]]
sudo apt-get install -y --no-install-recommends "./${deb[0]}"
test -x "/usr/bin/$binary"
test ! -w "/usr/bin/$binary"
dpkg-query -L "$name" | grep -E '/share/applications/.*\.desktop$'
dpkg-query -W "$name"
sudo apt-get purge -y "$name"
[[ ! -e "/usr/bin/$binary" && ! -L "/usr/bin/$binary" ]]
echo "DEB installed, checked and removed"

flatpak install --user --noninteractive --bundle "${bundle[0]}"
flatpak info --user "$id"
exports="${XDG_DATA_HOME:-$HOME/.local/share}/flatpak/exports/share"
desktop="$exports/applications/$id.desktop"
icon="$exports/icons/hicolor/512x512/apps/$id.png"
product=$(node -p "require('./package.json').productName")
grep -E '^(Name|Icon|MimeType)=' "$desktop"
grep -Fxq "Name=$product" "$desktop"
grep -Fxq "Icon=$id" "$desktop"
scheme=$(node -p "const c = require('./app.config.json'); c.features.deepLinks ? c.scheme : ''")
if [[ -n "$scheme" ]]; then grep -Fq "x-scheme-handler/$scheme;" "$desktop"; fi
cmp assets/generated/icon.png "$icon"
echo "Flatpak launcher references the exported 512px app icon and its bytes match the artwork"
permissions=$(flatpak info --user --show-permissions "$id")
printf '%s\n' "$permissions"
grep -q '^shared=.*ipc' <<< "$permissions"
grep -q '^sockets=.*wayland' <<< "$permissions"
if grep -Eq '^shared=.*network|^filesystems=.+|^sockets=.*(session-bus|system-bus)' <<< "$permissions"; then
  echo "Unexpected broad Flatpak permissions" >&2
  exit 1
fi
flatpak uninstall --user --noninteractive "$id"
if flatpak info --user "$id" >/dev/null 2>&1; then exit 1; fi
[[ ! -e "$icon" && ! -L "$icon" && ! -e "$desktop" && ! -L "$desktop" ]]
echo "Flatpak installed, checked and removed"

# Pull the same Fedora 43 image from either Fedora registry. Keep registry
# failures separate from package failures and run the installation only once.
digest=sha256:540a478fc25d266a6c63f13050b6dfd6232e9937c8af9025e7eb3c4e6e7d8a51
image="quay.io/fedora/fedora@$digest"
if ! docker pull "$image"; then
  image="registry.fedoraproject.org/fedora@$digest"
  docker pull "$image"
fi
docker run --rm --mount "type=bind,src=$PWD/${rpm[0]},dst=/tmp/test.rpm,readonly" \
  "$image" bash -euo pipefail -c '
    name=$(rpm -qp --queryformat "%{NAME}" /tmp/test.rpm)
    [[ "$name" == "$1" ]]
    dnf install -y --setopt=install_weak_deps=False /tmp/test.rpm
    test -x "/usr/bin/$1"
    [[ $(stat -Lc "%U" "/usr/bin/$1") == root ]]
    [[ -z $(find -L "/usr/bin/$1" -perm /022 -print) ]]
    rpm -ql "$name" | grep -E "/share/applications/.*\.desktop$"
    rpm -e "$name"
    [[ ! -e "/usr/bin/$1" && ! -L "/usr/bin/$1" ]]
  ' bash "$binary"
echo "RPM installed, checked and removed"
