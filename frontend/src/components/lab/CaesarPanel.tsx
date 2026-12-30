import { useEffect } from "react";
import { useAttack } from "../../hooks/useAttack";
import { api } from "../../lib/api";
import { argMin, caesarChartData, lettersOnly, preview } from "../../lib/lab";
import SimpleBarChart from "./SimpleBarChart";
import { AttackShell, Callout, Disclosure, ErrorBox, LongText, RunButton } from "./shared";

export default function CaesarPanel({ ciphertext }: { ciphertext: string }) {
  const attack = useAttack(api.lab.caesar);
  const letters = lettersOnly(ciphertext).length;
  const { reset } = attack;
  useEffect(() => reset(), [ciphertext, reset]);

  const r = attack.data;
  return (
    <AttackShell
      title="Caesar brute force"
      intro="A Caesar cipher has only 26 possible keys, so we simply try all of them and keep the one that reads like English."
      how={
        <>
          <p>Every shift from 0 to 25 is applied to the ciphertext. For each result we compute the chi-squared distance from English letter frequencies.</p>
          <p>The correct shift produces a sharp dip in the chart; every wrong shift leaves the letters scrambled. This is why a tiny key space is fatal: an attacker needs no cleverness at all.</p>
        </>
      }
    >
      <RunButton busy={attack.loading} disabled={letters < 8} label="Try all 26 shifts" onClick={() => attack.run(ciphertext)} />
      {letters < 8 && <p className="text-sm text-slate-500 dark:text-slate-400">At least 8 letters are needed.</p>}
      <ErrorBox message={attack.error} />

      {r && (
        <div className="space-y-5">
          <Callout tone={r.confidence === "high" ? "success" : "warn"} title={`Most likely key: shift ${r.best_shift} (letter ${r.best_key_letter})`}>
            {r.confidence === "high"
              ? "The best shift stands clearly apart from all the others."
              : "The best shift is not clearly better than the runner-up: this text is too short, or it is not a Caesar cipher."}
          </Callout>

          <LongText label="Recovered text" text={r.plaintext} />

          <SimpleBarChart
            data={caesarChartData(r)}
            xKey="shift"
            xLabel="Shift (letter)"
            bars={[{ key: "chi2", name: "Chi-squared (lower is better)", color: "#94a3b8" }]}
            highlightIndex={argMin(r.candidates.map((c) => c.chi2))}
            ariaLabel="Chi-squared distance from English for each of the 26 shifts; the lowest bar is the best guess"
            decimals={1}
          />

          <Disclosure summary="All 26 candidates">
            <div className="max-h-96 overflow-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">All 26 Caesar shifts with their result and score</caption>
                <thead>
                  <tr><th scope="col" className="px-2 py-1">Rank</th><th scope="col" className="px-2 py-1">Shift</th><th scope="col" className="px-2 py-1">Text</th><th scope="col" className="px-2 py-1">Chi²</th></tr>
                </thead>
                <tbody>
                  {[...r.candidates].sort((a, b) => a.rank - b.rank).map((c) => (
                    <tr key={c.shift} className={c.shift === r.best_shift ? "bg-emerald-50 font-semibold dark:bg-emerald-950" : ""}>
                      <td className="px-2 py-1">{c.rank}</td>
                      <td className="px-2 py-1">{c.shift} ({c.key_letter})</td>
                      <td className="px-2 py-1 font-mono">{preview(c.plaintext, 50)}</td>
                      <td className="px-2 py-1 font-mono">{c.chi2.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Disclosure>
        </div>
      )}
    </AttackShell>
  );
}
