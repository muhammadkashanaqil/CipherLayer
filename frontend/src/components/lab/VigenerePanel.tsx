import { useEffect, useState } from "react";
import { useAttack } from "../../hooks/useAttack";
import { api } from "../../lib/api";
import { argMin, columnChartData, icChartData, icVerdict, kasiskiChartData, lettersOnly } from "../../lib/lab";
import SimpleBarChart from "./SimpleBarChart";
import { AttackShell, Callout, Disclosure, ErrorBox, LongText, RunButton, Stat } from "./shared";

export default function VigenerePanel({ ciphertext }: { ciphertext: string }) {
  const attack = useAttack(api.lab.vigenere);
  const [forced, setForced] = useState("");
  const letters = lettersOnly(ciphertext).length;
  const { reset } = attack;
  useEffect(() => reset(), [ciphertext, reset]);

  const forcedNumber = forced.trim() === "" ? undefined : Number(forced);
  const forcedInvalid = forcedNumber !== undefined && (!Number.isInteger(forcedNumber) || forcedNumber < 1 || forcedNumber > 40);
  const run = () => attack.run(ciphertext, forcedNumber === undefined ? {} : { key_length: forcedNumber });

  const r = attack.data;
  return (
    <AttackShell
      title="Breaking Vigenère"
      intro="Find the length of the repeating key, then solve each key letter on its own as a simple Caesar cipher."
      how={
        <>
          <p><strong>Step 1: key length.</strong> If the key has length L, every L-th letter was shifted by the same key letter. Those letters, taken together, look like English again, so their index of coincidence is high (≈ 0.067). For a wrong length the IC stays low (≈ 0.04). The chart shows the average IC for each possible length.</p>
          <p><strong>Step 2: each key letter.</strong> Each of the L columns is just a Caesar cipher. We try all 26 shifts per column and keep the one whose letter counts look most like English (lowest chi-squared).</p>
          <p><strong>Kasiski</strong> is a second clue: a repeated word in the plaintext, lined up with the same part of the key, repeats in the ciphertext. The distances between repeats are multiples of the key length.</p>
        </>
      }
    >
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="vig-forced" className="mb-1 block text-sm font-medium">Key length (optional)</label>
          <input
            id="vig-forced"
            inputMode="numeric"
            value={forced}
            onChange={(e) => setForced(e.target.value)}
            placeholder="automatic"
            aria-invalid={forcedInvalid || undefined}
            className="field !w-32"
          />
        </div>
        <RunButton busy={attack.loading} disabled={letters < 20 || forcedInvalid} label={forcedNumber ? `Break with length ${forcedNumber}` : "Find the key"} onClick={run} />
      </div>
      {forcedInvalid && <p className="text-sm text-red-700 dark:text-red-300">Enter a whole number from 1 to 40, or leave it empty.</p>}
      {letters < 20 && <p className="text-sm text-slate-500 dark:text-slate-400">At least 20 letters are needed (100 or more works much better).</p>}
      <ErrorBox message={attack.error} />

      {r && (
        <div className="space-y-5">
          <Callout tone="success" title={`Recovered key: ${r.key}`}>
            Key length {r.key_length} ({r.key_length_source === "auto" ? "found automatically" : "chosen by you"}). Chi-squared of the recovered text: {r.english_chi2.toFixed(1)} (English is usually below about 60).
          </Callout>
          {r.warnings.map((w, i) => <Callout key={i} tone="warn">{w}</Callout>)}

          <LongText label="Recovered text" text={r.plaintext} />

          <section aria-labelledby="vig-ic">
            <h3 id="vig-ic" className="mb-1 font-semibold">Step 1: which key length?</h3>
            <p className="mb-2 text-sm text-slate-600 dark:text-slate-300">
              Bars that reach the English level ({r.ic_english}) mark likely key lengths; multiples of the true length look good too.
            </p>
            <SimpleBarChart
              data={icChartData(r)}
              xKey="length"
              xLabel="Key length"
              bars={[{ key: "ic", name: "Average index of coincidence", color: "#94a3b8" }]}
              highlightIndex={r.ic_table.findIndex((row) => row.key_length === r.key_length)}
              referenceY={r.ic_english}
              referenceLabel="English"
              ariaLabel="Average index of coincidence for each possible key length"
              decimals={4}
            />
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Length {r.key_length} has IC {r.ic_table.find((x) => x.key_length === r.key_length)?.avg_ic.toFixed(4)}: {icVerdict(r.ic_table.find((x) => x.key_length === r.key_length)?.avg_ic ?? 0)}.</p>
          </section>

          <section aria-labelledby="vig-kasiski">
            <h3 id="vig-kasiski" className="mb-1 font-semibold">Kasiski: a second opinion</h3>
            {r.kasiski.likely_factors.length > 0 ? (
              <>
                <p className="mb-2 text-sm text-slate-600 dark:text-slate-300">
                  Found {r.kasiski.distance_count} distances between repeated three-letter sequences. The key length probably divides many of them.
                </p>
                <SimpleBarChart
                  data={kasiskiChartData(r)}
                  xKey="factor"
                  xLabel="Factor"
                  bars={[{ key: "count", name: "Distances divisible by this factor", color: "#4f46e5" }]}
                  height={200}
                  ariaLabel="How many repeat distances are divisible by each factor"
                  decimals={0}
                />
              </>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300">No repeated sequences were found in this text, so Kasiski has nothing to say.</p>
            )}
          </section>

          <section aria-labelledby="vig-cols">
            <h3 id="vig-cols" className="mb-1 font-semibold">Step 2: solving each key letter</h3>
            <Disclosure summary={`Show the analysis of all ${r.columns.length} columns`}>
              <div className="grid gap-4 md:grid-cols-2">
                {r.columns.map((c) => (
                  <div key={c.column} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <h4 className="mb-1 text-sm font-medium">Column {c.column + 1}: key letter <span className="font-mono font-bold">{c.key_letter}</span> (shift {c.best_shift})</h4>
                    <SimpleBarChart
                      data={columnChartData(c)}
                      xKey="shift"
                      xLabel="Shift"
                      bars={[{ key: "chi2", name: "Chi-squared", color: "#94a3b8" }]}
                      highlightIndex={argMin(c.chi2_scores)}
                      height={140}
                      ariaLabel={`Chi-squared for each shift of column ${c.column + 1}; the lowest bar is the key letter`}
                      decimals={1}
                    />
                  </div>
                ))}
              </div>
            </Disclosure>
          </section>

          <dl className="grid gap-3 sm:grid-cols-3">
            <Stat label="Letters" value={r.length} />
            <Stat label="Lengths tested" value={`1 to ${r.max_key_length_tested}`} />
            <Stat label="Key letters solved" value={r.columns.length} />
          </dl>
        </div>
      )}
    </AttackShell>
  );
}
