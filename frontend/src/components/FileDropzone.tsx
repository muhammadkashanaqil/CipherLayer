import { useRef, useState, type DragEvent } from "react";
import { UploadCloud } from "lucide-react";
import { formatBytes } from "../lib/api";

interface Props {
  id: string;
  label: string;
  hint?: string;
  file: File | null;
  onFile: (file: File | null) => void;
  disabled?: boolean;
  accept?: string;
}

export default function FileDropzone({ id, label, hint, file, onFile, disabled = false, accept }: Props) {
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  function onDrop(e: DragEvent) {
    e.preventDefault();
    depth.current = 0;
    setDragging(false);
    if (disabled) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) onFile(dropped);
  }

  function clear() {
    onFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div>
      <span className="mb-1 block text-sm font-medium">{label}</span>

      {file ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
          <div className="min-w-0">
            <p className="truncate font-medium" title={file.name}>{file.name}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">{formatBytes(file.size)}</p>
          </div>
          <button
            type="button"
            onClick={clear}
            disabled={disabled}
            aria-label={`Remove ${file.name}`}
            className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-200 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Remove
          </button>
        </div>
      ) : (
        <label
          htmlFor={id}
          onDragEnter={(e) => {
            e.preventDefault();
            depth.current += 1;
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => {
            depth.current = Math.max(0, depth.current - 1);
            if (depth.current === 0) setDragging(false);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
          className={[
            "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors focus-within:ring-2 focus-within:ring-indigo-500",
            dragging
              ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950"
              : "border-slate-300 hover:border-indigo-400 dark:border-slate-700 dark:hover:border-indigo-500",
            disabled ? "cursor-not-allowed opacity-60" : "",
          ].join(" ")}
        >
          <span aria-hidden="true" className="icon-tile mb-2"><UploadCloud size={24}/></span>
          <span className="font-medium">{dragging ? "Drop the file here" : "Drag a file here, or click to browse"}</span>
          {hint && <span className="text-sm text-slate-500 dark:text-slate-400">{hint}</span>}
          <input
            ref={inputRef}
            id={id}
            type="file"
            className="sr-only"
            accept={accept}
            disabled={disabled}
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
        </label>
      )}
    </div>
  );
}
