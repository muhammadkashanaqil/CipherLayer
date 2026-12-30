import { Link, useSearchParams } from "react-router-dom";
import { Blocks } from "lucide-react";
import PageTitle from "../components/PageTitle";
import { useMemo, useState, type FormEvent } from "react";
import AesVisualizer from "../components/visualizer/aes/AesVisualizer";
import Card from "../components/Card";
import PlayerControls from "../components/visualizer/PlayerControls";
import TraceView from "../components/visualizer/TraceView";
import { useAsync } from "../hooks/useAsync";
import { usePlayer } from "../hooks/usePlayer";
import { useServerStatus } from "../hooks/useServerStatus";
import { api, errorMessage } from "../lib/api";
import { EXAMPLES, cleanLetters, outputSoFar, type Mode, type Trace } from "../lib/trace";
import type { CiphersResponse } from "../lib/types";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable: the text can still be selected manually */
    }
  }
  return (
    <button type="button" onClick={copy} aria-label={label} className="rounded-md px-2 py-1 text-xs font-medium text-indigo-700 underline dark:text-indigo-300">
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function Player({ trace, onDecryptResult }: { trace: Trace; onDecryptResult: () => void }) {
  const total = trace.steps.length;
  const player = usePlayer(total);
  const so_far = outputSoFar(trace, player.index);
  const done = player.index >= total - 1;

  return (
    <div className="space-y-6">
      <Card>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
              Input (letters only) <CopyButton text={trace.input} label="Copy input" />
            </dt>
            <dd className="font-mono text-lg break-all">{trace.input}</dd>
          </div>
          <div className="min-w-0">
            <dt className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
              {done ? "Output" : "Output so far"} {done && <CopyButton text={trace.output} label="Copy output" />}
            </dt>
            <dd className="min-h-7 font-mono text-lg font-bold break-all" data-testid="output">{done ? trace.output : so_far || "…"}</dd>
          </div>
        </dl>
        {done && trace.mode === "decrypt" && trace.cipher === "playfair" && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200" data-testid="playfair-note">
            Playfair merges J into I and inserts filler letters (usually X), so the decrypted text can differ slightly from your original message.
          </p>
        )}
        {done && trace.mode === "encrypt" && (
          <button type="button" onClick={onDecryptResult} className="mt-4 rounded-lg border border-indigo-300 px-4 py-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-50 dark:border-indigo-700 dark:text-indigo-200 dark:hover:bg-indigo-950">
            Now decrypt this result
          </button>
        )}
      </Card>

      <Card>
        <PlayerControls player={player} total={total} />
      </Card>

      <Card>
        <TraceView trace={trace} index={player.index} />
      </Card>
    </div>
  );
}

