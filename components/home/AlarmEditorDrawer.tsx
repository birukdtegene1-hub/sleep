"use client";

import { useEffect, useState } from "react";
import { useLull } from "@/components/LullProvider";
import { computeBedtimesForWake, DAY_NAMES, format12Hour, formatDuration } from "@/lib/lull/sleep-math";
import type { Alarm } from "@/lib/lull/types";

interface AlarmEditorDrawerProps {
  target: Alarm | "new" | null;
  onClose: () => void;
}

export default function AlarmEditorDrawer({ target, onClose }: AlarmEditorDrawerProps) {
  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  const alarm = target === "new" ? null : target;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={alarm ? "Edit alarm" : "New alarm"}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[2rem] border border-glass-border bg-background shadow-2xl"
      >
        <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-muted" />
        <AlarmEditorForm key={alarm ? alarm.id : "new"} alarm={alarm} onClose={onClose} />
      </div>
    </div>
  );
}

function AlarmEditorForm({ alarm, onClose }: { alarm: Alarm | null; onClose: () => void }) {
  const { addAlarm, updateAlarm, removeAlarm, settings, appSettings, notifySuccess } = useLull();
  const [time, setTime] = useState(alarm?.time ?? "07:00");
  const [label, setLabel] = useState(alarm?.label ?? "");
  const [days, setDays] = useState<number[]>(alarm?.days ?? []);

  const toggleDay = (dayIdx: number) => {
    setDays((prev) => (prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx]));
  };

  const bedtimes = computeBedtimesForWake(time || "07:00", [6, 5, 4], settings.buffer, settings.cycleLength);

  const handleSave = () => {
    const cleanTime = time || "07:00";
    const cleanLabel = label.trim();
    if (alarm) {
      updateAlarm({ id: alarm.id, time: cleanTime, label: cleanLabel, days, enabled: true });
    } else {
      addAlarm({ time: cleanTime, label: cleanLabel, days, enabled: true });
    }
    notifySuccess(`${cleanLabel || "Alarm"} set for ${format12Hour(cleanTime, appSettings.use24Hour)}`);
    onClose();
  };

  return (
    <div className="px-6 pb-8 pt-4">
      <div className="text-left">
        <h3 className="font-display text-2xl font-semibold text-foreground">{alarm ? "Edit alarm" : "New alarm"}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">Pick a time and the days it should ring.</p>
      </div>

      <label className="mt-4 block">
        <span className="sr-only">Alarm time</span>
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="w-full rounded-3xl bg-secondary px-4 py-5 text-center font-display text-6xl font-semibold tracking-tighter text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <div className="mt-5 flex justify-between gap-1.5" role="group" aria-label="Repeat on">
        {DAY_NAMES.map((dayName, idx) => {
          const active = days.includes(idx);
          return (
            <button
              key={dayName}
              type="button"
              aria-label={dayName}
              aria-pressed={active}
              onClick={() => toggleDay(idx)}
              className={`size-11 rounded-full text-sm font-semibold transition-colors ${
                active ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
              }`}
            >
              {dayName.slice(0, 1)}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {days.length === 0 ? "No days picked — rings once." : "Rings on the days you picked."}
      </p>

      <label className="mt-5 block">
        <span className="text-sm font-medium text-foreground">Name</span>
        <input
          type="text"
          value={label}
          maxLength={40}
          placeholder="Wake up"
          onChange={(e) => setLabel(e.target.value)}
          className="mt-1.5 h-12 w-full rounded-2xl border border-input bg-card px-4 text-base text-foreground outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <div className="mt-5 rounded-2xl bg-secondary p-4">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          To wake up rested, be in bed by
        </p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {bedtimes.map((b) => (
            <li key={b.cycles} className="rounded-full bg-card px-3 py-1.5 text-sm text-foreground">
              <span className="font-semibold">{format12Hour(b.time, appSettings.use24Hour)}</span>
              <span className="text-muted-foreground"> · {formatDuration(b.sleepMin)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex gap-3">
        {alarm && (
          <button
            type="button"
            aria-label="Delete alarm"
            onClick={() => {
              removeAlarm(alarm.id);
              onClose();
            }}
            className="flex size-14 shrink-0 items-center justify-center rounded-full bg-secondary text-destructive transition-transform active:scale-95"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
              aria-hidden="true"
            >
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
              <line x1="10" x2="10" y1="11" y2="17" />
              <line x1="14" x2="14" y1="11" y2="17" />
            </svg>
          </button>
        )}
        <button
          type="button"
          onClick={handleSave}
          className="h-14 flex-1 rounded-full bg-primary text-base font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
        >
          Save alarm
        </button>
      </div>
    </div>
  );
}
