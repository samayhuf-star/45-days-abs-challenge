#!/usr/bin/env bash
# Simulator QA + store screenshots for one device. Usage: capture.sh "<device name>" <label> <app path>
set -uo pipefail
DEV="$1"; LABEL="$2"; APP="$3"; BUNDLE=com.momentum.abs45
OUT="$GITHUB_WORKSPACE/out/$LABEL"; mkdir -p "$OUT/maestro"
RT=$(xcrun simctl list runtimes -j | python3 -c 'import json,sys;r=[x for x in json.load(sys.stdin)["runtimes"] if x["isAvailable"] and x["platform"]=="iOS"];print(r[-1]["identifier"])')
TYPE=$(xcrun simctl list devicetypes -j | python3 -c "import json,sys;d=[x['identifier'] for x in json.load(sys.stdin)['devicetypes'] if x['name']=='$DEV'];print(d[0] if d else '')")
if [ -z "$TYPE" ]; then echo "device type $DEV missing" | tee "$OUT/ERROR.txt"; exit 0; fi
UDID=$(xcrun simctl create "abs-$LABEL" "$TYPE" "$RT") || { echo "create failed" | tee "$OUT/ERROR.txt"; exit 0; }
xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b
xcrun simctl status_bar "$UDID" override --time "9:41" --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100
xcrun simctl install "$UDID" "$APP"
echo "$DEV $UDID $RT" > "$OUT/device.txt"
export MAESTRO_DRIVER_STARTUP_TIMEOUT=180000
run() { # name, yaml body
  printf 'appId: %s\n---\n%s\n' "$BUNDLE" "$2" > "$OUT/maestro/$1.yaml"
  ( cd "$OUT" && timeout 300 maestro --device "$UDID" test --test-output-dir "$OUT/maestro/$1-out" "maestro/$1.yaml" ) > "$OUT/maestro/$1.log" 2>&1
  echo "$1 exit=$?" | tee -a "$OUT/results.txt"
  find "$OUT" "$HOME/.maestro/tests" -name '*.png' -newer "$OUT/device.txt" -exec cp -n {} "$OUT/" \; 2>/dev/null || true
}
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
- scrollUntilVisible:
    element:
      id: "progress-section"
    direction: DOWN
- takeScreenshot: 06-progress
- scrollUntilVisible:
    element:
      id: "nutrition-section"
    direction: DOWN
    optional: true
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
- scrollUntilVisible:
    element:
      text: "✕"
    direction: UP
- tapOn:
    text: "✕"
- assertVisible:
    id: "home-screen"
- takeScreenshot: 11-after-close'
run 05-locked-day '- launchApp
- extendedWaitUntil:
    visible:
      id: "home-screen"
    timeout: 30000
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
    text: "✕"
- takeScreenshot: 13-locked-day-closed'
run 06-terms '- launchApp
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
for i in 1 2 3; do xcrun simctl terminate "$UDID" $BUNDLE >/dev/null 2>&1; xcrun simctl launch "$UDID" $BUNDLE >> "$OUT/relaunch.txt" 2>&1; sleep 6; xcrun simctl spawn "$UDID" launchctl list 2>/dev/null | grep -q "$BUNDLE" && echo "relaunch $i alive" >> "$OUT/relaunch.txt" || echo "relaunch $i NOT RUNNING" >> "$OUT/relaunch.txt"; done
xcrun simctl io "$UDID" screenshot "$OUT/18-relaunch.png"
find "$OUT" -name '*.png' | sort > "$OUT/files.txt"
ls "$HOME/Library/Logs/DiagnosticReports" 2>/dev/null | grep -i abs > "$OUT/crashes.txt" || true
exit 0
