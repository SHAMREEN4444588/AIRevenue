import { ScrollText } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Btn, Card, EmptyState, ErrorState, Skel, StatusBadge } from "../components/ui";
import { friendlyMessage, useAudit } from "../hooks/queries";
import { cls, fmtClock } from "../lib/utils";

const EVENT_TYPES = [
  "ALL", "OPPORTUNITY_CREATED", "RECOMMENDATION_CREATED", "GUARDRAIL_PASSED", "GUARDRAIL_BLOCKED",
  "HUMAN_APPROVAL_REQUIRED", "ACTION_APPROVED", "ACTION_REJECTED", "ACTION_MODIFIED", "ACTION_EXECUTED",
  "ACTION_FAILED", "DUPLICATE_PREVENTED", "DATA_SIGNAL_DETECTED", "ANALYSIS_STARTED",
];
const ACTORS = ["ALL", "USER", "AI_AGENT", "SYSTEM"];

const DOT: Record<string, string> = { OK: "bg-ok", INFO: "bg-ai", WARN: "bg-warn", ERROR: "bg-bad" };

export default function Audit() {
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState("ALL");
  const [actorType, setActorType] = useState("ALL");
  const q = useAudit({ page, eventType: eventType === "ALL" ? undefined : eventType, actorType: actorType === "ALL" ? undefined : actorType });

  const setFilter = (kind: "event" | "actor", v: string) => {
    if (kind === "event") setEventType(v);
    else setActorType(v);
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-[900px] px-4 py-6 sm:px-6">
      <header className="mb-5">
        <p className="mono-label">Audit Trail</p>
        <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-fg sm:text-3xl">Every decision, immutably recorded</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-mut">
          Signals, strategies, guardrail verdicts, human decisions and provider calls — the complete chain of custody for every rupee the AI touches.
        </p>
      </header>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          <span className="mono-label">Event</span>
          <select value={eventType} onChange={(e) => setFilter("event", e.target.value)} className="rounded-lg border border-line bg-ink2 px-2.5 py-1.5 font-mono text-[11px] text-fg focus:border-accent2/60 focus:outline-none">
            {EVENT_TYPES.map((t) => <option key={t} className="bg-panel">{t === "ALL" ? "All events" : t.replace(/_/g, " ")}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="mono-label">Actor</span>
          <select value={actorType} onChange={(e) => setFilter("actor", e.target.value)} className="rounded-lg border border-line bg-ink2 px-2.5 py-1.5 font-mono text-[11px] text-fg focus:border-accent2/60 focus:outline-none">
            {ACTORS.map((a) => <option key={a} className="bg-panel">{a === "ALL" ? "Everyone" : a.replace("_", " ")}</option>)}
          </select>
        </label>
        {q.data && <span className="ml-auto font-mono text-[10.5px] text-dim">{q.data.total} events</span>}
      </div>

      {q.isError ? (
        <ErrorState title="We couldn't load the audit trail" body={friendlyMessage(q.error)} onRetry={() => q.refetch()} retrying={q.isFetching} />
      ) : q.isLoading ? (
        <div className="space-y-2.5">{Array.from({ length: 10 }).map((_, i) => <Skel key={i} className="h-16 w-full" />)}</div>
      ) : q.data && q.data.events.length === 0 ? (
        <EmptyState icon={ScrollText} title="No events match these filters" body="Try widening the event type or actor filter — every action in this workspace is recorded somewhere." />
      ) : (
        <Card>
          <ol className="divide-y divide-line/50">
            {q.data?.events.map((e, i) => (
              <li key={e.id} className={cls("flex gap-4 px-4 py-3.5 transition hover:bg-raise/40 sm:px-5", i === 0 && page === 1 && "bg-raise/30")}>
                <div className="w-[72px] shrink-0 pt-0.5 text-right">
                  <p className="font-mono text-[11.5px] font-bold text-fg tabular">{fmtClock(e.createdAt)}</p>
                  <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-dim">
                    {new Date(e.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                  </p>
                </div>
                <span className={cls("relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-panel", DOT[e.status] ?? "bg-dim")} aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-fg">{e.eventType.replace(/_/g, " ")}</span>
                    <StatusBadge status={e.status} />
                    <span className={cls("font-mono text-[9.5px] uppercase tracking-wider", e.actorType === "USER" ? "text-accent2" : e.actorType === "AI_AGENT" ? "text-ai" : "text-dim")}>
                      {e.actorType === "USER" ? "user" : e.actorType === "AI_AGENT" ? "agent" : "system"} · {e.actorId}
                    </span>
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-mut">{e.description}</p>
                  {e.opportunityId && (
                    <Link to={`/opportunities/${e.opportunityId}`} className="mt-1 inline-block font-mono text-[10px] text-accent2 transition hover:text-accent">
                      {e.opportunityId} →
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {q.data && (
        <div className="mt-5 flex items-center justify-between">
          <p className="font-mono text-[11px] text-dim">Page {q.data.page} · showing {q.data.events.length} of {q.data.total}</p>
          {q.data.hasMore && (
            <Btn variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} loading={q.isFetching && page > 1}>
              Load older events
            </Btn>
          )}
        </div>
      )}
    </div>
  );
}
