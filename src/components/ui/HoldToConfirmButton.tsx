"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

/**
 * Destructive-action button that requires holding the pointer (or Space /
 * Enter) while a fill sweeps across the button. Releasing early snaps the
 * fill back smoothly so accidental taps never fire the mutation.
 */
export function HoldToConfirmButton({
  onConfirm,
  label,
  holdLabel = "Hold to confirm",
  pendingLabel = "Working…",
  duration = 900,
  disabled = false,
  pending = false,
  className = "",
  fillClassName = "bg-white/25",
}: {
  onConfirm: () => void;
  label: string;
  holdLabel?: string;
  pendingLabel?: string;
  duration?: number;
  disabled?: boolean;
  pending?: boolean;
  className?: string;
  fillClassName?: string;
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const frameRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const completedRef = useRef(false);

  const stop = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  const begin = useCallback(() => {
    if (disabled || pending || holding) return;
    completedRef.current = false;
    startedAtRef.current = performance.now();
    setHolding(true);
    const tick = (now: number) => {
      const next = Math.min(1, (now - startedAtRef.current) / duration);
      setProgress(next);
      if (next >= 1) {
        if (!completedRef.current) {
          completedRef.current = true;
          frameRef.current = null;
          setHolding(false);
          setProgress(1);
          onConfirm();
        }
        return;
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [disabled, duration, holding, onConfirm, pending]);

  useEffect(() => {
    if (!holding) return;
    const cancel = () => stop();
    window.addEventListener("pointerup", cancel);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("pointerup", cancel);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [holding, stop]);

  const prevent = useCallback((event: React.SyntheticEvent) => event.preventDefault(), []);

  return (
    <button
      type="button"
      disabled={disabled || pending}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        begin();
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onKeyDown={(event) => {
        if ((event.key === " " || event.key === "Enter") && !event.repeat) {
          event.preventDefault();
          begin();
        }
      }}
      onKeyUp={(event) => {
        if (event.key === " " || event.key === "Enter") stop();
      }}
      onContextMenu={prevent}
      aria-label={`${holdLabel}: ${label}`}
      className={`relative inline-flex h-9 select-none items-center justify-center gap-1.5 overflow-hidden rounded-[6px] px-4 text-[13px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-75 ease-linear ${fillClassName}`}
        style={{ width: `${progress * 100}%` }}
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
        {pending ? pendingLabel : holding || progress > 0 ? holdLabel : label}
      </span>
    </button>
  );
}
