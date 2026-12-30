import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, api, errorMessage, formatBytes } from "../lib/api";
import { describeChain } from "../lib/chain";
import type { CiphersResponse, DownloadResult, InspectResponse } from "../lib/types";
import Card from "./Card";
import FileDropzone from "./FileDropzone";
import PasswordField from "./PasswordField";
import ProgressBar from "./ProgressBar";
import ResultCard from "./ResultCard";

type Phase = "idle" | "uploading" | "processing";

export default function DecryptPanel({ config }: { config: CiphersResponse }) {
  const { ciphers, limits } = config;

  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<InspectResponse | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DownloadResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Read the (public) header of the chosen file so we can show which ciphers were used.
  useEffect(() => {
    setInfo(null);
    setFileError(null);
    if (!file) { setInspecting(false); return; }
    let cancelled = false;
    setInspecting(true);
    api
      .inspect(file)
      .then((i) => !cancelled && setInfo(i))
      .catch((e: unknown) => !cancelled && setFileError(errorMessage(e)))
      .finally(() => !cancelled && setInspecting(false));
    return () => {
      cancelled = true;
    };
  }, [file]);

  const busy = phase !== "idle";
  const tooBig = !!file && file.size > Math.floor((limits.max_file_bytes * 4) / 3) + 8192;
  const canSubmit = !!file && !!info && !tooBig && password.length > 0 && !busy;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit || !file) return;
    setError(null);
    setProgress(0);
    setPhase("uploading");
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const out = await api.decrypt(file, password, {
        signal: controller.signal,
        onUploadProgress: (loaded, total) => {
          setProgress(total ? loaded / total : 1);
          if (loaded >= total) setPhase("processing");
        },
      });
      setResult(out);
      setPassword("");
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
        heading="File decrypted"
        result={result}
        ciphers={ciphers}
        resetLabel="Decrypt another file"
        onReset={reset}
        note="The decrypted file was restored byte for byte. It stays in your browser until you download it."
      />
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <Card>
        <FileDropzone
          id="decrypt-file"
          label="1. Choose a .clyr file"
          hint="A file previously encrypted with CipherLayer"
          file={file}
          onFile={(f) => {
            setFile(f);
            setError(null);
          }}
          disabled={busy}
        />
        {inspecting && <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Reading file header…</p>}
        {fileError && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{fileError}</p>}
        {tooBig && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">This file is too large to be a CipherLayer file ({formatBytes(file!.size)}).</p>}
        {info && (
          <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm dark:border-emerald-800 dark:bg-emerald-950" data-testid="inspect">
            <p className="font-semibold text-emerald-900 dark:text-emerald-200">CipherLayer header recognized</p>
            <p className="mt-1 text-emerald-900 dark:text-emerald-200">
              Encrypted with: {describeChain(info.sequence, ciphers).join(" → ")} → AES-256-GCM
            </p>
            <p className="mt-1 text-emerald-800 dark:text-emerald-300">The password and file integrity are checked during decryption.</p>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-medium">2. Enter the password</h2>
        <PasswordField
          id="decrypt-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          disabled={busy}
        />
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
        {busy ? "Decrypting…" : "Decrypt file"}
      </button>
    </form>
  );
}
