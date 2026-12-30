import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import ServerBanner from "./ServerBanner";
import ThemeToggle from "./ThemeToggle";
import { useServerStatus } from "../hooks/useServerStatus";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/encrypt", label: "Encrypt / Decrypt" },
  { to: "/visualizer", label: "Visualizer" },
  { to: "/lab", label: "Cipher Lab" },
  { to: "/cryptanalysis", label: "Cryptanalysis" },
  { to: "/learn", label: "Learn" },
  { to: "/activity", label: "Activity" },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { status } = useServerStatus();
  const toggle = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const last = useRef(pathname);
  useEffect(() => {
    const route = NAV.find(n => n.to === pathname);
    document.title = (route?.label ?? "Page not found") + " · CipherLayer";
    setOpen(false);
    if (last.current !== pathname) {
      main.current?.focus({ preventScroll: true });
      document.documentElement.scrollTop = 0;
      last.current = pathname;
    }
  }, [pathname]);
  const links = NAV.map(({ to, label }) => (
    <NavLink key={to} to={to} end onClick={() => setOpen(false)}
      className={({ isActive }) => "nav-link" + (isActive ? " selected" : "")}>{label}</NavLink>
  ));

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-slate-900">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95"
        onKeyDown={e => { if (open && e.key === "Escape") { setOpen(false); toggle.current?.focus(); } }}>
        <div className="container-cl flex h-[72px] items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 text-[21px] font-extrabold tracking-[-.045em]" onClick={() => setOpen(false)}>
            <img src="/favicon.svg" className="size-9" alt="" />CipherLayer
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex xl:gap-1">{links}</nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button ref={toggle} type="button" className="icon-btn lg:hidden" aria-label="Toggle menu"
              aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>
              {open ? <X size={20}/> : <Menu size={20}/>}
            </button>
          </div>
        </div>
        {open && <nav id="mobile-nav" aria-label="Mobile" className="container-cl grid gap-1 pb-4 lg:hidden">{links}</nav>}
      </header>
      <ServerBanner />
      <main ref={main} tabIndex={-1} id="main" className="container-cl flex-1 pt-7 pb-14 sm:pt-10 focus:outline-none">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 dark:border-slate-800">
        <div className="container-cl flex flex-wrap items-center justify-between gap-3 py-6 text-xs font-medium text-slate-600 dark:text-slate-400">
          <span>CipherLayer &nbsp; / &nbsp; Cryptography course project</span>
          <span className="flex items-center gap-2">
            <span className={"size-2 rounded-full " + (status === "ready" ? "bg-emerald-500" : status === "error" ? "bg-red-500" : "bg-amber-400")} />
            {{ checking: "Connecting", ready: "API online", waking: "API waking up", error: "API offline" }[status]}
          </span>
        </div>
      </footer>
    </div>
  );
}
