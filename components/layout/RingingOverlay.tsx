"use client";

import { useLull } from "@/components/LullProvider";
import { split12Hour } from "@/lib/lull/sleep-math";

export default function RingingOverlay() {
  const { ringing, stopRinging, snooze, appSettings } = useLull();
  if (!ringing) return null;

  const formatted = ringing.kind === "alarm" ? split12Hour(ringing.time, appSettings.use24Hour) : null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={ringing.kind === "alarm" ? "Alarm ringing" : "Timer finished"}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-between bg-background/70 px-6 pb-12 pt-24 backdrop-blur-2xl"
    >
      <div className="flex flex-col items-center text-center">
        <div className="relative flex size-28 items-center justify-center">
          <span className="bg-brand ring-pulse absolute inset-0 rounded-full" />
          <span className="bg-brand absolute inset-0 rounded-full" />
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
            className="lucide lucide-bell-ring relative size-11 text-background"
            aria-hidden="true"
          >
            <path d="M10.268 21a2 2 0 0 0 3.464 0" />
            <path d="M22 8c0-2.3-.8-4.3-2-6" />
            <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
            <path d="M4 2C2.8 3.7 2 5.7 2 8" />
          </svg>
        </div>

        {formatted ? (
          <p className="mt-10 font-display text-8xl font-semibold tracking-tighter text-foreground">
            {formatted.clock}
            {formatted.period && (
              <span className="ml-2 text-2xl font-medium tracking-normal text-muted-foreground">
                {formatted.period}
              </span>
            )}
          </p>
        ) : (
          <p className="mt-10 font-display text-6xl font-semibold tracking-tighter text-foreground">Time&apos;s up</p>
        )}
        <p className="mt-3 text-lg text-muted-foreground">
          {ringing.label || (ringing.kind === "alarm" ? "Alarm" : "Timer finished")}
        </p>
      </div>

      <div className="flex w-full max-w-sm flex-col gap-3">
        <button
          type="button"
          onClick={stopRinging}
          className="h-16 rounded-full bg-primary text-lg font-semibold text-primary-foreground shadow-xl transition-transform active:scale-[0.98]"
        >
          Stop
        </button>
        {ringing.kind === "alarm" && (
          <button
            type="button"
            onClick={snooze}
            className="glass-strong h-14 rounded-full text-base font-medium text-foreground transition-transform active:scale-[0.98]"
          >
            Snooze {appSettings.snoozeMinutes} min
          </button>
        )}
      </div>
    </div>
  );
}
