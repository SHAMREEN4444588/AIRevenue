import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bot, ChevronRight, ClipboardCheck, Command, FlaskConical, LineChart, LogOut,
  Menu, Radar, ScrollText, Search, ShieldCheck, Sparkles, Target, X, Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { friendlyMessage, useRunAgents } from "../../hooks/queries";
import { cls } from "../../lib/utils";
import { client } from "../../services/apiClient";
import { useApp } from "../../store/appStore";
import { Btn, Dot, ToastHost } from "../ui";

const NAV = [
  { to: "/", label: "Command Center", icon: Radar, end: true },
  { to: "/opportunities", label: "Opportunities", icon: Target },
  { to: "/agents", label: "AI Agents", icon: Bot },
  { to: "/approvals", label: "Approvals", icon: ClipboardCheck },
  { to: "/insights", label: "Revenue Insights", icon: LineChart },
  { to: "/audit", label: "Audit Trail", icon: ScrollText },
];

const TITLES: [RegExp, string][] = [
  [/^\/opportunities\/.+/, "AI Decision"],
  [/^\/opportunities/, "Opportunity Center"],
  [/^\/agents/, "AI Agent Workspace"],
  [/^\/approvals/, "Approval Center"],
  [/^\/insights/, "Revenue Insights"],
  [/^\/audit/, "Audit Trail"],
  [/^\//, "Command Center"],
];

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative grid h-8 w-8 place-items-center rounded-lg border border-accent/40 bg-accent/15">
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" width="18" height="18" aria-hidden>
          <circle cx="12" cy="12" r="8.5" fill="none" stroke="#a78bfa" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="4" fill="none" stroke="#22d3ee" strokeWidth="1.4" />
          <circle cx="17.5" cy="6.5" r="2" fill="#a78bfa" />
        </svg>
        <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-ai" />
      </div>
      {!compact && (
        <div className="leading-none">
          <p className="font-display text-[15px] font-bold tracking-tight text-fg">
            REV<span className="text-accent2">PILOT</span> <span className="text-ai">AI</span>
          </p>
          <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.22em] text-dim">Mission Control</p>
        </div>
      )}
    </div>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1 px-3" aria-label="Primary">
      {NAV.map((n) => (
        <NavLink
          key={n.to} to={n.to} end={n.end} onClick={onNavigate}
          className={({ isActive }) =>
            cls(
              "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-all duration-150",
              isActive ? "bg-accent/12 text-fg" : "text-mut hover:bg-raise hover:text-fg",
            )
          }
        >
          {({ isActive }) => (
            <>
              <span className={cls("absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-accent2 transition-all", isActive ? "opacity-100" : "opacity-0")} />
              <n.icon size={16} className={cls("transition-colors", isActive ? "text-accent2" : "text-dim group-hover:text-mut")} aria-hidden />
              {n.label}
              {n.to === "/approvals" && <ApprovalCount />}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function ApprovalCount() {
  const runSignal = useApp((s) => s.runSignal);
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    client.opportunities({ status: "AWAITING", pageSize: 100 }).then((r) => live && setCount(r.total)).catch(() => live && setCount(null));
    return () => {
      live = false;
    };
  }, [runSignal]);
  if (!count) return null;
  return <span className="ml-auto rounded-full bg-warn/15 px-2 py-0.5 font-mono text-[10px] font-bold text-warn">{count}</span>;
}

function SidebarFooter() {
  const user = useApp((s) => s.user);
  const setUser = useApp((s) => s.setUser);
  const setDemoOpen = useApp((s) => s.setDemoOpen);
  const nav = useNavigate();
  const initials = (user?.user.name ?? "?").split(" ").map((p) => p[0]).join("").slice(0, 2);
  return (
    <div className="mt-auto space-y-2 border-t border-line/70 p-3">
      <div className="rounded-lg border border-line/70 bg-ink2/60 px-3 py-2.5">
        <p className="mono-label">Merchant Workspace</p>
        <p className="mt-1 truncate text-[13px] font-semibold text-fg">{user?.merchant.name}</p>
        <p className="truncate font-mono text-[10px] text-dim">{user?.merchant.industry}</p>
      </div>
      <button
        onClick={() => setDemoOpen(true)}
        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[12.5px] font-medium text-mut transition hover:bg-raise hover:text-fg"
      >
        <FlaskConical size={15} className="text-warn" aria-hidden />
        Demo Controls
        <kbd className="ml-auto rounded border border-line bg-ink2 px-1.5 py-0.5 font-mono text-[9px] text-dim">⌘⇧D</kbd>
      </button>
      <div className="flex items-center gap-2.5 rounded-lg bg-raise/70 px-3 py-2.5">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-[11px] font-bold text-fg"
          style={{ background: `linear-gradient(135deg, hsl(${user?.user.avatarHue ?? 260} 70% 45%), hsl(${(user?.user.avatarHue ?? 260) + 40} 80% 55%))` }}
        >
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold text-fg">{user?.user.name}</p>
          <p className="truncate font-mono text-[9.5px] uppercase tracking-wider text-dim">{user?.user.role.replace("MERCHANT_", "")}</p>
        </div>
        <button
          aria-label="Sign out"
          onClick={async () => {
            await client.logout();
            setUser(null);
            nav("/login");
          }}
          className="rounded-md p-1.5 text-dim transition hover:bg-panel hover:text-bad"
        >
          <LogOut size={15} />
        </button>
      </div>
    </div>
  );
}

function CommandPalette() {
  const open = useApp((s) => s.paletteOpen);
  const setOpen = useApp((s) => s.setPaletteOpen);
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo(
    () => [
      ...NAV.map((n) => ({ id: n.to, label: n.label, hint: "Go to", icon: n.icon, run: () => nav(n.to) })),
      { id: "run", label: "Run AI analysis", hint: "Action", icon: Sparkles, run: () => nav("/agents") },
      { id: "audit", label: "Open audit trail", hint: "Go to", icon: ScrollText, run: () => nav("/audit") },
    ],
    [nav],
  );
  const filtered = items.filter((i) => i.label.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    if (open) {
      setQ("");
      setSel(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => setSel(0), [q]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-ink/80 px-4 pt-[12vh] backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <motion.div
            className="w-full max-w-lg overflow-hidden rounded-xl border border-line bg-panel shadow-2xl shadow-black/60"
            initial={{ y: -14, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -10, opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="dialog" aria-modal="true" aria-label="Command palette"
          >
            <div className="flex items-center gap-2.5 border-b border-line px-4">
              <Search size={15} className="text-dim" aria-hidden />
              <input
                ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, filtered.length - 1)); }
                  if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
                  if (e.key === "Enter" && filtered[sel]) { filtered[sel].run(); setOpen(false); }
                }}
                placeholder="Jump to a screen or run an action…"
                className="w-full bg-transparent py-3.5 text-sm text-fg placeholder:text-dim focus:outline-none"
              />
              <kbd className="rounded border border-line bg-ink2 px-1.5 py-0.5 font-mono text-[9px] text-dim">ESC</kbd>
            </div>
            <ul className="max-h-72 overflow-y-auto p-1.5">
              {filtered.map((i, idx) => (
                <li key={i.id + i.label}>
                  <button
                    onClick={() => { i.run(); setOpen(false); }}
                    onMouseEnter={() => setSel(idx)}
                    className={cls("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition", idx === sel ? "bg-accent/15 text-fg" : "text-mut")}
                  >
                    <i.icon size={15} className={idx === sel ? "text-accent2" : "text-dim"} aria-hidden />
                    {i.label}
                    <span className="ml-auto font-mono text-[9.5px] uppercase tracking-wider text-dim">{i.hint}</span>
                    {idx === sel && <ChevronRight size={13} className="text-accent2" aria-hidden />}
                  </button>
                </li>
              ))}
              {!filtered.length && <li className="px-3 py-6 text-center text-sm text-dim">No matches for “{q}”</li>}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Toggle({ on, onChange, label, desc }: { on: boolean; onChange: (v: boolean) => void; label: string; desc: string }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-start gap-3 rounded-lg border border-line/70 bg-ink2/50 p-3 text-left transition hover:border-line2">
      <span className={cls("relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors", on ? "bg-accent" : "bg-line")}>
        <span className={cls("absolute top-0.5 h-4 w-4 rounded-full bg-fg transition-all", on ? "left-[18px]" : "left-0.5")} />
      </span>
      <span>
        <span className="block text-[12.5px] font-semibold text-fg">{label}</span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-dim">{desc}</span>
      </span>
    </button>
  );
}

function DemoPanel() {
  const open = useApp((s) => s.demoOpen);
  const setOpen = useApp((s) => s.setDemoOpen);
  const toast = useApp((s) => s.toast);
  const qc = useQueryClient();
  const [settings, setSettings] = useState(() => client && requireSettings());
  const [confirmReset, setConfirmReset] = useState(false);
  const runAgents = useRunAgents();

  function requireSettings() {
    return {
      providerMode: "mock" as "mock" | "razorpay_test",
      simulateProviderFailure: false,
      simulateNetworkFailure: false,
      nextRunScenario: "auto" as "auto" | "violation" | "success",
    };
  }

  useEffect(() => {
    if (open) import("../../server/api").then((m) => setSettings({ ...m.peekSettings() }));
  }, [open]);

  const patch = async (p: Partial<typeof settings>) => {
    const next = await client.updateSettings(p);
    setSettings({ ...next });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[55] bg-ink/70 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <motion.aside
            className="absolute right-0 top-0 flex h-full w-[min(94vw,360px)] flex-col border-l border-line bg-panel shadow-2xl shadow-black/70"
            initial={{ x: 380 }} animate={{ x: 0 }} exit={{ x: 380 }} transition={{ type: "spring", stiffness: 340, damping: 36 }}
            role="dialog" aria-label="Demo controls"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-4">
              <div className="flex items-center gap-2.5">
                <FlaskConical size={16} className="text-warn" aria-hidden />
                <div>
                  <p className="font-display text-sm font-bold text-fg">Demo Controls</p>
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-dim">Buildathon test bench</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close demo controls" className="rounded-md p-1.5 text-dim hover:bg-raise hover:text-fg">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-4">
              <section>
                <p className="mono-label mb-2">Payment provider</p>
                <div className="flex rounded-lg border border-line bg-ink2 p-0.5">
                  {(["mock", "razorpay_test"] as const).map((m) => (
                    <button
                      key={m} onClick={() => patch({ providerMode: m })}
                      className={cls("flex-1 rounded-md px-2 py-1.5 font-mono text-[10.5px] font-semibold tracking-wide transition", settings.providerMode === m ? "bg-accent/20 text-accent2" : "text-dim hover:text-mut")}
                    >
                      {m === "mock" ? "MOCK (DEMO)" : "RAZORPAY TEST"}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-dim">
                  Razorpay Test Mode requires <code className="font-mono text-mut">RAZORPAY_KEY_ID</code> /{" "}
                  <code className="font-mono text-mut">RAZORPAY_KEY_SECRET</code> server-side. Without keys the provider
                  reports itself unavailable — useful to demo the safe-failure path.
                </p>
              </section>

              <section className="space-y-2">
                <p className="mono-label mb-2">Failure simulation</p>
                <Toggle
                  on={settings.simulateProviderFailure}
                  onChange={(v) => patch({ simulateProviderFailure: v })}
                  label="Provider timeout (one-shot)"
                  desc="Next execution fails safely with ACTION PAUSED. Consumed on first use."
                />
                <Toggle
                  on={settings.simulateNetworkFailure}
                  onChange={(v) => patch({ simulateNetworkFailure: v })}
                  label="Network failure"
                  desc="All API calls fail so every screen's error + retry state can be shown. Session-scoped — auto-resets on reload so it can never brick the app."
                />
              </section>

              <section>
                <p className="mono-label mb-2">Next agent run scenario</p>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-ink2 p-0.5">
                  {(["auto", "violation", "success"] as const).map((m) => (
                    <button
                      key={m} onClick={() => patch({ nextRunScenario: m })}
                      className={cls("rounded-md px-1 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide transition", settings.nextRunScenario === m ? "bg-accent/20 text-accent2" : "text-dim hover:text-mut")}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-dim">
                  “Violation” makes the next discovered opportunity break MAX_DISCOUNT_PERCENT so you can show the Guardrail Agent blocking it.
                </p>
              </section>

              <section className="space-y-2">
                <p className="mono-label mb-2">Workspace</p>
                <Btn
                  variant="ai" className="w-full" loading={runAgents.isPending}
                  onClick={() =>
                    runAgents.mutate(
                      { mode: settings.nextRunScenario },
                      {
                        onSuccess: (r) => toast(r.blocked ? "warn" : "ai", r.blocked ? "Guardrail blocked the new action" : "New opportunity discovered", r.title),
                        onError: (e) => toast("bad", "Agent run failed", friendlyMessage(e)),
                      },
                    )
                  }
                >
                  <Zap size={14} aria-hidden /> Run agent workflow now
                </Btn>
                {!confirmReset ? (
                  <Btn variant="outline" className="w-full" onClick={() => setConfirmReset(true)}>
                    Reset demo workspace
                  </Btn>
                ) : (
                  <div className="rounded-lg border border-warn/30 bg-warn/8 p-3">
                    <p className="text-[12px] font-semibold text-warn">Reset everything?</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-mut">Approvals, executions and new opportunities will be wiped. Seed data (DEMO_DATA_SEED=42) returns.</p>
                    <div className="mt-2.5 flex gap-2">
                      <Btn size="sm" variant="danger" className="flex-1"
                        onClick={async () => {
                          await client.resetWorkspace();
                          setConfirmReset(false);
                          qc.invalidateQueries();
                          toast("ok", "Demo workspace reset", "The Nova Electronics workspace is back to its seeded state.");
                        }}>
                        Confirm reset
                      </Btn>
                      <Btn size="sm" variant="ghost" className="flex-1" onClick={() => setConfirmReset(false)}>Cancel</Btn>
                    </div>
                  </div>
                )}
              </section>
            </div>

            <div className="border-t border-line px-4 py-3">
              <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-dim">
                <ShieldCheck size={11} className="text-ok" aria-hidden /> Sandbox only — no real money moves
              </p>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function AppShell() {
  const location = useLocation();
  const user = useApp((s) => s.user);
  const setPaletteOpen = useApp((s) => s.setPaletteOpen);
  const setDemoOpen = useApp((s) => s.setDemoOpen);
  const sidebarOpen = useApp((s) => s.sidebarOpen);
  const setSidebarOpen = useApp((s) => s.setSidebarOpen);
  const toast = useApp((s) => s.toast);
  const runAgents = useRunAgents();
  const title = TITLES.find(([re]) => re.test(location.pathname))?.[1] ?? "RevPilot AI";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(!useApp.getState().paletteOpen);
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        setDemoOpen(!useApp.getState().demoOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setPaletteOpen, setDemoOpen]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname, setSidebarOpen]);

  return (
    <div className="flex min-h-screen bg-ink">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-line/70 bg-ink2/60 backdrop-blur lg:flex">
        <div className="px-5 pb-5 pt-6">
          <Logo />
        </div>
        <NavItems />
        <SidebarFooter />
      </aside>

      {/* mobile drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-[2px] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && setSidebarOpen(false)}>
            <motion.aside className="absolute inset-y-0 left-0 flex w-[270px] flex-col border-r border-line bg-ink2" initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: "spring", stiffness: 340, damping: 34 }}>
              <div className="flex items-center justify-between px-5 pb-5 pt-6">
                <Logo />
                <button onClick={() => setSidebarOpen(false)} aria-label="Close menu" className="rounded-md p-1.5 text-dim hover:text-fg">
                  <X size={17} />
                </button>
              </div>
              <NavItems onNavigate={() => setSidebarOpen(false)} />
              <SidebarFooter />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* main column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[248px]">
        <header className="sticky top-0 z-30 border-b border-line/70 bg-ink/85 backdrop-blur-md">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <button onClick={() => setSidebarOpen(true)} aria-label="Open menu" className="rounded-md p-1.5 text-mut hover:bg-raise hover:text-fg lg:hidden">
              <Menu size={18} />
            </button>
            <h1 className="font-display text-[15px] font-bold tracking-tight text-fg">{title}</h1>
            <span className="ml-1 hidden items-center gap-1.5 rounded-full border border-ai/25 bg-ai/8 px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-ai sm:inline-flex">
              <Dot className="bg-ai" pulse /> AI active
            </span>
            <div className="ml-auto flex items-center gap-2">
              <Btn
                size="sm" variant="outline" className="hidden sm:inline-flex" loading={runAgents.isPending}
                onClick={() =>
                  runAgents.mutate(
                    { mode: "auto" },
                    {
                      onSuccess: (r) => toast(r.blocked ? "warn" : "ai", r.blocked ? "Guardrail blocked the new action" : "Analysis complete — new opportunity", r.title),
                      onError: (e) => toast("bad", "Analysis failed", friendlyMessage(e)),
                    },
                  )
                }
              >
                <Sparkles size={13} className="text-ai" aria-hidden /> Run analysis
              </Btn>
              <button
                onClick={() => setPaletteOpen(true)}
                className="flex items-center gap-2 rounded-lg border border-line bg-ink2 px-3 py-1.5 text-[12px] text-dim transition hover:border-line2 hover:text-mut"
                aria-label="Open command palette"
              >
                <Search size={13} aria-hidden />
                <span className="hidden md:inline">Search or jump to…</span>
                <kbd className="flex items-center gap-0.5 rounded border border-line bg-panel px-1.5 py-0.5 font-mono text-[9px]">
                  <Command size={9} />K
                </kbd>
              </button>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      <CommandPalette />
      <DemoPanel />
      <ToastHost />
      <span className="sr-only">Signed in as {user?.user.name} · {user?.merchant.name}</span>
    </div>
  );
}
