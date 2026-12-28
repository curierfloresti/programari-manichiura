#!/usr/bin/env bash
# Build the Android APK without Gradle.
# Needs: JDK 17 (JAVA_HOME), Android build-tools 34 and platform 34 (ANDROID_BT, ANDROID_JAR).
#   ANDROID_BT=/path/to/build-tools/android-14
#   ANDROID_JAR=/path/to/platforms/android-34/android.jar
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="$HERE/build"
BT="${ANDROID_BT:?set ANDROID_BT to the Android build-tools folder}"
JAR="${ANDROID_JAR:?set ANDROID_JAR to android.jar}"
JAVA_BIN="${JAVA_HOME:+$JAVA_HOME/bin/}"
export PATH="$JAVA_BIN:$PATH"

rm -rf "$OUT"
mkdir -p "$OUT/classes" "$OUT/dex" "$OUT/gen"

# 1. assets: the web app
rm -rf "$HERE/assets"
mkdir -p "$HERE/assets"
cp -r "$ROOT/public/." "$HERE/assets/"

# 2. launcher icon
mkdir -p "$HERE/res/mipmap-xxxhdpi"
cp "$ROOT/public/icons/icon-192.png" "$HERE/res/mipmap-xxxhdpi/ic_launcher.png"

# 3. compile and link resources
"$BT/aapt2" compile --dir "$HERE/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/app-unsigned.apk" -I "$JAR" \
  --manifest "$HERE/AndroidManifest.xml" \
  "$OUT/res.zip" -A "$HERE/assets" \
  --java "$OUT/gen" --min-sdk-version 26 --target-sdk-version 34

# 4. compile Java
javac -source 8 -target 8 -encoding UTF-8 -classpath "$JAR" -d "$OUT/classes" \
  "$HERE"/java/ro/manichiura/programari/*.java

# 5. dex
"$BT/d8" --lib "$JAR" --min-api 26 --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')

# 6. put classes.dex into the apk
(cd "$OUT/dex" && zip -q -j "$OUT/app-unsigned.apk" classes.dex)

# 7. align and sign with a local debug key
if [ ! -f "$HERE/debug.keystore" ]; then
  keytool -genkeypair -keystore "$HERE/debug.keystore" -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Programari Manichiura, O=Local, C=RO"
fi
"$BT/zipalign" -f -p 4 "$OUT/app-unsigned.apk" "$OUT/app-aligned.apk"
"$BT/apksigner" sign --ks "$HERE/debug.keystore" --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias androiddebugkey --out "$OUT/programari-manichiura.apk" "$OUT/app-aligned.apk"
"$BT/apksigner" verify --verbose "$OUT/programari-manichiura.apk"
echo "APK: $OUT/programari-manichiura.apk"
