"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True after hydration, false during server rendering. Safe for portals. */
export function useMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
