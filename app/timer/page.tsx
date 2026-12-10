import type { Metadata } from "next";
import TimerView from "@/components/timer/TimerView";

export const metadata: Metadata = {
  title: "Timer — Lull",
  description: "A calm countdown timer for naps, wind-downs and full sleep cycles.",
};

export default function TimerPage() {
  return (
    <main className="flex flex-1 flex-col">
      <TimerView />
    </main>
  );
}
