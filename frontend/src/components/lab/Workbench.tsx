import { useState } from "react";
import { api, errorMessage } from "../../lib/api";
import { GENERATE_CIPHERS, SUGGESTED_ATTACK, lettersOnly, randomKey, type AttackId } from "../../lib/lab";
import type { Generated, Sample } from "../../lib/lab-types";
import { EXAMPLES } from "../../lib/trace";
import type { Cipher } from "../../lib/types";
import Card from "../Card";
import { Callout, ErrorBox } from "./shared";

interface Props {
  samples: Sample[];
  ciphers: Cipher[];
  ciphertext: string;
  onCiphertext: (text: string) => void;
  /** the generated example that still matches the ciphertext box (null once the student edits it) */
  generated: Generated | null;
  onGenerated: (g: Generated) => void;
  onOpenAttack: (id: AttackId) => void;
}

const CUSTOM = "custom";
const field = "field";

export default function Workbench({ samples, ciphers, ciphertext, onCiphertext, generated, onGenerated, onOpenAttack }: Props) {
  const [sampleId, setSampleId] = useState(samples[0]?.id ?? CUSTOM);
  const [customText, setCustomText] = useState("");
  const [cipher, setCipher] = useState("vigenere");
  const [key, setKey] = useState(EXAMPLES.vigenere.key);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);

  const names = new Map(ciphers.map((c) => [c.name, c.display_name]));
  const display = (n: string) => names.get(n) ?? n;
  const sourceText = sampleId === CUSTOM ? customText : (samples.find((s) => s.id === sampleId)?.text ?? "");
  const canGenerate = lettersOnly(sourceText).length > 0 && key.trim().length > 0 && !loading;
  const letters = lettersOnly(ciphertext).length;

  function chooseCipher(name: string) {
    setCipher(name);
    setKey(EXAMPLES[name]?.key ?? "");
  }

  async function generate() {
    setLoading(true);
    setError(null);
    setReveal(false);
    try {
      const res = await api.lab.generate({ cipher, key, text: sourceText });
      onGenerated({ ...res, key });
      onCiphertext(res.ciphertext);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  const suggested = generated ? SUGGESTED_ATTACK[generated.cipher] : null;

  return (
    <Card title="1. Get some ciphertext to attack">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="lab-sample" className="mb-1 block text-sm font-medium">Text to encrypt</label>
            <select id="lab-sample" value={sampleId} onChange={(e) => setSampleId(e.target.value)} className={field}>
              {samples.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              <option value={CUSTOM}>My own text…</option>
            </select>
          </div>
          <div>
            <label htmlFor="lab-cipher" className="mb-1 block text-sm font-medium">Cipher</label>
            <select id="lab-cipher" value={cipher} onChange={(e) => chooseCipher(e.target.value)} className={field}>
              {GENERATE_CIPHERS.map((n) => <option key={n} value={n}>{display(n)}</option>)}
            </select>
          </div>
        </div>

        {sampleId === CUSTOM && (
          <div>
            <label htmlFor="lab-custom" className="mb-1 block text-sm font-medium">Your text</label>
            <textarea id="lab-custom" rows={3} value={customText} onChange={(e) => setCustomText(e.target.value)} className={`${field} font-mono`} />
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Statistics need length: about 200 letters or more work best.</p>
          </div>
        )}

        <div>
          <label htmlFor="lab-key" className="mb-1 block text-sm font-medium">Key</label>
          <div className="flex gap-2">
            <input id="lab-key" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} className={`${field} font-mono`} />
            <button type="button" onClick={() => setKey(randomKey(cipher))} className="secondary shrink-0">
              Random key
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={generate}
            disabled={!canGenerate}
            className="primary"
          >
            {loading ? "Encrypting…" : "Generate ciphertext"}
          </button>
        </div>
        <ErrorBox message={error} />

        <div>
          <label htmlFor="lab-ciphertext" className="mb-1 block text-sm font-medium">Ciphertext (or paste your own)</label>
          <textarea id="lab-ciphertext" rows={4} value={ciphertext} onChange={(e) => onCiphertext(e.target.value)} className={`${field} font-mono text-sm`} />
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{letters} letter{letters === 1 ? "" : "s"}. Only A–Z are used.</p>
        </div>

        {generated && (
          <Callout title={`Encrypted with ${display(generated.cipher)}. The key and the original text are hidden, so you can try to break it.`}>
            {generated.note && <p className="mb-2 text-sm">{generated.note}</p>}
            <div className="flex flex-wrap items-center gap-3">
              {suggested && (
                <button type="button" onClick={() => onOpenAttack(suggested)} className="primary">
                  Open the {display(generated.cipher)} attack
                </button>
              )}
              {!suggested && (
                <button type="button" onClick={() => onOpenAttack("frequency")} className="primary">
                  Analyse its frequencies
                </button>
              )}
              <button type="button" onClick={() => setReveal((r) => !r)} aria-expanded={reveal} className="text-sm font-medium underline">
                {reveal ? "Hide the answer" : "Reveal the answer"}
              </button>
            </div>
            {reveal && (
              <dl className="mt-3 space-y-1 text-sm" data-testid="answer">
                <div><dt className="inline font-medium">Key: </dt><dd className="inline font-mono">{generated.key}</dd></div>
                <div><dt className="inline font-medium">Original text: </dt><dd className="inline font-mono break-all">{generated.plaintext.slice(0, 200)}{generated.plaintext.length > 200 ? "…" : ""}</dd></div>
              </dl>
            )}
          </Callout>
        )}
      </div>
    </Card>
  );
}
