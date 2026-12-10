"use client";

import { dateToHHMM, formatDuration, split12Hour, type PlanResult, type PlanRow } from "@/lib/lull/sleep-math";
import type { PlanMode } from "@/lib/lull/types";

interface YourSuggestedPlanSectionProps {
  mode: PlanMode;
  plan: PlanResult | null;
  selectedRow: PlanRow | undefined;
  note: string;
  use24Hour?: boolean;
  onSetAlarm: (date: Date, label: string) => void;
  onStartNap: (minutes: number) => void;
}

export default function YourSuggestedPlanSection({
  mode,
  plan,
  selectedRow,
  note,
  use24Hour = false,
  onSetAlarm,
  onStartNap,
}: YourSuggestedPlanSectionProps) {
  const formatted = selectedRow ? split12Hour(dateToHHMM(selectedRow.time), use24Hour) : null;

  return (
    <section aria-label="Your suggested plan" className="glass-strong relative mt-5 overflow-hidden rounded-[2rem] p-6">
      <span aria-hidden="true" className="bg-brand absolute inset-x-0 top-0 h-1.5" />
      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{plan?.tag ?? "\u00a0"}</p>
      <p
        data-testid="plan-time"
        className="mt-1 font-display text-[5.5rem] font-semibold leading-none tracking-tighter text-foreground tabular-nums"
      >
        {formatted ? formatted.clock : "–:––"}
        {formatted?.period && (
          <span className="ml-2 text-2xl font-medium tracking-normal text-muted-foreground">{formatted.period}</span>
        )}
      </p>
      <p className="mt-2 text-base font-medium text-foreground" data-testid="plan-meta">
        {selectedRow
          ? mode === "nap"
            ? `${selectedRow.minutes} min · ${selectedRow.name}`
            : `${formatDuration(selectedRow.minutes)} of sleep · ${selectedRow.cycles} cycles`
          : "\u00a0"}
      </p>
      <p className="mt-2 text-sm text-muted-foreground" data-testid="plan-note">
        {note}
      </p>

      {selectedRow && plan && (
        <div className="mt-5 flex flex-col gap-2.5">
          {mode === "wake" && plan.target && (
            <>
              <button
                type="button"
                onClick={() => plan.target && onSetAlarm(plan.target, "Wake up")}
                className="flex h-14 items-center justify-center gap-2 rounded-full bg-primary text-base font-semibold text-primary-foreground shadow-xl transition-transform active:scale-[0.98]"
              >
                <AlarmIcon />
                Set wake-up alarm
              </button>
              <button
                type="button"
                disabled={selectedRow.passed}
                onClick={() => onSetAlarm(selectedRow.time, "Bedtime")}
                className="flex h-12 items-center justify-center gap-2 rounded-full bg-secondary text-sm font-semibold text-foreground transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                <BedtimeBellIcon />
                Remind me at bedtime
              </button>
            </>
          )}

          {mode === "sleep" && (
            <button
              type="button"
              onClick={() => onSetAlarm(selectedRow.time, "Wake up")}
              className="flex h-14 items-center justify-center gap-2 rounded-full bg-primary text-base font-semibold text-primary-foreground shadow-xl transition-transform active:scale-[0.98]"
            >
              <AlarmIcon />
              Set wake-up alarm
            </button>
          )}

          {mode === "nap" && (
            <button
              type="button"
              onClick={() => onStartNap(selectedRow.minutes)}
              className="flex h-14 items-center justify-center gap-2 rounded-full bg-primary text-base font-semibold text-primary-foreground shadow-xl transition-transform active:scale-[0.98]"
            >
              <TimerIcon />
              Start nap timer
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function AlarmIcon() {
  return (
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
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2 2" />
      <path d="M5 3 2 6" />
      <path d="m22 6-3-3" />
      <path d="M6.38 18.7 4 21" />
      <path d="M17.64 18.67 20 21" />
    </svg>
  );
}

function BedtimeBellIcon() {
  return (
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
      className="size-4"
      aria-hidden="true"
    >
      <path d="M10.268 21a2 2 0 0 0 3.464 0" />
      <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
    </svg>
  );
}

function TimerIcon() {
  return (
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
      <line x1="10" x2="14" y1="2" y2="2" />
      <line x1="12" x2="15" y1="14" y2="11" />
      <circle cx="12" cy="14" r="8" />
    </svg>
  );
}
