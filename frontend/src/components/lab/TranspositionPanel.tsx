import { useEffect, useState } from "react";
import { useAttack } from "../../hooks/useAttack";
import { api } from "../../lib/api";
import { lettersOnly, preview } from "../../lib/lab";
import { AttackShell, Callout, ErrorBox, LongText, RunButton, Stat } from "./shared";

const MAX_LETTERS = 1000;

export default function TranspositionPanel({ ciphertext }: { ciphertext: string }) {
  const attack = useAttack(api.lab.transposition);
  const [maxKey, setMaxKey] = useState(8);
  const letters = lettersOnly(ciphertext).length;
  const { reset } = attack;
  useEffect(() => reset(), [ciphertext, reset]);

  const tooLong = letters > MAX_LETTERS;
  const r = attack.data;
  return (
    <AttackShell
      title="Transposition brute force"
      intro="Transposition only rearranges letters, so frequency analysis is useless. Instead we try every possible column order and score each result by how English it reads."
      how={
        <>
          <p>A columnar transposition with a keyword of k letters is defined by the order in which the k columns are read. There are k! orders (8! = 40,320), so for short keys we can simply try all of them.</p>
          <p>Because the letters are unchanged, letter frequencies cannot rank the candidates. We use <strong>bigram and trigram statistics</strong> instead: English contains many TH, HE, ING and THE, while a scrambled text does not.</p>
          <p>The attack needs a ciphertext that fills a complete rectangle (this app pads with X), so its length must be a multiple of the key length. It is limited to keys of 8 columns or fewer.</p>
        </>
      }
    >
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="trans-max" className="mb-1 block text-sm font-medium">Longest key to try</label>
          <select id="trans-max" value={maxKey} onChange={(e) => setMaxKey(Number(e.target.value))} className="field">
            {[2, 3, 4, 5, 6, 7, 8].map((k) => <option key={k} value={k}>{k} columns</option>)}
          </select>
        </div>
        <RunButton busy={attack.loading} busyLabel="Searching…" disabled={letters < 12 || tooLong} label="Search all column orders" onClick={() => attack.run(ciphertext, maxKey)} />
      </div>
      {letters < 12 && <p className="text-sm text-slate-500 dark:text-slate-400">At least 12 letters are needed.</p>}
      {tooLong && <p className="text-sm text-red-700 dark:text-red-300">This attack accepts at most {MAX_LETTERS} letters (yours has {letters}).</p>}
      <ErrorBox message={attack.error} />

      {r && r.best && (
        <div className="space-y-5">
          <Callout tone="success" title={`Best guess: ${r.best.key_length} columns, order ${r.best.column_order.map((c) => c + 1).join("–")}`}>
            Column order is the order in which the columns were read when encrypting (1 = leftmost). Padding letters (usually X) may appear at the end.
          </Callout>
          {r.timed_out && <Callout tone="warn">The search stopped early because it took too long, so the result may not be the best possible.</Callout>}

          <LongText label="Recovered text" text={r.best.plaintext} />

          <dl className="grid gap-3 sm:grid-cols-3">
            <Stat label="Key lengths tested" value={r.key_lengths_tested.join(", ")} hint="only lengths that divide the text length" />
            <Stat label="Orders tried" value={r.candidates_tried.toLocaleString("en-US")} />
            <Stat label="Search space" value={r.search_space.toLocaleString("en-US")} />
          </dl>

          <section aria-labelledby="trans-top">
            <h3 id="trans-top" className="mb-2 font-semibold">Top candidates</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">The best-scoring column orders</caption>
                <thead>
                  <tr>
                    <th scope="col" className="px-2 py-1">#</th>
                    <th scope="col" className="px-2 py-1">Columns</th>
                    <th scope="col" className="px-2 py-1">Order</th>
                    <th scope="col" className="px-2 py-1">Score</th>
                    <th scope="col" className="px-2 py-1">Text</th>
                  </tr>
                </thead>
                <tbody>
                  {r.results.map((c, i) => (
                    <tr key={i} className={i === 0 ? "bg-emerald-50 font-semibold dark:bg-emerald-950" : ""}>
                      <td className="px-2 py-1">{i + 1}</td>
                      <td className="px-2 py-1">{c.key_length}</td>
                      <td className="px-2 py-1 font-mono">{c.column_order.map((x) => x + 1).join("–")}</td>
                      <td className="px-2 py-1 font-mono">{c.score.toFixed(1)}</td>
                      <td className="px-2 py-1 font-mono">{preview(c.plaintext, 40)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">A higher score means more English-like. Several close scores mean the guess is uncertain.</p>
          </section>
        </div>
      )}
    </AttackShell>
  );
}
