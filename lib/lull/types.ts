export type PlanMode = "wake" | "sleep" | "nap";
export type Mood = "exhausted" | "tired" | "wired";
export type SoundKind = "rain" | "brown" | "ocean" | "piano";
export type ThemeMode = "light" | "dark";
export type ThemePreference = "system" | "light" | "dark";
export type AlarmTone = "chime" | "dawn" | "harp" | "pulse";
export type VibrationPattern = "gentle" | "heartbeat" | "steady";

export interface Alarm {
  id: string;
  time: string; // "HH:MM" 24-hour
  label: string;
  days: number[]; // 0=Sun..6=Sat, empty = once
  enabled: boolean;
}

export interface PlanSettings {
  buffer: number; // minutes to fall asleep (0..30)
  cycleLength: number; // minutes per sleep cycle (80..110)
  mood: Mood;
}

export interface AppSettings {
  alarmTone: AlarmTone;
  alarmVolume: number; // 0.3..1.0
  gentleFadeIn: boolean;
  vibrationEnabled: boolean;
  vibrationPattern: VibrationPattern;
  snoozeMinutes: number; // 5, 9, 10, 15
  use24Hour: boolean;
}

export interface TimerState {
  durationSec: number;
  remainingSec: number;
  endAt: number | null;
}

export type RingingState =
  | {
      kind: "alarm";
      alarmId: string;
      label: string;
      time: string;
    }
  | {
      kind: "timer";
      label: string;
    };

export interface NativeAlarmStatus {
  isNative: boolean;
  canScheduleExactAlarms: boolean;
  notificationsEnabled: boolean;
  nextScheduledAt: number;
}
