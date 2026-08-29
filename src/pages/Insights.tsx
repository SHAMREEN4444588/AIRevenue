import { BarChart3, Percent, ShoppingBag, Sparkles } from "lucide-react";
import { ProductBars, SegmentDonut, WeeklyBars } from "../components/charts";
import { Card, CountUp, ErrorState, PanelHead, Skel } from "../components/ui";
import { friendlyMessage, useInsights } from "../hooks/queries";
import { cls, inrCompact, pct } from "../lib/utils";
import { TYPE_LABEL } from "../lib/types";

export default function Insights() {
  const q = useInsights();

  if (q.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState title="We couldn't load revenue insights" body={friendlyMessage(q.error)} onRetry={() => q.refetch()} retrying={q.isFetching} />
      </div>
    );
  }

  const d = q.data;
  const aiShare = d ? Math.round((d.aiAssistedRevenue / Math.max(1, d.totalRevenue90d)) * 100) : 0;
  const maxPipeline = d ? Math.max(...d.pipeline.map((p) => p.value), 1) : 1;

  return (
    <div className="mx-auto max-w-[1150px] space-y-5 px-4 py-6 sm:px-6">
      <header>
        <p className="mono-label">Revenue Insights</p>
        <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-fg sm:text-3xl">Where the money comes from — and leaks</h2>
      </header>

      {/* KPI strip */}
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line/40 lg:grid-cols-4">
        {[
          { label: "Revenue · 90 days", value: d?.totalRevenue90d ?? 0, fmt: inrCompact, icon: BarChart3, tint: "text-accent2" },
          { label: "AI-assisted · 90 days", value: d?.aiAssistedRevenue ?? 0, fmt: inrCompact, icon: Sparkles, tint: "text-ai", suffix: d ? `${aiShare}% of total` : undefined },
          { label: "Average order value", value: d?.avgOrderValue ?? 0, fmt: inrCompact, icon: ShoppingBag, tint: "text-ok" },
          { label: "Payment success rate", value: d?.paidConversion ?? 0, fmt: pct, icon: Percent, tint: "text-warn" },
        ].map((k) => (
          <div key={k.label} className="bg-panel p-5">
            <div className="flex items-center justify-between">
              <p className="mono-label">{k.label}</p>
              <k.icon size={15} className={cls(k.tint, "opacity-70")} aria-hidden />
            </div>
            {d ? (
              <>
                <p className="font-display mt-2.5 text-[26px] font-bold leading-none tracking-tight text-fg">
                  <CountUp value={k.value} format={k.fmt} />
                </p>
                {k.suffix && <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-ai">{k.suffix}</p>}
              </>
            ) : (
              <Skel className="mt-3 h-8 w-24" />
            )}
          </div>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <PanelHead label="Weekly revenue · last 12 weeks" />
          <div className="px-2 pb-3 sm:px-3">
            {d ? <WeeklyBars data={d.weeklyRevenue} /> : <Skel className="h-[260px] w-full" />}
          </div>
        </Card>
        <Card>
          <PanelHead label="Customer segments" />
          <div className="px-5 pb-5">
            {d ? <SegmentDonut data={d.segments} /> : <Skel className="h-[190px] w-full" />}
          </div>
        </Card>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <PanelHead label="Top products by revenue" />
          <div className="px-5 pb-6 sm:px-6">
            {d ? <ProductBars data={d.topProducts} /> : (
              <div className="space-y-4">{Array.from({ length: 6 }).map((_, i) => <Skel key={i} className="h-10 w-full" />)}</div>
            )}
          </div>
        </Card>
        <Card>
          <PanelHead label="Opportunity pipeline" />
          <ul className="space-y-4 px-5 pb-6 sm:px-6">
            {d
              ? d.pipeline.map((p) => (
                  <li key={p.type}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[13px] font-semibold text-fg">{TYPE_LABEL[p.type]}</span>
                      <span className="font-mono text-[11px] font-bold text-accent2 tabular">{inrCompact(p.value)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink2">
                      <div className="h-full rounded-full bg-gradient-to-r from-ai/70 to-accent2 transition-[width] duration-700" style={{ width: `${Math.max(5, (p.value / maxPipeline) * 100)}%` }} />
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-dim">{p.count} opportunit{p.count === 1 ? "y" : "ies"} in play</p>
                  </li>
                ))
              : Array.from({ length: 4 }).map((_, i) => <Skel key={i} className="h-12 w-full" />)}
          </ul>
        </Card>
      </section>
    </div>
  );
}
