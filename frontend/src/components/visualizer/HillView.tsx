import type { HillTrace } from "../../lib/trace";

function Matrix({ rows, label, highlight }: { rows: (string | number)[][]; label: string; highlight?: boolean }) {
  return (
    <div role="img" aria-label={label} className={`inline-flex items-stretch rounded-md ${highlight ? "bg-emerald-50 dark:bg-emerald-950" : ""}`}>
      <span aria-hidden="true" className="w-1.5 rounded-l-md border-y-2 border-l-2 border-slate-500" />
      <div className="grid gap-x-3 gap-y-1 px-2 py-1 font-mono text-base" style={{ gridTemplateColumns: `repeat(${rows[0].length}, minmax(1.75rem, auto))` }}>
        {rows.flatMap((row, r) => row.map((v, c) => <span key={`${r}-${c}`} className="text-center">{v}</span>))}
      </div>
      <span aria-hidden="true" className="w-1.5 rounded-r-md border-y-2 border-r-2 border-slate-500" />
    </div>
  );
}

export default function HillView({ trace, index }: { trace: HillTrace; index: number }) {
  const { meta } = trace;
  const step = trace.steps[index];
  const encrypt = trace.mode === "encrypt";
  const col = (v: (string | number)[]) => v.map((x) => [x]);
  const n = meta.block_size;

  return (
    <div className="space-y-5">
      <p className="text-slate-600 dark:text-slate-300">
        The text is cut into blocks of {n} letters. Each block (as numbers A=0 … Z=25) is multiplied by the{" "}
        {encrypt ? "key matrix" : "inverse key matrix"}, and the result is taken modulo 26.
      </p>

      <div role="status" aria-live="polite" className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950">
        <p className="text-sm text-indigo-900 dark:text-indigo-200">
          Block {index + 1} of {trace.steps.length}: <span className="font-mono font-bold">{step.input_chars}</span> →{" "}
          <span className="font-mono font-bold">{step.output_chars}</span>
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3 overflow-x-auto" aria-hidden="false">
          <Matrix rows={meta.matrix_used} label={encrypt ? "Key matrix" : "Inverse key matrix"} />
          <span aria-hidden="true" className="text-xl">×</span>
          <Matrix rows={col(step.input_vector)} label={`Input block ${step.input_chars}`} />
          <span aria-hidden="true" className="text-xl">=</span>
          <Matrix rows={col(step.output_vector)} label={`Output block ${step.output_chars}`} highlight />
        </div>

        <ol className="mt-3 space-y-1 font-mono text-sm" aria-label="Row calculations">
          {step.computations.map((c, i) => <li key={i}>{c}</li>)}
        </ol>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium">Blocks</p>
        <ol className="flex flex-wrap gap-1" aria-label="Blocks">
          {trace.steps.map((s, i) => (
            <li
              key={i}
              aria-current={i === index ? "step" : undefined}
              className={`rounded-md px-2 py-1 font-mono text-sm ${
                i === index ? "bg-indigo-600 font-bold text-white" : i < index ? "bg-emerald-100 dark:bg-emerald-900" : "bg-slate-100 dark:bg-slate-800"
              }`}
            >
              {i < index || i === index ? `${s.input_chars}→${s.output_chars}` : s.input_chars}
            </li>
          ))}
        </ol>
      </div>

      {meta.notes.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300" aria-label="Preparation notes">
          {meta.notes.map((n2, i) => <li key={i}>{n2}</li>)}
        </ul>
      )}

      <details className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
        <summary className="cursor-pointer text-sm font-medium">Key details</summary>
        <div className="mt-3 flex flex-wrap gap-6">
          <div>
            <p className="mb-1 text-sm">Key matrix K</p>
            <Matrix rows={meta.matrix} label="Key matrix K" />
          </div>
          <div>
            <p className="mb-1 text-sm">Inverse K⁻¹ (used to decrypt)</p>
            <Matrix rows={meta.inverse_matrix} label="Inverse key matrix" />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Determinant mod 26 = {meta.determinant_mod_26}; its inverse is {meta.determinant_inverse}. The matrix only works if the determinant shares no factor
            with 26.
          </p>
        </div>
      </details>
    </div>
  );
}
