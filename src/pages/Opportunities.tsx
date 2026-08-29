import { motion } from "framer-motion";
import { ChevronRight, Radar } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ErrorState, ImpactTag, Skel, StatusBadge, TYPE_ICON, Btn, EmptyState } from "../components/ui";
import { friendlyMessage, useOpportunities, useRunAgents } from "../hooks/queries";
import { cls, inrCompact, timeAgo } from "../lib/utils";
import { STATUS_LABEL, TYPE_LABEL } from "../lib/types";
import { useApp } from "../store/appStore";

const FILTERS: { key: string; label: string; params: Record<string, string> }[] = [
  { key: "all", label: "All", params: {} },
  { key: "high", label: "High Impact", params: { impact: "HIGH" } },
  { key: "awaiting", label: "Awaiting Approval", params: { status: "AWAITING" } },
  { key: "executed", label: "Executed", params: { status: "EXECUTED" } },
  { key: "blocked", label: "Blocked", params: { status: "BLOCKED" } },
  { key: "rejected", label: "Rejected", params: { status: "REJECTED" } },
  { key: "failed", label: "Failed", params: { status: "FAILED" } },
];

const RAIL: Record<string, string> = { HIGH: "bg-accent", MEDIUM: "bg-ai", LOW: "bg-line2" };

export default function Opportunities() {
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const nav = useNavigate();
  const toast = useApp((s) => s.toast);
  const params = FILTERS.find((f) => f.key === filter)?.params ?? {};
  const q = useOpportunities({ ...params, page });
  const runAgents = useRunAgents();

  const selectFilter = (k: string) => {
    setFilter(k);
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-6 sm:px-6">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mono-label">Opportunity Center</p>
          <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-fg sm:text-3xl">What the AI found for you</h2>
          <p className="mt-1.5 text-sm text-mut">Every opportunity ships with its reasoning, guardrail verdict and projected impact.</p>
        </div>
        <Btn
          variant="ai" loading={runAgents.isPending}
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
          <Radar size={14} aria-hidden /> Run AI analysis
        </Btn>
      </header>

      {/* filters */}
      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Opportunity filters">
        {FILTERS.map((f) => (
          <button
            key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => selectFilter(f.key)}
            className={cls(
              "rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition-all",
              filter === f.key ? "border-accent2/50 bg-accent/15 text-accent2" : "border-line bg-panel text-mut hover:border-line2 hover:text-fg",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {q.isError ? (
        <ErrorState title="We couldn't load opportunities" body={friendlyMessage(q.error)} onRetry={() => q.refetch()} retrying={q.isFetching} />
      ) : q.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skel key={i} className="h-[86px] w-full" />
          ))}
        </div>
      ) : q.data && q.data.items.length === 0 ? (
        <EmptyState
          icon={Radar}
          title="No opportunities here"
          body="Your AI revenue team is analyzing the merchant data. Run a fresh analysis pass to hunt for new signals."
          action={
            <Btn variant="ai" loading={runAgents.isPending}
              onClick={() => runAgents.mutate({ mode: "auto" }, {
                onSuccess: (r) => toast(r.blocked ? "warn" : "ai", r.blocked ? "Guardrail blocked the new action" : "New opportunity discovered", r.title),
                onError: (e) => toast("bad", "Analysis failed", friendlyMessage(e)),
              })}
            >
              Run AI analysis
            </Btn>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {q.data?.items.map((o, i) => {
              const Icon = TYPE_ICON[o.type];
              return (
                <motion.button
                  key={o.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, duration: 0.3 }}
                  onClick={() => nav(`/opportunities/${o.id}`)}
                  className="group relative block w-full overflow-hidden rounded-xl border border-line bg-panel text-left transition-all hover:border-accent/40 hover:bg-raise/60"
                >
                  <span className={cls("absolute inset-y-0 left-0 w-1", RAIL[o.impactLevel])} aria-hidden />
                  <span className="flex flex-col gap-3 p-4 pl-5 sm:flex-row sm:items-center sm:gap-4 sm:p-5 sm:pl-6">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-ink2">
                      <Icon size={17} className="text-ai" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[14.5px] font-bold text-fg group-hover:text-accent2 transition-colors">{o.title}</span>
                        <ImpactTag level={o.impactLevel} />
                      </span>
                      <span className="mt-1 block truncate text-[12.5px] leading-relaxed text-mut">{o.description}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-wider text-dim">
                        <span>{TYPE_LABEL[o.type]}</span>
                        {o.customerCount > 0 && <span>· {o.customerCount} customers</span>}
                        <span>· {timeAgo(o.createdAt)}</span>
                      </span>
                    </span>
                    <span className="flex items-center gap-5 pl-[52px] sm:pl-0">
                      <span className="text-right">
                        <span className="block font-mono text-[15px] font-bold text-fg tabular">{inrCompact(o.estimatedRevenue)}</span>
                        <span className="mono-label">potential</span>
                      </span>
                      <span className="text-right">
                        <span className="block font-mono text-[15px] font-bold text-ai tabular">{o.confidence}%</span>
                        <span className="mono-label">confidence</span>
                      </span>
                      <span className="flex flex-col items-end gap-1.5">
                        <StatusBadge status={o.status} label={STATUS_LABEL[o.status]} />
                        <ChevronRight size={15} className="text-dim transition-transform group-hover:translate-x-0.5 group-hover:text-accent2" aria-hidden />
                      </span>
                    </span>
                  </span>
                </motion.button>
              );
            })}
          </div>
          <div className="mt-5 flex items-center justify-between">
            <p className="font-mono text-[11px] text-dim">
              Showing {q.data?.items.length ?? 0} of {q.data?.total ?? 0}
            </p>
            {q.data?.hasMore && (
              <Btn variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} loading={q.isFetching && page > 1}>
                Load more
              </Btn>
            )}
          </div>
        </>
      )}
    </div>
  );
}
