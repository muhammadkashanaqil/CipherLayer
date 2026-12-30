import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, Check, CheckCircle2, FlaskConical, KeyRound, Play, RotateCcw, Send, Sparkles } from "lucide-react";
import PageTitle from "../components/PageTitle";
import { useServerStatus } from "../hooks/useServerStatus";
import { api, errorMessage } from "../lib/api";
import { type Lesson, getLesson, lessons } from "../lib/lessons";
import { cleanLetters } from "../lib/trace";

type Prediction = "same" | "changed";
interface Result {
  source: string;
  encrypted: string;
  restored: string;
  notes: string[];
  prediction: Prediction;
}

function Results({ result, lesson }: { result: Result; lesson: Lesson }) {
  const { source, encrypted, restored, notes, prediction } = result;
  const same = source === restored;
  const correct = (prediction === "same") === same;
  const max = Math.max(source.length, encrypted.length, restored.length);
  return (
    <div className="space-y-5">
      <div role="status" className="hint">
        <p className="flex items-center gap-2 font-extrabold">
          {correct ? <CheckCircle2 size={18}/> : <Sparkles size={18}/>}
          {correct ? "Correct prediction" : "A different result"}
        </p>
        <p className="mt-1">{same ? "The restored letters match the normalized message." : "The restored text differs from the normalized message."}</p>
      </div>
      <figure aria-label="Letter counts for the three stages">
        <ol className="space-y-5">
          {([
            ["Normalized message", source, "bg-slate-400"],
            ["Encrypted text", encrypted, "bg-indigo-500"],
            ["Restored text", restored, "bg-teal-500"],
          ] as const).map(([label, letters, color]) => (
            <li key={label}>
              <div className="muted mb-1 flex justify-between gap-3 text-xs font-bold"><span>{label}</span><span>{letters.length} {letters.length === 1 ? "letter" : "letters"}</span></div>
              <p className="font-mono text-lg font-semibold tracking-wider break-all">{letters}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" aria-hidden="true">
                <div className={"h-full rounded-full " + color} style={{ width: (100 * letters.length / max) + "%" }}/>
              </div>
            </li>
          ))}
        </ol>
      </figure>
      <div className="inset-box p-4">
        <h3 className="subheading">What happened?</h3>
        {notes.map((note, index) => <p key={index} className="mt-1 text-sm">{note}</p>)}
        <p className="muted mt-2 text-sm leading-relaxed">{lesson.preparation}</p>
      </div>
      <Link className="text-link" to={"/visualizer?cipher=" + lesson.id}>Step through the sample <ArrowRight size={16}/></Link>
    </div>
  );
}

/** Short messages leave space for Playfair preparation within the 200-letter trace limit. */
const MAX_LETTERS = 90;

