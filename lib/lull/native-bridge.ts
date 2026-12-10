import type { Alarm, AppSettings, NativeAlarmStatus, RingingState, ThemeMode } from "./types";

export interface LullNativeBridge {
  syncAlarms?: (alarmsJson: string) => void;
  syncTimer?: (endAtMillis: number, label: string) => void;
  syncAppSettings?: (settingsJson: string) => void;
  stopRinging?: () => void;
  snoozeAlarm?: (snoozeAtMillis: number, payloadJson: string) => void;
  setTheme?: (theme: ThemeMode) => void;
  getAlarmStatus?: () => string;
  getNativeSyncState?: () => string;
  requestNotificationPermission?: () => void;
  openExactAlarmSettings?: () => void;
}

export interface NativeSyncState {
  disabledOneShotIds: string[];
  activeRinging: RingingState | null;
  timerFiredAt: number | null;
}

declare global {
  interface Window {
    LullNative?: LullNativeBridge;
    __onNativeAlarmState?: () => void;
  }
}

export function getNativeBridge(): LullNativeBridge | null {
  if (typeof window === "undefined") return null;
  return window.LullNative ?? null;
}

export function isNativeAndroid(): boolean {
  return getNativeBridge() !== null;
}

export function syncAlarmsToNative(alarms: Alarm[]): void {
  try {
    getNativeBridge()?.syncAlarms?.(JSON.stringify(alarms));
  } catch {
    // Ignore when bridge unavailable
  }
}

export function syncTimerToNative(endAtMillis: number | null, label = "Timer finished"): void {
  try {
    getNativeBridge()?.syncTimer?.(endAtMillis ?? 0, label);
  } catch {
    // Ignore when bridge unavailable
  }
}

export function syncAppSettingsToNative(settings: AppSettings): void {
  try {
    getNativeBridge()?.syncAppSettings?.(JSON.stringify(settings));
  } catch {
    // Ignore when bridge unavailable
  }
}

export function stopNativeRinging(): void {
  try {
    getNativeBridge()?.stopRinging?.();
  } catch {
    // Ignore when bridge unavailable
  }
}

export function snoozeNativeAlarm(snoozeAtMillis: number, ringing: RingingState): void {
  try {
    getNativeBridge()?.snoozeAlarm?.(snoozeAtMillis, JSON.stringify(ringing));
  } catch {
    // Ignore when bridge unavailable
  }
}

export function syncThemeToNative(theme: ThemeMode): void {
  try {
    getNativeBridge()?.setTheme?.(theme);
  } catch {
    // Ignore when bridge unavailable
  }
}

export function getNativeAlarmStatus(): NativeAlarmStatus {
  const bridge = getNativeBridge();
  if (!bridge?.getAlarmStatus) {
    return {
      isNative: false,
      canScheduleExactAlarms: false,
      notificationsEnabled: true,
      nextScheduledAt: 0,
    };
  }
  try {
    const raw = bridge.getAlarmStatus();
    const parsed = JSON.parse(raw) as Partial<NativeAlarmStatus>;
    return {
      isNative: true,
      canScheduleExactAlarms: Boolean(parsed.canScheduleExactAlarms),
      notificationsEnabled: Boolean(parsed.notificationsEnabled),
      nextScheduledAt: Number(parsed.nextScheduledAt ?? 0),
    };
  } catch {
    return {
      isNative: true,
      canScheduleExactAlarms: true,
      notificationsEnabled: true,
      nextScheduledAt: 0,
    };
  }
}

export function consumeNativeSyncState(): NativeSyncState | null {
  const bridge = getNativeBridge();
  if (!bridge?.getNativeSyncState) return null;
  try {
    const raw = bridge.getNativeSyncState();
    const parsed = JSON.parse(raw) as Partial<NativeSyncState>;
    return {
      disabledOneShotIds: Array.isArray(parsed.disabledOneShotIds)
        ? parsed.disabledOneShotIds.filter((id): id is string => typeof id === "string")
        : [],
      activeRinging: parsed.activeRinging ?? null,
      timerFiredAt: typeof parsed.timerFiredAt === "number" ? parsed.timerFiredAt : null,
    };
  } catch {
    return null;
  }
}
