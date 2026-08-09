"use client";

import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen bg-[radial-gradient(ellipse_at_top,_rgba(45,212,191,0.08),_transparent_45%),linear-gradient(180deg,#020617_0%,#0b1220_100%)] text-slate-100">
      <div className="hidden md:block">
        <div className="sticky top-0 h-screen">
          <Sidebar pathname={pathname} />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-800/70 px-4 py-3 md:hidden">
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-teal-400/80">
              AM Craft
            </p>
            <p className="text-sm font-semibold">Sales Copilot</p>
          </div>
        </header>
        <nav className="flex gap-2 overflow-x-auto border-b border-slate-800/70 px-4 py-2 md:hidden">
          {[
            ["/", "Search"],
            ["/chat", "Chat"],
            ["/airlines", "Airlines"],
            ["/engine-mros", "Engine MROs"],
            ["/mros", "MROs"],
          ].map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs text-slate-300"
            >
              {label}
            </a>
          ))}
        </nav>
        <main className="flex-1 px-4 py-8 md:px-10 md:py-10">{children}</main>
      </div>
    </div>
  );
}
