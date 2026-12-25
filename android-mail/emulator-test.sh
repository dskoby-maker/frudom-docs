#!/bin/bash
# Проверка «Почты ФД» на эмуляторе: вход сайтом, уведомления, журнал ошибок.
set -x
BT=$(ls -d $ANDROID_HOME/build-tools/* | sort -V | tail -1)
keytool -genkeypair -keystore t.jks -storepass test123 -keypass test123 -alias t -keyalg RSA -keysize 2048 -validity 30 -dname "CN=test" >/dev/null 2>&1
$BT/apksigner sign --ks t.jks --ks-pass pass:test123 --out test.apk android-mail/app/build/outputs/apk/release/app-release-unsigned.apk
adb install -r test.apk
adb logcat -c
adb shell pm grant ru.frudom.mail android.permission.POST_NOTIFICATIONS || true
adb shell am start -W -n ru.frudom.mail/.MainActivity; sleep 25          # вход сайтом
adb shell pidof ru.frudom.mail >/dev/null || { adb shell am start -W -n ru.frudom.mail/.MainActivity; sleep 25; }
adb exec-out screencap -p > shot1.png
adb shell am start -W -n ru.frudom.mail/.MainActivity --es how new; sleep 3      # ярлык «Написать» до входа — не должно падать
adb shell input keyevent 4; sleep 2
adb shell am start -W -n ru.frudom.mail/.MainActivity; sleep 8          # после «Назад» приложение открывается снова
adb exec-out screencap -p > shot2.png
adb shell am start -W -n ru.frudom.mail/.MailSettingsActivity --ez ndemo true; sleep 4
adb shell cmd statusbar expand-notifications; sleep 3
adb exec-out screencap -p > shot5.png
adb shell cmd statusbar collapse; sleep 1
adb shell pidof ru.frudom.mail > pid.txt || echo "НЕ ЗАПУЩЕНО" > pid.txt
adb shell dumpsys package ru.frudom.mail | grep -E "versionName|versionCode" >> pid.txt
adb logcat -d > logcat.txt
grep -E "FATAL|AndroidRuntime: (FATAL|java|Caused|\s+at ru\.frudom)|chromium.*Uncaught" logcat.txt | head -60 > errors.txt; [ -s errors.txt ] || echo "ошибок нет" > errors.txt
true
