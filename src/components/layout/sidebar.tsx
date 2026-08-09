import Link from "next/link";
import { Plane, Building2, Wrench, MessageSquare, Search } from "lucide-react";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/", label: "Search", icon: Search },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/companies", label: "Companies", icon: Building2 },
  { href: "/airlines", label: "Airlines", icon: Plane },
  { href: "/mros", label: "MROs", icon: Wrench },
];

export function Sidebar({ pathname }: { pathname: string }) {
  return (
    <aside className="flex h-full w-64 flex-col border-r border-slate-800/80 bg-slate-950/80 px-4 py-6">
      <div className="mb-10 px-2">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-teal-400/80">
          AM Craft
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-50">
          Sales Copilot
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Aviation intelligence platform
        </p>
      </div>

      <nav className="flex flex-1 flex-col gap-1">
        {nav.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                active
                  ? "bg-slate-800 text-teal-300"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-100",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
        <p className="text-xs font-medium text-slate-300">Datasets</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Airlines · Engine MRO · MRO Companies — retrieved via pgvector, never
          dumped wholesale into the model.
        </p>
      </div>
    </aside>
  );
}
