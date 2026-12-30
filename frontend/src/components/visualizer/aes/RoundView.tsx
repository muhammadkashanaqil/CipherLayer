import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { usePlayer } from "../../../hooks/usePlayer";
import PlayerControls from "../PlayerControls";
import { columnTerms, hex, hexByte, shiftSource, type Bytes, type Frame } from "./rounds";
import type { Sample } from "./example";

const notes = {
  AddRoundKey: "Combine every byte with the matching byte of this round’s key using XOR.",
  SubBytes: "Use each input byte to look up its replacement in the standard AES substitution table (S-box).",
  ShiftRows: "Rotate each row to the left by its row number. The first row stays in place.",
  MixColumns: "Combine the four bytes in each column using AES field multiplication and XOR.",
};

function explanation(frame: Frame, selected: number, roundKey: Bytes) {
  const { op, before, after } = frame;
  const input = hexByte(before[selected]);
  const out = hexByte(after[selected]);
  const row = selected % 4;
  switch (op) {
    case "AddRoundKey": return input + " ⊕ " + hexByte(roundKey[selected]) + " = " + out;
    case "SubBytes": return "S-box row " + input[0] + ", column " + input[1] + " → " + out;
    case "ShiftRows": return "Row " + row + " moves left " + row + " · " + hexByte(before[shiftSource(selected)]) + " → " + out;
    case "MixColumns": {
      const terms = columnTerms(before, selected).map(hexByte);
      return "Products in order · " + terms.join(" ⊕ ") + " = " + out;
    }
  }
}

function Matrix({ label, values, marked, select }: {
  label: string; values: Bytes; marked: number[]; select?: (i: number) => void;
}) {
  return (
    <div className="min-w-0 flex-1">
      <p className="micro muted mb-2 text-center">{label}</p>
      <div className="mx-auto grid max-w-48 grid-cols-4 gap-1" role="group" aria-label={label}>
        {Array.from({length: 16}, (_, cell) => {
          const i = cell % 4 * 4 + Math.floor(cell / 4);
          const value = hexByte(values[i]);
          const active = marked.includes(i);
          const style = "grid aspect-square place-items-center rounded-md font-mono text-xs font-bold sm:text-base " +
            (active ? select ? "bg-indigo-600 text-white" : "bg-teal-100 text-teal-950 ring-1 ring-teal-500 dark:bg-teal-900 dark:text-teal-50"
              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200");
          return select
            ? <button key={i} type="button" className={style + " hover:ring-2 hover:ring-indigo-400"} onClick={() => select(i)}
                aria-pressed={active} aria-label={"Output row " + (i % 4) + " column " + Math.floor(i / 4) + ", " + value}>{value}</button>
            : <span key={i} className={style}>{value}</span>;
        })}
      </div>
    </div>
  );
}

export default function RoundView({ sample, frames }: { sample: Sample; frames: Frame[] }) {
  const player = usePlayer(frames.length, 0);
  const [selected, setSelected] = useState(0);
  const frame = frames[player.index];
  const { op, round, before, after } = frame;
  const key = sample.keys[round];
  const column = selected - selected % 4;
  const marked = op === "MixColumns" ? [column, column + 1, column + 2, column + 3]
    : [op === "ShiftRows" ? shiftSource(selected) : selected];

  function jump(index: number) {
    if (player.playing) player.toggle();
    player.goTo(index);
  }
  return (
    <div className="space-y-4">
      <div className="inset-box space-y-4 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm font-bold" htmlFor="aes-round">Round</label>
          <select className="field w-auto! py-1.5!" id="aes-round" value={round}
            onChange={e => jump(frames.findIndex(f => f.round === Number(e.target.value)))}>
            {sample.keys.map((_, i) => <option value={i} key={i}>{i} / 14</option>)}
          </select>
          <label className="sr-only" htmlFor="aes-operation">Round operation</label>
          <select id="aes-operation" value={player.index} onChange={e => jump(Number(e.target.value))}
            className="field w-auto! py-1.5!">
            {frames.map((f, i) => f.round === round && <option key={i} value={i}>{f.op}</option>)}
          </select>
        </div>
        <PlayerControls player={player} total={frames.length}/>
      </div>
      <div>
        <h3 className="subheading" aria-live="polite">{round === 0 ? "Initial key addition" : "Round " + round} · {op}</h3>
        <p className="muted mt-1 text-sm">{notes[op]} {round === 14 && "The last round skips MixColumns."}</p>
      </div>
      <div className="mx-auto flex max-w-xl items-center justify-center gap-2 sm:gap-5">
        <Matrix label="Before" values={before} marked={marked}/>
        <ArrowRight aria-hidden="true" className="accent mt-5 hidden sm:block" size={24}/>
        <Matrix label="After" values={after} marked={[selected]} select={i => { setSelected(i); jump(player.index); }}/>
      </div>
      <div className="hint text-center">
        <p className="font-mono font-bold">{explanation(frame, selected, key)}</p>
        <p className="mt-1 text-xs">Select a byte in After to highlight its input. Read bytes down each column, then move right.</p>
        {op === "MixColumns" && <p className="mt-1 text-xs">Start at the selected row, wrap down the column and multiply by 02, 03, 01 and 01 in order.</p>}
      </div>
      <details className="inset-box p-3 text-sm">
        <summary className="font-bold">Round key {round} and the key schedule</summary>
        <p className="muted my-2">AES-256 expands eight 4-byte words into 60. Each group of four words forms one round key. The first two groups come directly from the practice key.</p>
        <p className="muted mb-3">For each later word, AES combines the word eight positions back with the previous word using XOR. Every eighth word uses rotation, substitution and a round constant on the previous word. Four words later it uses substitution alone.</p>
        {sample.keys.map((bytes, i) => (
          <p key={i} className={"flex gap-3 rounded p-1 font-mono text-xs " + (i === round ? "accent bg-indigo-100 font-bold dark:bg-indigo-950" : "")}>
            <span className="w-6 shrink-0">K{i}</span><span>{hex(bytes)}</span>
          </p>
        ))}
      </details>
    </div>
  );
}
