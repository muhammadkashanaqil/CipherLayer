import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, errorMessage } from "../lib/api";

export type ServerStatus = "checking" | "waking" | "ready" | "error";

interface ServerStatusValue {
  status: ServerStatus;
  error: string | null;
  retry: () => void;
}

const Ctx = createContext<ServerStatusValue>({ status: "checking", error: null, retry: () => {} });

interface Props {
  children: ReactNode;
  /** After this long without an answer we tell the user the free server is waking up. */
  wakeAfterMs?: number;
  timeoutMs?: number;
}

/** Pings /api/health once on load so the free-tier backend wakes up while the user reads the page. */
export function ServerStatusProvider({ children, wakeAfterMs = 2500, timeoutMs = 75_000 }: Props) {
  const [status, setStatus] = useState<ServerStatus>("checking");
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus("checking");
    setError(null);
    const wakeTimer = setTimeout(() => {
      if (!cancelled) setStatus((s) => (s === "checking" ? "waking" : s));
    }, wakeAfterMs);

    api
      .health({ timeoutMs })
      .then(() => !cancelled && setStatus("ready"))
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(errorMessage(e));
        setStatus("error");
      })
      .finally(() => clearTimeout(wakeTimer));

    return () => {
      cancelled = true;
      clearTimeout(wakeTimer);
    };
  }, [attempt, wakeAfterMs, timeoutMs]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const value = useMemo(() => ({ status, error, retry }), [status, error, retry]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useServerStatus(): ServerStatusValue {
  return useContext(Ctx);
}
