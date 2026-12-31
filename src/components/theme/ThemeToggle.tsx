"use client";

import { motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { SPRING_SNAPPY } from "@/lib/motion";

/** Light/dark toggle with a circular reveal from the button's position. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";

  return (
    <button
      type="button"
      onClick={(event) => toggleTheme({ x: event.clientX, y: event.clientY })}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-white text-navy transition-colors hover:border-brand hover:text-brand ${className}`}
    >
      <motion.span
        className="relative flex h-[18px] w-[18px] items-center justify-center"
        animate={{ rotate: dark ? 180 : 0 }}
        transition={SPRING_SNAPPY}
      >
        <motion.span
          className="absolute inset-0 flex items-center justify-center"
          animate={{ opacity: dark ? 0 : 1, scale: dark ? 0.4 : 1, rotate: dark ? -90 : 0 }}
          transition={SPRING_SNAPPY}
        >
          <Sun className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
        </motion.span>
        <motion.span
          className="absolute inset-0 flex items-center justify-center"
          animate={{ opacity: dark ? 1 : 0, scale: dark ? 1 : 0.4, rotate: dark ? 0 : 90 }}
          transition={SPRING_SNAPPY}
        >
          <Moon className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
        </motion.span>
      </motion.span>
    </button>
  );
}
