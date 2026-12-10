# Lull (`sleep.pro.et`) — v3

Sleep cycle planner, countdown timer, wind-down soundscape & breathing guide, and native Android alarm app (`com.lull.sleep`).

## Features

- **Sleep Planner (`/`)**: Plan wake-up times, bedtimes, and naps around sleep cycles (`~90 min` cycles and configurable fall-asleep buffer), with mood-aware tips and recurring/one-off alarms.
- **Timer (`/timer`)**: Countdown timer with nap and full-cycle presets (`10m`, `20m`, `26m`, `60m`, and custom cycle duration).
- **Wind down (`/unwind`)**: Ambient soundscapes and a `4-7-8` breathing guide.
- **Native Android App (`android/`)**: WebView shell (`https://lull.local`) backed by native Android exact alarms (`AlarmManager`), foreground ringing service (`AlarmService`), lock-screen alarm UI (`AlarmActivity`), snooze/dismiss bridge (`LullNative`), and boot rescheduling (`BootReceiver`).

## Development

```bash
npm install
npm run dev       # http://localhost:3492
npm run build     # static export into out/
npm run typecheck
```

## Building the Android APK

Requires Android SDK Platform 35 (`android-35`) and Build Tools `35.0.0` (`ANDROID_HOME` or `~/.local/share/android-sdk`):

```bash
npm run android:build
```

Outputs a signed APK to `dist/Lull.apk`. Signing keys are generated locally in `android/local-signing/` and excluded from Git.
