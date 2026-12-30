import { Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface BarSpec {
  key: string;
  name: string;
  color: string;
}

interface Props {
  data: Record<string, string | number>[];
  xKey: string;
  xLabel: string;
  bars: BarSpec[];
  /** index of a bar to colour differently (first series only) */
  highlightIndex?: number;
  referenceY?: number;
  referenceLabel?: string;
  height?: number;
  /** what the chart shows, for screen readers */
  ariaLabel: string;
  /** number of decimals in the table and tooltip */
  decimals?: number;
}

const HIGHLIGHT = "#059669";

function fmt(v: string | number, decimals: number) {
  return typeof v === "number" ? v.toFixed(decimals) : v;
}

/** A bar chart that is also readable without sight or without JavaScript charts: a data table is one click away. */
export default function SimpleBarChart({
  data, xKey, xLabel, bars, highlightIndex, referenceY, referenceLabel, height = 260, ariaLabel, decimals = 2,
}: Props) {
  return (
    <figure>
      <div aria-hidden="true" data-testid="chart" className="text-slate-600 dark:text-slate-300" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.2} />
            <XAxis dataKey={xKey} tick={{ fill: "currentColor", fontSize: 11 }} interval={data.length > 30 ? 1 : 0} stroke="currentColor" />
            <YAxis tick={{ fill: "currentColor", fontSize: 11 }} width={44} stroke="currentColor" />
            <Tooltip formatter={(v) => (typeof v === "number" ? v.toFixed(decimals) : String(v))} />
            {bars.length > 1 && <Legend />}
            {referenceY !== undefined && (
              <ReferenceLine y={referenceY} stroke="#d97706" strokeDasharray="5 4" label={{ value: referenceLabel, fill: "#d97706", fontSize: 11, position: "insideTopRight" }} />
            )}
            {bars.map((b, bi) => (
              <Bar key={b.key} dataKey={b.key} name={b.name} fill={b.color} isAnimationActive={false}>
                {bi === 0 && highlightIndex !== undefined && data.map((_, i) => <Cell key={i} fill={i === highlightIndex ? HIGHLIGHT : b.color} />)}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">{ariaLabel}</figcaption>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-medium text-indigo-700 dark:text-indigo-300">View the chart data as a table</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full text-left">
            <caption className="sr-only">{ariaLabel}</caption>
            <thead>
              <tr>
                <th scope="col" className="px-2 py-1">{xLabel}</th>
                {bars.map((b) => <th key={b.key} scope="col" className="px-2 py-1">{b.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i} className={i === highlightIndex ? "bg-emerald-50 font-semibold dark:bg-emerald-950" : ""}>
                  <th scope="row" className="px-2 py-1 font-mono font-normal">{row[xKey]}</th>
                  {bars.map((b) => <td key={b.key} className="px-2 py-1 font-mono">{fmt(row[b.key], decimals)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
