import { Sun, Moon } from "lucide-react";
import { useState } from "react";
import { applyTheme, getInitialTheme, type Theme } from "../lib/theme";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme());

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  }

  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className="icon-btn"
    >
      {isDark ? <Sun size={19}/> : <Moon size={19}/>}
    </button>
  );
}
