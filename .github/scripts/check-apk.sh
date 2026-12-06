#!/usr/bin/env bash
# Installs the APK, starts it and fails if the sign-in screen does not appear.
set -euo pipefail
adb install mobile/out/smart-mess.apk
adb logcat -c
adb shell monkey -p com.smartmess.app -c android.intent.category.LAUNCHER 1
for _ in $(seq 20); do
  sleep 5
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true
  if adb shell cat /sdcard/ui.xml 2> /dev/null | grep -q "Sign in"; then
    adb exec-out screencap -p > shot.png
    echo "The sign-in screen is visible."
    exit 0
  fi
done
adb exec-out screencap -p > shot-failed.png
adb logcat -d | grep -E "AndroidRuntime|ReactNativeJS|FATAL" | tail -n 60 || true
exit 1
