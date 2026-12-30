interface Props {
  phase: "uploading" | "processing";
  progress: number; // 0..1 while uploading
  onCancel?: () => void;
}

export default function ProgressBar({ phase, progress, onCancel }: Props) {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  const processing = phase === "processing";
  return (
    <div role="status" aria-live="polite" className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950">
      <div className="mb-2 flex items-center justify-between text-sm font-medium">
        <span>{processing ? "Processing on the server…" : `Uploading… ${pct}%`}</span>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-md px-2 py-1 text-indigo-800 underline dark:text-indigo-200">
            Cancel
          </button>
        )}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-indigo-200 dark:bg-indigo-900">
        <div
          className={`h-full rounded-full bg-indigo-600 transition-all ${processing ? "w-full animate-pulse" : ""}`}
          style={processing ? undefined : { width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
