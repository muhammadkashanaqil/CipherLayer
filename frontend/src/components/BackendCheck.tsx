import Card from "./Card";
import { useAsync } from "../hooks/useAsync";
import { useServerStatus } from "../hooks/useServerStatus";
import { api, errorMessage, formatBytes } from "../lib/api";

export default function BackendCheck() {
  const { status, retry } = useServerStatus();
  const { data, error, loading, reload } = useAsync(() => api.ciphers(), [], status === "ready");

  return (
    <Card title="Backend connection">
      {status === "checking" || status === "waking" ? (
        <p className="text-slate-600 dark:text-slate-300">Connecting to the server…</p>
      ) : status === "error" ? (
        <p className="text-red-700 dark:text-red-300">
          The server is not reachable.{" "}
          <button type="button" className="font-semibold underline" onClick={retry}>
            Try again
          </button>
        </p>
      ) : loading ? (
        <p className="text-slate-600 dark:text-slate-300">Loading ciphers…</p>
      ) : error ? (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {errorMessage(error)}{" "}
          <button type="button" className="font-semibold underline" onClick={reload}>
            Retry
          </button>
        </p>
      ) : data ? (
        <div className="space-y-4">
          <p className="font-medium text-emerald-700 dark:text-emerald-400">✓ Connected: {data.ciphers.length} ciphers available</p>
          <ul className="flex flex-wrap gap-2" aria-label="Available ciphers">
            {data.ciphers.map((c) => (
              <li
                key={c.name}
                title={c.description}
                className="rounded-full border border-slate-300 px-3 py-1 text-sm dark:border-slate-700"
              >
                {c.display_name}
                {c.file_mode && <span className="ml-1 text-xs text-indigo-600 dark:text-indigo-300">· files</span>}
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Max file size</dt>
              <dd className="font-semibold">{formatBytes(data.limits.max_file_bytes)}</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Min password</dt>
              <dd className="font-semibold">{data.limits.min_password_chars} characters</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Max ciphers chained</dt>
              <dd className="font-semibold">{data.limits.max_sequence}</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Visualizer length</dt>
              <dd className="font-semibold">{data.limits.max_trace_chars} letters</dd>
            </div>
          </dl>
        </div>
      ) : null}
    </Card>
  );
}
