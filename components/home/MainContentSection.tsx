"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLull } from "@/components/LullProvider";
import AlarmsSection from "@/components/home/AlarmsSection";
import PlanTypeSection from "@/components/home/PlanTypeSection";
import SleepWindowCard from "@/components/home/SleepWindowCard";
import YourSuggestedPlanSection from "@/components/home/YourSuggestedPlanSection";
import LucideIcon2 from "@/components/icons/LucideIcon2";
import RangeSlider from "@/components/ui/RangeSlider";
import siteContent from "@/content/site.json";
import { useNow } from "@/lib/hooks/useNow";
import {
  buildNapPlan,
  buildSleepPlan,
  buildWakePlan,
  dateToHHMM,
  format12Hour,
  formatDuration,
  formatShortQuickTime,
  getMoodAdvice,
  getMoonPhaseName,
  SLEEP_QUICK_TIMES,
  split12Hour,
  WAKE_QUICK_TIMES,
} from "@/lib/lull/sleep-math";
import type { Mood, PlanMode } from "@/lib/lull/types";

const MOODS: Array<{ id: Mood; label: string }> = [
  { id: "exhausted", label: "Exhausted" },
  { id: "tired", label: "Tired" },
  { id: "wired", label: "Wired" },
];

const QUICK_CHIP_BASE = "h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors";

