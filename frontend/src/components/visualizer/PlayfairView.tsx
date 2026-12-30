import { RULE_STYLE, findInGrid, type PlayfairTrace } from "../../lib/trace";

export default function PlayfairView({ trace, index }: { trace: PlayfairTrace; index: number }) {
  const { grid, digraphs, notes } = trace.meta;
  const step = trace.steps[index];
  const styles = trace.mode === "encrypt" ? RULE_STYLE : {
    ...RULE_STYLE,
    "same row": { ...RULE_STYLE["same row"], label: "Same row: shift left" },
    "same column": { ...RULE_STYLE["same column"], label: "Same column: shift up" },
  };
  const style = styles[step.rule];

  const inCells = step.positions.map(([r, c]) => `${r},${c}`);
  const outCells = step.output_pair.split("").map((ch) => findInGrid(grid, ch)).filter(Boolean).map((p) => `${p![0]},${p![1]}`);

  return (
    <div className="space-y-5">
      <p className="text-slate-600 dark:text-slate-300">
        The text is cut into pairs of letters. Each pair is {trace.mode === "encrypt" ? "encrypted" : "decrypted"} using its positions in the 5×5 grid built from the key (I and J share a cell).
      </p>

      <div className="grid gap-6 md:grid-cols-[auto_1fr]">
        <div aria-hidden="true">
          <div className="inline-grid grid-cols-5 gap-1">
            {grid.flatMap((row, r) =>
              row.split("").map((ch, c) => {
                const key = `${r},${c}`;
                const isIn = inCells.includes(key);
                const isOut = outCells.includes(key);
                return (
                  <span
                    key={key}
                    className={[
                      "flex size-9 sm:size-11 items-center justify-center rounded-md border font-mono text-lg font-semibold",
                      isIn ? `${style.cell} border-slate-900 dark:border-white` : "border-slate-200 dark:border-slate-700",
                      isOut && !isIn ? "border-emerald-600 bg-emerald-200 dark:bg-emerald-800" : "",
                      isOut && isIn ? "ring-2 ring-emerald-500" : "",
                    ].join(" ")}
                  >
                    {ch}
                  </span>
                );
              }),
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div role="status" aria-live="polite" className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950">
            <p className="text-sm text-indigo-900 dark:text-indigo-200">
              Pair {index + 1} of {trace.steps.length}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold">
              {step.input_pair} <span aria-hidden="true">→</span><span className="sr-only"> becomes </span> {step.output_pair}
            </p>
            <span className={`mt-2 inline-block rounded-full px-3 py-1 text-sm font-semibold ${style.chip}`}>{style.label}</span>
            <p className="mt-2 text-sm text-indigo-900 dark:text-indigo-200">{step.explanation}</p>
          </div>

          <div>
            <p className="mb-1 text-sm font-medium">{trace.mode === "encrypt" ? "Prepared pairs" : "Pairs"}</p>
            <ol className="flex flex-wrap gap-1" aria-label="Letter pairs">
              {digraphs.map((d, i) => (
                <li
                  key={i}
                  aria-current={i === index ? "step" : undefined}
                  className={`rounded-md px-2 py-1 font-mono text-sm ${
                    i === index ? "bg-indigo-600 font-bold text-white" : i < index ? "bg-emerald-100 dark:bg-emerald-900" : "bg-slate-100 dark:bg-slate-800"
                  }`}
                >
                  {d}
                </li>
              ))}
            </ol>
          </div>

          {notes.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300" aria-label="Preparation notes">
              {notes.map((n, i) => <li key={i}>{n}</li>)}
            </ul>
          )}

          <ul className="flex flex-wrap gap-2 text-xs" aria-hidden="true">
            {Object.values(styles).map((s) => (
              <li key={s.label} className={`rounded-full px-2 py-1 ${s.chip}`}>{s.label}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
