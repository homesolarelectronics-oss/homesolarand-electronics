"use client";

import { motion } from "framer-motion";
import { SPRING_SNAPPY } from "@/lib/motion";

/**
 * Hamburger ↔ close glyph. The three bars rotate/translate into an X with
 * spring physics, so toggling mid-animation redirects smoothly.
 */
export function MenuToggleIcon({
  open,
  className = "h-5 w-5",
}: {
  open: boolean;
  className?: string;
}) {
  const bar = "absolute left-1/2 top-1/2 -ml-[9px] -mt-[0.9px] h-[1.8px] w-[18px] rounded-full bg-current";
  return (
    <span className={`relative inline-block ${className}`} aria-hidden="true">
      <motion.span
        className={bar}
        initial={false}
        animate={{ y: open ? 0 : -6, rotate: open ? 45 : 0 }}
        transition={SPRING_SNAPPY}
      />
      <motion.span
        className={bar}
        initial={false}
        animate={{ opacity: open ? 0 : 1, scaleX: open ? 0.2 : 1 }}
        transition={SPRING_SNAPPY}
      />
      <motion.span
        className={bar}
        initial={false}
        animate={{ y: open ? 0 : 6, rotate: open ? -45 : 0 }}
        transition={SPRING_SNAPPY}
      />
    </span>
  );
}

const PLAY_LEFT = "M7 4 L12 7.7 L12 16.3 L7 20 Z";
const PLAY_RIGHT = "M12 7.7 L20 12 L20 12.01 L12 16.3 Z";
const PAUSE_LEFT = "M6 4 L10 4 L10 20 L6 20 Z";
const PAUSE_RIGHT = "M14 4 L18 4 L18 20 L14 20 Z";

/**
 * Play ↔ pause morph. Both states are two 4-point polygons with the same
 * command structure, so the SVG path data interpolates cleanly.
 */
export function PlayPauseIcon({
  playing,
  className = "h-4 w-4",
}: {
  playing: boolean;
  className?: string;
}) {
  const transition = { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const };
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <motion.path
        initial={false}
        animate={{ d: playing ? PAUSE_LEFT : PLAY_LEFT }}
        transition={transition}
      />
      <motion.path
        initial={false}
        animate={{ d: playing ? PAUSE_RIGHT : PLAY_RIGHT }}
        transition={transition}
      />
    </svg>
  );
}
