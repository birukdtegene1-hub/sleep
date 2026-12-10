"use client";

import { useEffect, useState } from "react";
import { useLull } from "@/components/LullProvider";
import LucideIcon7 from "@/components/icons/LucideIcon7";
import { SOUNDS } from "@/lib/lull/audio";
import { BREATH_PHASES, getBreathStep } from "@/lib/lull/sleep-math";
import type { SoundKind } from "@/lib/lull/types";

export default function UnwindView() {
  const { sound, toggleSound, notifyError } = useLull();
  const [elapsedSec, setElapsedSec] = useState<number | null>(null);
  const active = elapsedSec !== null;

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => (prev === null ? prev : prev + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  const step = elapsedSec === null ? null : getBreathStep(elapsedSec);
  const phaseInfo = step ? BREATH_PHASES[step.phase] : undefined;
  const scale = step ? (step.phase === 2 ? 0.7 : 1) : 0.7;
  const transitionDuration = phaseInfo && step?.phase !== 1 ? phaseInfo.seconds : 0.2;

  const handleToggleSound = (kind: SoundKind) => {
    if (!toggleSound(kind)) {
      notifyError("Sound is unavailable. Try the breathing guide instead.");
    }
  };

  return (
    <>
      <section className="pt-8">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground">Help me wind down.</h1>
        <p className="mt-2 text-sm text-muted-foreground">Choose a sound or try the breathing guide.</p>
      </section>

      <section aria-label="Sounds" className="mt-6 grid grid-cols-2 gap-3">
        {SOUNDS.map(({ kind, name }) => {
          const playing = sound === kind;
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={playing}
              onClick={() => handleToggleSound(kind)}
              className={`flex h-24 flex-col items-start justify-between rounded-[1.75rem] p-4 text-left transition-colors ${
                playing ? "bg-primary text-primary-foreground shadow-lg" : "glass text-foreground"
              }`}
            >
              <SoundIcon kind={kind} />
              <span className="font-display text-lg font-semibold">
                {name}
                {playing && <span className="ml-2 text-xs font-normal opacity-75">Playing</span>}
              </span>
            </button>
          );
        })}
      </section>

      <section aria-labelledby="breathe-heading" className="glass mt-6 rounded-[2rem] p-6 text-center">
        <h2 id="breathe-heading" className="font-display text-2xl font-semibold text-foreground">
          Breathing guide
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">4 seconds in · 7 hold · 8 out</p>

        <div className="relative mx-auto mt-6 flex size-56 items-center justify-center">
          <span
            aria-hidden="true"
            className="bg-brand absolute inset-0 rounded-full opacity-80"
            style={{
              transform: `scale(${scale})`,
              transition: `transform ${transitionDuration}s ease-in-out`,
            }}
          />
          <span
            data-testid="breath-count"
            className="relative font-display text-7xl font-semibold tracking-tighter text-background dark:text-foreground/95 tabular-nums"
          >
            {step ? step.count : 4}
          </span>
        </div>

        <p className="mt-6 font-display text-2xl font-semibold text-foreground" data-testid="breath-phase">
          {phaseInfo ? phaseInfo.name : "Ready when you are"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {phaseInfo ? phaseInfo.hint : "Begin to slow your breathing"}
        </p>

        <button
          type="button"
          onClick={() => setElapsedSec(active ? null : 0)}
          className="mt-6 h-14 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground shadow-xl transition-transform active:scale-[0.98]"
        >
          {active ? "Stop breathing guide" : "Begin breathing"}
        </button>

        <p className="mt-3 text-xs text-muted-foreground">Follow at your own pace. Stop whenever you like.</p>
      </section>
    </>
  );
}

function SoundIcon({ kind }: { kind: SoundKind }) {
  if (kind === "brown") return <LucideIcon7 className="size-6" />;
  if (kind === "rain") {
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
        <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
        <path d="M16 14v6" />
        <path d="M8 14v6" />
        <path d="M12 16v6" />
      </svg>
    );
  }
  if (kind === "ocean") {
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
        <path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
        <path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
        <path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
      </svg>
    );
  }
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
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}
