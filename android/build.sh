#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
ROOT_DIR="$(cd .. && pwd)"

sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/.local/share/android-sdk}}"
platform="$sdk/platforms/android-35/android.jar"
bt="$sdk/build-tools/35.0.0"

if [[ ! -f "$platform" || ! -x "$bt/aapt2" ]]; then
    echo "Android SDK android-35 and build-tools 35.0.0 not found under $sdk" >&2
    exit 1
fi

if [[ "${SKIP_WEB_BUILD:-0}" != "1" ]]; then
    echo "Building Next.js static export..."
    (cd "$ROOT_DIR" && /usr/bin/node ./node_modules/next/dist/bin/next build --webpack)
fi

if [[ ! -f "$ROOT_DIR/out/index.html" ]]; then
    echo "Missing $ROOT_DIR/out/index.html" >&2
    exit 1
fi

out="$PWD/build"
mkdir -p "$out" "$ROOT_DIR/dist"
work=$(mktemp -d "$out/compile.XXXXXXXX")
trap 'rm -rf "$work"' EXIT

mkdir -p "$work/gen" "$work/classes" "$work/dex" "$work/assets/web"
cp -a "$ROOT_DIR/out/." "$work/assets/web/"
if [[ -d "$work/assets/web/_next" ]]; then
    mv "$work/assets/web/_next" "$work/assets/web/next_assets"
fi
rm -rf "$work/assets/web/_not-found" "$work/assets/web/404"

"$bt/aapt2" compile --dir res -o "$work/res.zip"
"$bt/aapt2" link -I "$platform" --manifest AndroidManifest.xml --java "$work/gen" \
    -A "$work/assets" -o "$work/resources.apk" "$work/res.zip"

mapfile -t sources < <(find src "$work/gen" -type f -name '*.java' | sort)
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options \
    -bootclasspath "$platform:$bt/core-lambda-stubs.jar" \
    -d "$work/classes" "${sources[@]}"

jar cf "$work/app.jar" -C "$work/classes" .
"$bt/d8" --release --min-api 26 --lib "$platform" --output "$work/dex" "$work/app.jar"
(cd "$work/dex" && zip -q -0 "$work/resources.apk" classes.dex)
"$bt/zipalign" -f 4 "$work/resources.apk" "$work/aligned.apk"

keys="$PWD/local-signing"
mkdir -p -m 700 "$keys"
exec 9>"$keys/build.lock"
flock 9
if [[ ! -f "$keys/lull.p12" ]]; then
    (umask 077
     openssl rand -hex 24 > "$keys/password"
     keytool -genkeypair -alias lull -keyalg RSA -keysize 3072 -validity 10000 \
         -storetype PKCS12 -keystore "$work/lull.p12" -storepass:file "$keys/password" \
         -dname "CN=Lull Sleep App"
     mv "$work/lull.p12" "$keys/lull.p12")
fi

"$bt/apksigner" sign --ks "$keys/lull.p12" --ks-pass "file:$keys/password" --ks-key-alias lull \
    --v4-signing-enabled false --out "$work/signed.apk" "$work/aligned.apk"
"$bt/apksigner" verify --verbose "$work/signed.apk"
mv "$work/signed.apk" "$ROOT_DIR/dist/Lull.apk"
echo "Built $(realpath "$ROOT_DIR/dist/Lull.apk")"
