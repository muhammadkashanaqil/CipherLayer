import { useCallback, useRef, useState } from "react";
import { errorMessage } from "../lib/api";

interface State<R> {
  data: R | null;
  error: string | null;
  loading: boolean;
}

/** Runs one attack at a time; a late answer from an older run is ignored. */
export function useAttack<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const [state, setState] = useState<State<R>>({ data: null, error: null, loading: false });
  const latest = useRef(0);

  const run = useCallback(
    async (...args: A) => {
      const id = ++latest.current;
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const data = await fn(...args);
        if (id === latest.current) setState({ data, error: null, loading: false });
      } catch (e) {
        if (id === latest.current) setState({ data: null, error: errorMessage(e), loading: false });
      }
    },
    [fn],
  );

  const reset = useCallback(() => {
    latest.current += 1;
    setState({ data: null, error: null, loading: false });
  }, []);

  return { ...state, run, reset };
}
