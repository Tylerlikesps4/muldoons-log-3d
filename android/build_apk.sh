#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_DIR="$PROJECT_DIR/android"
BUILD_DIR="$ANDROID_DIR/build"
ASSETS_WWW="$BUILD_DIR/assets/www"
DIST_DIR="$PROJECT_DIR/dist"
APK_NAME="MuldoonsLog-Vol1.apk"

# Locate JDK 21 binaries (Termux openjdk-21 installs under $PREFIX/lib/jvm/java-21-openjdk/bin)
JDK_BIN="$PREFIX/lib/jvm/java-21-openjdk/bin"
JAVA="${JDK_BIN}/java"
JAVAC="${JDK_BIN}/javac"
KEYTOOL="${JDK_BIN}/keytool"
if [ ! -x "$JAVAC" ]; then
  JAVA="java"
  JAVAC="javac"
  KEYTOOL="keytool"
fi

# Locate android.jar (bundled by aapt or in android/libs)
ANDROID_JAR=""
for candidate in \
  "$PREFIX/share/aapt/android.jar" \
  "$PREFIX/share/java/android.jar" \
  "$ANDROID_DIR/libs/android.jar"; do
  if [ -f "$candidate" ]; then
    ANDROID_JAR="$candidate"
    break
  fi
done

if [ -z "$ANDROID_JAR" ]; then
  echo "Downloading Android API 34 android.jar..."
  mkdir -p "$ANDROID_DIR/libs"
  curl -fsSL "https://raw.githubusercontent.com/Sable/android-platforms/master/android-34/android.jar" -o "$ANDROID_DIR/libs/android.jar"
  ANDROID_JAR="$ANDROID_DIR/libs/android.jar"
fi
echo "Using android.jar: $ANDROID_JAR"

# Clean build directory
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/gen" "$BUILD_DIR/obj" "$BUILD_DIR/dex" "$BUILD_DIR/compiled_res" "$ASSETS_WWW" "$DIST_DIR"

# 1. Stage web game assets into assets/www/
cp "$PROJECT_DIR/index.html" "$ASSETS_WWW/"
cp "$PROJECT_DIR/style.css" "$ASSETS_WWW/"
cp "$PROJECT_DIR/manifest.json" "$ASSETS_WWW/"
cp "$PROJECT_DIR/sw.js" "$ASSETS_WWW/"
cp -r "$PROJECT_DIR/src" "$ASSETS_WWW/src"
cp -r "$PROJECT_DIR/vendor" "$ASSETS_WWW/vendor"
cp -r "$PROJECT_DIR/icons" "$ASSETS_WWW/icons"

# 2. Compile Android resources with aapt2
aapt2 compile --dir "$ANDROID_DIR/res" -o "$BUILD_DIR/compiled_res/res.zip"

# 3. Link resources + AndroidManifest + assets into base unsigned APK
aapt2 link \
  -o "$BUILD_DIR/unaligned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$ANDROID_DIR/AndroidManifest.xml" \
  --java "$BUILD_DIR/gen" \
  -A "$BUILD_DIR/assets" \
  "$BUILD_DIR/compiled_res/res.zip"

# 4. Compile Java sources
find "$ANDROID_DIR/src" "$BUILD_DIR/gen" -name "*.java" > "$BUILD_DIR/sources.txt"
"$JAVAC" \
  -source 11 -target 11 \
  -cp "$ANDROID_JAR" \
  -d "$BUILD_DIR/obj" \
  @"$BUILD_DIR/sources.txt"

# 5. Convert bytecode to Android DEX with d8
CLASS_FILES=()
while IFS= read -r -d '' f; do
  CLASS_FILES+=("$f")
done < <(find "$BUILD_DIR/obj" -name "*.class" -print0)

"$JAVA" -Xmx512m -cp "$PREFIX/share/java/d8.jar" com.android.tools.r8.D8 \
  --min-api 24 \
  --lib "$ANDROID_JAR" \
  --output "$BUILD_DIR/dex" \
  "${CLASS_FILES[@]}"

# 6. Inject classes.dex into APK with exact 4-byte zip alignment for uncompressed entries (Android 11+ compatible)
python3 - "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/dex/classes.dex" "$BUILD_DIR/aligned.apk" << 'PYEOF'
import sys, zipfile

src_apk, dex_path, dst_apk = sys.argv[1], sys.argv[2], sys.argv[3]
with zipfile.ZipFile(src_apk, 'r') as zin, zipfile.ZipFile(dst_apk, 'w') as zout:
    entries = []
    for item in zin.infolist():
        data = zin.read(item.filename)
        stored = (item.filename == 'resources.arsc' or item.compress_type == zipfile.ZIP_STORED)
        entries.append((item.filename, item.date_time, data, stored))
    with open(dex_path, 'rb') as df:
        entries.append(('classes.dex', (2026, 12, 17, 0, 0, 0), df.read(), False))

    for name, dt, data, stored in entries:
        zi = zipfile.ZipInfo(name, dt)
        zi.compress_type = zipfile.ZIP_STORED if stored else zipfile.ZIP_DEFLATED
        if stored:
            # Local file header is 30 bytes + len(filename) + len(extra)
            current_offset = zout.fp.tell()
            data_offset = current_offset + 30 + len(name.encode('utf-8'))
            pad = (4 - (data_offset % 4)) % 4
            if pad:
                zi.extra = b'\x00' * pad
        zout.writestr(zi, data)
PYEOF

# 7. Create debug signing keystore if missing
KEYSTORE="$ANDROID_DIR/muldoon-debug.jks"
if [ ! -f "$KEYSTORE" ]; then
  "$KEYTOOL" -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass muldoon1991 \
    -keypass muldoon1991 \
    -alias muldoon \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=InGen Sector 4, OU=Game Warden, O=Isla Nublar, L=Nublar, S=CR, C=CR"
fi

# 8. Sign and verify final APK
"$JAVA" -Xmx512m -jar "$PREFIX/share/java/apksigner.jar" sign \
  --ks "$KEYSTORE" \
  --ks-pass pass:muldoon1991 \
  --key-pass pass:muldoon1991 \
  --ks-key-alias muldoon \
  --out "$DIST_DIR/$APK_NAME" \
  "$BUILD_DIR/aligned.apk"

"$JAVA" -Xmx256m -jar "$PREFIX/share/java/apksigner.jar" verify --verbose "$DIST_DIR/$APK_NAME"
echo "SUCCESS: Built $DIST_DIR/$APK_NAME"
