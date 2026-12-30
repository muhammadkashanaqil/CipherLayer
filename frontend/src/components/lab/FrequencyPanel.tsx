import { useEffect } from "react";
import { useAttack } from "../../hooks/useAttack";
import { api } from "../../lib/api";
import { frequencyChartData, icVerdict, lettersOnly } from "../../lib/lab";
import SimpleBarChart from "./SimpleBarChart";
import { AttackShell, Callout, ErrorBox, RunButton, Stat } from "./shared";

export default function FrequencyPanel({ ciphertext }: { ciphertext: string }) {
  const attack = useAttack(api.lab.frequency);
  const letters = lettersOnly(ciphertext).length;
  const { reset } = attack;
  useEffect(() => reset(), [ciphertext, reset]);

  const r = attack.data;
  return (
    <AttackShell
      title="Frequency analysis"
      intro="Count the letters and compare them with typical English. Language leaves a fingerprint that many classical ciphers cannot hide."
      how={
        <>
          <p>In English, E is by far the most common letter and Z one of the rarest. A cipher that only <em>substitutes</em> or <em>moves</em> letters keeps that pattern in some form.</p>
          <p>The <strong>index of coincidence (IC)</strong> is the chance that two random letters of the text are equal. English scores about 0.067, a perfectly random text about 0.038. The value tells you which family of cipher you are probably looking at.</p>
          <p>The <strong>chi-squared</strong> score measures how far the letter counts are from English. Lower means more English-like.</p>
        </>
      }
    >
      <RunButton busy={attack.loading} disabled={letters < 2} busyLabel="Analysing…" label="Analyse the ciphertext" onClick={() => attack.run(ciphertext)} />
      {letters < 2 && <p className="text-sm text-slate-500 dark:text-slate-400">Enter or generate some text above first.</p>}
      <ErrorBox message={attack.error} />

      {r && (
        <div className="space-y-5">
          <dl className="grid gap-3 sm:grid-cols-3">
            <Stat label="Letters analysed" value={r.length} />
            <Stat label="Index of coincidence" value={r.ic.toFixed(4)} hint={`English ${r.ic_english} · random ${r.ic_random} · ${icVerdict(r.ic)}`} />
            <Stat label="Chi-squared vs English" value={r.chi2_vs_english.toFixed(1)} hint="lower = more English-like" />
          </dl>

          <Callout title="What this suggests">{r.suggestion}</Callout>

          <SimpleBarChart
            data={frequencyChartData(r)}
            xKey="letter"
            xLabel="Letter"
            bars={[
              { key: "text", name: "Your text (%)", color: "#4f46e5" },
              { key: "english", name: "Typical English (%)", color: "#94a3b8" },
            ]}
            ariaLabel="Letter frequencies of the text compared with typical English, in percent"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="mb-1 text-sm font-medium">Most common letters</h3>
              <ul className="flex flex-wrap gap-2" aria-label="Most common letters">
                {r.most_common.map((m) => (
                  <li key={m.letter} className="rounded-full bg-indigo-100 px-3 py-1 font-mono text-sm dark:bg-indigo-950">{m.letter} · {m.count}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-1 text-sm font-medium">Most common letter pairs</h3>
              <ul className="flex flex-wrap gap-2" aria-label="Most common letter pairs">
                {r.top_bigrams.slice(0, 8).map((b) => (
                  <li key={b.pair} className="rounded-full bg-slate-100 px-3 py-1 font-mono text-sm dark:bg-slate-800">{b.pair} · {b.count}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </AttackShell>
  );
}
