#!/usr/bin/env bash
set -euo pipefail

# Use the hosted runner's temporary space for the test package and its profile.
export TMPDIR="$RUNNER_TEMP"
export XDG_SESSION_TYPE=x11

# Ubuntu 24.04 can restrict the user namespaces used by Chromium's sandbox.
# Scope the permission to this job's two Electron binaries and unload it on exit.
restriction=/proc/sys/kernel/apparmor_restrict_unprivileged_userns
if [[ -r "$restriction" && $(<"$restriction") == 1 ]]; then
  [[ "$RUNNER_ENVIRONMENT" == github-hosted ]]
  binary=$(node -p "require('./package.json').name")
  [[ "$binary" =~ ^[a-z0-9-]+$ ]]
  rules=$(mktemp "$RUNNER_TEMP/forge-ui.XXXXXX")
  cat > "$rules" <<EOF
abi <abi/4.0>,
profile forge-ui-dev "$GITHUB_WORKSPACE/node_modules/electron/dist/electron" flags=(unconfined) {
  userns,
}
profile forge-ui-package "$TMPDIR/forge-desktop-??????/*-linux-*/$binary" flags=(unconfined) {
  userns,
}
EOF
  sudo apparmor_parser -a "$rules"
  trap 'sudo apparmor_parser -R "$rules"' EXIT
fi

xvfb-run -a -s '-screen 0 1440x1000x24 -nolisten tcp' dbus-run-session -- bash -euo pipefail -c '
  openbox --sm-disable &
  wm=$!
  dunst &
  notifications=$!
  trap "kill $wm $notifications 2>/dev/null || true" EXIT
  npm run test:dev
  npm run test:desktop
'
