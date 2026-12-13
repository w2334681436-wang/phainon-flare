#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
BT="${BUILD_TOOLS:-${ANDROID_HOME:-}/build-tools/35.0.0}"
JAR="${ANDROID_JAR:-${ANDROID_HOME:-}/platforms/android-35/android.jar}"
JAVAC="${JAVAC:-javac}"
export LD_LIBRARY_PATH="$BT/lib64:${LD_LIBRARY_PATH:-}"
out="out"
mkdir -p "$out"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/assets" "$work/java" "$work/bin"
node build.mjs
cp Flare.html "$work/assets/index.html"
"$BT/aapt2" compile --dir app/res -o "$work/res.zip"
"$BT/aapt2" link --manifest app/AndroidManifest.xml -I "$JAR" -A "$work/assets" -o "$work/game.apk" "$work/res.zip"
"$JAVAC" -encoding UTF-8 -target 8 -source 8 -classpath "$JAR" -d "$work/java" app/java/cn/phainon/flare/*.java
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$work/bin" "$work/java/cn/phainon/flare/"*.class
(cd "$work/bin"; zip -q -0 -X "$work/game.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$work/game.apk" "$out/Flare-aligned-unsigned.apk"
echo 'Built out/Flare-aligned-unsigned.apk'