function VisualizerTool({ config, initial }: { config: CiphersResponse; initial: string }) {
  const { ciphers, limits } = config;
  const names = ciphers.map((c) => c.name);
  const first = names.includes(initial) ? initial : names.includes("vigenere") ? "vigenere" : names[0];

  const [cipher, setCipher] = useState(first);
  const [mode, setMode] = useState<Mode>("encrypt");
  const [text, setText] = useState(EXAMPLES[first]?.text ?? "");
  const [key, setKey] = useState(EXAMPLES[first]?.key ?? "");
  const [trace, setTrace] = useState<Trace | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const info = ciphers.find((c) => c.name === cipher);
  const letters = useMemo(() => cleanLetters(text), [text]);
  const tooLong = letters.length > limits.max_trace_chars;
  const canRun = letters.length > 0 && !tooLong && key.trim().length > 0 && !loading;

  function chooseCipher(name: string) {
    setCipher(name);
    setMode("encrypt");
    setText(EXAMPLES[name]?.text ?? "");
    setKey(EXAMPLES[name]?.key ?? "");
    setTrace(null);
    setError(null);
  }

  async function run(req: { cipher: string; text: string; key: string; mode: Mode }) {
    setTrace(null);
    setLoading(true);
    setError(null);
    try {
      setTrace(await api.visualize(req));
    } catch (e) {
      setTrace(null);
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (canRun) void run({ cipher, text, key, mode });
  }

  function decryptResult() {
    if (!trace) return;
    setMode("decrypt");
    setText(trace.output);
    void run({ cipher, text: trace.output, key, mode: "decrypt" });
  }

  return (
    <div className="space-y-6">
      <Card>
        <form onSubmit={onSubmit} noValidate>
          <fieldset disabled={loading} className="min-w-0 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="viz-cipher" className="mb-1 block text-sm font-medium">Cipher</label>
                <select
                  id="viz-cipher"
                  value={cipher}
                  onChange={(e) => chooseCipher(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  {ciphers.map((c) => <option key={c.name} value={c.name}>{c.display_name}</option>)}
                </select>
              </div>

              <fieldset>
                <legend className="mb-1 text-sm font-medium">Mode</legend>
                <div className="inline-flex rounded-lg bg-slate-200 p-1 dark:bg-slate-800">
                  {(["encrypt", "decrypt"] as const).map((m) => (
                    <label key={m} className={`cursor-pointer rounded-md px-4 py-1.5 text-sm font-semibold focus-within:ring-2 focus-within:ring-indigo-500 ${mode === m ? "bg-white text-indigo-700 shadow dark:bg-slate-950 dark:text-indigo-300" : "text-slate-600 dark:text-slate-300"}`}>
                      <input type="radio" name="viz-mode" value={m} checked={mode === m} onChange={() => { setMode(m); setTrace(null); setError(null); }} className="sr-only" />
                      {m === "encrypt" ? "Encrypt" : "Decrypt"}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            {info && <p className="text-sm text-slate-600 dark:text-slate-300">{info.description}</p>}

            <div>
              <label htmlFor="viz-text" className="mb-1 block text-sm font-medium">{mode === "encrypt" ? "Text to encrypt" : "Text to decrypt"}</label>
              <textarea
                id="viz-text"
                value={text}
                onChange={e => { setText(e.target.value); setTrace(null); setError(null); }}
                rows={2}
                aria-describedby="viz-text-help"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-900"
              />
              <p id="viz-text-help" className={`mt-1 text-sm ${tooLong ? "text-red-700 dark:text-red-300" : "text-slate-500 dark:text-slate-400"}`}>
                {letters.length} letter{letters.length === 1 ? "" : "s"} (max {limits.max_trace_chars}). Only A–Z are used; spaces and punctuation are ignored.
              </p>
            </div>

            <div>
              <label htmlFor="viz-key" className="mb-1 block text-sm font-medium">Key</label>
              <input
                id="viz-key"
                value={key}
                onChange={e => { setKey(e.target.value); setTrace(null); setError(null); }}
                autoComplete="off"
                spellCheck={false}
                aria-describedby="viz-key-help"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-900"
              />
              <p id="viz-key-help" className="mt-1 text-sm text-slate-500 dark:text-slate-400">{info?.key_help}</p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={!canRun}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Working…" : "Visualize"}
              </button>
              <button
                type="button"
                onClick={() => chooseCipher(cipher)}
                className="rounded-lg border border-slate-300 px-5 py-2.5 font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Use example
              </button>
            </div>
          </fieldset>
        </form>
      </Card>

      {error && (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}

      {trace && <Player key={`${trace.cipher}-${trace.mode}-${trace.input}-${trace.output}`} trace={trace} onDecryptResult={decryptResult} />}
    </div>
  );
}

export default function Visualizer() {
  const { status, retry } = useServerStatus();
  const [params] = useSearchParams();
  const initial = params.get("cipher") ?? "vigenere";
  const aes = initial === "aes-gcm";
  const { data, error, loading, reload } = useAsync(() => api.ciphers(), [], !aes && status === "ready");
  const tab = (active: boolean) => "rounded-lg px-3 py-2.5 text-center text-sm font-bold " +
    (active ? "accent bg-white shadow-sm dark:bg-slate-950" : "muted hover:bg-white/60 dark:hover:bg-slate-900");
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle icon={Blocks} title="Cipher Visualizer">
        Step through encryption and decryption with a classical cipher or explore the AES file protection layer.
      </PageTitle>
      <nav aria-label="Visualizer type" className="mb-5 inline-grid grid-cols-2 gap-1 rounded-xl bg-slate-200/75 p-1 dark:bg-slate-800">
        <Link className={tab(!aes)} aria-current={!aes ? "page" : undefined} to={aes ? "/visualizer" : {search: params.toString()}}>Classical ciphers</Link>
        <Link className={tab(aes)} aria-current={aes ? "page" : undefined} to="/visualizer?cipher=aes-gcm">AES-256-GCM</Link>
      </nav>
      {aes ? <AesVisualizer/> : status === "checking" || status === "waking" ? (
        <p className="text-slate-600 dark:text-slate-300">Connecting to the server…</p>
      ) : status === "error" ? (
        <p role="alert" className="text-red-700 dark:text-red-300">
          The server is not reachable.{" "}
          <button type="button" className="font-semibold underline" onClick={retry}>Try again</button>
        </p>
      ) : loading ? (
        <p className="text-slate-600 dark:text-slate-300">Loading…</p>
      ) : error ? (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {errorMessage(error)}{" "}
          <button type="button" className="font-semibold underline" onClick={reload}>Retry</button>
        </p>
      ) : data ? (
        <VisualizerTool key={initial} initial={initial} config={data} />
      ) : null}
    </div>
  );
}
