export default function Matrix({ rows, label, highlight }: { rows: (string | number)[][]; label: string; highlight?: boolean }) {
  return (
    <div role="img" aria-label={label} className={`inline-flex items-stretch rounded-md ${highlight ? "bg-emerald-50 dark:bg-emerald-950" : ""}`}>
      <span aria-hidden="true" className="w-1.5 rounded-l-md border-y-2 border-l-2 border-slate-500" />
      <div className="grid gap-x-3 gap-y-1 px-2 py-1 font-mono text-base" style={{ gridTemplateColumns: `repeat(${rows[0].length}, minmax(1.75rem, auto))` }}>
        {rows.flatMap((row, r) => row.map((v, c) => <span key={`${r}-${c}`} className="text-center">{v}</span>))}
      </div>
      <span aria-hidden="true" className="w-1.5 rounded-r-md border-y-2 border-r-2 border-slate-500" />
    </div>
  );
}
