import type { Alarm, Mood, PlanMode, PlanSettings } from "./types";

export const MINUTES_PER_DAY = 1440;
const MS_PER_MINUTE = 60_000;

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const DEFAULT_SETTINGS: PlanSettings = {
  buffer: 15,
  cycleLength: 90,
  mood: "tired",
};

export const WAKE_QUICK_TIMES = [
  "05:00",
  "05:30",
  "06:00",
  "06:30",
  "07:00",
  "07:30",
  "08:00",
] as const;

export const SLEEP_QUICK_TIMES = [
  "21:00",
  "21:30",
  "22:00",
  "22:30",
  "23:00",
  "23:30",
  "00:00",
] as const;

export interface PlanRow {
  cycles: number | null;
  name: string;
  note: string;
  quality: string;
  minutes: number;
  time: Date;
  start: Date;
  end: Date;
  passed: boolean;
}

export interface PlanResult {
  mode: PlanMode;
  tag: string;
  heading: string;
  target: Date | null;
  rows: PlanRow[];
  recommendedIdx: number;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":");
  return (Number(h ?? 0) % 24) * 60 + (Number(m ?? 0) % 60);
}

export function minutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function dateToHHMM(date: Date): string {
  return minutesToHHMM(date.getHours() * 60 + date.getMinutes());
}

export function split12Hour(hhmm: string, use24Hour = false): { clock: string; period: string } {
  const mins = parseTimeToMinutes(hhmm);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (use24Hour) {
    return {
      clock: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
      period: "",
    };
  }
  const clockHour = h % 12 === 0 ? 12 : h % 12;
  return {
    clock: `${clockHour}:${String(m).padStart(2, "0")}`,
    period: h < 12 ? "AM" : "PM",
  };
}

export function format12Hour(hhmm: string, use24Hour = false): string {
  const { clock, period } = split12Hour(hhmm, use24Hour);
  return period ? `${clock} ${period}` : clock;
}

export function formatShortQuickTime(hhmm: string, use24Hour = false): string {
  const { clock, period } = split12Hour(hhmm, use24Hour);
  if (use24Hour) return clock;
  return clock.endsWith(":00") ? `${clock.replace(":00", "")} ${period}` : clock;
}

export function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (mins === 0) return `${hours} hr`;
  if (hours === 0) return `${mins} min`;
  return `${hours}h ${mins}m`;
}

export function computeBedtimesForWake(
  wakeHHMM: string,
  cyclesList = [6, 5, 4, 3],
  buffer = 15,
  cycleLength = 90,
) {
  const wakeMin = parseTimeToMinutes(wakeHHMM);
  return cyclesList.map((cycles) => ({
    cycles,
    time: minutesToHHMM(wakeMin - cycles * cycleLength - buffer),
    sleepMin: cycles * cycleLength,
  }));
}

export function alarmMatchesMinute(alarm: Alarm, now: Date): boolean {
  if (!alarm.enabled) return false;
  if (dateToHHMM(now) !== minutesToHHMM(parseTimeToMinutes(alarm.time))) return false;
  return alarm.days.length === 0 || alarm.days.includes(now.getDay());
}

export function nextOccurrenceForAlarm(alarm: Alarm, from: Date): Date | null {
  if (!alarm.enabled) return null;
  const mins = parseTimeToMinutes(alarm.time);
  const hour = Math.floor(mins / 60);
  const minute = mins % 60;
  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(
      from.getFullYear(),
      from.getMonth(),
      from.getDate() + offset,
      hour,
      minute,
      0,
      0,
    );
    if (candidate.getTime() <= from.getTime()) continue;
    if (alarm.days.length === 0 || alarm.days.includes(candidate.getDay())) {
      return candidate;
    }
  }
  return null;
}

export function findNextAlarm(alarms: Alarm[], from: Date): { alarm: Alarm; at: Date } | null {
  let best: { alarm: Alarm; at: Date } | null = null;
  for (const alarm of alarms) {
    const at = nextOccurrenceForAlarm(alarm, from);
    if (at && (!best || at.getTime() < best.at.getTime())) {
      best = { alarm, at };
    }
  }
  return best;
}

