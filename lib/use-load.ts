"use client";

import * as React from "react";

export type LoadStatus = "idle" | "loading" | "ready" | "error";

/**
 * Loads data when `key` changes, or when `reload` is called. A null key means "nothing to load".
 * Status is worked out from which request the stored result belongs to, so no state is set inside the effect.
 * `mutate` replaces the loaded data, for a change the API has just confirmed.
 */
export function useLoad<T>(key: string | null, load: () => Promise<T>) {
  const [attempt, setAttempt] = React.useState(0);
  const [result, setResult] = React.useState<{ requestKey: string; data?: T; error?: unknown } | null>(null);
  const requestKey = key === null ? null : `${key}#${attempt}`;
  const start = React.useEffectEvent(() => load());

  React.useEffect(() => {
    if (requestKey === null) return;
    let active = true;
    start().then(
      (data) => active && setResult({ requestKey, data }),
      (error: unknown) => active && setResult({ requestKey, error }),
    );
    return () => {
      active = false;
    };
  }, [requestKey]);

  const current = requestKey !== null && result?.requestKey === requestKey ? result : null;
  const status: LoadStatus = requestKey === null ? "idle" : !current ? "loading" : current.error !== undefined ? "error" : "ready";
  return {
    status,
    data: current && current.error === undefined ? current.data : undefined,
    error: current?.error,
    reload: React.useCallback(() => setAttempt((n) => n + 1), []),
    mutate: React.useCallback((data: T) => requestKey !== null && setResult({ requestKey, data }), [requestKey]),
  };
}
