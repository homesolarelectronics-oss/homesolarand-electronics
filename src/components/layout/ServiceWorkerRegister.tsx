"use client";

import { useEffect } from "react";

/**
 * Registers the storefront service worker in production only, after load, so
 * the first paint is never blocked. The worker itself decides what to cache and
 * honours the remote kill switch.
 *
 * When a previously installed worker is replaced (new deployment), the new
 * worker claims this tab immediately; reload once so the fresh HTML and asset
 * manifest replace whatever the old worker had served.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const container = navigator.serviceWorker;
    const hadController = Boolean(container.controller);
    let reloaded = false;

    const onControllerChange = () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      window.location.reload();
    };
    container.addEventListener("controllerchange", onControllerChange);

    const register = () => {
      container
        .register("/sw.js", { scope: "/" })
        .then((registration) => registration.update())
        .catch(() => {
          // A failed registration must never break the storefront.
        });
    };

    const registerOnLoad = () => {
      window.setTimeout(register, 0);
    };
    if (document.readyState !== "complete") {
      window.addEventListener("load", registerOnLoad, { once: true });
      return () => {
        window.removeEventListener("load", registerOnLoad);
        container.removeEventListener("controllerchange", onControllerChange);
      };
    }
    const timer = window.setTimeout(register, 0);
    return () => {
      window.clearTimeout(timer);
      container.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  return null;
}
