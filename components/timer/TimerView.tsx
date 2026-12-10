"use client";

import { useLull } from "@/components/LullProvider";
import LucideIcon4 from "@/components/icons/LucideIcon4";
import { useNow } from "@/lib/hooks/useNow";
import { dateToHHMM, format12Hour, formatCountdown } from "@/lib/lull/sleep-math";

const BASE_PRESETS = [
  { min: 10, name: "Rest" },
  { min: 20, name: "Power nap" },
  { min: 26, name: "NASA nap" },
  { min: 60, name: "Recovery" },
];

const RADIUS = 132;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function TimerView() {
  const { timer, setTimerDuration, startTimer, pauseTimer, resetTimer, addTimerMinute, settings, appSettings } =
    useLull();
  const presets = [...BASE_PRESETS, { min: settings.cycleLength, name: "Full cycle" }];
  const now = useNow(200);

  const running = timer.endAt !== null;
  const remainingSec =
    timer.endAt !== null && now ? Math.max(0, Math.ceil((timer.endAt - now.getTime()) / 1000)) : timer.remainingSec;
  const progress = timer.durationSec > 0 ? Math.min(1, remainingSec / timer.durationSec) : 0;
  const isAtInitial = !running && remainingSec === timer.durationSec;
  const durationMinutes = Math.round(timer.durationSec / 60);

  return (
    <>
      <h1 className="sr-only">Timer</h1>

      <section className="flex flex-col items-center pt-8">
        <div className="relative flex aspect-square w-full max-w-[20rem] items-center justify-center">
          <span className="glass absolute inset-[9%] rounded-full" />
          <svg viewBox="0 0 300 300" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
            <defs>
              <linearGradient id="timer-ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="var(--blob-blue)" />
                <stop offset="0.35" stopColor="var(--blob-violet)" />
                <stop offset="0.65" stopColor="var(--blob-pink)" />
                <stop offset="0.85" stopColor="var(--blob-coral)" />
                <stop offset="1" stopColor="var(--blob-amber)" />
              </linearGradient>
            </defs>
            <circle
              cx="150"
              cy="150"
              r="146"
              fill="none"
              stroke="var(--foreground)"
              strokeOpacity="0.35"
              strokeWidth="2"
              strokeDasharray="1 7.645"
              strokeLinecap="round"
            />
            <circle
              cx="150"
              cy="150"
              r={RADIUS}
              fill="none"
              stroke="var(--foreground)"
              strokeOpacity="0.1"
              strokeWidth="12"
            />
            <circle
              cx="150"
              cy="150"
              r={RADIUS}
              fill="none"
              stroke="url(#timer-ring)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
              className="transition-[stroke-dashoffset] duration-300 ease-linear"
            />
          </svg>
          <div className="relative text-center">
            <p
              role="timer"
              aria-label="Time left"
              data-testid="countdown"
              className="font-display text-7xl font-semibold tracking-tighter text-foreground tabular-nums"
            >
              {formatCountdown(remainingSec)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {running && timer.endAt !== null
                ? `Ends at ${format12Hour(dateToHHMM(new Date(timer.endAt)), appSettings.use24Hour)}`
                : remainingSec === 0
                  ? "Finished"
                  : isAtInitial
                    ? "Ready when you are"
                    : "Paused"}
            </p>
          </div>
        </div>
      </section>

      <section className="mt-8 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={resetTimer}
          disabled={isAtInitial}
          aria-label="Reset timer"
          className="glass flex size-14 items-center justify-center rounded-full text-foreground transition-transform active:scale-95 disabled:opacity-40"
        >
          <ResetIcon />
        </button>

        <button
          type="button"
          onClick={running ? pauseTimer : startTimer}
          className="flex h-20 min-w-44 items-center justify-center gap-2.5 rounded-full bg-primary px-8 text-xl font-semibold text-primary-foreground shadow-xl transition-transform active:scale-[0.97]"
        >
          {running ? <PauseIcon /> : <PlayIcon />}
          {running ? "Pause" : isAtInitial || remainingSec === 0 ? "Start" : "Resume"}
        </button>

        <button
          type="button"
          onClick={addTimerMinute}
          aria-label="Add one minute"
          className="glass flex size-14 items-center justify-center rounded-full text-sm font-semibold text-foreground transition-transform active:scale-95"
        >
          +1m
        </button>
      </section>

      <section aria-label="Timer length" className="mt-9">
        <div className="glass flex items-center justify-between rounded-full p-1.5">
          <button
            type="button"
            aria-label="One minute less"
            disabled={running || durationMinutes <= 1}
            onClick={() => setTimerDuration((durationMinutes - 1) * 60)}
            className="flex size-11 items-center justify-center rounded-full bg-card text-foreground disabled:opacity-40"
          >
            <MinusIcon />
          </button>
          <p className="text-sm font-medium text-foreground">
            <span data-testid="duration">{durationMinutes}</span> min
          </p>
          <button
            type="button"
            aria-label="One minute more"
            disabled={running}
            onClick={() => setTimerDuration((durationMinutes + 1) * 60)}
            className="flex size-11 items-center justify-center rounded-full bg-card text-foreground disabled:opacity-40"
          >
            <LucideIcon4 />
          </button>
        </div>

        <ul className="mt-3 grid grid-cols-5 gap-2">
          {presets.map((preset) => {
            const active = timer.durationSec === preset.min * 60;
            return (
              <li key={preset.name}>
                <button
                  type="button"
                  disabled={running}
                  aria-pressed={active}
                  aria-label={`${preset.min} minutes, ${preset.name}`}
                  onClick={() => setTimerDuration(preset.min * 60)}
                  className={`flex h-[4.5rem] w-full flex-col items-center justify-center rounded-3xl transition-colors disabled:opacity-50 ${
                    active ? "bg-primary text-primary-foreground shadow-lg" : "glass text-foreground"
                  }`}
                >
                  <span className="font-display text-xl font-semibold tabular-nums">{preset.min}</span>
                  <span className="text-[10px] leading-tight opacity-75">{preset.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function MinusIcon() {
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
      <path d="M5 12h14" />
    </svg>
  );
}

function PauseIcon() {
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
      className="size-6"
      aria-hidden="true"
    >
      <rect x="14" y="3" width="5" height="18" rx="1" />
      <rect x="5" y="3" width="5" height="18" rx="1" />
    </svg>
  );
}

function PlayIcon() {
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
      className="size-6"
      aria-hidden="true"
    >
      <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
    </svg>
  );
}

function ResetIcon() {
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
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}
