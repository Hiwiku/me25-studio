#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=${ANDROID_HOME:?Use Android SDK 35}
tools="$sdk/build-tools/35.0.0"
jar="$sdk/platforms/android-35/android.jar"
mkdir -p dist build
tmp=$(mktemp -d "$PWD/build/android.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{classes,assets,dex}
python3 -c 'from app.protocol import schema; import json;print(json.dumps(schema()))' >"$tmp/assets/schema.json"
cp LICENSE "$tmp/assets/LICENSE.txt"
"$tools/aapt2" link -I "$jar" --manifest android/AndroidManifest.xml -A "$tmp/assets" -o "$tmp/base.apk"
javac --release 8 -encoding UTF-8 -cp "$jar" -d "$tmp/classes" android/*.java
"$tools/d8" --min-api 26 --lib "$jar" --output "$tmp/dex" "$tmp"/classes/io/github/hiwiku/me25/*.class
python3 -c 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1],"a"); z.write(sys.argv[2],"classes.dex"); z.close()' "$tmp/base.apk" "$tmp/dex/classes.dex"
"$tools/zipalign" -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
key="${HOME}/.android/me25-debug.jks"
if [[ ! -e "$key" ]]; then
    mkdir -p "$HOME/.android"
    umask 077
    keytool -genkeypair -keystore "$key" -storepass android -keypass android -alias debug -dname "CN=ME25 Debug" -keyalg RSA -validity 3650
fi
"$tools/apksigner" sign --ks "$key" --ks-pass pass:android --out dist/me25-debug.apk "$tmp/aligned.apk"
"$tools/apksigner" verify --verbose dist/me25-debug.apk