export function formatTimeUntil(ms: number): string {
  const totalMin = Math.max(1, Math.ceil(ms / MS_PER_MINUTE));
  const days = Math.floor(totalMin / MINUTES_PER_DAY);
  const hours = Math.floor((totalMin % MINUTES_PER_DAY) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins} min`;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatDaysSummary(days: number[]): string {
  const unique = [...new Set(days)].sort((a, b) => a - b);
  if (unique.length === 0) return "Once";
  if (unique.length === 7) return "Every day";
  const joined = unique.join("");
  if (joined === "12345") return "Weekdays";
  if (joined === "06") return "Weekends";
  return unique.map((d) => (DAY_NAMES[d] ?? "").slice(0, 3)).join(", ");
}

function cycleNote(cycles: number): string {
  switch (cycles) {
    case 3:
      return "short night";
    case 4:
      return "light recovery";
    case 5:
      return "ideal for most";
    case 6:
      return "longer recovery";
    default:
      return "";
  }
}

function cycleQuality(cycles: number): string {
  switch (cycles) {
    case 3:
      return "Short";
    case 4:
      return "Adequate";
    case 5:
      return "Optimal";
    case 6:
      return "Extended";
    default:
      return "";
  }
}

function resolveDateForHHMM(base: Date, hhmm: string): Date {
  const mins = parseTimeToMinutes(hhmm);
  const d = new Date(base);
  d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return d;
}

export function buildWakePlan(now: Date, wakeHHMM: string, settings: PlanSettings): PlanResult {
  const target = resolveDateForHHMM(now, wakeHHMM);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  let recommendedIdx = -1;
  let closestFuture = Infinity;
  const rows: PlanRow[] = [6, 5, 4, 3].map((cycles, idx) => {
    const minutes = cycles * settings.cycleLength;
    const bedtime = new Date(target.getTime() - (minutes + settings.buffer) * MS_PER_MINUTE);
    const diffMin = (bedtime.getTime() - now.getTime()) / MS_PER_MINUTE;
    if (diffMin >= 0 && diffMin < closestFuture) {
      closestFuture = diffMin;
      recommendedIdx = idx;
    }
    return {
      cycles,
      name: `${cycles} cycles`,
      note: cycleNote(cycles),
      quality: cycleQuality(cycles),
      minutes,
      time: bedtime,
      start: new Date(bedtime.getTime() + settings.buffer * MS_PER_MINUTE),
      end: target,
      passed: bedtime.getTime() < now.getTime(),
    };
  });
  return {
    mode: "wake",
    tag: "Head to bed at",
    heading: "Bedtime options",
    target,
    rows,
    recommendedIdx,
  };
}

export function buildSleepPlan(now: Date, bedHHMM: string, settings: PlanSettings): PlanResult {
  const target = resolveDateForHHMM(now, bedHHMM);
  if (target.getTime() < now.getTime() && now.getTime() - target.getTime() > 360 * MS_PER_MINUTE) {
    target.setDate(target.getDate() + 1);
  }
  const sleepStart = new Date(target.getTime() + settings.buffer * MS_PER_MINUTE);
  const rows: PlanRow[] = [3, 4, 5, 6].map((cycles) => {
    const minutes = cycles * settings.cycleLength;
    const wakeAt = new Date(sleepStart.getTime() + minutes * MS_PER_MINUTE);
    return {
      cycles,
      name: `${cycles} cycles`,
      note: cycleNote(cycles),
      quality: cycleQuality(cycles),
      minutes,
      time: wakeAt,
      start: sleepStart,
      end: wakeAt,
      passed: false,
    };
  });
  return {
    mode: "sleep",
    tag: "Wake up at",
    heading: "Wake-up options",
    target,
    rows,
    recommendedIdx: 2,
  };
}

export function buildNapPlan(now: Date, cycleLength: number): PlanResult {
  const presets = [
    { mins: 20, name: "Power nap", note: "boosts alertness, no grogginess", quality: "Quick" },
    { mins: 26, name: "NASA nap", note: "NASA-tested for pilot alertness", quality: "Balanced" },
    { mins: 60, name: "Recovery nap", note: "deep sleep; brief grogginess on wake", quality: "Deep" },
    { mins: cycleLength, name: "Full cycle", note: `full ${cycleLength}-min REM cycle`, quality: "Full" },
  ];
  const rows: PlanRow[] = presets.map((p) => {
    const end = new Date(now.getTime() + p.mins * MS_PER_MINUTE);
    return {
      cycles: null,
      name: p.name,
      note: p.note,
      quality: p.quality,
      minutes: p.mins,
      time: end,
      start: now,
      end,
      passed: false,
    };
  });
  return {
    mode: "nap",
    tag: "Your nap ends at",
    heading: "Nap lengths",
    target: null,
    rows,
    recommendedIdx: 0,
  };
}

export function computeCaffeineCutoff(sleepStart: Date): Date {
  return new Date(sleepStart.getTime() - 480 * MS_PER_MINUTE);
}

export function getMoodAdvice(mood: Mood, mode: PlanMode): string {
  if (mode === "nap") return "";
  if (mood === "exhausted") {
    return "Since you're exhausted, aim for the 5–6 cycle option if you possibly can.";
  }
  if (mood === "wired") {
    return "If your mind is racing, open the breathing guide for a quick breathing exercise before bed.";
  }
  return "";
}

export function buildCycleStages(cycles: number): Array<{ light: number; deep: number; rem: number }> {
  return Array.from({ length: Math.max(0, cycles) }, (_, idx) => {
    const t = idx / Math.max(cycles - 1, 1);
    const deep = Math.max(0.05, 0.45 - t * 0.35);
    const rem = Math.min(0.45, 0.05 + t * 0.4);
    return { light: 1 - deep - rem, deep, rem };
  });
}

export function buildSleepBarSegments(start: Date, end: Date): Array<{ left: number; width: number }> {
  const startMin = start.getHours() * 60 + start.getMinutes();
  const durMin = Math.min(
    MINUTES_PER_DAY,
    Math.max(0, Math.round((end.getTime() - start.getTime()) / MS_PER_MINUTE)),
  );
  const pct = (m: number) => (m / MINUTES_PER_DAY) * 100;
  if (startMin + durMin <= MINUTES_PER_DAY) {
    return [{ left: pct(startMin), width: pct(durMin) }];
  }
  return [
    { left: pct(startMin), width: pct(MINUTES_PER_DAY - startMin) },
    { left: 0, width: pct(startMin + durMin - MINUTES_PER_DAY) },
  ];
}

export function getMoonPhaseName(date: Date): string {
  const synodicMonth = 29.530589;
  const phase =
    ((((date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000) % synodicMonth) + synodicMonth) %
    synodicMonth /
    synodicMonth;
  if (phase < 0.04) return "New Moon";
  if (phase < 0.19) return "Waxing Crescent";
  if (phase < 0.31) return "First Quarter";
  if (phase < 0.44) return "Waxing Gibbous";
  if (phase < 0.56) return "Full Moon";
  if (phase < 0.69) return "Waning Gibbous";
  if (phase < 0.81) return "Last Quarter";
  return "Waning Crescent";
}

export const BREATH_PHASES = [
  { name: "Inhale", hint: "Breathe in slowly through your nose", seconds: 4 },
  { name: "Hold", hint: "Hold your breath gently", seconds: 7 },
  { name: "Exhale", hint: "Release slowly through your mouth", seconds: 8 },
] as const;

export function getBreathStep(elapsedSec: number): { phase: number; count: number } {
  const cycle = BREATH_PHASES.reduce((sum, p) => sum + p.seconds, 0);
  let rem = ((Math.floor(elapsedSec) % cycle) + cycle) % cycle;
  for (let i = 0; i < BREATH_PHASES.length; i++) {
    const sec = BREATH_PHASES[i]?.seconds ?? 0;
    if (rem < sec) return { phase: i, count: sec - rem };
    rem -= sec;
  }
  return { phase: 0, count: 4 };
}
