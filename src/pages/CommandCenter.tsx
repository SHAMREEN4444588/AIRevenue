import { motion } from "framer-motion";
import { ArrowRight, Bot, CheckCircle2, ChevronRight, Radar, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { RangeSwitch, RevenueChart } from "../components/charts";
import { Btn, Card, CountUp, Dot, ErrorState, ImpactTag, PanelHead, Skel, StatusBadge, TYPE_ICON } from "../components/ui";
import { friendlyMessage, useDashboard, useRunAgents } from "../hooks/queries";
import { cls, inr, inrCompact, pct, timeAgo } from "../lib/utils";
import type { RangeKey } from "../services/apiClient";
import { TYPE_LABEL } from "../lib/types";
import { useApp } from "../store/appStore";

const TONE_DOT: Record<string, string> = { ai: "bg-ai", ok: "bg-ok", warn: "bg-warn", info: "bg-accent2" };

export default function CommandCenter() {
  const [range, setRange] = useState<RangeKey>("30D");
  const dash = useDashboard(range);
  const nav = useNavigate();
  const toast = useApp((s) => s.toast);
  const runAgents = useRunAgents();
  const user = useApp((s) => s.user);

  if (dash.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState title="We couldn't load mission control" body={friendlyMessage(dash.error)} onRetry={() => dash.refetch()} retrying={dash.isFetching} />
      </div>
    );
  }

  const d = dash.data;

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 px-4 py-6 sm:px-6">
      {/* ── hero console ── */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-panel">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-accent/16 blur-[90px]" aria-hidden />
        <div className="pointer-events-none absolute -right-16 top-10 h-64 w-64 rounded-full bg-ai/9 blur-[90px]" aria-hidden />
        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.25fr_1fr]">
          <div>
            {!d ? (
              <div className="space-y-4">
                <Skel className="h-3 w-44" />
                <Skel className="h-9 w-72" />
                <Skel className="h-16 w-64" />
                <Skel className="h-4 w-56" />
              </div>
            ) : (
              <>
                <p className="mono-label flex items-center gap-2 text-ai">
                  <Dot className="bg-ai" pulse /> {d.greeting}, {user?.user.name.split(" ")[0]} — agents on shift
                </p>
                <h2 className="font-display mt-3 text-2xl font-bold tracking-tight text-fg sm:text-[28px]">
                  {d.awaitingApproval > 0
                    ? `${d.awaitingApproval} opportunit${d.awaitingApproval === 1 ? "y" : "ies"} waiting on your call.`
                    : "Your revenue autopilot is holding steady."}
                </h2>
                <div className="mt-6">
                  <p className="font-display text-[52px] font-bold leading-none tracking-tight text-fg sm:text-[64px]">
                    <CountUp value={d.potentialRevenue} format={inr} />
                  </p>
                  <p className="mono-label mt-2.5 text-accent2">Potential revenue identified</p>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-mut">
                  {d.activeOpportunities} active opportunities · {d.transactionsAnalyzed.toLocaleString("en-IN")} transactions analyzed ·{" "}
                  <span className="text-fg">{d.awaitingApproval} require your attention.</span>
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Btn size="lg" onClick={() => nav("/opportunities")}>
                    View opportunities <ArrowRight size={15} aria-hidden />
                  </Btn>
                  <Btn
                    size="lg" variant="outline" loading={runAgents.isPending}
                    onClick={() =>
                      runAgents.mutate(
                        { mode: "auto" },
                        {
                          onSuccess: (r) => toast(r.blocked ? "warn" : "ai", r.blocked ? "Guardrail blocked the new action" : "New opportunity discovered", r.title),
                          onError: (e) => toast("bad", "Analysis failed", friendlyMessage(e)),
                        },
                      )
                    }
                  >
                    <Sparkles size={15} className="text-ai" aria-hidden /> Run AI analysis
                  </Btn>
                </div>
              </>
            )}
          </div>

          {/* live activity */}
          <div className="relative rounded-xl border border-line/70 bg-ink2/70 backdrop-blur-sm">
            <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
              <p className="mono-label flex items-center gap-2"><Radar size={12} className="text-ai" /> Live AI activity</p>
              <span className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-widest text-ok">
                <Dot className="bg-ok" pulse /> streaming
              </span>
            </div>
            <ul className="max-h-[300px] space-y-1 overflow-y-auto p-2.5">
              {!d
                ? Array.from({ length: 6 }).map((_, i) => <Skel key={i} className="h-9 w-full" />)
                : d.activity.map((a, i) => (
                    <motion.li
                      key={a.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                      className="flex items-center gap-2.5 rounded-lg px-2 py-2 transition hover:bg-raise/60"
                    >
                      <Dot className={cls(TONE_DOT[a.tone], i === 0 && "ping-none")} pulse={i === 0} />
                      <span className={cls("flex-1 truncate font-mono text-[11.5px]", i === 0 ? "text-fg" : "text-mut")}>{a.text}</span>
                      <span className="shrink-0 font-mono text-[9.5px] text-dim">{timeAgo(a.ts)}</span>
                    </motion.li>
                  ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── metric strip ── */}
      <section className="grid grid-cols-2 rounded-xl border border-line bg-panel lg:grid-cols-4">
        {[
          { label: "Potential revenue", value: d?.potentialRevenue ?? 0, fmt: inrCompact, icon: Sparkles, tint: "text-accent2" },
          { label: "Active opportunities", value: d?.activeOpportunities ?? 0, fmt: (n: number) => String(n), icon: Radar, tint: "text-ai" },
          { label: "Actions executed", value: d?.actionsExecuted ?? 0, fmt: (n: number) => String(n), icon: CheckCircle2, tint: "text-ok" },
          { label: "AI confidence", value: d?.avgConfidence ?? 0, fmt: pct, icon: ShieldCheck, tint: "text-warn" },
        ].map((m, i) => (
          <div
            key={m.label}
            className={cls(
              "group relative overflow-hidden p-5",
              i % 2 === 1 && "border-l border-line/70",
              i >= 2 && "border-t border-line/70 lg:border-t-0",
              i > 0 && "lg:border-l lg:border-line/70",
            )}
          >
            <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-accent/8 blur-2xl transition-opacity opacity-0 group-hover:opacity-100" aria-hidden />
            <div className="flex items-center justify-between">
              <p className="mono-label">{m.label}</p>
              <m.icon size={15} className={cls(m.tint, "opacity-70")} aria-hidden />
            </div>
            {!d ? (
              <Skel className="mt-3 h-9 w-24" />
            ) : (
              <p className="font-display mt-2 text-[30px] font-bold leading-none tracking-tight text-fg">
                <CountUp value={m.value} format={m.fmt} />
              </p>
            )}
          </div>
        ))}
      </section>

      {/* ── revenue chart + queue ── */}
      <section className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Card>
          <PanelHead
            label="Revenue · actual vs AI-assisted vs predicted"
            right={<RangeSwitch value={range} onChange={setRange} />}
          />
          <div className="px-2 pb-3 sm:px-3">
            {!d ? (
              <Skel className="h-[280px] w-full" />
            ) : (
              <>
                <RevenueChart data={d.trend} />
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-3 pb-2">
                  {[
                    ["#a78bfa", "Actual revenue"],
                    ["#22d3ee", "AI-assisted"],
                    ["#64748b", "Predicted"],
                  ].map(([c, l]) => (
                    <span key={l} className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-dim">
                      <span className="h-1.5 w-3 rounded-full" style={{ background: c }} /> {l}
                    </span>
                  ))}
                  <span className="ml-auto font-mono text-[10.5px] text-mut">
                    AI-assisted {range}: <span className="font-semibold text-ai">{inrCompact(d.aiAssistedRevenue)}</span>
                  </span>
                </div>
              </>
            )}
          </div>
        </Card>

        <Card>
          <PanelHead label="Top of the queue" right={
            <Link to="/opportunities" className="font-mono text-[10px] uppercase tracking-widest text-accent2 hover:text-accent transition">All →</Link>
          } />
          <div className="space-y-2 px-3 pb-4 sm:px-4">
            {!d
              ? Array.from({ length: 3 }).map((_, i) => <Skel key={i} className="h-20 w-full" />)
              : d.topOpportunities.length === 0 && (
                  <p className="rounded-lg border border-dashed border-line px-4 py-8 text-center text-[12.5px] text-dim">
                    Queue is clear. Run an analysis to hunt for new revenue.
                  </p>
                )}
            {d?.topOpportunities.map((o) => {
              const Icon = TYPE_ICON[o.type];
              return (
                <Link
                  key={o.id} to={`/opportunities/${o.id}`}
                  className="group flex items-center gap-3 rounded-xl border border-line/70 bg-ink2/50 p-3.5 transition-all hover:border-accent/40 hover:bg-accent/6"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-panel">
                    <Icon size={15} className="text-ai" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-fg">{o.title}</span>
                    <span className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-dim">
                      {TYPE_LABEL[o.type]} · {o.customerCount ? `${o.customerCount} customers` : "storewide"}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-mono text-[12.5px] font-bold text-accent2 tabular">{inrCompact(o.estimatedRevenue)}</span>
                    <ImpactTag level={o.impactLevel} />
                  </span>
                  <ChevronRight size={15} className="text-dim transition-transform group-hover:translate-x-0.5 group-hover:text-accent2" aria-hidden />
                </Link>
              );
            })}
          </div>
        </Card>
      </section>

      {/* ── agent strip ── */}
      <section className="flex items-center gap-3 overflow-x-auto rounded-xl border border-line bg-panel px-4 py-3.5">
        <Bot size={15} className="shrink-0 text-ai" aria-hidden />
        <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.16em] text-dim">Agent pipeline</span>
        {["Data Analyst", "Opportunity", "Strategy", "Guardrail", "Action", "Audit"].map((a, i) => (
          <span key={a} className="flex shrink-0 items-center gap-2">
            <span className={cls("flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px]", i < 4 ? "border-ok/25 bg-ok/8 text-ok" : "border-warn/25 bg-warn/8 text-warn")}>
              {i < 4 ? <CheckCircle2 size={10} aria-hidden /> : <Dot className="bg-warn" pulse />}
              {a}
            </span>
            {i < 5 && <span className="h-px w-3 bg-line" aria-hidden />}
          </span>
        ))}
        <Link to="/agents" className="ml-auto shrink-0 font-mono text-[10px] uppercase tracking-widest text-accent2 transition hover:text-accent">
          Open workspace →
        </Link>
      </section>

      {/* status badge demo anchor — keeps semantics visible for screen readers */}
      <span className="sr-only">
        <StatusBadge status="READY_FOR_REVIEW" />
      </span>
    </div>
  );
}
