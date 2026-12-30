import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEEDS, usePlayer } from "./usePlayer";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("usePlayer", () => {
  it("starts at the first step, paused", () => {
    const { result } = renderHook(() => usePlayer(5));
    expect(result.current).toMatchObject({ index: 0, playing: false, last: 4 });
  });

  it("moves with next/prev and never leaves the valid range", () => {
    const { result } = renderHook(() => usePlayer(3));
    act(() => result.current.prev());
    expect(result.current.index).toBe(0);
    act(() => result.current.next());
    act(() => result.current.next());
    act(() => result.current.next());
    expect(result.current.index).toBe(2);
    act(() => result.current.goTo(99));
    expect(result.current.index).toBe(2);
    act(() => result.current.goTo(-5));
    expect(result.current.index).toBe(0);
  });

  it("jumps to the first and last step", () => {
    const { result } = renderHook(() => usePlayer(10));
    act(() => result.current.end());
    expect(result.current.index).toBe(9);
    act(() => result.current.first());
    expect(result.current.index).toBe(0);
  });

  it("auto-plays at the chosen speed and stops at the end", () => {
    const { result } = renderHook(() => usePlayer(3));
    act(() => result.current.toggle());
    expect(result.current.playing).toBe(true);
    act(() => void vi.advanceTimersByTime(SPEEDS[1].ms));
    expect(result.current.index).toBe(1);
    act(() => void vi.advanceTimersByTime(SPEEDS[1].ms));
    expect(result.current.index).toBe(2);
    act(() => void vi.advanceTimersByTime(SPEEDS[1].ms));
    expect(result.current).toMatchObject({ index: 2, playing: false });
  });

  it("can be paused part-way", () => {
    const { result } = renderHook(() => usePlayer(5));
    act(() => result.current.toggle());
    act(() => void vi.advanceTimersByTime(SPEEDS[1].ms));
    act(() => result.current.toggle());
    const at = result.current.index;
    act(() => void vi.advanceTimersByTime(10_000));
    expect(result.current.index).toBe(at);
    expect(result.current.playing).toBe(false);
  });

  it("uses the selected speed", () => {
    const { result } = renderHook(() => usePlayer(4));
    act(() => result.current.setSpeed(2));                  // Fast
    act(() => result.current.toggle());
    act(() => void vi.advanceTimersByTime(SPEEDS[2].ms));
    expect(result.current.index).toBe(1);
  });

  it("starts over when play is pressed at the end", () => {
    const { result } = renderHook(() => usePlayer(3));
    act(() => result.current.end());
    act(() => result.current.toggle());
    expect(result.current).toMatchObject({ index: 0, playing: true });
  });

  it("resets when the number of steps changes (a new trace)", () => {
    const { result, rerender } = renderHook(({ n }) => usePlayer(n), { initialProps: { n: 5 } });
    act(() => result.current.goTo(3));
    rerender({ n: 8 });
    expect(result.current).toMatchObject({ index: 0, playing: false });
  });

  it("handles a single-step trace", () => {
    const { result } = renderHook(() => usePlayer(1));
    act(() => result.current.next());
    expect(result.current.index).toBe(0);
    act(() => result.current.toggle());
    act(() => void vi.advanceTimersByTime(5000));
    expect(result.current.playing).toBe(false);
  });
});
