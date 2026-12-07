#!/usr/bin/env bash
# Simulator QA + store screenshots for one device. Usage: capture.sh "<device name>" <label> <app path>
# macOS runners do not ship GNU timeout(1). Do not call `timeout`.
set -uo pipefail
DEV="$1"; LABEL="$2"; APP="$3"; BUNDLE=com.momentum.abs45
export PATH="${HOME}/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:${PATH}"
OUT="${GITHUB_WORKSPACE:-.}/out/$LABEL"; mkdir -p "$OUT/maestro"
FAILED=0

if ! command -v maestro >/dev/null 2>&1; then
  echo "maestro not found on PATH=$PATH" | tee "$OUT/ERROR.txt"
  exit 1
fi
command -v maestro | tee "$OUT/maestro-path.txt"
maestro --version >> "$OUT/maestro-path.txt" 2>&1 || true

RT=$(xcrun simctl list runtimes -j | python3 -c 'import json,sys;r=[x for x in json.load(sys.stdin)["runtimes"] if x["isAvailable"] and x["platform"]=="iOS"];print(r[-1]["identifier"])')
TYPE=$(xcrun simctl list devicetypes -j | python3 -c "import json,sys;d=[x['identifier'] for x in json.load(sys.stdin)['devicetypes'] if x['name']=='$DEV'];print(d[0] if d else '')")
if [ -z "$TYPE" ]; then echo "device type $DEV missing" | tee "$OUT/ERROR.txt"; exit 1; fi
UDID=$(xcrun simctl create "abs-$LABEL" "$TYPE" "$RT") || { echo "create failed" | tee "$OUT/ERROR.txt"; exit 1; }
xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b
xcrun simctl status_bar "$UDID" override --time "9:41" --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100
xcrun simctl install "$UDID" "$APP"
echo "$DEV $UDID $RT" > "$OUT/device.txt"
export MAESTRO_DRIVER_STARTUP_TIMEOUT=180000
export MAESTRO_CLI_NO_ANALYTICS=1

# Portable time cap (python), because GNU timeout is not on macOS runners.
with_timeout() {
  local secs="$1"; shift
  python3 - "$secs" "$@" <<'PY'
import sys, subprocess
secs = int(sys.argv[1])
cmd = sys.argv[2:]
p = subprocess.Popen(cmd)
try:
    rc = p.wait(timeout=secs)
except subprocess.TimeoutExpired:
    p.terminate()
    try:
        p.wait(timeout=5)
    except subprocess.TimeoutExpired:
        p.kill()
        p.wait()
    sys.exit(124)
sys.exit(rc if rc is not None else 124)
PY
}

collect_shots() {
  find "$OUT" "$OUT/maestro" "$HOME/.maestro" -type f -name '*.png' 2>/dev/null \
    | while IFS= read -r f; do
        bn=$(basename "$f")
        if [ ! -f "$OUT/$bn" ]; then cp "$f" "$OUT/$bn" || true; fi
      done
}

run() { # name, yaml body
  printf 'appId: %s\n---\n%s\n' "$BUNDLE" "$2" > "$OUT/maestro/$1.yaml"
  set +e
  ( cd "$OUT" && with_timeout 300 maestro --device "$UDID" test --test-output-dir "$OUT/maestro/$1-out" "maestro/$1.yaml" ) > "$OUT/maestro/$1.log" 2>&1
  local rc=$?
  set -e
  echo "$1 exit=$rc" | tee -a "$OUT/results.txt"
  if [ "$rc" -ne 0 ]; then FAILED=1; fi
  collect_shots
}

set +e
run 01-fresh-launch '- launchApp:
    clearState: true
- extendedWaitUntil:
    visible:
      id: "home-screen"
    timeout: 60000
- waitForAnimationToEnd
- takeScreenshot: 01-home'
run 02-workout '- launchApp
- extendedWaitUntil:
    visible:
      id: "home-screen"
    timeout: 30000
- scrollUntilVisible:
    element:
      id: "workout-card"
    direction: DOWN
    visibilityPercentage: 10
- takeScreenshot: 02-workout
- scrollUntilVisible:
    element:
      id: "start-rest"
    direction: DOWN
- tapOn:
    id: "start-rest"
- takeScreenshot: 03-rest-timer
- scrollUntilVisible:
    element:
      id: "form-button-0"
    direction: UP
- tapOn:
    id: "form-button-0"
- waitForAnimationToEnd
- takeScreenshot: 04-form
- tapOn:
    id: "form-media-close"
    optional: true'
run 03-progress '- launchApp
- extendedWaitUntil:
    visible:
      id: "home-screen"
    timeout: 30000
- scrollUntilVisible:
    element:
      id: "mark-complete"
    direction: DOWN
- tapOn:
    id: "mark-complete"
- takeScreenshot: 05-complete-alert
- tapOn: "OK"
- waitForAnimationToEnd
- scrollUntilVisible:
    element:
      id: "progress-section"
    direction: UP
    visibilityPercentage: 10
- takeScreenshot: 06-progress
- scrollUntilVisible:
    element:
      id: "nutrition-section"
    direction: DOWN
    visibilityPercentage: 10
- takeScreenshot: 07-nutrition'
run 04-paywall '- launchApp
- extendedWaitUntil:
    visible:
      id: "home-screen"
    timeout: 30000
- scrollUntilVisible:
    element:
      id: "unlock-pro"
    direction: UP
- tapOn:
    id: "unlock-pro"
