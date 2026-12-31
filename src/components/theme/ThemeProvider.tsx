"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { THEME_STORAGE_KEY as STORAGE_KEY } from "@/lib/theme-script";

export type Theme = "light" | "dark";

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
    updateCallbackDone: Promise<void>;
  };
};

type ThemeContextValue = {
  theme: Theme;
  toggleTheme: (origin?: { x: number; y: number }) => void;
  setTheme: (next: Theme, origin?: { x: number; y: number }) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export { THEME_INIT_SCRIPT } from "@/lib/theme-script";

function readStoredTheme(): Theme {
  if (typeof document === "undefined") return "light";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // Storage can be unavailable in private browsing; fall through.
  }
  const attr = document.documentElement.dataset.theme;
  if (attr === "dark" || attr === "light") return attr;
  return "light";
}

const themeListeners = new Set<() => void>();

function notifyThemeChange() {
  for (const listener of themeListeners) listener();
}

function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    const next = readStoredTheme();
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Ignore storage failures — the toggle still works for this page view.
  }
  notifyThemeChange();
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Circular clip-path reveal of the incoming theme. Uses the View Transitions
 * API where available (so the real DOM is snapshotted), with a lightweight
 * expanding overlay fallback for browsers without it.
 */
function revealTheme(next: Theme, origin?: { x: number; y: number }) {
  const doc = document as ViewTransitionDocument;
  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? 40;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

  if (doc.startViewTransition && !prefersReducedMotion()) {
    const transition = doc.startViewTransition(() => {
      flushSync(() => applyTheme(next));
    });
    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 520,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          } as KeyframeAnimationOptions,
        );
      })
      .catch(() => {
        // Transition aborted; the theme change already committed.
      });
    return;
  }

  if (prefersReducedMotion()) {
    applyTheme(next);
    return;
  }

  // Fallback: wash the incoming background across the viewport in a circle,
  // then commit the theme underneath it.
  const overlay = document.createElement("div");
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.cssText = `position:fixed;inset:0;z-index:99999;pointer-events:none;background:${
    next === "dark" ? "#0b1220" : "#fff8f1"
  };clip-path:circle(0px at ${x}px ${y}px);`;
  document.body.appendChild(overlay);
  const animation = overlay.animate(
    [
      { clipPath: `circle(0px at ${x}px ${y}px)` },
      { clipPath: `circle(${radius}px at ${x}px ${y}px)` },
    ],
    { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
  );
  animation.onfinish = () => {
    applyTheme(next);
    overlay.remove();
  };
  animation.oncancel = () => overlay.remove();
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore<Theme>(
    subscribeTheme,
    readStoredTheme,
    () => "light",
  );

  useEffect(() => {
    const initial = readStoredTheme();
    document.documentElement.dataset.theme = initial;
    document.documentElement.style.colorScheme = initial;
  }, []);

  const setTheme = useCallback((next: Theme, origin?: { x: number; y: number }) => {
    revealTheme(next, origin);
  }, []);

  const toggleTheme = useCallback((origin?: { x: number; y: number }) => {
    const next: Theme = readStoredTheme() === "dark" ? "light" : "dark";
    revealTheme(next, origin);
  }, []);

  const value = useMemo(() => ({ theme, toggleTheme, setTheme }), [theme, toggleTheme, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return context;
}
