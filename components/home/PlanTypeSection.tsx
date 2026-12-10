"use client";

import type { PlanMode } from "@/lib/lull/types";

const MODES: Array<{ id: PlanMode; label: string }> = [
  { id: "wake", label: "Wake up" },
  { id: "sleep", label: "Sleep" },
  { id: "nap", label: "Nap" },
];

export default function PlanTypeSection({
  mode,
  onModeChange,
}: {
  mode: PlanMode;
  onModeChange: (mode: PlanMode) => void;
}) {
  return (
    <nav aria-label="Plan type" className="glass mt-5 flex gap-1 rounded-full p-1.5">
      {MODES.map((item) => {
        const active = mode === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onModeChange(item.id)}
            aria-current={active ? "page" : undefined}
            className={`flex h-11 flex-1 items-center justify-center rounded-full text-sm font-medium ${
              active ? "bg-primary text-primary-foreground shadow-lg" : "text-muted-foreground"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
