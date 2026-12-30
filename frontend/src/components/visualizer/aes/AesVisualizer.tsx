import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, LockKeyhole, Pencil, RotateCcw } from "lucide-react";
import Card from "../../Card";
import { byteCount, createSample, MAX_HEADER, MAX_MESSAGE, openSample, type Sample } from "./example";
import Stages, { type Stage } from "./Stages";

const messageExample = "Hello, CipherLayer!";
const headerExample = "Classroom demo";
const encryption: Stage[] = ["Inputs", "Counter", "AES rounds", "XOR", "Tag", "Result"];
const decryption: Stage[] = ["Inputs", "Tag", "Counter", "AES rounds", "XOR", "Result"];

export default function AesVisualizer() {
  const [text, setText] = useState(messageExample);
  const [header, setHeader] = useState(headerExample);
  const [sample, setSample] = useState<Sample | null>(null);
  const [recovered, setRecovered] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [block, setBlock] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const section = useRef<HTMLDivElement>(null);
  const chapters = recovered === null ? encryption : decryption;
  const size = byteCount(text);
  const headerSize = byteCount(header);
  const tooLong = size > MAX_MESSAGE || headerSize > MAX_HEADER;

  function move(to: number) {
    setIndex(to);
    requestAnimationFrame(() => {
      const el = section.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      if (el.getBoundingClientRect().top < 78) el.scrollIntoView?.({ block: "start" });
    });
  }
  function reset() {
    setSample(null);
    setRecovered(null);
    setBlock(0);
    setError("");
    move(0);
  }
  async function start(e: FormEvent) {
    e.preventDefault();
    if (!size || tooLong || busy) return;
    setBusy(true);
    setError("");
    try {
      setSample(await createSample(text, header));
      move(0);
    } catch {
      setError(!globalThis.crypto?.subtle
        ? "Web Crypto needs HTTPS or localhost. Open this lesson in a secure browser window."
        : "The browser could not verify this example. Please try a new sample.");
    } finally { setBusy(false); }
  }
  async function reverse() {
    if (busy || !sample) return;
    setError("");
    setBusy(true);
    try {
      setRecovered(recovered === null ? await openSample(sample) : null);
      setBlock(0);
      move(0);
    } catch {
      setError("Authentication failed. The browser did not release a message.");
    } finally { setBusy(false); }
  }
  return (
    <div ref={section} tabIndex={-1} className="space-y-4 focus:outline-none">
      {!sample ? <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="heading">AES-256-GCM</h2>
          <span className="micro flex items-center gap-2 text-teal-800 dark:text-teal-300"><LockKeyhole size={15}/>Browser only</span>
        </div>
        <p className="muted mb-5 text-sm leading-relaxed">See how 14 AES rounds turn a counter into a keystream. Encrypt a short message, then verify the tag and recover the text. Use practice text only. This lesson displays its temporary key and keeps the example in this tab.</p>
        <form onSubmit={start}>
          <fieldset className="min-w-0 space-y-4" disabled={busy}>
            <div>
              <label className="mb-2 block text-sm font-bold" htmlFor="aes-text">Practice message</label>
              <textarea id="aes-text" className="field font-mono" rows={2} dir="auto" value={text} spellCheck={false}
                aria-describedby="aes-size" aria-invalid={size > MAX_MESSAGE} autoComplete="off"
                onChange={e => { setText(e.target.value); setError(""); }}/>
              <p id="aes-size" className={"mt-1 text-xs " + (size > MAX_MESSAGE ? "text-red-700 dark:text-red-300" : "muted")}>
                {size} / {MAX_MESSAGE} UTF-8 bytes · {Math.ceil(size / 16)} {size > 0 && size <= 16 ? "block" : "blocks"}
              </p>
            </div>
            <div>
              <label htmlFor="aes-header" className="mb-2 block text-sm font-bold">Public header (optional)</label>
              <input id="aes-header" className="field" autoComplete="off" spellCheck={false} dir="auto" value={header}
                aria-describedby="aes-header-size" aria-invalid={headerSize > MAX_HEADER}
                onChange={e => { setHeader(e.target.value); setError(""); }}/>
              <p id="aes-header-size" className={"mt-2 text-xs " + (headerSize > MAX_HEADER ? "text-red-700 dark:text-red-300" : "muted")}>
                {headerSize} / {MAX_HEADER} UTF-8 bytes · The header stays visible and the tag protects it.
              </p>
            </div>
            {tooLong && <p role="alert" className="error-box">Shorten the highlighted input to fit the byte limit. Some characters need more than one byte.</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={!size || tooLong || busy} className="primary">
                {busy ? "Preparing…" : "Visualize AES"}<ArrowRight size={16}/>
              </button>
              <button type="button" className="secondary" onClick={() => { setText(messageExample); setHeader(headerExample); setError(""); }}>
                <RotateCcw size={15}/>Use example
              </button>
            </div>
          </fieldset>
        </form>
      </Card> : <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="micro accent">AES-256-GCM · {sample.blocks.length} {sample.blocks.length === 1 ? "block" : "blocks"}</p>
            <h2 className="heading mt-1" aria-live="polite">{recovered === null ? "Encryption" : "Decryption"} · {index + 1} of 6</h2>
          </div>
          <button className="text-link" disabled={busy} type="button" onClick={reset}><Pencil size={14}/>Edit sample</button>
        </div>
        <div className="my-5 grid grid-cols-3 gap-1.5 sm:grid-cols-6" role="group" aria-label="AES stages">
          {chapters.map((name, i) => <button type="button" key={name} disabled={busy} aria-pressed={i === index}
            onClick={() => move(i)} className={"rounded-lg px-1 py-2.5 text-xs font-extrabold sm:text-sm " +
              (i === index ? "bg-indigo-600 text-white" : "muted bg-slate-100 hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-slate-700")}>
            {name}
          </button>)}
        </div>
        <div className="space-y-4">
          <Stages sample={sample} recovered={recovered} stage={chapters[index]} block={block}
            setBlock={setBlock} reverse={reverse} busy={busy}/>
        </div>
        <div className="mt-5 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <button type="button" className="secondary" disabled={busy || !index} onClick={() => move(index - 1)}>
            <ChevronLeft size={16}/>Back
          </button>
          {index < chapters.length - 1
            ? <button type="button" className="primary" disabled={busy} onClick={() => move(index + 1)}>Next · {chapters[index + 1]}<ChevronRight size={16}/></button>
            : <button type="button" className="secondary" disabled={busy} onClick={reset}><ArrowLeft size={16}/>New sample</button>}
        </div>
      </Card>}
      {error && <p role="alert" className="error-box">{error}</p>}
    </div>
  );
}
