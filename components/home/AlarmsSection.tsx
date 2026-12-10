"use client";

import { useMemo, useState } from "react";
import { useLull } from "@/components/LullProvider";
import AlarmEditorDrawer from "@/components/home/AlarmEditorDrawer";
import LucideIcon3 from "@/components/icons/LucideIcon3";
import LucideIcon4 from "@/components/icons/LucideIcon4";
import Switch from "@/components/ui/Switch";
import siteContent from "@/content/site.json";
import { getNativeBridge } from "@/lib/lull/native-bridge";
import { findNextAlarm, formatDaysSummary, formatTimeUntil, parseTimeToMinutes, split12Hour } from "@/lib/lull/sleep-math";
import type { Alarm } from "@/lib/lull/types";

export default function AlarmsSection({ now }: { now: Date | null }) {
  const { alarms, hydrated, toggleAlarm, nativeStatus, appSettings } = useLull();
  const [editing, setEditing] = useState<Alarm | "new" | null>(null);

  const sorted = useMemo(
    () => [...alarms].sort((a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time)),
    [alarms],
  );
  const next = now ? findNextAlarm(alarms, now) : null;

  return (
    <section aria-labelledby="alarms-heading" className="mt-8">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h2 id="alarms-heading" className="font-display text-2xl font-semibold text-foreground">
            Alarms
          </h2>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <LucideIcon3 />
            <span data-testid="next-alarm" className="truncate">
              {next && now ? `Next alarm in ${formatTimeUntil(next.at.getTime() - now.getTime())}` : "No alarm set"}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg transition-transform active:scale-[0.97]"
        >
          <LucideIcon4 />
          New alarm
        </button>
      </div>

      {nativeStatus.isNative && (!nativeStatus.notificationsEnabled || !nativeStatus.canScheduleExactAlarms) && (
        <div className="glass mt-3 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs text-muted-foreground">
          <span>
            {!nativeStatus.notificationsEnabled
              ? "Allow notifications so alarms can show when Lull is closed."
              : "Allow exact alarms so Lull rings on the exact second."}
          </span>
          <button
            type="button"
            onClick={() => {
              const bridge = getNativeBridge();
              if (!nativeStatus.notificationsEnabled) {
                bridge?.requestNotificationPermission?.();
              } else {
                bridge?.openExactAlarmSettings?.();
              }
            }}
            className="shrink-0 rounded-full bg-primary px-3 py-1.5 font-semibold text-primary-foreground"
          >
            Allow
          </button>
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2.5">
        {hydrated &&
          sorted.map((alarm) => {
            const formatted = split12Hour(alarm.time, appSettings.use24Hour);
            const title = alarm.label || "Alarm";
            return (
              <article
                key={alarm.id}
                className={`glass grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-[1.75rem] px-5 py-3.5 transition-opacity ${
                  alarm.enabled ? "" : "opacity-70"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setEditing(alarm)}
                  aria-label={`Edit ${title} alarm at ${formatted.clock}${formatted.period ? ` ${formatted.period}` : ""}`}
                  className="min-w-0 text-left"
                >
                  <span className="block font-display text-4xl font-semibold tracking-tighter text-foreground tabular-nums">
                    {formatted.clock}
                    {formatted.period && (
                      <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">
                        {formatted.period}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                    {title} · {formatDaysSummary(alarm.days)}
                  </span>
                </button>
                <Switch
                  checked={alarm.enabled}
                  onCheckedChange={(enabled) => toggleAlarm(alarm.id, enabled)}
                  ariaLabel={`${title} alarm at ${formatted.clock}${formatted.period ? ` ${formatted.period}` : ""}`}
                  className="shrink-0 scale-125"
                />
              </article>
            );
          })}
        {hydrated && sorted.length === 0 && (
          <p className="glass rounded-[1.75rem] px-5 py-5 text-center text-sm text-muted-foreground">
            No alarms yet. Set one from your plan above, or add your own.
          </p>
        )}
      </div>

      <p className="mt-2.5 text-center text-xs text-muted-foreground">
        {nativeStatus.isNative ? siteContent.alarmNativeNote : siteContent.alarmWebNote}
      </p>

      <AlarmEditorDrawer target={editing} onClose={() => setEditing(null)} />
    </section>
  );
}