function Experiment({ lesson, onComplete }: { lesson: Lesson; onComplete: () => void }) {
  const { status, retry } = useServerStatus();
  const [message, setMessage] = useState(lesson.text);
  const [guess, setGuess] = useState<Prediction | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const resultPanel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (result && window.matchMedia?.("(max-width: 1023px)")?.matches) {
      resultPanel.current?.scrollIntoView?.({ block: "start" });
    }
  }, [result]);
  const source = cleanLetters(message);
  const canRun = !!guess && source.length > 0 && source.length <= MAX_LETTERS && !busy && status === "ready";
  function edit(next: string) {
    setMessage(next);
    setGuess(null);
    setResult(null);
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canRun || !guess) return;
    setBusy(true);
    setError("");
    setResult(null);
    const params = { cipher: lesson.id, key: lesson.key };
    try {
      const enc = await api.visualize({ ...params, text: source, mode: "encrypt" });
      const dec = await api.visualize({ ...params, text: enc.output, mode: "decrypt" });
      setResult({ source, encrypted: enc.output, restored: dec.output, prediction: guess,
        notes: "notes" in enc.meta ? enc.meta.notes : [] });
      onComplete();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <form className="panel p-5 sm:p-7" onSubmit={submit}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="heading">{lesson.name}</h2>
          <button className="text-link" type="button" onClick={() => edit(lesson.text)} disabled={busy}><RotateCcw size={15}/> Reset sample</button>
        </div>
        <fieldset className="min-w-0 space-y-5" disabled={busy}>
          <div className="inset-box flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span className="muted flex items-center gap-2 text-sm font-bold"><KeyRound size={17}/> Supplied key</span>
            <code className="accent font-bold tracking-widest">{lesson.key}</code>
          </div>
          <div>
            <label className="mb-2 block text-sm font-bold" htmlFor="lab-message">Message</label>
            <textarea className="field resize-y font-mono text-base" id="lab-message" rows={2} maxLength={300}
              value={message} onChange={e => edit(e.target.value)} aria-describedby="lab-help"/>
            <div id="lab-help" className="muted mt-1 flex flex-wrap justify-between gap-2 text-xs">
              <span>Only A–Z letters count.</span><span>{source.length} / {MAX_LETTERS}</span>
            </div>
            {source.length > MAX_LETTERS && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">Shorten the message to 90 letters or fewer.</p>}
            {!source && <p className="mt-2 text-sm">Enter at least one A–Z letter.</p>}
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-bold">Will decryption return exactly these letters?</legend>
            <p className="mb-3 font-mono text-sm font-semibold tracking-wider break-all">{source || "—"}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["same","changed"] as const).map(answer => (
                <button type="button" key={answer} className="choice" aria-pressed={guess === answer}
                  onClick={() => { setGuess(answer); setResult(null); setError(""); }}>
                  <span className="flex size-4 shrink-0 items-center justify-center rounded-full border border-current">{guess === answer && <Check size={12}/>}</span>
                  {answer === "same" ? "Same letters" : "Different letters"}
                </button>
              ))}
            </div>
          </fieldset>
          <button className="primary w-full" disabled={!canRun} type="submit"><Play size={17}/>{busy ? "Running both steps…" : "Run experiment"}</button>
        </fieldset>
        <p className="muted mt-3 text-xs leading-relaxed">Use practice text only. Each run sends two requests to the Visualizer API. Both may appear in Activity.</p>
        {status === "error" && <button className="text-link mt-3" type="button" onClick={retry}>Reconnect to the API</button>}
        {(status === "checking" || status === "waking") && <p className="muted mt-2 text-sm">Connecting to the API…</p>}
        {error && <p role="alert" className="error-box mt-3">{error} Run the experiment again to retry.</p>}
      </form>

      <section ref={resultPanel} className="panel p-5 sm:p-7" aria-labelledby="result" aria-busy={busy}>
        <h2 id="result" className="heading mb-4">Round-trip results</h2>
        {result ? <Results result={result} lesson={lesson}/> : (
          <div>
            <div className="inset-box grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 p-4 text-center sm:gap-2 sm:p-6">
              {[["Message","ABC"],["Encrypt","•••"],["Decrypt","?"]].map(([label,value],i) => (
                <div key={label} className="contents">
                  {i > 0 && <ArrowRight className="mb-5 text-indigo-400" size={16}/>}
                  <div><div className="icon-tile mx-auto mb-2 w-full max-w-20 font-mono text-base font-bold tracking-wider">{value}</div><p className="muted text-xs font-bold">{label}</p></div>
                </div>
              ))}
            </div>
            <h3 className="subheading mt-6">{lesson.unit}</h3>
            <p className="muted mt-2 text-sm leading-relaxed">{lesson.how}</p>
            <p className="hint mt-5 flex items-start gap-2" role="status"><Send size={16} className="mt-1"/>{busy ? "Encrypting and restoring the message with the supplied key…" : "Choose a prediction and run the experiment to compare all three stages."}</p>
            <Link to={"/learn?cipher=" + lesson.id} className="text-link mt-6"><BookOpen size={16}/>Read the lesson</Link>
          </div>
        )}
      </section>
    </div>
  );
}

export default function Lab() {
  const [params, setParams] = useSearchParams();
  const lesson = getLesson(params.get("cipher"));
  const [done, setDone] = useState<string[]>([]);
  return (
    <>
      <PageTitle icon={FlaskConical} title="Cipher Lab"
        action={<span className="inset-box px-4 py-2 text-sm font-bold" aria-live="polite">{done.length} of 6 explored</span>}>
        Pick a cipher and predict what you’ll get back. Each experiment uses the same supplied key for encryption and decryption.
      </PageTitle>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Choose an experiment">
        {lessons.map(item => <button key={item.id} type="button" aria-pressed={item.id === lesson.id}
          className={item.id === lesson.id ? "primary" : "secondary"}
          onClick={() => setParams({ cipher: item.id }, { replace: true })}>
          {done.includes(item.id) && <Check size={16}/>}{item.name}
        </button>)}
      </div>
      <Experiment key={lesson.id} lesson={lesson}
        onComplete={() => setDone(ids => ids.includes(lesson.id) ? ids : [...ids, lesson.id])}/>
    </>
  );
}
