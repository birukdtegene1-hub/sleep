import type { Metadata } from "next";
import UnwindView from "@/components/unwind/UnwindView";

export const metadata: Metadata = {
  title: "Wind down — Lull",
  description: "Soft rain, noise, ocean or piano, and a 4-7-8 breathing guide to slow down before sleep.",
};

export default function UnwindPage() {
  return (
    <main className="flex flex-1 flex-col">
      <UnwindView />
    </main>
  );
}
