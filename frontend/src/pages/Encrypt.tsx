import { LockKeyhole } from "lucide-react";
import PageTitle from "../components/PageTitle";
import { useSearchParams } from "react-router-dom";
import DecryptPanel from "../components/DecryptPanel";
import EncryptPanel from "../components/EncryptPanel";
import { useAsync } from "../hooks/useAsync";
import { useServerStatus } from "../hooks/useServerStatus";
import { api, errorMessage } from "../lib/api";

type Mode = "encrypt" | "decrypt";

const TABS: { mode: Mode; label: string }[] = [
  { mode: "encrypt", label: "Encrypt" },
  { mode: "decrypt", label: "Decrypt" },
];

export default function Encrypt() {
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get("mode") === "decrypt" ? "decrypt" : "encrypt";

  const { status, retry } = useServerStatus();
  const { data, error, loading, reload } = useAsync(() => api.ciphers(), [], status === "ready");

  function select(next: Mode) {
    setParams(next === "encrypt" ? {} : { mode: next }, { replace: true });
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Encrypt / Decrypt" icon={LockKeyhole}>
        The server processes your file and password. Larger uploads may use temporary storage.
        Activity logs exclude passwords, filenames and file contents.
      </PageTitle>

      <div role="tablist" aria-label="Mode" className="mb-6 inline-flex rounded-xl bg-slate-200 p-1 dark:bg-slate-800">
        {TABS.map((t) => (
          <button
            key={t.mode}
            role="tab"
            type="button"
            id={`tab-${t.mode}`}
            aria-selected={mode === t.mode}
            aria-controls="file-panel"
            tabIndex={mode === t.mode ? 0 : -1}
            onKeyDown={e => {
              if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
              e.preventDefault();
              const target = e.key === "Home" ? "encrypt" : e.key === "End" ? "decrypt" : mode === "encrypt" ? "decrypt" : "encrypt";
              select(target);
              document.getElementById("tab-" + target)?.focus();
            }}
            onClick={() => select(t.mode)}
            className={`rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${
              mode === t.mode ? "bg-white text-indigo-700 shadow dark:bg-slate-950 dark:text-indigo-300" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="file-panel" aria-labelledby={`tab-${mode}`}>
        {status === "checking" || status === "waking" ? (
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
          mode === "encrypt" ? <EncryptPanel config={data} /> : <DecryptPanel config={data} />
        ) : null}
      </div>
    </div>
  );
}
