#!/usr/bin/env bash
# 編譯並簽署 APK。需要 Ubuntu 套件：
#   apt install aapt apksigner zipalign dalvik-exchange openjdk-21-jdk
# 還需要 Android 14 SDK 的 android.jar：用 ANDROID_JAR 指定，或裝好 Android SDK 並設定 ANDROID_HOME。
# 簽章金鑰放在專案外面（預設 ../signing），不要放進公開的 repo。
set -euo pipefail
cd "$(dirname "$0")"
KEY=${SIGNING_DIR:-../signing}
JAR=${ANDROID_JAR:-${ANDROID_HOME:-/opt/android-sdk}/platforms/android-34/android.jar}
[ -f "$JAR" ] || { echo "找不到 Android 14 的 android.jar：$JAR（用 ANDROID_JAR 指定）"; exit 1; }
VER=$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' AndroidManifest.xml)
grep -q "VERSION='$VER'" assets/core.js || { echo "版本號不一致：AndroidManifest.xml 是 $VER"; exit 1; }

rm -rf build && mkdir -p build/classes
if ! javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -cp libs/sherpa-onnx-asr.jar -d build/classes $(find src -name '*.java') > build/javac.log 2>&1; then
  cat build/javac.log
  echo "Java 編譯失敗"
  exit 1
fi
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/classes libs/sherpa-onnx-asr.jar
aapt package -f -M AndroidManifest.xml -S res -A assets -I "$JAR" -F build/raw.apk
cp -r lib build/lib
(cd build && aapt add raw.apk classes.dex lib/arm64-v8a/*.so >/dev/null)
zipalign -f 4 build/raw.apk build/aligned.apk
APK="build/LiveTranslate-chi828-v$VER.apk"
apksigner sign --ks "$KEY/livetranslate.jks" --ks-pass "file:$KEY/password.txt" --min-sdk-version 26 --out "$APK" build/aligned.apk
apksigner verify --min-sdk-version 26 "$APK"
echo "完成：$APK"
