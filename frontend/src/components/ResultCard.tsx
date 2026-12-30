import { formatBytes } from "../lib/api";
import { describeChain } from "../lib/chain";
import { useObjectUrl } from "../lib/useObjectUrl";
import type { Cipher, DownloadResult } from "../lib/types";
import Card from "./Card";

interface Props {
  heading: string;
  result: DownloadResult;
  ciphers: Cipher[];
  note?: string;
  resetLabel: string;
  onReset: () => void;
}

/** Shown after a successful encryption or decryption: the download button plus a short summary. */
export default function ResultCard({ heading, result, ciphers, note, resetLabel, onReset }: Props) {
  const url = useObjectUrl(result.blob);
  const chain = describeChain(result.sequence, ciphers);
  return (
    <Card>
      <p role="status" className="mb-1 font-semibold text-emerald-700 dark:text-emerald-400">✓ {heading}</p>
      <p className="break-all text-lg font-bold">{result.filename}</p>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-500 dark:text-slate-400">Size</dt>
          <dd className="font-medium">{formatBytes(result.blob.size)}</dd>
        </div>
        {chain.length > 0 && (
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Cipher chain (encryption order)</dt>
            <dd className="font-medium">{chain.join(" → ")} → AES-256-GCM</dd>
          </div>
        )}
      </dl>
      {note && <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{note}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        {url && (
          <a
            href={url}
            download={result.filename}
            className="max-w-full break-all rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700"
          >
            Download {result.filename}
          </a>
        )}
        <button type="button" onClick={onReset} className="rounded-lg border border-slate-300 px-5 py-2.5 font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
          {resetLabel}
        </button>
      </div>
    </Card>
  );
}
