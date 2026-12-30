import { useState } from "react";

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "new-password" | "current-password";
  disabled?: boolean;
  error?: string | null;
  children?: React.ReactNode;
}

export default function PasswordField({ id, label, value, onChange, autoComplete, disabled, error, children }: Props) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-16 dark:border-slate-700 dark:bg-slate-900"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-0 px-3 text-sm font-medium text-indigo-700 dark:text-indigo-300"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {error && <p id={errorId} className="mt-1 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {children}
    </div>
  );
}
