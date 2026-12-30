import { useEffect, useState } from "react";
import { useAttack } from "../../hooks/useAttack";
import { api } from "../../lib/api";
import { hillKnownLength, lettersOnly } from "../../lib/lab";
import type { Generated } from "../../lib/lab-types";
import Matrix from "../Matrix";
import { AttackShell, Callout, ErrorBox, LongText, RunButton } from "./shared";

interface Props {
  ciphertext: string;
  /** set when the current ciphertext was generated here, so the known text can be filled in for the student */
  generated: Generated | null;
}

const area = "field font-mono";

export default function HillPanel({ ciphertext, generated }: Props) {
  const attack = useAttack(api.lab.hill);
  const [blockSize, setBlockSize] = useState(3);
  const [knownPlain, setKnownPlain] = useState("");
  const [knownCipher, setKnownCipher] = useState("");
  const [target, setTarget] = useState("");
  const { reset } = attack;
  useEffect(() => reset(), [ciphertext, reset]);

  const kp = lettersOnly(knownPlain).length;
  const kc = lettersOnly(knownCipher).length;
  const need = blockSize * blockSize;
  const problem =
    kp < need || kc < need ? `Both known texts need at least ${need} letters for a ${blockSize}×${blockSize} key.`
    : kp !== kc ? `The known plaintext (${kp} letters) and known ciphertext (${kc} letters) must be the same length.`
    : null;

  const canFill = !!generated && generated.cipher === "hill";
  function fill() {
    if (!generated) return;
    const n = hillKnownLength(blockSize, lettersOnly(generated.plaintext).length);
    setKnownPlain(lettersOnly(generated.plaintext).slice(0, n));
    setKnownCipher(lettersOnly(generated.ciphertext).slice(0, n));
    setTarget(lettersOnly(generated.ciphertext));
  }

  const r = attack.data;
  return (
    <AttackShell
      title="Hill known-plaintext attack"
      intro="Hill hides letter frequencies well, but it is linear, so a little known plaintext is enough to compute the whole key."
      how={
        <>
          <p>Hill encrypts blocks of n letters as C = K·P (mod 26), where K is the secret n×n key matrix. If you know n blocks of plaintext P and the matching ciphertext C, then K = C·P⁻¹. That needs only <strong>n² known letters</strong>.</p>
          <p>The block matrix P must be invertible mod 26. If no single set of blocks is, the attack falls back to solving mod 2 and mod 13 separately (26 = 2 × 13) using all blocks and combining the answers with the Chinese Remainder Theorem.</p>
          <p>The lesson: a cipher that is linear falls to simple algebra, however hard it looks.</p>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <div>
          <label htmlFor="hill-n" className="mb-1 block text-sm font-medium">Block size</label>
          <select id="hill-n" value={blockSize} onChange={(e) => setBlockSize(Number(e.target.value))} className="field">
            {[2, 3, 4].map((n) => <option key={n} value={n}>{n}×{n}</option>)}
          </select>
        </div>
        {canFill && (
          <div className="self-end">
            <button type="button" onClick={fill} className="secondary">
              Fill in known text from the generated example
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="hill-kp" className="mb-1 block text-sm font-medium">Known plaintext</label>
          <textarea id="hill-kp" rows={3} value={knownPlain} onChange={(e) => setKnownPlain(e.target.value)} className={area} />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kp} letters</p>
        </div>
        <div>
          <label htmlFor="hill-kc" className="mb-1 block text-sm font-medium">Matching ciphertext (same positions)</label>
          <textarea id="hill-kc" rows={3} value={knownCipher} onChange={(e) => setKnownCipher(e.target.value)} className={area} />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kc} letters</p>
        </div>
      </div>

      <div>
        <label htmlFor="hill-target" className="mb-1 block text-sm font-medium">Ciphertext to decrypt with the recovered key (optional)</label>
        <textarea id="hill-target" rows={2} value={target} onChange={(e) => setTarget(e.target.value)} className={area} />
        <button type="button" className="mt-1 text-sm text-indigo-700 underline dark:text-indigo-300" onClick={() => setTarget(ciphertext)}>Use the ciphertext from above</button>
      </div>

      {problem && (kp > 0 || kc > 0) && <p className="text-sm text-amber-800 dark:text-amber-300">{problem}</p>}
      <RunButton busy={attack.loading} disabled={!!problem} label="Recover the key" onClick={() =>
        attack.run({ known_plaintext: knownPlain, known_ciphertext: knownCipher, block_size: blockSize, ...(target.trim() ? { target_ciphertext: target } : {}) })} />
      <ErrorBox message={attack.error} />

      {r && !r.found && (
        <Callout tone="warn" title="No key found">
          {r.message} (Checked {r.attempts} combination{r.attempts === 1 ? "" : "s"} of blocks.)
        </Callout>
      )}

      {r && r.found && (
        <div className="space-y-5">
          <Callout tone="success" title={`Key recovered: ${r.key_letters}`}>
            Consistent with all {r.verified_on_blocks} known block{r.verified_on_blocks === 1 ? "" : "s"}. Determinant mod 26 = {r.determinant_mod_26}.
          </Callout>

          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="mb-1 text-sm font-medium">Key matrix K</p>
              <Matrix rows={r.key_matrix} label="Recovered key matrix" highlight />
            </div>
            <div>
              <p className="mb-1 text-sm font-medium">Inverse K⁻¹ (decrypts)</p>
              <Matrix rows={r.inverse_key_matrix} label="Inverse of the recovered key matrix" />
            </div>
          </div>

          <section aria-labelledby="hill-working">
            <h3 id="hill-working" className="mb-2 font-semibold">How the key was found</h3>
            <p className="mb-3 rounded-lg bg-slate-100 p-3 font-mono text-sm dark:bg-slate-800">{r.working.formula}</p>
            {r.method === "inverse" && r.working.plaintext_matrix_P && r.working.ciphertext_matrix_C && r.working.P_inverse ? (
              <div className="flex flex-wrap items-center gap-4">
                <div><p className="mb-1 text-sm">C (known ciphertext blocks)</p><Matrix rows={r.working.ciphertext_matrix_C} label="Ciphertext matrix C" /></div>
                <span aria-hidden="true" className="text-xl">×</span>
                <div><p className="mb-1 text-sm">P⁻¹ (inverse of the plaintext blocks)</p><Matrix rows={r.working.P_inverse} label="Inverse plaintext matrix P inverse" /></div>
                <span aria-hidden="true" className="text-xl">=</span>
                <div><p className="mb-1 text-sm">K</p><Matrix rows={r.key_matrix} label="Resulting key matrix K" highlight /></div>
              </div>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300">{r.working.reason} All known blocks were used instead, solving modulo 2 and modulo 13 and combining the results.</p>
            )}
          </section>

          {r.target_plaintext !== undefined && <LongText label="Decrypted target" text={r.target_plaintext} />}
        </div>
      )}
    </AttackShell>
  );
}