- extendedWaitUntil:
    visible:
      id: "paywall-screen"
    timeout: 15000
- waitForAnimationToEnd
- takeScreenshot: 08-paywall-top
- scrollUntilVisible:
    element:
      id: "paywall-restore"
    direction: DOWN
- takeScreenshot: 09-paywall-legal
- tapOn:
    id: "paywall-restore"
- waitForAnimationToEnd
- takeScreenshot: 10-restore-result
- tapOn:
    text: "Cancel"
    optional: true
- waitForAnimationToEnd
- tapOn:
    id: "paywall-close"
- assertVisible:
    id: "home-screen"
- takeScreenshot: 11-after-close'
run 05-locked-day '- launchApp
- extendedWaitUntil:
    visible:
      id: "home-screen"
    timeout: 30000
- tapOn:
    text: "Cancel"
    optional: true
- scrollUntilVisible:
    element:
      id: "calendar-day-8"
    direction: DOWN
- tapOn:
    id: "calendar-day-8"
- extendedWaitUntil:
    visible:
      id: "paywall-screen"
    timeout: 15000
- takeScreenshot: 12-locked-day-paywall
- tapOn:
    id: "paywall-close"
- assertVisible:
    id: "home-screen"
- takeScreenshot: 13-locked-day-closed'
run 06-terms '- launchApp
- extendedWaitUntil:
    visible:
      id: "home-screen"
    timeout: 30000
- tapOn:
    text: "Cancel"
    optional: true
- scrollUntilVisible:
    element:
      id: "unlock-pro"
    direction: UP
- tapOn:
    id: "unlock-pro"
- scrollUntilVisible:
    element:
      id: "paywall-terms"
    direction: DOWN
- tapOn:
    id: "paywall-terms"
- extendedWaitUntil:
    notVisible:
      id: "paywall-screen"
    timeout: 15000
- waitForAnimationToEnd
- takeScreenshot: 14-terms-safari'
run 07-privacy '- launchApp
- extendedWaitUntil:
    visible:
      id: "home-screen"
    timeout: 30000
- tapOn:
    text: "Cancel"
    optional: true
- scrollUntilVisible:
    element:
      id: "unlock-pro"
    direction: UP
- tapOn:
    id: "unlock-pro"
- scrollUntilVisible:
    element:
      id: "paywall-privacy"
    direction: DOWN
- tapOn:
    id: "paywall-privacy"
- extendedWaitUntil:
    notVisible:
      id: "paywall-screen"
    timeout: 15000
- waitForAnimationToEnd
- takeScreenshot: 15-privacy-safari'
run 08-reset '- launchApp
- extendedWaitUntil:
    visible:
      id: "home-screen"
    timeout: 30000
- tapOn:
    text: "Cancel"
    optional: true
- scrollUntilVisible:
    element:
      id: "reset-progress"
    direction: DOWN
- tapOn:
    id: "reset-progress"
- takeScreenshot: 16-reset-confirm
- tapOn: "Cancel"
- tapOn:
    id: "reset-progress"
- tapOn: "Reset"
- waitForAnimationToEnd
- scrollUntilVisible:
    element:
      id: "progress-section"
    direction: UP
- takeScreenshot: 17-after-reset'
# cold relaunch x3 crash check
for i in 1 2 3; do
  xcrun simctl terminate "$UDID" $BUNDLE >/dev/null 2>&1 || true
  LAUNCH_OUT=$(xcrun simctl launch "$UDID" $BUNDLE 2>&1)
  echo "$LAUNCH_OUT" >> "$OUT/relaunch.txt"
  sleep 6
  PID=$(printf '%s\n' "$LAUNCH_OUT" | awk -F': ' '{print $NF}' | tr -d '[:space:]')
  if [ -n "$PID" ] && xcrun simctl spawn "$UDID" launchctl procinfo "$PID" >/dev/null 2>&1; then
    echo "relaunch $i alive pid=$PID" >> "$OUT/relaunch.txt"
  elif xcrun simctl spawn "$UDID" launchctl list 2>/dev/null | grep -q "$BUNDLE"; then
    echo "relaunch $i alive" >> "$OUT/relaunch.txt"
  else
    echo "relaunch $i NOT RUNNING launch=$LAUNCH_OUT" >> "$OUT/relaunch.txt"
    FAILED=1
  fi
done
xcrun simctl io "$UDID" screenshot "$OUT/18-relaunch.png"
collect_shots
find "$OUT" -name '*.png' | sort > "$OUT/files.txt"
ls "$HOME/Library/Logs/DiagnosticReports" 2>/dev/null | grep -i abs > "$OUT/crashes.txt" || true
if [ -s "$OUT/crashes.txt" ]; then echo "crash reports present" | tee -a "$OUT/results.txt"; FAILED=1; fi

REQUIRED="01-home.png 02-workout.png 03-rest-timer.png 04-form.png 05-complete-alert.png 06-progress.png 07-nutrition.png 08-paywall-top.png 09-paywall-legal.png 10-restore-result.png 11-after-close.png 12-locked-day-paywall.png 13-locked-day-closed.png 14-terms-safari.png 15-privacy-safari.png 16-reset-confirm.png 17-after-reset.png 18-relaunch.png"
for f in $REQUIRED; do
  if [ ! -f "$OUT/$f" ]; then
    echo "MISSING required screenshot $f" | tee -a "$OUT/results.txt"
    FAILED=1
  fi
done

echo "device=$LABEL failed=$FAILED" | tee -a "$OUT/results.txt"
exit "$FAILED"
