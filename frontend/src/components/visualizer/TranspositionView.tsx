import { transpositionGrid, type TranspositionTrace } from "../../lib/trace";

export default function TranspositionView({ trace, index }: { trace: TranspositionTrace; index: number }) {
  const { keyword, ranks, notes } = trace.meta;
  const step = trace.steps[index];
  const encrypt = trace.mode === "encrypt";
  const grid = transpositionGrid(trace, index);
  const finished = index >= trace.steps.length - 1;

  return (
    <div className="space-y-5">
      <p className="text-slate-600 dark:text-slate-300">
        {encrypt
          ? "The text is written into rows under the keyword. The columns are then read from top to bottom in the alphabetical order of the keyword's letters. The letters are only moved, never changed."
          : "The received text is cut into columns, which are placed back under the keyword in alphabetical order. Reading the finished grid row by row gives the original text."}
      </p>

      <div role="status" aria-live="polite" className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950">
        <p className="text-sm text-indigo-900 dark:text-indigo-200">
          Step {index + 1} of {trace.steps.length}
        </p>
        <p className="mt-1 text-lg font-semibold">
          {encrypt
            ? `Read column ${step.column_index + 1} (key letter ${step.key_letter}, rank ${step.rank}) downwards: ${step.column_letters}`
            : `Place ${step.column_letters} into column ${step.column_index + 1} (key letter ${step.key_letter}, rank ${step.rank})`}
        </p>
      </div>

      <div className="overflow-x-auto pb-2" aria-hidden="true">
        <table className="border-separate border-spacing-1">
          <thead>
            <tr>
              {keyword.split("").map((k, c) => (
                <th key={c} className={`h-9 w-10 rounded-md font-mono ${grid.activeColumn === c ? "bg-indigo-600 text-white" : "bg-slate-200 dark:bg-slate-700"}`}>
                  {k}
                </th>
              ))}
            </tr>
            <tr>
              {ranks.map((rk, c) => (
                <th key={c} className="text-xs font-normal text-slate-500 dark:text-slate-400">#{rk}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.cells.map((row, r) => (
              <tr key={r}>
                {row.map((ch, c) => {
                  const active = grid.activeColumn === c;
                  const done = grid.doneColumns.has(c);
                  return (
                    <td
                      key={c}
                      className={[
                        "h-10 w-10 rounded-md text-center font-mono text-lg",
                        active ? "bg-indigo-200 font-bold dark:bg-indigo-800" : done ? "bg-emerald-100 dark:bg-emerald-900" : "bg-slate-100 dark:bg-slate-800",
                        ch === null ? "text-slate-300 dark:text-slate-600" : "",
                      ].join(" ")}
                    >
                      {ch ?? "·"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {encrypt ? (
        <p className="font-mono text-sm break-all">
          <span className="font-sans text-slate-500 dark:text-slate-400">Columns read so far: </span>
          {trace.steps.slice(0, index + 1).map((s) => s.column_letters).join(" ")}
        </p>
      ) : (
        finished && (
          <p className="font-mono text-sm break-all">
            <span className="font-sans text-slate-500 dark:text-slate-400">Reading the grid row by row: </span>
            {trace.output}
          </p>
        )
      )}

      {notes.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300" aria-label="Preparation notes">
          {notes.map((n, i) => <li key={i}>{n}</li>)}
        </ul>
      )}
    </div>
  );
}
