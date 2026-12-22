/**
 * Keeps the tabs of one browser in step about the session: the last activity time, sign-in and
 * sign-out. Only timestamps and event names are sent, never patient data or tokens. Uses
 * BroadcastChannel, or `storage` events where it is missing. Neither delivers to the sending tab.
 */
export type SessionMessage =
  | { type: "activity"; at: number }
  | { type: "signout"; reason: "timeout" | "signout" }
  | { type: "signin" };

const CHANNEL = "diagone-session";
const STORAGE_KEY = "diagone:session-event";

function isMessage(value: unknown): value is SessionMessage {
  if (typeof value !== "object" || value === null) return false;
  const m = value as Record<string, unknown>;
  if (m.type === "activity") return typeof m.at === "number";
  if (m.type === "signout") return m.reason === "timeout" || m.reason === "signout";
  return m.type === "signin";
}

export interface SessionSync {
  post: (message: SessionMessage) => void;
  close: () => void;
}

export function openSessionSync(onMessage: (message: SessionMessage) => void): SessionSync {
  if (typeof window === "undefined") return { post: () => undefined, close: () => undefined };

  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      if (isMessage(event.data)) onMessage(event.data);
    };
    return { post: (message) => channel.postMessage(message), close: () => channel.close() };
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      const parsed: unknown = JSON.parse(event.newValue);
      if (isMessage(parsed)) onMessage(parsed);
    } catch {
      // Not ours.
    }
  };
  window.addEventListener("storage", onStorage);
  return {
    // A nonce makes repeated messages count as a change, so the event fires every time.
    post: (message) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...message, nonce: Math.random() }));
      } catch {
        // Storage can be full or disabled; the tabs then keep their own timers.
      }
    },
    close: () => window.removeEventListener("storage", onStorage),
  };
}
