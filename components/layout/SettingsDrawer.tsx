"use client";

import { useEffect, useState } from "react";
import { useLull } from "@/components/LullProvider";
import RangeSlider from "@/components/ui/RangeSlider";
import Switch from "@/components/ui/Switch";
import { ALARM_TONES, previewAlarmTone, stopRingChime, triggerVibrationPattern, VIBRATION_PATTERNS } from "@/lib/lull/audio";
import { getNativeBridge } from "@/lib/lull/native-bridge";
import type { AlarmTone, ThemePreference, VibrationPattern } from "@/lib/lull/types";

const SNOOZE_OPTIONS = [5, 9, 10, 15];
const THEME_OPTIONS: Array<{ id: ThemePreference; label: string }> = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export default function SettingsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const {
    appSettings,
    updateAppSettings,
    settings,
    updateSettings,
    themePreference,
    setThemePreference,
    nativeStatus,
  } = useLull();
  const [previewingTone, setPreviewingTone] = useState<AlarmTone | null>(null);

  useEffect(() => {
    if (!open) {
      stopRingChime();
      setPreviewingTone(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      stopRingChime();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleToneSelect = (tone: AlarmTone) => {
    updateAppSettings({ alarmTone: tone });
    previewAlarmTone(tone, appSettings.alarmVolume);
    setPreviewingTone(tone);
    window.setTimeout(() => {
      setPreviewingTone((curr) => (curr === tone ? null : curr));
    }, 1500);
  };

  const handleVibrationSelect = (pattern: VibrationPattern) => {
    updateAppSettings({ vibrationPattern: pattern, vibrationEnabled: true });
    triggerVibrationPattern(pattern);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[2rem] border border-glass-border bg-background shadow-2xl"
      >
        <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-muted" />
        <div className="px-6 pb-8 pt-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold text-foreground">Settings</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Alarm sound, vibration, and sleep rhythm.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex size-10 items-center justify-center rounded-full bg-secondary text-foreground transition-transform active:scale-95"
            >
              <CloseIcon />
            </button>
          </div>

          {/* Alarm tone */}
          <section className="mt-6">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Alarm tone</h3>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              {ALARM_TONES.map((tone) => {
                const selected = appSettings.alarmTone === tone.id;
                const playing = previewingTone === tone.id;
                return (
                  <button
                    key={tone.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleToneSelect(tone.id)}
                    className={`flex flex-col items-start rounded-2xl px-3.5 py-3 text-left transition-colors ${
                      selected
                        ? "bg-primary text-primary-foreground shadow-md"
                        : "bg-secondary text-foreground"
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-1 text-[13px] font-semibold">
                      <span className="truncate">{tone.name}</span>
                      <SpeakerIcon playing={playing} />
                    </span>
                    <span className="mt-0.5 text-xs opacity-75">{tone.subtitle}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Alarm volume & fade-in */}
          <section className="mt-5 rounded-2xl bg-secondary p-4">
            <div className="flex items-center justify-between text-sm font-medium text-foreground">
              <span>Alarm volume</span>
              <span>{Math.round(appSettings.alarmVolume * 100)}%</span>
            </div>
            <RangeSlider
              ariaLabel="Alarm volume"
              min={30}
              max={100}
              step={5}
              value={Math.round(appSettings.alarmVolume * 100)}
              onChange={(val) => updateAppSettings({ alarmVolume: val / 100 })}
              className="mt-3 py-2"
            />
            <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
              <div>
                <p className="text-sm font-medium text-foreground">Gentle fade-in</p>
                <p className="text-xs text-muted-foreground">Gradually raise volume over 8 seconds</p>
              </div>
              <Switch
                checked={appSettings.gentleFadeIn}
                onCheckedChange={(v) => updateAppSettings({ gentleFadeIn: v })}
                ariaLabel="Gentle fade-in"
                className="scale-110"
              />
            </div>
          </section>

          {/* Vibration */}
          <section className="mt-5 rounded-2xl bg-secondary p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">Vibrate on alarm</p>
                <p className="text-xs text-muted-foreground">Pulse along with your alarm tone</p>
              </div>
              <Switch
                checked={appSettings.vibrationEnabled}
                onCheckedChange={(v) => updateAppSettings({ vibrationEnabled: v })}
                ariaLabel="Vibrate on alarm"
                className="scale-110"
              />
            </div>

            {appSettings.vibrationEnabled && (
              <div className="mt-3 flex gap-2 border-t border-border pt-3" role="group" aria-label="Vibration pattern">
                {VIBRATION_PATTERNS.map((vp) => {
                  const active = appSettings.vibrationPattern === vp.id;
                  return (
                    <button
                      key={vp.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleVibrationSelect(vp.id)}
                      className={`flex-1 rounded-full px-2.5 py-2 text-xs font-medium transition-colors ${
                        active ? "bg-primary text-primary-foreground" : "bg-card text-foreground"
                      }`}
                    >
                      {vp.name}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Snooze length */}
          <section className="mt-5">
            <p className="text-sm font-medium text-foreground">Snooze duration</p>
            <div className="mt-2 flex gap-2" role="group" aria-label="Snooze duration">
              {SNOOZE_OPTIONS.map((mins) => {
                const active = appSettings.snoozeMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateAppSettings({ snoozeMinutes: mins })}
                    className={`h-10 flex-1 rounded-full text-sm font-medium transition-colors ${
                      active ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
                    }`}
                  >
                    {mins} min
                  </button>
                );
              })}
            </div>
          </section>

          {/* Appearance & Clock */}
          <section className="mt-5 rounded-2xl bg-secondary p-4">
            <p className="text-sm font-medium text-foreground">Appearance</p>
            <div className="mt-2 flex gap-2" role="group" aria-label="Appearance">
              {THEME_OPTIONS.map((opt) => {
                const active = themePreference === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setThemePreference(opt.id)}
                    className={`h-9 flex-1 rounded-full text-xs font-semibold transition-colors ${
                      active ? "bg-primary text-primary-foreground" : "bg-card text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
              <div>
                <p className="text-sm font-medium text-foreground">24-hour clock</p>
                <p className="text-xs text-muted-foreground">Display times as 14:30 instead of 2:30 PM</p>
              </div>
              <Switch
                checked={appSettings.use24Hour}
                onCheckedChange={(v) => updateAppSettings({ use24Hour: v })}
                ariaLabel="24-hour clock"
                className="scale-110"
              />
            </div>
          </section>

          {/* Sleep rhythm defaults */}
          <section className="mt-5 rounded-2xl bg-secondary p-4">
            <div>
              <p className="flex justify-between text-sm font-medium text-foreground">
                <span>Time to fall asleep</span>
                <span>{settings.buffer === 0 ? "None" : `${settings.buffer} min`}</span>
              </p>
              <RangeSlider
                ariaLabel="Default time to fall asleep"
                min={0}
                max={30}
                step={5}
                value={settings.buffer}
                onChange={(val) => updateSettings({ buffer: val })}
                className="mt-2.5 py-2"
              />
            </div>
            <div className="mt-3 border-t border-border pt-3">
              <p className="flex justify-between text-sm font-medium text-foreground">
                <span>Sleep cycle length</span>
                <span>{settings.cycleLength} min</span>
              </p>
              <RangeSlider
                ariaLabel="Default sleep cycle length"
                min={80}
                max={110}
                step={5}
                value={settings.cycleLength}
                onChange={(val) => updateSettings({ cycleLength: val })}
                className="mt-2.5 py-2"
              />
            </div>
          </section>

          {nativeStatus.isNative && (
            <section className="mt-5 rounded-2xl border border-border px-4 py-3 text-xs text-muted-foreground">
              <div className="flex items-center justify-between gap-2">
                <span>
                  Background alarms:{" "}
                  <strong className="text-foreground">
                    {nativeStatus.notificationsEnabled && nativeStatus.canScheduleExactAlarms
                      ? "Ready"
                      : "Needs permission"}
                  </strong>
                </span>
                {(!nativeStatus.notificationsEnabled || !nativeStatus.canScheduleExactAlarms) && (
                  <button
                    type="button"
                    onClick={() => {
                      const bridge = getNativeBridge();
                      if (!nativeStatus.notificationsEnabled) bridge?.requestNotificationPermission?.();
                      else bridge?.openExactAlarmSettings?.();
                    }}
                    className="rounded-full bg-primary px-3 py-1 font-semibold text-primary-foreground"
                  >
                    Allow
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function SpeakerIcon({ playing }: { playing: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={playing ? "animate-pulse" : "opacity-65"}
      aria-hidden="true"
    >
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      {playing && <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />}
    </svg>
  );
}
