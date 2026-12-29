"use client";

import * as React from "react";
import { THEME_KEY as KEY } from "@/lib/theme-boot";

/**
 * Light or dark display, a per-browser preference. Only this word is stored, never patient or order data.
 * The choice lives on <html data-theme>, which the tokens in app/globals.css read.
 */
export type Theme = "light" | "dark";

function read(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

export function useTheme() {
  const theme = React.useSyncExternalStore(
    subscribe,
    read,
    () => "light" as Theme,
  );
  const setTheme = React.useCallback((next: Theme) => {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode: the choice lasts for this page only.
    }
  }, []);
  return {
    theme,
    setTheme,
    toggle: () => setTheme(theme === "dark" ? "light" : "dark"),
  };
}
