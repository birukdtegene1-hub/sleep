"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import LucideIcon5 from "@/components/icons/LucideIcon5";
import LucideIcon6 from "@/components/icons/LucideIcon6";
import LucideIcon7 from "@/components/icons/LucideIcon7";
import { useLull } from "@/components/LullProvider";

const BASE_ITEM =
  "relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium text-muted-foreground transition-colors";
const ACTIVE_ITEM = "bg-primary !text-primary-foreground shadow-lg";

export default function Navigation() {
  const pathname = (usePathname() || "/").replace(/\/+$/, "") || "/";
  const { timer, sound } = useLull();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-5 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <div className="glass-strong flex w-full max-w-sm gap-1 rounded-full p-1.5">
        <Link
          className={`${BASE_ITEM} ${pathname === "/" ? ACTIVE_ITEM : ""}`}
          href="/"
          aria-current={pathname === "/" ? "page" : undefined}
        >
          <LucideIcon5 />
          Sleep
        </Link>
        <Link
          className={`${BASE_ITEM} ${pathname === "/timer" ? ACTIVE_ITEM : ""}`}
          href="/timer"
          aria-current={pathname === "/timer" ? "page" : undefined}
        >
          <LucideIcon6 />
          Timer
          {timer.endAt !== null && <span className="bg-brand absolute right-[30%] top-2.5 size-2 rounded-full" />}
        </Link>
        <Link
          className={`${BASE_ITEM} ${pathname === "/unwind" ? ACTIVE_ITEM : ""}`}
          href="/unwind"
          aria-current={pathname === "/unwind" ? "page" : undefined}
        >
          <LucideIcon7 />
          Wind down
          {sound !== null && <span className="bg-brand absolute right-[30%] top-2.5 size-2 rounded-full" />}
        </Link>
      </div>
    </nav>
  );
}
