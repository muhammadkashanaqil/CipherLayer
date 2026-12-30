import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export default function PageTitle({ icon: Icon, title, children, action }: {
  icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="flex items-center gap-3 text-[clamp(1.55rem,4vw,2.2rem)] leading-tight font-extrabold tracking-[-.045em]">
          <span className="icon-tile"><Icon size={22}/></span>{title}
        </h1>
        <p className="muted mt-3 text-[15px] leading-relaxed">{children}</p>
      </div>
      {action}
    </div>
  );
}
