import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, ChevronLeft, Pencil, ShieldCheck, XCircle, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Btn, Card, EmptyState, ErrorState, ImpactTag, PanelHead, RiskTag, Skel, StatusBadge } from "../components/ui";
import { friendlyMessage, useOpportunities, useOpportunity } from "../hooks/queries";
import { cls, inrCompact, pct, timeAgo } from "../lib/utils";
import { STATUS_LABEL, TYPE_LABEL } from "../lib/types";
import type { OpportunitySummary } from "../services/apiClient";

const QUEUE_STATUSES = ["READY_FOR_REVIEW", "BLOCKED", "FAILED", "APPROVED"];

export default function Approvals() {
  const nav = useNavigate();
  const list = useOpportunities({ page: 1, pageSize: 50 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);

  const queue = useMemo(
    () => (list.data?.items ?? []).filter((o) => QUEUE_STATUSES.includes(o.status)),
    [list.data],
  );
  const decided = useMemo(
    () => (list.data?.items ?? []).filter((o) => ["EXECUTED", "REJECTED"].includes(o.status)).slice(0, 4),
    [list.data],
  );

  useEffect(() => {
    if (!selectedId && queue.length) setSelectedId(queue[0].id);
  }, [queue, selectedId]);

  const selected = queue.find((o) => o.id === selectedId) ?? null;

  return (
    <div className="mx-auto max-w-[1150px] px-4 py-6 sm:px-6">
      <header className="mb-5">
        <p className="mono-label">Approval Center</p>
        <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-fg sm:text-3xl">Human control over every rupee</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-mut">
          The AI prepares, explains and guards — you decide. Nothing here can execute a money action without an explicit approval.
        </p>
      </header>

      {list.isError ? (
        <ErrorState title="We couldn't load the approval queue" body={friendlyMessage(list.error)} onRetry={() => list.refetch()} retrying={list.isFetching} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.45fr]">
          {/* queue */}
          <div className={cls(mobileDetail && "hidden lg:block")}>
            <Card>
              <PanelHead label={`Action queue · ${queue.length}`} />
              <div className="space-y-2 px-3 pb-4 sm:px-4">
                {list.isLoading
                  ? Array.from({ length: 4 }).map((_, i) => <Skel key={i} className="h-20 w-full" />)
                  : queue.length === 0 && (
                      <EmptyState icon={ShieldCheck} title="All clear" body="No actions are waiting on you. The agents will queue anything new here the moment guardrails clear it." />
                    )}
                {queue.map((o) => (
                  <button
                    key={o.id} onClick={() => { setSelectedId(o.id); setMobileDetail(true); }}
                    className={cls(
                      "group w-full rounded-xl border p-3.5 text-left transition-all",
                      selectedId === o.id ? "border-accent/45 bg-accent/8" : "border-line/70 bg-ink2/50 hover:border-line2 hover:bg-raise/60",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <StatusBadge status={o.status} label={STATUS_LABEL[o.status]} />
                      <ImpactTag level={o.impactLevel} />
                      <span className="ml-auto font-mono text-[9.5px] text-dim">{timeAgo(o.createdAt)}</span>
                    </div>
                    <p className="mt-2 text-[13.5px] font-bold leading-snug text-fg">{o.title}</p>
                    <div className="mt-2 flex items-center gap-4 font-mono text-[11px]">
                      <span className="font-bold text-accent2 tabular">{inrCompact(o.estimatedRevenue)}</span>
                      <span className="text-ai tabular">{o.confidence}% conf.</span>
                      <ArrowRight size={13} className="ml-auto text-dim transition-transform group-hover:translate-x-0.5 group-hover:text-accent2" aria-hidden />
                    </div>
                  </button>
                ))}
              </div>
            </Card>

            {decided.length > 0 && (
              <Card className="mt-4">
                <PanelHead label="Recent decisions" />
                <ul className="space-y-1.5 px-3 pb-4 sm:px-4">
                  {decided.map((o) => (
                    <li key={o.id}>
                      <button onClick={() => nav(`/opportunities/${o.id}`)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition hover:bg-raise/70">
                        {o.status === "EXECUTED" ? <CheckCircle2 size={14} className="shrink-0 text-ok" aria-hidden /> : <XCircle size={14} className="shrink-0 text-dim" aria-hidden />}
                        <span className="min-w-0 flex-1 truncate text-[12px] text-mut">{o.title}</span>
                        <span className="font-mono text-[10px] text-dim">{o.status}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>

          {/* review panel */}
          <div className={cls(!mobileDetail && "hidden lg:block")}>
            {mobileDetail && (
              <button onClick={() => setMobileDetail(false)} className="mb-3 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-dim hover:text-accent2 lg:hidden">
                <ChevronLeft size={13} /> Queue
              </button>
            )}
            <ActionReview key={selected?.id ?? "none"} selected={selected} loading={list.isLoading} />
          </div>
        </div>
      )}
    </div>
  );
}

function ActionReview({ selected, loading }: { selected: OpportunitySummary | null; loading: boolean }) {
  const nav = useNavigate();
  const q = useOpportunity(selected?.id);

  if (loading || !selected) {
    return <Skel className="h-[520px] w-full" />;
  }

  const rec = q.data?.recommendation ?? null;
  const checks = q.data?.guardrailChecks.slice(-4) ?? [];
  const maxDiscount = Number(q.data?.policies.find((p) => p.policyName === "MAX_DISCOUNT_PERCENT")?.policyValue ?? 10);
  const failedChecks = checks.filter((c) => c.status === "FAILED");

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: "Target audience", value: rec ? `${selected.customerCount ? selected.customerCount + " customers" : "Storewide"} · ${rec.targetSegment.split("·").pop()?.trim() ?? ""}` : "—" },
    { label: "Recommended offer", value: rec?.offerLabel ?? "—" },
    {
      label: "Discount",
      value: rec ? (
        <span className="flex items-center gap-2">
          <span className={cls("font-mono text-[13px] font-bold", rec.discountPercent > maxDiscount ? "text-bad" : "text-fg")}>{pct(rec.discountPercent)}</span>
          <span className="font-mono text-[9.5px] uppercase tracking-wider text-dim">max allowed {pct(maxDiscount)}</span>
        </span>
      ) : "—",
    },
    { label: "Estimated revenue", value: <span className="font-mono text-[13px] font-bold text-accent2 tabular">{inrCompact(selected.estimatedRevenue)}</span> },
    { label: "Risk level", value: rec ? <RiskTag level={rec.riskLevel} /> : "—" },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <Card glow>
        <div className="relative overflow-hidden rounded-t-xl">
          <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative flex flex-wrap items-center gap-2.5 px-5 pb-4 pt-5">
            <span className="rounded-md border border-warn/30 bg-warn/10 px-2 py-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-warn">
              Action review
            </span>
            <StatusBadge status={selected.status} label={STATUS_LABEL[selected.status]} />
            <ImpactTag level={selected.impactLevel} />
            <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-dim">{TYPE_LABEL[selected.type]}</span>
          </div>
          <div className="relative px-5 pb-5">
            <h3 className="font-display text-xl font-bold leading-snug text-fg">{selected.title}</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-mut">{selected.description}</p>
          </div>
        </div>

        <dl className="divide-y divide-line/60 border-t border-line/60">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-4 px-5 py-3">
              <dt className="mono-label shrink-0">{r.label}</dt>
              <dd className="text-right text-[13px] font-medium text-fg">{r.value}</dd>
            </div>
          ))}
        </dl>

        <div className="border-t border-line/60 px-5 py-4">
          <p className="mono-label mb-2.5 flex items-center gap-1.5"><ShieldCheck size={12} className={failedChecks.length ? "text-bad" : "text-ok"} /> Guardrail checks</p>
          {q.isLoading ? (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skel key={i} className="h-9 w-full" />)}</div>
          ) : checks.length === 0 ? (
            <p className="text-[12px] text-dim">Guardrails validate the action once strategy is final.</p>
          ) : (
            <ul className="space-y-1.5">
              {checks.map((c) => (
                <li key={c.id} className="flex items-center gap-2.5 text-[12px]">
                  {c.status === "PASSED" ? <CheckCircle2 size={14} className="shrink-0 text-ok" aria-hidden /> : <XCircle size={14} className="shrink-0 text-bad" aria-hidden />}
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-fg">{c.policyName}</span>
                  <span className={cls("ml-auto font-mono text-[10px]", c.status === "PASSED" ? "text-ok" : "text-bad")}>{c.result}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-2.5 border-t border-line/60 p-5 sm:flex-row">
          {selected.status === "READY_FOR_REVIEW" && (
            <>
              <Btn variant="danger" onClick={() => nav(`/opportunities/${selected.id}?action=reject`)}><XCircle size={14} aria-hidden /> Reject</Btn>
              <Btn variant="outline" onClick={() => nav(`/opportunities/${selected.id}?action=modify`)}><Pencil size={14} aria-hidden /> Modify</Btn>
              <Btn className="flex-1" onClick={() => nav(`/opportunities/${selected.id}?action=approve`)}>Approve action <Zap size={14} aria-hidden /></Btn>
            </>
          )}
          {selected.status === "BLOCKED" && (
            <>
              <p className="flex-1 self-center text-[12px] leading-relaxed text-mut">
                {failedChecks.length > 0 ? failedChecks[0].explanation : "Blocked by a guardrail policy."}
              </p>
              <Btn onClick={() => nav(`/opportunities/${selected.id}?action=modify`)}><Pencil size={14} aria-hidden /> Modify action</Btn>
            </>
          )}
          {selected.status === "FAILED" && (
            <>
              <p className="flex-1 self-center text-[12px] leading-relaxed text-mut">Execution paused safely. Retrying requires your explicit re-approval.</p>
              <Btn onClick={() => nav(`/opportunities/${selected.id}?action=approve`)}>Retry after review <Zap size={14} aria-hidden /></Btn>
            </>
          )}
          {selected.status === "APPROVED" && (
            <>
              <p className="flex-1 self-center text-[12px] leading-relaxed text-mut">Approval recorded. Ready for safe execution.</p>
              <Btn variant="success" onClick={() => nav(`/opportunities/${selected.id}?action=execute`)}>Execute now <Zap size={14} aria-hidden /></Btn>
            </>
          )}
          <Btn variant="ghost" onClick={() => nav(`/opportunities/${selected.id}`)}>
            Full reasoning <ArrowRight size={13} aria-hidden />
          </Btn>
        </div>
      </Card>
    </motion.div>
  );
}

