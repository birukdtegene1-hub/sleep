"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  primeAudio,
  startAmbientSound,
  startRingChime,
  stopAmbientSound,
  stopRingChime,
  triggerVibrationPattern,
} from "@/lib/lull/audio";
import {
  consumeNativeSyncState,
  getNativeAlarmStatus,
  getNativeBridge,
  isNativeAndroid,
  snoozeNativeAlarm,
  stopNativeRinging,
  syncAlarmsToNative,
  syncAppSettingsToNative,
  syncThemeToNative,
  syncTimerToNative,
} from "@/lib/lull/native-bridge";
import { alarmMatchesMinute, dateToHHMM, DEFAULT_SETTINGS } from "@/lib/lull/sleep-math";
import type {
  Alarm,
  AppSettings,
  NativeAlarmStatus,
  PlanSettings,
  RingingState,
  SoundKind,
  ThemeMode,
  ThemePreference,
  TimerState,
} from "@/lib/lull/types";

const ALARMS_KEY = "lull.alarms.v1";
const THEME_KEY = "lull.theme.v1";
const PLAN_KEY = "lull.plan.v1";
const TIMER_KEY = "lull.timer.v1";
const APP_SETTINGS_KEY = "lull.app-settings.v1";

const DEFAULT_ALARMS: Alarm[] = [
  { id: "starter", time: "07:00", label: "Wake up", days: [1, 2, 3, 4, 5], enabled: false },
];

const DEFAULT_TIMER: TimerState = {
  durationSec: 1200,
  remainingSec: 1200,
  endAt: null,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  alarmTone: "chime",
  alarmVolume: 0.85,
  gentleFadeIn: true,
  vibrationEnabled: true,
  vibrationPattern: "gentle",
  snoozeMinutes: 9,
  use24Hour: false,
};

interface ToastItem {
  id: number;
  message: string;
  kind: "success" | "error";
}

interface LullContextValue {
  hydrated: boolean;
  theme: ThemeMode;
  themePreference: ThemePreference;
  toggleTheme: () => void;
  setThemePreference: (pref: ThemePreference) => void;
  alarms: Alarm[];
  addAlarm: (alarm: Omit<Alarm, "id">) => void;
  updateAlarm: (alarm: Alarm) => void;
  removeAlarm: (id: string) => void;
  toggleAlarm: (id: string, enabled: boolean) => void;
  setOnceAlarm: (time: string, label: string) => void;
  settings: PlanSettings;
  updateSettings: (patch: Partial<PlanSettings>) => void;
  appSettings: AppSettings;
  updateAppSettings: (patch: Partial<AppSettings>) => void;
  sound: SoundKind | null;
  toggleSound: (kind: SoundKind) => boolean;
  timer: TimerState;
  setTimerDuration: (seconds: number) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  addTimerMinute: () => void;
  ringing: RingingState | null;
  stopRinging: () => void;
  snooze: () => void;
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
  nativeStatus: NativeAlarmStatus;
  refreshNativeStatus: () => void;
}

const LullContext = createContext<LullContextValue | null>(null);

function resolveTheme(pref: ThemePreference): ThemeMode {
  if (pref === "dark" || pref === "light") return pref;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function applyThemeToDocument(mode: ThemeMode): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", mode === "dark");
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", mode === "dark" ? "#202136" : "#fcfaf6");
  }
}

function loadAlarms(): Alarm[] {
  try {
    const raw = window.localStorage.getItem(ALARMS_KEY);
    if (!raw) return DEFAULT_ALARMS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_ALARMS;
    return parsed.filter(
      (item): item is Alarm =>
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.time === "string" &&
        typeof item.label === "string" &&
        Array.isArray(item.days) &&
        typeof item.enabled === "boolean",
    );
  } catch {
    return DEFAULT_ALARMS;
  }
}

