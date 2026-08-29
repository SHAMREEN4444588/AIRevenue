import { motion } from "framer-motion";
import { Activity, Lightbulb, Play, ScrollText, ShieldCheck, Target, Zap } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Btn, Card, ErrorState, PanelHead, Skel, StatusBadge } from "../components/ui";
import { friendlyMessage, useAgents, useRunAgents } from "../hooks/queries";
import { cls, fmtClock, timeAgo } from "../lib/utils";
import type { AgentName, AgentStatus, StageUpdate } from "../lib/types";
import { AGENT_META, AGENT_ORDER } from "../lib/types";
import { peekSettings } from "../server/api";
import { useApp } from "../store/appStore";

const AGENT_ICON: Record<AgentName, typeof Zap> = {
  DATA_ANALYST: Activity,
  OPPORTUNITY: Target,
  STRATEGY: Lightbulb,
  GUARDRAIL: ShieldCheck,
  ACTION: Zap,
  AUDIT: ScrollText,
};

const NODE_TONE: Record<AgentStatus, { ring: string; text: string }> = {
  IDLE: { ring: "border-line text-dim", text: "text-dim" },
  RUNNING: { ring: "border-ai/60 text-ai shadow-[0_0_28px_-4px_rgba(34,211,238,0.45)]", text: "text-ai" },
  COMPLETED: { ring: "border-ok/50 text-ok", text: "text-ok" },
  WAITING: { ring: "border-warn/50 text-warn", text: "text-warn" },
  BLOCKED: { ring: "border-bad/50 text-bad", text: "text-bad" },
  FAILED: { ring: "border-bad/50 text-bad", text: "text-bad" },
};

export default function AgentsPage() {
  const board = useAgents();
  const toast = useApp((s) => s.toast);
  const runAgents = useRunAgents();
  const [live, setLive] = useState<Partial<Record<AgentName, StageUpdate>>>({});
  const [running, setRunning] = useState(false);
  const [runTitle, setRunTitle] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const run = () => {
    setRunning(true);
    setLive({});
    setRunTitle(null);
    const mode = peekSettings().nextRunScenario;
    runAgents.mutate(
      {
        mode,
        onStage: (u) => {
          setLive((prev) => ({ ...prev, [u.agent]: u }));
          setRunTitle((t) => t ?? (u.agent === "OPPORTUNITY" && u.status === "COMPLETED" ? u.message : t));
        },
      },
      {
        onSuccess: (r) => {
          setRunning(false);
          toast(r.blocked ? "warn" : "ai", r.blocked ? "Guardrail blocked the action" : "Opportunity ready for review", r.title);
          board.refetch();
        },
        onError: (e) => {
          setRunning(false);
          toast("bad", "Workflow failed", friendlyMessage(e));
        },
      },
    );
  };

  const statusFor = (name: AgentName): AgentStatus => live[name]?.status ?? board.data?.agents.find((a) => a.name === name)?.status ?? "IDLE";

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mono-label">AI Agent Workspace</p>
          <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-fg sm:text-3xl">The revenue team, visualized</h2>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-mut">
            Six specialized agents run every opportunity through analysis, strategy, guardrails and audited execution.
            The Action Agent never moves without a human approval.
          </p>
        </div>
        <Btn size="lg" variant="ai" onClick={run} loading={running}>
          <Play size={15} aria-hidden /> Run full workflow
        </Btn>
      </header>

      {board.isError && !running ? (
        <ErrorState title="We couldn't load the agent board" body={friendlyMessage(board.error)} onRetry={() => board.refetch()} retrying={board.isFetching} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          {/* pipeline */}
          <Card className="p-5 sm:p-6">
            <PanelHead label="Execution path" right={running ? <span className="font-mono text-[10px] uppercase tracking-widest text-ai">live run in progress…</span> : undefined} />
            <ol className="relative px-1 pb-2" ref={listRef as never}>
              {AGENT_ORDER.map((name, idx) => {
                const Icon = AGENT_ICON[name];
                const meta = AGENT_META[name];
                const status = statusFor(name);
                const tone = NODE_TONE[status];
                const stageMsg = live[name]?.message;
                const boardAgent = board.data?.agents.find((a) => a.name === name);
                const last = stageMsg ?? (status === "RUNNING" ? "Working…" : boardAgent?.lastRun?.outputSummary ?? "Standing by");
                return (
                  <li key={name} className="relative flex gap-4 pb-5 last:pb-0">
                    {idx < AGENT_ORDER.length - 1 && (
                      <span className="absolute left-[21px] top-12 bottom-0 w-px" aria-hidden>
                        <svg className="h-full w-full overflow-visible">
                          <line x1="0.5" y1="0" x2="0.5" y2="100%" stroke={status === "COMPLETED" || status === "RUNNING" ? "#22d3ee" : "#2a2f3a"} strokeWidth="1.5" className={status === "RUNNING" ? "dash-flow" : undefined} strokeDasharray={status === "RUNNING" ? undefined : "none"} />
                        </svg>
                      </span>
                    )}
                    <motion.span
                      animate={status === "RUNNING" ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                      transition={status === "RUNNING" ? { repeat: Infinity, duration: 1.2 } : undefined}
                      className={cls("relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-xl border bg-panel transition-all", tone.ring)}
                    >
                      <Icon size={17} aria-hidden />
                      {status === "RUNNING" && <span className="absolute inset-0 rounded-xl border border-ai/40 ping-soft" aria-hidden />}
                    </motion.span>
                    <div className={cls("min-w-0 flex-1 rounded-xl border p-3.5 transition-colors", status === "RUNNING" ? "border-ai/30 bg-ai/5" : "border-line/70 bg-ink2/40")}>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13.5px] font-bold text-fg">{meta.title}</p>
                        <StatusBadge status={status} />
                        {boardAgent && boardAgent.totalRuns > 0 && (
                          <span className="ml-auto font-mono text-[9.5px] text-dim">{boardAgent.totalRuns} runs · avg {boardAgent.avgMs}ms</span>
                        )}
                      </div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-mut">{meta.role}</p>
                      <p className={cls("mt-1.5 truncate font-mono text-[10.5px]", tone.text)}>▸ {last}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          {/* recent executions */}
          <Card>
            <PanelHead label="Recent executions" />
            <div className="max-h-[560px] overflow-y-auto px-3 pb-4 sm:px-4">
              {!board.data ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Skel key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : board.data.recentExecutions.length === 0 ? (
                <p className="px-2 py-10 text-center text-[12.5px] text-dim">No executions yet — run the workflow.</p>
              ) : (
                <ul className="space-y-2">
                  {board.data.recentExecutions.map((e) => (
                    <li key={e.id} className="rounded-lg border border-line/60 bg-ink2/50 px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-fg">{AGENT_META[e.agentName].title}</span>
                        <StatusBadge status={e.status} />
                      </div>
                      <p className="mt-1 truncate text-[11.5px] text-mut">{e.outputSummary || e.inputSummary}</p>
                      <div className="mt-1.5 flex items-center gap-3 font-mono text-[9.5px] text-dim">
                        <span>{fmtClock(e.startedAt)} · {timeAgo(e.startedAt)}</span>
                        <span>{e.executionTimeMs}ms</span>
                        {e.opportunityId && (
                          <Link to={`/opportunities/${e.opportunityId}`} className="ml-auto text-accent2 hover:text-accent transition">
                            {e.opportunityId.slice(0, 14)}…
                          </Link>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
