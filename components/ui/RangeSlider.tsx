"use client";

import React, { useRef } from "react";

interface RangeSliderProps {
  ariaLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  className?: string;
}

export default function RangeSlider({
  ariaLabel,
  min,
  max,
  step,
  value,
  onChange,
  className = "",
}: RangeSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const startRef = useRef<{ x: number; y: number; active: boolean } | null>(null);
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const raw = min + ratio * (max - min);
    const snapped = Math.round((raw - min) / step) * step + min;
    const clamped = Math.min(max, Math.max(min, snapped));
    onChange(clamped);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    startRef.current = { x: e.clientX, y: e.clientY, active: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = startRef.current;
    if (!start) return;
    if (!start.active) {
      const dx = Math.abs(e.clientX - start.x);
      const dy = Math.abs(e.clientY - start.y);
      if (dy > dx && dy > 6) {
        startRef.current = null;
        return;
      }
      if (dx > 4) {
        start.active = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
    if (start.active) {
      updateFromClientX(e.clientX);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = startRef.current;
    startRef.current = null;
    if (!start) return;
    if (!start.active && Math.hypot(e.clientX - start.x, e.clientY - start.y) <= 8) {
      updateFromClientX(e.clientX);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChange(Math.max(min, value - step));
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChange(Math.min(max, value + step));
    } else if (e.key === "Home") {
      e.preventDefault();
      onChange(min);
    } else if (e.key === "End") {
      e.preventDefault();
      onChange(max);
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`relative flex w-full cursor-pointer touch-pan-y select-none items-center ${className}`}
    >
      <div className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-primary/20">
        <div className="absolute inset-y-0 left-0 bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <span
        className="pointer-events-none absolute block h-4 w-4 -translate-x-1/2 rounded-full border border-primary/50 bg-background shadow transition-colors"
        style={{ left: `${pct}%` }}
      />
    </div>
  );
}
