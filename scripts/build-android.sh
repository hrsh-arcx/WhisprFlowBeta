#!/usr/bin/env bash
set -euo pipefail
resume_mode="${1:-}"
install_locked() {
  local expected_lock
  expected_lock=$(sha256sum package-lock.json)
  if [ "$resume_mode" = "--resume" ] && [ -f node_modules/.bolsetu-lock.sha ] && [ "$(cat node_modules/.bolsetu-lock.sha)" = "$expected_lock" ]; then
    echo "Reusing dependencies with the same lockfile."
  else
    npm ci --no-audit --no-fund
    printf '%s\n' "$expected_lock" > node_modules/.bolsetu-lock.sha
  fi
}

# Isolated Docker caches avoid changing the host's SDK/JDK installation.
mkdir -p "$ANDROID_HOME" /build/bolsetu /output
if [ ! -x "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "Downloading the official Android command-line tools..."
  curl --fail --location --retry 3 \
    https://dl.google.com/android/repository/commandlinetools-linux-15859902_latest.zip \
    --output /build/android-tools.zip
  echo "4e4c464f145a7512b57d088ac6c278c03c9eea610886b35a5e0804e74eedf583  /build/android-tools.zip" | sha256sum --check
  mkdir -p "$ANDROID_HOME/cmdline-tools/staging"
  unzip -q -o /build/android-tools.zip -d "$ANDROID_HOME/cmdline-tools/staging"
  mv "$ANDROID_HOME/cmdline-tools/staging/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
fi

# The Android SDK license is required to compile the requested Android app.
yes | sdkmanager --licenses >/build/sdk-licenses.log 2>&1 || true
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0" "ndk;27.1.12297006" "cmake;3.22.1"

cp -a /source/. /build/bolsetu/
cd /build/bolsetu
install_locked
npm run build
cd apps/mobile
install_locked
npx expo prebuild --platform android --no-install
cd android
chmod +x gradlew
./gradlew assembleRelease --no-daemon --max-workers=2 --info --console=plain \
  -Dorg.gradle.internal.http.connectionTimeout=15000 \
  -Dorg.gradle.internal.http.socketTimeout=30000 \
  -PreactNativeArchitectures="${ANDROID_ARCHITECTURES:-arm64-v8a,x86_64}" \
  '-Dorg.gradle.jvmargs=-Xmx2560m -XX:MaxMetaspaceSize=768m -Dfile.encoding=UTF-8' \
  '-Pkotlin.daemon.jvmargs=-Xmx768m'
cp app/build/outputs/apk/release/app-release.apk /output/.BolSetu.apk.tmp
mv /output/.BolSetu.apk.tmp /output/BolSetu.apk
(cd /output && sha256sum BolSetu.apk > BolSetu.apk.sha256)
echo "Built /output/BolSetu.apk — a standalone hackathon APK with bundled JavaScript."
