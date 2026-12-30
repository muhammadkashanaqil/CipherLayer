import { useState } from "react";
import { Activity as ActivityIcon, CheckCircle2, Clock3, Database, History, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
import PageTitle from "../components/PageTitle";
import { useServerStatus } from "../hooks/useServerStatus";
import { useAsync } from "../hooks/useAsync";
import { api, errorMessage, formatBytes } from "../lib/api";
import { lessons } from "../lib/lessons";
import type { Operation, UsageStatistics } from "../lib/types";

const number = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const operationNames: Record<string, string> = { encrypt: "Encrypt", decrypt: "Decrypt", visualize: "Visualize", analysis: "Analysis" };

function label(key: string) {
  return lessons.find(item => item.id === key)?.name ?? operationNames[key] ?? key.replaceAll("_", " ");
}
function timestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "—" : dateFormat.format(date);
}

function Bars({ values, timings }: { values: Record<string, number>; timings?: Record<string, number> }) {
  const items = Object.entries(values).sort((a,b) => b[1] - a[1]);
  const maximum = Math.max(1, ...Object.values(values));
  if (!items.length) return <p className="muted mt-6 text-sm">No matching operations yet.</p>;
  return (
    <ul className="mt-5 space-y-4">
      {items.map(([key, count]) => (
        <li key={key}>
          <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
            <span className="font-bold">{label(key)}</span>
            <span className="flex shrink-0 items-center gap-3 tabular-nums">
              {timings && timings[key] != null && <span className="muted text-xs">{number.format(timings[key])} ms avg</span>}
              <strong>{number.format(count)}</strong>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" aria-hidden="true">
            <div className={"h-full rounded-full " + (timings ? "bg-indigo-500" : "bg-teal-500")} style={{ width: (100 * count / maximum) + "%" }}/>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Stats({ data }: { data: UsageStatistics }) {
  const errors = Object.entries(data.errors_by_code);
  const cards = [
    { title: "Total operations", value: number.format(data.total_operations), Icon: History },
    { title: "Last 24 hours", value: number.format(data.last_24h), Icon: Clock3 },
    { title: "Success rate", value: data.success_rate == null ? "—" : percent.format(data.success_rate), Icon: CheckCircle2 },
    { title: "Recorded errors", value: number.format(errors.reduce((sum, [,count]) => sum + count, 0)), Icon: TriangleAlert },
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {cards.map(({ title, value, Icon }) => <div className="panel p-4 sm:p-5" key={title}>
          <dt className="muted flex items-center justify-between gap-2 text-sm font-bold">{title}<Icon size={17} className="accent hidden sm:block"/></dt>
          <dd className="mt-3 text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">{value}</dd>
        </div>)}
      </dl>
      {data.total_operations === 0 ? <p className="hint">No operations yet. Use a tool and refresh Activity after a few seconds.</p> : (
        <div className="grid gap-5 md:grid-cols-2">
          <section className="panel p-5 sm:p-6">
            <h2 className="subheading">Operations and processing time</h2>
            <p className="muted mt-1 text-xs">Total requests and average duration by operation.</p>
            <Bars values={data.by_operation} timings={data.avg_duration_ms}/>
          </section>
          <section className="panel p-5 sm:p-6">
            <h2 className="subheading">File cipher usage</h2>
            <p className="muted mt-1 text-xs">Cipher steps in the last 2,000 successful file operations.</p>
            <Bars values={data.cipher_usage}/>
          </section>
        </div>
      )}
      {errors.length > 0 && <section className="panel flex flex-wrap items-center gap-3 px-5 py-4">
        <h2 className="subheading mr-2">Errors by type</h2>
        {errors.map(([code, count]) => <span key={code} className="inset-box px-3 py-1.5 text-xs capitalize">
          {label(code)} <strong className="ml-2">{number.format(count)}</strong></span>)}
      </section>}
    </>
  );
}

function Recent({ operations }: { operations: Operation[] }) {
  const [filter, setFilter] = useState("all");
  const shown = operations.filter(op => filter === "all" || op.success === (filter === "success"));
  return (
    <section className="panel overflow-hidden" aria-labelledby="recent">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="subheading" id="recent">Recent operations</h2>
          <p className="muted mt-1 text-xs">Up to 20 events, newest first. Times are local to your device.</p>
        </div>
        <select className="field w-auto" aria-label="Filter recent operations" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">All results</option>
          <option value="success">Successful</option>
          <option value="failure">Failed</option>
        </select>
      </div>
      {shown.length === 0 ? <p className="muted px-5 pb-6 text-sm">{operations.length ? "No operations match this filter." : "No recent events."}</p> : (
        <table className="block w-full text-left text-sm md:table">
          <thead className="muted sr-only bg-slate-50 text-xs md:not-sr-only dark:bg-slate-950/50">
            <tr>{["Time", "Operation", "Ciphers", "Size", "Duration", "Result"].map(title => <th key={title} scope="col" className="px-4 py-3">{title}</th>)}</tr>
          </thead>
          <tbody className="block md:table-row-group">
            {shown.map((op,i) => (
              <tr className="grid grid-cols-2 gap-3 border-t border-slate-200 p-4 md:table-row md:p-0 dark:border-slate-800" key={op.time + "-" + i}>
                <td className="muted text-xs md:px-4 md:py-4"><time dateTime={op.time}>{timestamp(op.time)}</time></td>
                <td className="text-right font-bold md:px-4 md:py-4 md:text-left">{label(op.operation)}</td>
                <td className="muted col-span-2 text-xs md:max-w-[260px] md:px-4 md:py-4">
                  <span className="md:hidden">Ciphers · </span>{op.cipher_sequence?.map(label).join(" → ") || "—"}
                </td>
                <td className="muted text-xs md:px-4 md:py-4"><span className="md:hidden">Size · </span>{op.file_size_bytes == null ? "—" : formatBytes(op.file_size_bytes)}</td>
                <td className="muted text-xs md:px-4 md:py-4"><span className="md:hidden">Time · </span>{op.duration_ms == null ? "—" : number.format(op.duration_ms) + " ms"}</td>
                <td className="col-span-2 md:px-4 md:py-4">
                  <span className={"inline-flex rounded-full px-2.5 py-1 text-xs font-bold " + (op.success ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200")}>
                    {op.success ? "Success" : "Failed"}
                  </span>
                  {op.error_code && <span className="muted mt-1 block text-xs capitalize">{label(op.error_code)}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default function Activity() {
  const { status, retry } = useServerStatus();
  const available = status === "ready";
  const summary = useAsync(api.activitySummary, [], available);
  const recent = useAsync(api.activityRecent, [], available);
  const busy = available && (summary.loading || recent.loading);
  const disabled = summary.data?.enabled === false || recent.data?.enabled === false;
  function refresh() {
    if (available) { summary.reload(); recent.reload(); }
    else retry();
  }

  return (
    <div>
      <PageTitle title="Activity" icon={ActivityIcon} action={
        <button className="secondary" type="button" onClick={refresh} disabled={busy || status === "checking" || status === "waking"}>
          <RefreshCw size={16} className={busy ? "animate-spin" : ""}/>{busy ? "Refreshing…" : "Refresh"}
        </button>
      }>
        Shared service statistics for all users. New events can take a few seconds to appear.
      </PageTitle>
      <div className="space-y-5">
        {status === "error" ? <div className="error-box">Activity is offline. Reconnect to the API and refresh.</div>
          : !available || (busy && !summary.data && !recent.data) ? <p className="panel muted p-6" role="status">Loading activity…</p>
          : disabled ? (
            <section className="panel p-8 text-center">
              <Database className="accent mx-auto mb-3" size={30}/>
              <h2 className="heading">Activity logging is disabled</h2>
              <p className="muted mx-auto mt-2 max-w-md text-sm">This server has no activity database configured. You can still use the file tools and Visualizer.</p>
            </section>
          ) : (
            <>
              {(summary.error || recent.error) && <div role="alert" className="error-box">
                <strong>{summary.error && recent.error ? "Activity is unavailable." : summary.error ? "Summary unavailable." : "Recent operations unavailable."}</strong>{" "}
                {errorMessage(summary.error ?? recent.error)}{" "}
                <button type="button" onClick={refresh} className="font-bold underline" disabled={busy}>Retry</button>
              </div>}
              {summary.data?.enabled && <Stats data={summary.data}/>}
              {recent.data?.enabled && <Recent operations={recent.data.operations}/>}
            </>
          )}
        <p className="muted flex items-start gap-2 text-xs leading-relaxed"><ShieldCheck size={17}/>Activity shows operation metadata. Filenames, passwords, keys and file contents are excluded.</p>
      </div>
    </div>
  );
}
