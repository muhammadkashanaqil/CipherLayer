import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { SPEEDS, type usePlayer } from "../../hooks/usePlayer";

type Player = ReturnType<typeof usePlayer>;

interface Props {
  player: Player;
  total: number;
}

const btn =
  "flex min-h-10 items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800";

export default function PlayerControls({ player, total }: Props) {
  const { index, playing, speed, setSpeed, goTo, next, prev, first, end, toggle } = player;
  function manual(change: () => void) {
    if (playing) toggle();
    change();
  }
  return (
    <div role="group" aria-label="Step controls" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid w-full max-w-[19rem] grid-cols-[1fr_1fr_2.2fr_1fr_1fr] gap-1 sm:gap-2">
          <button type="button" className={btn} onClick={first} disabled={index === 0} aria-label="First step"><SkipBack size={16}/></button>
          <button type="button" className={btn} onClick={() => manual(prev)} disabled={index === 0} aria-label="Previous step"><ChevronLeft size={18}/></button>
          <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"}
            className="flex items-center justify-center gap-1 rounded-lg bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-700 sm:text-sm">
            {playing ? <><Pause size={14}/>Pause</> : <><Play size={14}/>Play</>}
          </button>
          <button type="button" className={btn} onClick={() => manual(next)} disabled={index >= total - 1} aria-label="Next step"><ChevronRight size={18}/></button>
          <button type="button" className={btn} onClick={end} disabled={index >= total - 1} aria-label="Last step"><SkipForward size={16}/></button>
        </div>
        <label className="ml-auto flex items-center gap-2 text-sm">
          Speed
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900"
          >
            {SPEEDS.map((s, i) => (
              <option key={s.label} value={i}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={Math.max(0, total - 1)}
          value={index}
          onChange={(e) => manual(() => goTo(Number(e.target.value)))}
          aria-label="Step"
          aria-valuetext={`Step ${index + 1} of ${total}`}
          className="w-full min-w-0 accent-indigo-600"
        />
        <span className="shrink-0 text-sm font-medium tabular-nums" aria-hidden="true">
          {index + 1} / {total}
        </span>
      </div>
    </div>
  );
}
