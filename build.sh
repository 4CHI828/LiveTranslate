#!/usr/bin/env bash
# 編譯並簽署 APK。需要 Ubuntu 套件：
#   apt install aapt apksigner zipalign dalvik-exchange openjdk-21-jdk
# 還需要 Android 14 SDK 的 android.jar：用 ANDROID_JAR 指定，或裝好 Android SDK 並設定 ANDROID_HOME。
# 簽章金鑰放在專案外面（預設 ../signing），不要放進公開的 repo。
# 用法：./build.sh        兩個版本都做
#       ./build.sh full   完整版：含離線語音辨識引擎
#       ./build.sh lite   精簡版：不含。同一個 App（同套件名、同簽章），可以互相覆蓋安裝
set -euo pipefail
cd "$(dirname "$0")"
KEY=${SIGNING_DIR:-../signing}
JAR=${ANDROID_JAR:-${ANDROID_HOME:-/opt/android-sdk}/platforms/android-34/android.jar}
[ -f "$JAR" ] || { echo "找不到 Android 14 的 android.jar：$JAR（用 ANDROID_JAR 指定）"; exit 1; }
VER=$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' AndroidManifest.xml)
grep -q "VERSION='$VER'" assets/core.js || { echo "版本號不一致：AndroidManifest.xml 是 $VER"; exit 1; }

make() { # $1 是 full 或 lite，$2 是檔名
  local ED=$1 APK="build/$2-v$VER.apk" W="build/$1" SPEECH=()
  [ "$ED" = full ] && SPEECH=(libs/sherpa-onnx-asr.jar)
  rm -rf "$W" && mkdir -p "$W/classes"
  mkdir -p "$W/gen" && aapt package -f -m -J "$W/gen" -M AndroidManifest.xml -S res -I "$JAR"
  # 精簡版編譯時沒有引擎的 jar：有別的檔案不小心用到，這裡就會失敗
  if ! javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -cp "${SPEECH[0]:-/nonexistent}" -d "$W/classes" $(find src "$ED" "$W/gen" -name '*.java') > "$W/javac.log" 2>&1; then
    cat "$W/javac.log"
    echo "Java 編譯失敗（$ED）"
    exit 1
  fi
  dalvik-exchange --dex --min-sdk-version=26 --output="$W/classes.dex" "$W/classes" "${SPEECH[@]}"
  cp -r assets "$W/assets"
  local LIBS=()
  if [ "$ED" = full ]; then cp -r lib "$W/lib"; LIBS=(lib/arm64-v8a/*.so); else rm -r "$W/assets/vad"; fi
  aapt package -f -M AndroidManifest.xml -S res -A "$W/assets" -I "$JAR" -F "$W/raw.apk"
  (cd "$W" && aapt add raw.apk classes.dex "${LIBS[@]}" >/dev/null)
  zipalign -f 4 "$W/raw.apk" "$W/aligned.apk"
  apksigner sign --ks "$KEY/livetranslate.jks" --ks-pass "file:$KEY/password.txt" --min-sdk-version 26 --out "$APK" "$W/aligned.apk"
  apksigner verify --min-sdk-version 26 "$APK"
  echo "完成：$APK"
}

mkdir -p build && rm -f build/*.apk build/*.idsig
# 舊版 App 更新時拿清單裡第一個 .apk，所以精簡版的檔名要排在完整版後面
if [ "${1:-full}" = full ]; then make full LiveTranslate-chi828; fi
if [ "${1:-lite}" = lite ]; then make lite LiveTranslate-lite-chi828; fi
