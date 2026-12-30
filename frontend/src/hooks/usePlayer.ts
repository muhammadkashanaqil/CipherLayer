import { useCallback, useEffect, useState } from "react";

export const SPEEDS = [
  { label: "Slow", ms: 1400 },
  { label: "Normal", ms: 800 },
  { label: "Fast", ms: 300 },
] as const;

/** Step-through controller with auto-play. `total` is the number of steps. */
export function usePlayer(total: number, initialSpeed = 1) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(initialSpeed);

  const last = Math.max(0, total - 1);

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [total]);

  useEffect(() => {
    if (!playing) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setIndex((i) => Math.min(i + 1, last)), SPEEDS[speed].ms);
    return () => clearTimeout(t);
  }, [playing, index, last, speed]);

  const goTo = useCallback((i: number) => setIndex(Math.min(Math.max(0, i), last)), [last]);
  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);
  const first = useCallback(() => {
    setPlaying(false);
    goTo(0);
  }, [goTo]);
  const end = useCallback(() => {
    setPlaying(false);
    goTo(last);
  }, [goTo, last]);
  const toggle = useCallback(() => {
    if (playing) return setPlaying(false);
    if (index >= last) setIndex(0);            // pressing play at the end starts over
    setPlaying(true);
  }, [playing, index, last]);

  return { index, playing, speed, setSpeed, goTo, next, prev, first, end, toggle, last };
}
