"use client";

import {
  buildCycleStages,
  buildSleepBarSegments,
  computeCaffeineCutoff,
  dateToHHMM,
  format12Hour,
  formatDuration,
  type PlanRow,
} from "@/lib/lull/sleep-math";

export default function SleepWindowCard({
  row,
  now,
  showCaffeine,
  use24Hour = false,
}: {
  row: PlanRow;
  now: Date;
  showCaffeine: boolean;
  use24Hour?: boolean;
}) {
  const segments = buildSleepBarSegments(row.start, row.end);
  const nowPct = ((now.getHours() * 60 + now.getMinutes()) / 1440) * 100;
  const stages = row.cycles ? buildCycleStages(row.cycles) : [];

  return (
    <section aria-labelledby="window-heading" className="glass mt-6 rounded-[1.75rem] p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="window-heading" className="font-display text-xl font-semibold text-foreground">
          Your sleep window
        </h2>
        <p className="shrink-0 text-sm text-muted-foreground">
          {formatDuration(row.minutes)} · {row.cycles ? `${row.cycles} cycles` : row.name}
        </p>
      </div>
      <p className="mt-1 text-sm text-muted-foreground" data-testid="window-range">
        {format12Hour(dateToHHMM(row.start), use24Hour)} – {format12Hour(dateToHHMM(row.end), use24Hour)}
      </p>

      <div className="relative mt-4 h-5 rounded-full bg-secondary" aria-hidden="true">
        {segments.map((seg) => (
          <span
            key={seg.left}
            className="bg-brand absolute inset-y-0 rounded-full"
            style={{ left: `${seg.left}%`, width: `${Math.max(seg.width, 1.2)}%` }}
          />
        ))}
        <span className="absolute -inset-y-1 w-0.5 rounded-full bg-foreground" style={{ left: `${nowPct}%` }} />
      </div>
      <div className="mt-1.5 grid grid-cols-4 text-[11px] text-muted-foreground" aria-hidden="true">
        <span>12AM</span>
        <span>6AM</span>
        <span>12PM</span>
        <span>6PM</span>
      </div>

      {stages.length > 0 ? (
        <>
          <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {stages.map((s, idx) => (
              <span key={idx} className="flex flex-1">
                <span className="bg-blob-blue" style={{ flex: s.light }} />
                <span className="bg-blob-violet" style={{ flex: s.deep }} />
                <span className="bg-blob-amber" style={{ flex: s.rem }} />
              </span>
            ))}
          </div>
          <p className="mt-2 flex gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-blob-blue" /> Light
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-blob-violet" /> Deep
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-blob-amber" /> REM
            </span>
          </p>
        </>
      ) : (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="size-2 rounded-full bg-blob-blue" /> Light sleep only
        </p>
      )}

      {showCaffeine && (
        <p
          data-testid="caffeine"
          className="mt-4 flex items-center gap-2 rounded-full bg-secondary px-4 py-2.5 text-sm font-medium text-foreground"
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
            className="size-4"
            aria-hidden="true"
          >
            <path d="M10 2v2" />
            <path d="M14 2v2" />
            <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" />
            <path d="M6 2v2" />
          </svg>
          Caffeine cutoff ≈ {format12Hour(dateToHHMM(computeCaffeineCutoff(row.start)), use24Hour)}
        </p>
      )}
    </section>
  );
}
