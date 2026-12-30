import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ApiError, api, errorMessage, formatBytes } from "../lib/api";
import { presetItems, type ChainItem } from "../lib/chain";
import type { CiphersResponse, DownloadResult } from "../lib/types";
import Card from "./Card";
import CipherChainBuilder from "./CipherChainBuilder";
import FileDropzone from "./FileDropzone";
import PasswordField from "./PasswordField";
import ProgressBar from "./ProgressBar";
import ResultCard from "./ResultCard";
import StrengthMeter from "./StrengthMeter";

type Phase = "idle" | "uploading" | "processing";

export default function EncryptPanel({ config }: { config: CiphersResponse }) {
  const { ciphers, limits } = config;

  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [chain, setChain] = useState<ChainItem[]>(() => presetItems("recommended", ciphers, limits.max_sequence));
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DownloadResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const busy = phase !== "idle";
  const problems = useMemo(() => {
    const p: { file?: string; password?: string; confirm?: string; chain?: string } = {};
    if (file && file.size > limits.max_file_bytes) p.file = `This file is ${formatBytes(file.size)}. The maximum is ${formatBytes(limits.max_file_bytes)}.`;
    if (password && password.length < limits.min_password_chars) p.password = `Use at least ${limits.min_password_chars} characters.`;
    if (password.length > limits.max_password_chars) p.password = `Use at most ${limits.max_password_chars} characters.`;
    if (confirm && password !== confirm) p.confirm = "The passwords do not match.";
    if (chain.length === 0) p.chain = "Add at least one cipher.";
    return p;
  }, [file, password, confirm, chain, limits]);

  const canSubmit =
    !!file && !problems.file && !problems.password && !problems.chain &&
    password.length >= limits.min_password_chars && password === confirm && !busy;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit || !file) return;
    setError(null);
    setProgress(0);
    setPhase("uploading");
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const out = await api.encrypt(file, password, chain.map((c) => c.name), {
        signal: controller.signal,
        onUploadProgress: (loaded, total) => {
          setProgress(total ? loaded / total : 1);
          if (loaded >= total) setPhase("processing");
        },
      });
      setResult(out);
      setPassword("");
      setConfirm("");
    } catch (err) {
      if (!(err instanceof ApiError && err.code === "aborted")) setError(errorMessage(err));
    } finally {
      setPhase("idle");
      abortRef.current = null;
    }
  }

  function reset() {
    setResult(null);
    setFile(null);
    setError(null);
  }

  if (result) {
    return (
      <ResultCard
        heading="File encrypted"
        result={result}
        ciphers={ciphers}
        resetLabel="Encrypt another file"
        onReset={reset}
        note="Keep your password safe: there is no way to recover the file without it. To decrypt later, use the Decrypt tab with this .clyr file."
      />
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <Card>
        <div className="space-y-5">
          <FileDropzone
            id="encrypt-file"
            label="1. Choose a file"
            hint={`Any type, up to ${formatBytes(limits.max_file_bytes)}`}
            file={file}
            onFile={(f) => {
              setFile(f);
              setError(null);
            }}
            disabled={busy}
          />
          {problems.file && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{problems.file}</p>}
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-medium">2. Choose a password</h2>
        <div className="space-y-4">
          <PasswordField
            id="encrypt-password"
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            disabled={busy}
            error={problems.password}
          >
            <StrengthMeter password={password} minLength={limits.min_password_chars} />
          </PasswordField>
          <PasswordField
            id="encrypt-confirm"
            label="Confirm password"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            disabled={busy}
            error={problems.confirm}
          />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Keep this password in a safe place. CipherLayer has no password reset for encrypted files.
          </p>
        </div>
      </Card>

      <Card>
        <CipherChainBuilder ciphers={ciphers} value={chain} onChange={setChain} max={limits.max_sequence} disabled={busy} />
        {problems.chain && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{problems.chain}</p>}
      </Card>

      {busy && <ProgressBar phase={phase === "processing" ? "processing" : "uploading"} progress={progress} onCancel={() => abortRef.current?.abort()} />}

      {error && (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {busy ? "Encrypting…" : "Encrypt file"}
      </button>
    </form>
  );
}