export default function MainContentSection() {
  const router = useRouter();
  const [mode, setMode] = useState<PlanMode>("wake");

  useEffect(() => {
    try {
      const param = new URLSearchParams(window.location.search).get("mode");
      if (param === "sleep" || param === "nap") {
        setMode(param);
      }
    } catch {
      // Ignore URL parsing errors
    }
  }, []);

  const handleModeChange = (nextMode: PlanMode) => {
    setMode(nextMode);
    setSelectedRowIdx(null);
    try {
      const targetUrl = nextMode === "wake" ? "/" : `/?mode=${nextMode}`;
      window.history.replaceState(null, "", targetUrl);
    } catch {
      // Ignore history errors
    }
  };

  const { settings, updateSettings, appSettings, setOnceAlarm, setTimerDuration, startTimer, notifySuccess } =
    useLull();
  const use24h = appSettings.use24Hour;
  const now = useNow(10_000);

  const [wakeTime, setWakeTime] = useState("07:00");
  const [sleepTime, setSleepTime] = useState<string | null>(null);
  const [selectedRowIdx, setSelectedRowIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedRowIdx(null);
  }, [mode]);

  const inputValue = mode === "wake" ? wakeTime : (sleepTime ?? (now ? dateToHHMM(now) : ""));
  const handleTimeChange = (nextTime: string) => {
    if (!nextTime) return;
    setSelectedRowIdx(null);
    if (mode === "wake") setWakeTime(nextTime);
    else setSleepTime(nextTime);
  };

  const plan = now
    ? mode === "wake"
      ? buildWakePlan(now, wakeTime, settings)
      : mode === "sleep"
        ? buildSleepPlan(now, sleepTime ?? dateToHHMM(now), settings)
        : buildNapPlan(now, settings.cycleLength)
    : null;

  const activeIdx = selectedRowIdx ?? (plan && plan.recommendedIdx >= 0 ? plan.recommendedIdx : 0);
  const selectedRow = plan?.rows[activeIdx];

  let note = "";
  if (plan && selectedRow) {
    if (mode === "wake" && plan.target) {
      note = selectedRow.passed
        ? "This bedtime has passed. Adjust your wake-up time or choose a later bedtime if one is available."
        : `Allow ${settings.buffer} min to settle in, then wake at ${format12Hour(dateToHHMM(plan.target), use24h)}.`;
    } else if (mode === "sleep" && plan.target) {
      note = `Get into bed at ${format12Hour(dateToHHMM(plan.target), use24h)}, allowing ${settings.buffer} min to fall asleep.`;
    } else {
      note = `A ${selectedRow.minutes}-minute pause, starting now. Pick a different length below.`;
    }
    const moodHint = getMoodAdvice(settings.mood, mode);
    if (moodHint) note = `${note} ${moodHint}`;
  }

  const handleSetAlarm = (date: Date, label: string) => {
    const hhmm = dateToHHMM(date);
    setOnceAlarm(hhmm, label);
    notifySuccess(`${label} alarm set for ${format12Hour(hhmm, use24h)}`);
  };

  const handleStartNap = (minutes: number) => {
    setTimerDuration(minutes * 60);
    startTimer();
    router.push("/timer");
  };

  const quickTimes = mode === "sleep" ? SLEEP_QUICK_TIMES : WAKE_QUICK_TIMES;

  return (
    <main className="flex flex-1 flex-col">
      <section className="pt-8">
        <p className="text-sm font-medium text-muted-foreground" data-testid="today">
          {now
            ? `${now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })} · ${getMoonPhaseName(now)}`
            : "\u00a0"}
        </p>
        <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-foreground">
          {siteContent.heroHeadline}
        </h1>
      </section>

      <PlanTypeSection mode={mode} onModeChange={handleModeChange} />

      {mode === "nap" ? (
        <p className="glass mt-4 rounded-[1.75rem] px-5 py-4 text-sm text-muted-foreground">
          Starting your nap now
          <span className="block font-display text-4xl font-semibold tracking-tighter text-foreground tabular-nums">
            {now ? format12Hour(dateToHHMM(now), use24h) : "–:––"}
          </span>
        </p>
      ) : (
        <>
          <label className="glass mt-4 block rounded-[1.75rem] px-5 py-4">
            <span className="text-sm font-medium text-muted-foreground">
              {mode === "wake" ? "When do you need to wake up?" : "When are you going to bed?"}
            </span>
            <input
              type="time"
              value={inputValue}
              onChange={(e) => handleTimeChange(e.target.value)}
              className="mt-1 w-full bg-transparent font-display text-5xl font-semibold tracking-tighter text-foreground outline-hidden"
            />
          </label>
          <div
            role="group"
            aria-label="Quick times"
            className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]"
          >
            {quickTimes.map((t) => {
              const pressed = inputValue === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={pressed}
                  aria-label={format12Hour(t, use24h)}
                  onClick={() => handleTimeChange(t)}
                  className={`${QUICK_CHIP_BASE} ${
                    pressed ? "bg-primary text-primary-foreground shadow-lg" : "glass text-foreground"
                  }`}
                >
                  {formatShortQuickTime(t, use24h)}
                </button>
              );
            })}
          </div>
        </>
      )}

      <YourSuggestedPlanSection
        mode={mode}
        plan={plan}
        selectedRow={selectedRow}
        note={note}
        use24Hour={use24h}
        onSetAlarm={handleSetAlarm}
        onStartNap={handleStartNap}
      />

      <AlarmsSection now={now} />

      {plan && (
        <section aria-labelledby="options-heading" className="mt-8">
          <h2 id="options-heading" className="font-display text-2xl font-semibold text-foreground">
            {plan.heading}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {plan.rows.map((row, idx) => {
              const formatted = split12Hour(dateToHHMM(row.time), use24h);
              const selected = idx === activeIdx;
              return (
                <li key={row.name}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedRowIdx(idx)}
                    className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl px-5 py-3.5 text-left transition-colors ${
                      selected ? "bg-primary text-primary-foreground shadow-lg" : "glass text-foreground"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block font-display text-3xl font-semibold tracking-tighter tabular-nums">
                        {formatted.clock}
                        {formatted.period && (
                          <span className="ml-1.5 text-sm font-medium tracking-normal opacity-70">
                            {formatted.period}
                          </span>
                        )}
                      </span>
                      <span className="block truncate text-sm opacity-75">
                        {row.name} · {row.note}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1 text-sm">
                      <span className="flex items-center gap-1 font-semibold">
                        {selected && <CheckIcon />}
                        {formatDuration(row.minutes)}
                      </span>
                      <span className="text-xs opacity-75">
                        {idx === plan.recommendedIdx ? `Suggested · ${row.quality}` : row.quality}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {selectedRow && now && (
        <SleepWindowCard row={selectedRow} now={now} showCaffeine={mode !== "nap"} use24Hour={use24h} />
      )}

      <details className="glass group mt-6 rounded-[1.75rem] px-5 py-4" open>
        <summary className="flex cursor-pointer list-none items-center justify-between font-display text-xl font-semibold text-foreground [&::-webkit-details-marker]:hidden">
          Customize your plan
          <LucideIcon2 />
        </summary>
        {mode !== "nap" && (
          <div className="mt-4">
            <p className="text-sm font-medium text-foreground">How are you feeling?</p>
            <div role="group" aria-label="How are you feeling?" className="mt-2 flex gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={settings.mood === m.id}
                  onClick={() => updateSettings({ mood: m.id })}
                  className={`h-10 flex-1 rounded-full text-sm font-medium transition-colors ${
                    settings.mood === m.id ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}
        {mode !== "nap" && (
          <div className="mt-5">
            <p className="flex justify-between text-sm font-medium text-foreground">
              Time to fall asleep
              <span data-testid="buffer-value">{settings.buffer === 0 ? "None" : `${settings.buffer} min`}</span>
            </p>
            <RangeSlider
              ariaLabel="Time to fall asleep"
              min={0}
              max={30}
              step={5}
              value={settings.buffer}
              onChange={(val) => updateSettings({ buffer: val })}
              className="mt-3 py-2"
            />
          </div>
        )}
        <div className="mt-5">
          <p className="flex justify-between text-sm font-medium text-foreground">
            Cycle length
            <span data-testid="cycle-value">{settings.cycleLength} min</span>
          </p>
          <RangeSlider
            ariaLabel="Cycle length"
            min={80}
            max={110}
            step={5}
            value={settings.cycleLength}
            onChange={(val) => updateSettings({ cycleLength: val })}
            className="mt-3 py-2"
          />
        </div>
      </details>

      <details className="glass group mt-3 rounded-[1.75rem] px-5 py-4">
        <summary className="flex cursor-pointer list-none items-center justify-between font-display text-xl font-semibold text-foreground [&::-webkit-details-marker]:hidden">
          How does this work?
          <LucideIcon2 />
        </summary>
        <p className="mt-3 text-sm text-muted-foreground">
          Sleep has a rhythm of its own. Lull uses your cycle length and time to fall asleep to estimate sleep windows.
          Actual sleep cycles vary; these times are a starting point, not a measurement of your sleep.
        </p>
        <dl className="mt-4 flex flex-col gap-3 text-sm">
          <div>
            <dt className="flex items-center gap-2 font-semibold text-foreground">
              <span className="size-2.5 rounded-full bg-blob-blue" /> Light sleep
            </dt>
            <dd className="mt-0.5 text-muted-foreground">
              Entry point of every cycle. Heart rate slows, muscles relax — easy to wake without grogginess.
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-2 font-semibold text-foreground">
              <span className="size-2.5 rounded-full bg-blob-violet" /> Deep sleep
            </dt>
            <dd className="mt-0.5 text-muted-foreground">
              Body repairs tissue and strengthens immunity. Heaviest in early cycles — waking here causes grogginess.
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-2 font-semibold text-foreground">
              <span className="size-2.5 rounded-full bg-blob-amber" /> REM sleep
            </dt>
            <dd className="mt-0.5 text-muted-foreground">
              Dreams and emotional processing. REM windows grow longer each cycle — why mornings feel dream-heavy.
            </dd>
          </div>
        </dl>
      </details>

      <p className="mt-4 text-center text-xs text-muted-foreground">{siteContent.footerDisclaimer}</p>
    </main>
  );
}

function CheckIcon() {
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
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
