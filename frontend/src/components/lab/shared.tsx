import { useState, type ReactNode } from "react";
import Card from "../Card";

export function AttackShell({ title, intro, how, children }: { title: string; intro: string; how: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-1 text-slate-600 dark:text-slate-300">{intro}</p>
      <details className="mt-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
        <summary className="cursor-pointer font-medium">How this attack works</summary>
        <div className="mt-2 space-y-2 text-slate-600 dark:text-slate-300">{how}</div>
      </details>
      <div className="mt-5 space-y-5">{children}</div>
    </Card>
  );
}

export function RunButton({ label = "Run attack", busyLabel = "Working…", busy, disabled, onClick }: { label?: string; busyLabel?: string; busy: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || disabled}
      className="primary"
    >
      {busy ? busyLabel : label}
    </button>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="error-box">
      {message}
    </p>
  );
}

export function Callout({ tone = "info", title, children }: { tone?: "info" | "success" | "warn"; title?: string; children: ReactNode }) {
  const tones = {
    info: "border-indigo-200 bg-indigo-50 text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-100",
    success: "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100",
    warn: "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100",
  };
  return (
    <div role={tone === "warn" ? "note" : undefined} className={`rounded-xl border p-4 ${tones[tone]}`}>
      {title && <p className="font-semibold">{title}</p>}
      <div className={title ? "mt-1" : ""}>{children}</div>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <dt className="text-sm text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="text-xl font-bold">{value}</dd>
      {hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

/** Long text, shown shortened with a "Show all" button and a copy button. */
export function LongText({ label, text, limit = 300 }: { label: string; text: string; limit?: number }) {
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState(false);
  const long = text.length > limit;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="flex gap-3">
          {long && (
            <button type="button" className="text-indigo-700 underline dark:text-indigo-300" onClick={() => setAll((a) => !a)}>
              {all ? "Show less" : `Show all ${text.length} letters`}
            </button>
          )}
          <button type="button" className="text-indigo-700 underline dark:text-indigo-300" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
            {copied ? "Copied" : "Copy"}
          </button>
        </span>
      </div>
      <p className="rounded-lg bg-slate-100 p-3 font-mono text-sm break-all dark:bg-slate-800" data-testid={`text-${label}`}>
        {all || !long ? text : `${text.slice(0, limit)}…`}
      </p>
    </div>
  );
}

/** Only renders its children while open (keeps pages with many charts fast). */
export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="rounded-xl border border-slate-200 p-3 dark:border-slate-800" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer font-medium">{summary}</summary>
      {open && <div className="mt-3">{children}</div>}
    </details>
  );
}
