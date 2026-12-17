"use client";
import * as React from "react";

/** Simulates network latency so loading skeletons are visible in the mockup. */
export function useSimulatedLoad(key: string, ms = 450): boolean {
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  React.useEffect(() => {
    const t = window.setTimeout(() => setLoadedKey(key), ms);
    return () => window.clearTimeout(t);
  }, [key, ms]);
  return loadedKey !== key;
}
