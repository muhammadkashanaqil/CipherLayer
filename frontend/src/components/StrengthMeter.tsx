import { estimateStrength } from "../lib/password";

const COLORS = ["bg-red-500", "bg-orange-500", "bg-amber-500", "bg-lime-500", "bg-emerald-500"];

export default function StrengthMeter({ password, minLength }: { password: string; minLength: number }) {
  if (!password) return null;
  const s = estimateStrength(password, minLength);
  return (
    <div className="mt-2" data-testid="strength">
      <div
        role="meter"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={s.score}
        aria-valuetext={s.label}
        className="flex gap-1"
      >
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full ${i < Math.max(s.score, 1) && (s.score > 0 || i === 0) ? COLORS[s.score] : "bg-slate-200 dark:bg-slate-700"}`}
          />
        ))}
      </div>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
        Strength: <strong>{s.label}</strong>
        {s.tips[0] && <span className="text-slate-500 dark:text-slate-400"> · {s.tips[0]}</span>}
      </p>
    </div>
  );
}
