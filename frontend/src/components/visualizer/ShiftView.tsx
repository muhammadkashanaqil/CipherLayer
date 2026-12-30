import { useEffect, useRef } from "react";
import type { AutokeyTrace, CaesarTrace, VigenereTrace } from "../../lib/trace";
import AlphabetStrip from "./AlphabetStrip";

type Props = { trace: CaesarTrace | VigenereTrace | AutokeyTrace; index: number };

function explain(trace: Props["trace"]): string {
  switch (trace.cipher) {
    case "caesar":
      return `Every letter moves ${trace.meta.shift} place${trace.meta.shift === 1 ? "" : "s"} along the alphabet.`;
    case "vigenere":
      return `The keyword ${trace.meta.key_letters} repeats along the text: ${trace.meta.repeated_key}.`;
    case "autokey":
      return `The primer ${trace.meta.primer} starts the key; after that, the message itself continues the key.`;
  }
}

export default function ShiftView({ trace, index }: Props) {
  const step = trace.steps[index];
  const sign = trace.mode === "encrypt" ? "+" : "−";
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView?.({ block: "nearest", inline: "center", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "instant" : "smooth" });
  }, [index]);

  const cell = "flex h-9 w-9 items-center justify-center rounded-md font-mono text-base";
  return (
    <div className="space-y-5">
      <p className="text-slate-600 dark:text-slate-300">{explain(trace)}</p>

      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950"
      >
        <p className="text-sm text-indigo-900 dark:text-indigo-200">
          Step {index + 1}: letter {step.input_char}
          {step.key_source && (
            <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-xs font-semibold dark:bg-slate-900">
              key from {step.key_source}
            </span>
          )}
        </p>
        <p className="mt-1 font-mono text-lg font-semibold break-words">{step.operation}</p>
      </div>

      <div className="flex gap-3" aria-hidden="true">
        <div className="shrink-0 space-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          <div className="flex h-9 items-center">Input</div>
          <div className="flex h-9 items-center">Key {sign}</div>
          <div className="flex h-9 items-center">Output</div>
        </div>
        <div className="overflow-x-auto pb-2">
          <div className="flex gap-1">
            {trace.steps.map((s, i) => {
              const active = i === index;
              const done = i <= index;
              return (
                <div
                  key={i}
                  ref={active ? activeRef : undefined}
                  className={`space-y-1 rounded-lg p-0.5 ${active ? "bg-indigo-200 dark:bg-indigo-800" : ""}`}
                >
                  <div className={`${cell} bg-slate-100 dark:bg-slate-800`}>{s.input_char}</div>
                  <div className={`${cell} ${done ? "bg-amber-100 dark:bg-amber-900" : "text-slate-300 dark:text-slate-600"}`}>
                    {done ? s.key_char : "·"}
                  </div>
                  <div className={`${cell} ${done ? "bg-emerald-100 font-bold dark:bg-emerald-900" : "text-slate-300 dark:text-slate-600"}`}>
                    {done ? s.output_char : "·"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <AlphabetStrip
        inputValue={step.input_value}
        outputValue={step.output_value}
        caption={`${step.input_char} ${sign} ${step.key_value} → ${step.output_char}`}
      />
    </div>
  );
}