function loadSettings(): PlanSettings {
  try {
    const raw = window.localStorage.getItem(PLAN_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PlanSettings>;
    const buffer = Number(parsed?.buffer);
    const cycleLength = Number(parsed?.cycleLength);
    const mood = parsed?.mood;
    return {
      buffer: buffer >= 0 && buffer <= 30 ? buffer : DEFAULT_SETTINGS.buffer,
      cycleLength: cycleLength >= 80 && cycleLength <= 110 ? cycleLength : DEFAULT_SETTINGS.cycleLength,
      mood: mood === "exhausted" || mood === "wired" ? mood : "tired",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadAppSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(APP_SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const p = JSON.parse(raw) as Partial<AppSettings>;
    const tone =
      p.alarmTone === "dawn" || p.alarmTone === "harp" || p.alarmTone === "pulse" ? p.alarmTone : "chime";
    const vol = Number(p.alarmVolume);
    const vib =
      p.vibrationPattern === "heartbeat" || p.vibrationPattern === "steady" ? p.vibrationPattern : "gentle";
    const snooze = Number(p.snoozeMinutes);
    return {
      alarmTone: tone,
      alarmVolume: Number.isFinite(vol) && vol >= 0.3 && vol <= 1 ? vol : DEFAULT_APP_SETTINGS.alarmVolume,
      gentleFadeIn: typeof p.gentleFadeIn === "boolean" ? p.gentleFadeIn : DEFAULT_APP_SETTINGS.gentleFadeIn,
      vibrationEnabled:
        typeof p.vibrationEnabled === "boolean" ? p.vibrationEnabled : DEFAULT_APP_SETTINGS.vibrationEnabled,
      vibrationPattern: vib,
      snoozeMinutes: [5, 9, 10, 15].includes(snooze) ? snooze : DEFAULT_APP_SETTINGS.snoozeMinutes,
      use24Hour: Boolean(p.use24Hour),
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

function loadTimer(): TimerState {
  try {
    const raw = window.localStorage.getItem(TIMER_KEY);
    if (!raw) return DEFAULT_TIMER;
    const parsed = JSON.parse(raw) as Partial<TimerState>;
    const durationSec = Math.min(43200, Math.max(60, Math.round(Number(parsed?.durationSec ?? 1200))));
    const endAt = typeof parsed?.endAt === "number" && parsed.endAt > Date.now() ? parsed.endAt : null;
    const remainingSec =
      endAt !== null
        ? Math.max(0, Math.ceil((endAt - Date.now()) / 1000))
        : Math.max(0, Math.min(durationSec, Math.round(Number(parsed?.remainingSec ?? durationSec))));
    return { durationSec, remainingSec, endAt };
  } catch {
    return DEFAULT_TIMER;
  }
}

function fireKey(alarm: Alarm, date: Date): string {
  return `${alarm.id}|${date.toDateString()}|${dateToHHMM(date)}`;
}

export function LullProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>("system");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [timer, setTimer] = useState<TimerState>(DEFAULT_TIMER);
  const [ringing, setRinging] = useState<RingingState | null>(null);
  const [settings, setSettings] = useState<PlanSettings>(DEFAULT_SETTINGS);
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [sound, setSound] = useState<SoundKind | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [nativeStatus, setNativeStatus] = useState<NativeAlarmStatus>({
    isNative: false,
    canScheduleExactAlarms: false,
    notificationsEnabled: true,
    nextScheduledAt: 0,
  });

  const alarmsRef = useRef(alarms);
  const timerRef = useRef(timer);
  const ringingRef = useRef(ringing);
  const appSettingsRef = useRef(appSettings);
  const snoozeRef = useRef<{ at: number; ringing: RingingState } | null>(null);
  const firedKeysRef = useRef<Set<string>>(new Set());
  const toastSeqRef = useRef(1);

  alarmsRef.current = alarms;
  timerRef.current = timer;
  ringingRef.current = ringing;
  appSettingsRef.current = appSettings;

  const pushToast = useCallback((kind: "success" | "error", message: string) => {
    const id = toastSeqRef.current++;
    setToasts([{ id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3000);
  }, []);

  const notifySuccess = useCallback((msg: string) => pushToast("success", msg), [pushToast]);
  const notifyError = useCallback((msg: string) => pushToast("error", msg), [pushToast]);

  const refreshNativeStatus = useCallback(() => {
    setNativeStatus(getNativeAlarmStatus());
  }, []);

  const pullNativeSyncState = useCallback(() => {
    const sync = consumeNativeSyncState();
    if (!sync) return;
    if (sync.disabledOneShotIds.length > 0) {
      const disabledSet = new Set(sync.disabledOneShotIds);
      setAlarms((prev) =>
        prev.map((a) => (disabledSet.has(a.id) && a.days.length === 0 ? { ...a, enabled: false } : a)),
      );
    }
    if (sync.timerFiredAt !== null) {
      setTimer((prev) =>
        prev.endAt !== null && prev.endAt <= sync.timerFiredAt! ? { ...prev, remainingSec: 0, endAt: null } : prev,
      );
    }
    setRinging(sync.activeRinging);
    if (!sync.activeRinging) {
      stopRingChime();
    }
    refreshNativeStatus();
  }, [refreshNativeStatus]);

  useEffect(() => {
    setAlarms(loadAlarms());
    setSettings(loadSettings());
    setAppSettings(loadAppSettings());
    setTimer(loadTimer());

    let pref: ThemePreference = "system";
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === "dark" || saved === "light" || saved === "system") {
        pref = saved;
      }
    } catch {
      // Ignore storage errors
    }
    const resolved = resolveTheme(pref);
    setThemePreferenceState(pref);
    setTheme(resolved);
    applyThemeToDocument(resolved);
    syncThemeToNative(resolved);

    setHydrated(true);
    refreshNativeStatus();
    pullNativeSyncState();
  }, [pullNativeSyncState, refreshNativeStatus]);

  // Listen to system appearance changes when themePreference === "system"
  useEffect(() => {
    if (!hydrated || themePreference !== "system" || typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const next = mq.matches ? "dark" : "light";
      setTheme(next);
      applyThemeToDocument(next);
      syncThemeToNative(next);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [hydrated, themePreference]);

  const applyThemeTransition = useCallback((nextPref: ThemePreference) => {
    const nextMode = resolveTheme(nextPref);
    try {
      window.localStorage.setItem(THEME_KEY, nextPref);
    } catch {
      // Ignore storage errors
    }

    applyThemeToDocument(nextMode);
    syncThemeToNative(nextMode);
    setThemePreferenceState(nextPref);
    setTheme(nextMode);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(ALARMS_KEY, JSON.stringify(alarms));
    } catch {
      // Ignore storage errors
    }
    syncAlarmsToNative(alarms);
    refreshNativeStatus();
  }, [alarms, hydrated, refreshNativeStatus]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(PLAN_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(appSettings));
    } catch {
      // Ignore storage errors
    }
    syncAppSettingsToNative(appSettings);
  }, [appSettings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(TIMER_KEY, JSON.stringify(timer));
    } catch {
      // Ignore storage errors
    }
    syncTimerToNative(timer.endAt, "Timer finished");
    refreshNativeStatus();
  }, [timer, hydrated, refreshNativeStatus]);

  useEffect(() => {
    return () => {
      stopAmbientSound();
      stopRingChime();
    };
  }, []);

  useEffect(() => {
    const unlock = () => primeAudio();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    window.__onNativeAlarmState = () => {
      pullNativeSyncState();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        pullNativeSyncState();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", pullNativeSyncState);
    return () => {
      delete window.__onNativeAlarmState;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", pullNativeSyncState);
    };
  }, [pullNativeSyncState]);

  const triggerWebRing = useCallback((state: RingingState) => {
    const cfg = appSettingsRef.current;
    ringingRef.current = state;
    setRinging(state);
    startRingChime({
      tone: cfg.alarmTone,
      volume: cfg.alarmVolume,
      gentleFadeIn: cfg.gentleFadeIn,
    });
    if (cfg.vibrationEnabled) {
      triggerVibrationPattern(cfg.vibrationPattern);
    }
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (isNativeAndroid()) return;
      const now = new Date();
      const t = timerRef.current;
      if (t.endAt !== null && now.getTime() >= t.endAt) {
        const finished: TimerState = { ...t, remainingSec: 0, endAt: null };
        timerRef.current = finished;
        setTimer(finished);
        triggerWebRing({ kind: "timer", label: "Timer finished" });
        return;
      }
      if (ringingRef.current) return;

      const snooze = snoozeRef.current;
      if (snooze && now.getTime() >= snooze.at) {
        snoozeRef.current = null;
        triggerWebRing(snooze.ringing);
        return;
      }

      for (const alarm of alarmsRef.current) {
        if (!alarmMatchesMinute(alarm, now)) continue;
        const key = fireKey(alarm, now);
        if (!firedKeysRef.current.has(key)) {
          firedKeysRef.current.add(key);
          if (alarm.days.length === 0) {
            setAlarms((prev) => prev.map((a) => (a.id === alarm.id ? { ...a, enabled: false } : a)));
          }
          triggerWebRing({
            kind: "alarm",
            alarmId: alarm.id,
            label: alarm.label,
            time: alarm.time,
          });
          break;
        }
      }
    }, 500);

    return () => window.clearInterval(interval);
  }, [triggerWebRing]);

  const suppressCurrentMinuteIfMatched = useCallback((alarm: Alarm) => {
    const now = new Date();
    if (alarmMatchesMinute({ ...alarm, enabled: true }, now)) {
      firedKeysRef.current.add(fireKey(alarm, now));
    }
  }, []);

  const ensureNativePermissions = useCallback(() => {
    const bridge = getNativeBridge();
    if (!bridge) return;
    const status = getNativeAlarmStatus();
    if (!status.notificationsEnabled) {
      bridge.requestNotificationPermission?.();
    }
  }, []);

  const value = useMemo<LullContextValue>(
    () => ({
      hydrated,
      theme,
      themePreference,
      toggleTheme: () => {
        const nextMode: ThemePreference = theme === "dark" ? "light" : "dark";
        applyThemeTransition(nextMode);
      },
      setThemePreference: (pref) => applyThemeTransition(pref),
      alarms,
      addAlarm: (input) => {
        ensureNativePermissions();
        const created: Alarm = { ...input, id: crypto.randomUUID() };
        suppressCurrentMinuteIfMatched(created);
        setAlarms((prev) => [...prev, created]);
      },
      updateAlarm: (updated) => {
        if (updated.enabled) ensureNativePermissions();
        suppressCurrentMinuteIfMatched(updated);
        setAlarms((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      },
      removeAlarm: (id) => {
        setAlarms((prev) => prev.filter((item) => item.id !== id));
      },
      toggleAlarm: (id, enabled) => {
        if (enabled) ensureNativePermissions();
        const found = alarmsRef.current.find((a) => a.id === id);
        if (found && enabled) {
          suppressCurrentMinuteIfMatched(found);
        }
        setAlarms((prev) => prev.map((a) => (a.id === id ? { ...a, enabled } : a)));
      },
      setOnceAlarm: (time, label) => {
        ensureNativePermissions();
        const existing = alarmsRef.current.find(
          (a) => a.time === time && a.label === label && a.days.length === 0,
        );
        if (existing) {
          suppressCurrentMinuteIfMatched(existing);
          setAlarms((prev) => prev.map((a) => (a.id === existing.id ? { ...a, enabled: true } : a)));
          return;
        }
        const created: Alarm = {
          id: crypto.randomUUID(),
          time,
          label,
          days: [],
          enabled: true,
        };
        suppressCurrentMinuteIfMatched(created);
        setAlarms((prev) => [...prev, created]);
      },
      settings,
      updateSettings: (patch) => setSettings((prev) => ({ ...prev, ...patch })),
      appSettings,
      updateAppSettings: (patch) => setAppSettings((prev) => ({ ...prev, ...patch })),
      sound,
      toggleSound: (kind) => {
        if (sound === kind) {
          stopAmbientSound();
          setSound(null);
          return true;
        }
        const ok = startAmbientSound(kind);
        setSound(ok ? kind : null);
        return ok;
      },
      timer,
      setTimerDuration: (seconds) => {
        const clamped = Math.min(43200, Math.max(60, Math.round(seconds)));
        setTimer({ durationSec: clamped, remainingSec: clamped, endAt: null });
      },
      startTimer: () => {
        ensureNativePermissions();
        setTimer((prev) => {
          if (prev.endAt !== null) return prev;
          const remaining = prev.remainingSec > 0 ? prev.remainingSec : prev.durationSec;
          return { ...prev, remainingSec: remaining, endAt: Date.now() + remaining * 1000 };
        });
      },
      pauseTimer: () => {
        setTimer((prev) => {
          if (prev.endAt === null) return prev;
          return {
            ...prev,
            remainingSec: Math.max(0, Math.ceil((prev.endAt - Date.now()) / 1000)),
            endAt: null,
          };
        });
      },
      resetTimer: () => {
        setTimer((prev) => ({ ...prev, remainingSec: prev.durationSec, endAt: null }));
      },
      addTimerMinute: () => {
        setTimer((prev) => ({
          durationSec: prev.durationSec + 60,
          remainingSec: prev.remainingSec + 60,
          endAt: prev.endAt === null ? null : prev.endAt + 60_000,
        }));
      },
      ringing,
      stopRinging: () => {
        stopRingChime();
        stopNativeRinging();
        ringingRef.current = null;
        setRinging(null);
      },
      snooze: () => {
        const current = ringingRef.current;
        const snoozeMs = appSettingsRef.current.snoozeMinutes * 60_000;
        const snoozeAt = Date.now() + snoozeMs;
        if (current) {
          if (isNativeAndroid()) {
            snoozeNativeAlarm(snoozeAt, current);
          } else {
            snoozeRef.current = { at: snoozeAt, ringing: current };
          }
        }
        stopRingChime();
        ringingRef.current = null;
        setRinging(null);
      },
      notifySuccess,
      notifyError,
      nativeStatus,
      refreshNativeStatus,
    }),
    [
      alarms,
      appSettings,
      applyThemeTransition,
      ensureNativePermissions,
      hydrated,
      nativeStatus,
      notifyError,
      notifySuccess,
      refreshNativeStatus,
      ringing,
      settings,
      sound,
      suppressCurrentMinuteIfMatched,
      theme,
      themePreference,
      timer,
    ],
  );

  return (
    <LullContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-4 z-[80] flex flex-col items-center gap-2 px-4"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role="status"
              className={`glass-strong pointer-events-auto max-w-sm rounded-full px-4 py-2.5 text-sm font-medium shadow-lg ${
                toast.kind === "error" ? "text-destructive" : "text-foreground"
              }`}
            >
              {toast.message}
            </div>
          ))}
        </div>
      )}
    </LullContext.Provider>
  );
}

export function useLull(): LullContextValue {
  const ctx = useContext(LullContext);
  if (!ctx) {
    throw new Error("useLull must be used inside LullProvider");
  }
  return ctx;
}
