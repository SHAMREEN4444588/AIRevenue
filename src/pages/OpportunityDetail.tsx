import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle, ArrowLeft, Check, CheckCircle2, ChevronDown, ChevronUp, Clock, ExternalLink,
  Loader2, Pencil, ScrollText, ShieldAlert, ShieldCheck, Sparkles, XCircle, Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Btn, Card, ErrorState, ImpactTag, Modal, PanelHead, RiskTag, Skel, StatusBadge, TypeChip, Field, inputCls } from "../components/ui";
import { friendlyMessage, useApprove, useExecute, useModify, useOpportunity, useReject } from "../hooks/queries";
import { cls, fmtDateTime, inr, inrCompact, pct, timeAgo } from "../lib/utils";
import type { GuardrailCheck, Opportunity } from "../lib/types";
import { STATUS_LABEL, TYPE_LABEL } from "../lib/types";
import { useApp } from "../store/appStore";

/* ── confidence ring ───────────────────────────────────────────────────── */

function ConfidenceRing({ value }: { value: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-[76px] w-[76px]">
      <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" stroke="#2a2f3a" strokeWidth="6" />
        <motion.circle
          cx="38" cy="38" r={r} fill="none" stroke="#22d3ee" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - (c * value) / 100 }}
          transition={{ duration: 1, ease: "easeOut" }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-[15px] font-bold text-ai tabular">{value}%</span>
    </div>
  );
}

/* ── decision flow ─────────────────────────────────────────────────────── */

function DecisionFlow({ opp }: { opp: Opportunity }) {
  return (
    <ol className="relative">
      {opp.reasoning.map((step, i) => (
        <li key={step.phase + i} className="relative flex gap-4 pb-5 last:pb-0">
          {i < opp.reasoning.length - 1 && (
            <span className="absolute bottom-0 left-[15px] top-9 w-px bg-gradient-to-b from-accent/50 to-line" aria-hidden />
          )}
          <motion.span
            initial={{ opacity: 0, scale: 0.6 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
            className={cls(
              "relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-lg border font-mono text-[11px] font-bold",
              i === opp.reasoning.length - 1 ? "border-accent2/60 bg-accent/15 text-accent2" : "border-line bg-ink2 text-dim",
            )}
          >
            {i + 1}
          </motion.span>
          <motion.div initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 + 0.05 }} className="min-w-0 flex-1">
            <p className="mono-label text-accent2">{step.phase}</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-fg/90">{step.detail}</p>
          </motion.div>
        </li>
      ))}
    </ol>
  );
}

/* ── guardrails ────────────────────────────────────────────────────────── */

function GuardrailRow({ g }: { g: GuardrailCheck }) {
  const ok = g.status === "PASSED";
  return (
    <li className={cls("rounded-lg border px-3.5 py-3", ok ? "border-ok/20 bg-ok/[0.04]" : "border-bad/25 bg-bad/[0.05]")}>
      <div className="flex items-center gap-2.5">
        {ok ? <CheckCircle2 size={15} className="shrink-0 text-ok" aria-hidden /> : <ShieldAlert size={15} className="shrink-0 text-bad" aria-hidden />}
        <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-fg">{g.policyName}</span>
        <span className={cls("ml-auto font-mono text-[10px] font-bold", ok ? "text-ok" : "text-bad")}>{g.result}</span>
      </div>
      <p className="mt-1.5 pl-6 text-[11.5px] leading-relaxed text-mut">{g.explanation}</p>
    </li>
  );
}

/* ── execution modal ───────────────────────────────────────────────────── */

type ExecPhase = "confirm" | "running" | "success" | "failed";

function ExecutionModal({ open, onClose, opp, mode, onFinished }: { open: boolean; onClose: () => void; opp: Opportunity; mode: "full" | "execute"; onFinished: () => void }) {
  const approve = useApprove();
  const execute = useExecute();
  const toast = useApp((s) => s.toast);
  const [phase, setPhase] = useState<ExecPhase>("confirm");
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ order: string | null; pay: string | null } | null>(null);

  const steps = mode === "full"
    ? ["Human approval recorded", "Executing action", "Creating Razorpay Test Mode order", "Action completed"]
    : ["Approval on record", "Executing action", "Creating Razorpay Test Mode order", "Action completed"];

  const run = async () => {
    setPhase("running");
    setStep(0);
    setError(null);
    try {
      if (mode === "full") {
        await approve.mutateAsync({ id: opp.id });
        onFinished();
      }
      setStep(1);
      await new Promise((r) => setTimeout(r, 700));
      setStep(2);
      const res = await execute.mutateAsync(opp.id);
      setStep(3);
      await new Promise((r) => setTimeout(r, 500));
      setResult({ order: res.providerReference, pay: res.paymentReference });
      setPhase("success");
      onFinished();
      toast("ok", "Action executed successfully", `Razorpay order ${res.providerReference} created in Test Mode.`);
    } catch (e) {
      setError(friendlyMessage(e));
      setPhase("failed");
      onFinished();
    }
  };

  const close = () => {
    setPhase("confirm");
    setStep(0);
    setError(null);
    setResult(null);
    onClose();
  };

  return (
    <Modal open={open} onClose={phase === "running" ? () => undefined : close}>
      <div className="p-6">
        <p className="mono-label">{mode === "full" ? "Action review · final step" : "Safe execution"}</p>
        <h3 className="font-display mt-1.5 text-xl font-bold text-fg">
          {phase === "failed" ? "Action paused safely" : phase === "success" ? "Action executed" : mode === "full" ? "Approve & execute" : "Execute approved action"}
        </h3>

        {phase === "confirm" && (
          <>
            <p className="mt-2 text-[13px] leading-relaxed text-mut">
              {mode === "full"
                ? "Your approval will be recorded in the audit trail, then the Action Agent will create a Razorpay Test Mode order. Nothing executes without this step."
                : "The Action Agent will create a Razorpay Test Mode order for this approved action. Duplicate execution is blocked by policy."}
            </p>
            <div className="mt-4 rounded-xl border border-line bg-ink2/60 p-4">
              <p className="text-[13.5px] font-bold text-fg">{opp.title}</p>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div><p className="mono-label">Revenue</p><p className="mt-1 font-mono text-[13px] font-bold text-accent2">{inrCompact(opp.estimatedRevenue)}</p></div>
                <div><p className="mono-label">Confidence</p><p className="mt-1 font-mono text-[13px] font-bold text-ai">{opp.confidence}%</p></div>
                <div><p className="mono-label">Target</p><p className="mt-1 font-mono text-[13px] font-bold text-fg">{opp.customerCount || "Storewide"}</p></div>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <Btn variant="ghost" className="flex-1" onClick={close}>Cancel</Btn>
              <Btn variant={mode === "full" ? "primary" : "success"} className="flex-1" onClick={() => void run()}>
                {mode === "full" ? "Approve action" : "Execute now"} <Zap size={14} aria-hidden />
              </Btn>
            </div>
          </>
        )}

        {phase === "running" && (
          <div className="mt-5 space-y-3">
            {steps.map((s, i) => {
              const done = step > i;
              const active = step === i;
              return (
                <div key={s} className={cls("flex items-center gap-3 rounded-lg border px-4 py-3 transition-all duration-300", done ? "border-ok/25 bg-ok/[0.05]" : active ? "border-ai/30 bg-ai/[0.05]" : "border-line bg-ink2/40")}>
                  <span className={cls("grid h-6 w-6 place-items-center rounded-full", done ? "bg-ok/20 text-ok" : active ? "bg-ai/15 text-ai" : "bg-raise text-dim")}>
                    {done ? <Check size={13} /> : active ? <Loader2 size={13} className="animate-spin" /> : <Clock size={12} />}
                  </span>
                  <span className={cls("font-mono text-[12px]", done ? "text-fg" : active ? "text-ai" : "text-dim")}>{s}</span>
                </div>
              );
            })}
            <p className="pt-1 text-center font-mono text-[10.5px] uppercase tracking-widest text-dim">Do not close — the audit agent is writing each step</p>
          </div>
        )}

        {phase === "success" && (
          <div className="mt-5 text-center">
            <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18 }} className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-ok/40 bg-ok/12">
              <Check size={28} className="text-ok" aria-hidden />
            </motion.div>
            <p className="font-display mt-4 text-lg font-bold text-ok">ACTION EXECUTED SUCCESSFULLY</p>
            <p className="mt-1.5 text-[13px] text-mut">The order is live in Razorpay Test Mode and the full trail is sealed.</p>
            <div className="mx-auto mt-4 max-w-sm space-y-2 rounded-xl border border-line bg-ink2/60 p-4 text-left">
              <div className="flex items-center justify-between gap-3">
                <span className="mono-label">Order</span>
                <span className="font-mono text-[11.5px] font-semibold text-ai">{result?.order}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="mono-label">Payment</span>
                <span className="font-mono text-[11.5px] font-semibold text-fg">{result?.pay}</span>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <Btn variant="outline" className="flex-1" onClick={() => { close(); }}>Done</Btn>
              <Link to="/audit" className="flex-1"><Btn variant="primary" className="w-full">View audit trail</Btn></Link>
            </div>
          </div>
        )}

        {phase === "failed" && (
          <div className="mt-5">
            <div className="rounded-xl border border-warn/30 bg-warn/[0.06] p-5 text-center">
              <AlertTriangle size={26} className="mx-auto text-warn" aria-hidden />
              <p className="font-display mt-3 text-lg font-bold text-warn">ACTION PAUSED SAFELY</p>
              <p className="mt-2 text-[13px] leading-relaxed text-mut">{error ?? "The payment provider did not respond."}</p>
              <ul className="mx-auto mt-4 max-w-sm space-y-1.5 text-left">
                {["No duplicate financial action was executed", "The failure has been recorded in the audit trail", "Retry requires your explicit approval"].map((t) => (
                  <li key={t} className="flex items-start gap-2 text-[12px] text-mut">
                    <ShieldCheck size={13} className="mt-0.5 shrink-0 text-ok" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-4 flex gap-3">
              <Btn variant="ghost" className="flex-1" onClick={close}>Close</Btn>
              <Btn variant="outline" className="flex-1" onClick={() => { setPhase("confirm"); }}>Retry after review</Btn>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ── modify modal ──────────────────────────────────────────────────────── */

function ModifyModal({ open, onClose, oppId, currentDiscount, estRevenue, maxDiscount, onDone }: { open: boolean; onClose: () => void; oppId: string; currentDiscount: number; estRevenue: number; maxDiscount: number; onDone: () => void }) {
  const modify = useModify();
  const toast = useApp((s) => s.toast);
  const [discount, setDiscount] = useState(currentDiscount);
  const [comment, setComment] = useState("");
  const [blockedInfo, setBlockedInfo] = useState<{ requested: number; max: number } | null>(null);
  const liability = Math.round((estRevenue * discount) / 100);

  const submit = async () => {
    setBlockedInfo(null);
    try {
      const res = await modify.mutateAsync({ id: oppId, discountPercent: discount, comment: comment || undefined });
      if (res.blocked) {
        setBlockedInfo({ requested: discount, max: maxDiscount });
      } else {
        toast("ok", "Recommendation updated", `Discount set to ${discount}%. Guardrails re-validated — back in the approval queue.`);
        onDone();
        onClose();
      }
    } catch (e) {
      toast("bad", "Couldn't save the modification", friendlyMessage(e));
    }
  };

  return (
    <Modal open={open} onClose={onClose}>
      <div className="p-6">
        <p className="mono-label">Modify recommendation</p>
        <h3 className="font-display mt-1.5 text-xl font-bold text-fg">Adjust the action before approving</h3>
        <p className="mt-2 text-[13px] leading-relaxed text-mut">
          Every modification is re-validated by the Guardrail Agent and always requires fresh approval.
        </p>

        <div className="mt-5 space-y-4">
          <Field label={`Discount percent · policy max ${maxDiscount}%`}>
            <div className="flex items-center gap-3">
              <input type="range" min={0} max={25} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="flex-1 accent-[#7c3aed]" aria-label="Discount percent" />
              <input type="number" min={0} max={30} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className={cls(inputCls, "w-20 text-center font-mono")} aria-label="Discount percent value" />
            </div>
            <p className={cls("mt-1.5 font-mono text-[10.5px]", discount > maxDiscount ? "text-bad" : "text-dim")}>
              Projected discount liability: {inr(liability)} {discount > maxDiscount && `· exceeds ${maxDiscount}% policy`}
            </p>
          </Field>
          <Field label="Note for the audit trail (optional)">
            <textarea className={cls(inputCls, "min-h-[70px] resize-none")} placeholder="Why are you changing this?" value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
        </div>

        <AnimatePresence>
          {blockedInfo && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="mt-4 rounded-xl border border-bad/30 bg-bad/[0.06] p-4" role="alert">
                <p className="flex items-center gap-2 font-display text-[14px] font-bold text-bad"><ShieldAlert size={16} /> ACTION BLOCKED</p>
                <p className="mt-2 text-[12.5px] leading-relaxed text-mut">
                  Discount exceeds the maximum merchant policy <span className="font-mono text-fg">MAX_DISCOUNT_PERCENT</span>.
                </p>
                <div className="mt-3 flex gap-4 font-mono text-[11px]">
                  <span className="text-mut">Maximum: <span className="font-bold text-ok">{blockedInfo.max}%</span></span>
                  <span className="text-mut">Requested: <span className="font-bold text-bad">{blockedInfo.requested}%</span></span>
                </div>
                <p className="mt-2.5 text-[11.5px] text-dim">The action was not executed. Lower the discount and re-submit to continue.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-5 flex gap-3">
          <Btn variant="ghost" className="flex-1" onClick={onClose}>Cancel</Btn>
          <Btn className="flex-1" loading={modify.isPending} onClick={() => void submit()}>
            <Pencil size={14} aria-hidden /> Save & re-validate
          </Btn>
        </div>
      </div>
    </Modal>
  );
}

/* ── reject modal ──────────────────────────────────────────────────────── */

function RejectModal({ open, onClose, oppId, onDone }: { open: boolean; onClose: () => void; oppId: string; onDone: () => void }) {
  const reject = useReject();
  const toast = useApp((s) => s.toast);
  const [comment, setComment] = useState("");
  const submit = async () => {
    try {
      await reject.mutateAsync({ id: oppId, comment: comment || undefined });
      toast("warn", "Opportunity rejected", "The decision was recorded in the audit trail.");
      onDone();
      onClose();
    } catch (e) {
      toast("bad", "Couldn't reject the opportunity", friendlyMessage(e));
    }
  };
  return (
    <Modal open={open} onClose={onClose}>
      <div className="p-6">
        <p className="mono-label">Reject action</p>
        <h3 className="font-display mt-1.5 text-xl font-bold text-fg">Reject this opportunity?</h3>
        <p className="mt-2 text-[13px] leading-relaxed text-mut">Nothing will be executed. Your reasoning helps the agents calibrate future recommendations.</p>
        <div className="mt-4">
          <Field label="Reason (optional)">
            <textarea className={cls(inputCls, "min-h-[80px] resize-none")} placeholder="e.g. We already ran a similar campaign this month" value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
        </div>
        <div className="mt-5 flex gap-3">
          <Btn variant="ghost" className="flex-1" onClick={onClose}>Keep reviewing</Btn>
          <Btn variant="danger" className="flex-1" loading={reject.isPending} onClick={() => void submit()}>
            <XCircle size={14} aria-hidden /> Reject
          </Btn>
        </div>
      </div>
    </Modal>
  );
}

/* ── page ──────────────────────────────────────────────────────────────── */

export default function OpportunityDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const q = useOpportunity(id);
  const [execOpen, setExecOpen] = useState(false);
  const [execMode, setExecMode] = useState<"full" | "execute">("full");
  const [modifyOpen, setModifyOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [showAudit, setShowAudit] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const opp = q.data?.opportunity;

  /* deep-linked actions from the Approval Center (?action=approve|modify|reject|execute) */
  useEffect(() => {
    const action = searchParams.get("action");
    if (!action || !q.data) return;
    const st = q.data.opportunity.status;
    if (action === "approve" && (st === "READY_FOR_REVIEW" || st === "FAILED")) {
      setExecMode("full");
      setExecOpen(true);
    }
    if (action === "execute" && st === "APPROVED") {
      setExecMode("execute");
      setExecOpen(true);
    }
    if (action === "modify" && !["EXECUTED", "REJECTED"].includes(st)) setModifyOpen(true);
    if (action === "reject" && st === "READY_FOR_REVIEW") setRejectOpen(true);
    setSearchParams({}, { replace: true });
  }, [q.data, searchParams, setSearchParams]);
  const rec = q.data?.recommendation;
  const maxDiscount = useMemo(() => Number(q.data?.policies.find((p) => p.policyName === "MAX_DISCOUNT_PERCENT")?.policyValue ?? 10), [q.data]);

  if (q.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState title="We couldn't open this decision" body={friendlyMessage(q.error)} onRetry={() => q.refetch()} retrying={q.isFetching} />
      </div>
    );
  }

  if (!q.data || !opp) {
    return (
      <div className="mx-auto max-w-[1150px] space-y-5 px-4 py-6 sm:px-6">
        <Skel className="h-24 w-full" />
        <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <Skel className="h-[420px] w-full" />
          <Skel className="h-[420px] w-full" />
        </div>
      </div>
    );
  }

  const checks = q.data.guardrailChecks;
  const latestChecks = checks.length > 4 ? checks.slice(-4) : checks;
  const blocked = opp.status === "BLOCKED";
  const failed = opp.status === "FAILED";
  const executed = opp.status === "EXECUTED";
  const canReview = ["READY_FOR_REVIEW", "BLOCKED", "FAILED"].includes(opp.status);
  const execRef = q.data.actionExecutions.find((a) => a.status === "SUCCEEDED");

  return (
    <div className="mx-auto max-w-[1150px] px-4 py-6 sm:px-6">
      {/* header */}
      <div className="mb-5">
        <button onClick={() => nav(-1)} className="mb-3 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-dim transition hover:text-accent2">
          <ArrowLeft size={13} aria-hidden /> Back
        </button>
        <div className="flex flex-wrap items-center gap-2.5">
          <TypeChip type={opp.type} label={TYPE_LABEL[opp.type]} />
          <ImpactTag level={opp.impactLevel} />
          <StatusBadge status={opp.status} label={STATUS_LABEL[opp.status]} />
          <span className="ml-auto font-mono text-[10.5px] text-dim">detected {timeAgo(opp.createdAt)} · {opp.id}</span>
        </div>
        <h2 className="font-display mt-3 text-2xl font-bold tracking-tight text-fg sm:text-[32px] sm:leading-tight">{opp.title}</h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-mut">{opp.description}</p>
      </div>

      {/* status banners */}
      {executed && execRef && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-ok/25 bg-ok/[0.06] px-4 py-3.5">
          <CheckCircle2 size={17} className="text-ok" aria-hidden />
          <p className="text-[13px] text-fg"><span className="font-bold">Action executed.</span> Razorpay order <span className="font-mono text-ok">{execRef.providerReference}</span> created in Test Mode.</p>
          <Link to="/audit" className="ml-auto inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-widest text-ok hover:brightness-125">Audit trail <ExternalLink size={11} /></Link>
        </div>
      )}
      {failed && (
        <div className="mb-5 rounded-xl border border-warn/30 bg-warn/[0.06] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <AlertTriangle size={16} className="text-warn" aria-hidden />
            <p className="text-[13px] font-bold text-warn">ACTION PAUSED SAFELY — provider did not respond</p>
          </div>
          <p className="mt-1.5 pl-6 text-[12px] leading-relaxed text-mut">No financial action was taken and the failure is fully audited. Automatic retries are never performed for money actions.</p>
        </div>
      )}
      {blocked && (
        <div className="mb-5 rounded-xl border border-bad/25 bg-bad/[0.05] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <ShieldAlert size={16} className="text-bad" aria-hidden />
            <p className="text-[13px] font-bold text-bad">ACTION BLOCKED BY GUARDRAIL</p>
          </div>
          <p className="mt-1.5 pl-6 text-[12px] leading-relaxed text-mut">
            The proposed action violates a merchant policy. Modify the recommendation — the Guardrail Agent will re-validate it instantly.
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        {/* left column */}
        <div className="space-y-5">
          <Card glow>
            <PanelHead label="How the AI reached this decision" right={<Sparkles size={13} className="text-accent2" aria-hidden />} />
            <div className="px-5 pb-6 sm:px-6"><DecisionFlow opp={opp} /></div>
          </Card>

          <Card>
            <PanelHead label="Why the AI recommends this" />
            <ul className="space-y-3 px-5 pb-4 sm:px-6">
              {opp.why.map((w) => (
                <li key={w} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-fg/90">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent2" aria-hidden />{w}
                </li>
              ))}
            </ul>
            <div className="border-t border-line/70 px-5 py-4 sm:px-6">
              <p className="mono-label mb-2.5">Evidence</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {opp.evidence.map((e) => (
                  <li key={e} className="rounded-lg border border-line/60 bg-ink2/50 px-3 py-2.5 font-mono text-[10.5px] leading-relaxed text-mut">{e}</li>
                ))}
              </ul>
            </div>
          </Card>

          {/* opportunity audit trail */}
          <Card>
            <PanelHead
              label="Decision audit trail"
              right={
                <button onClick={() => setShowAudit((v) => !v)} className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-accent2 hover:text-accent transition">
                  {showAudit ? "Collapse" : `All ${q.data.auditEvents.length} events`} {showAudit ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              }
            />
            <ul className="space-y-0 px-5 pb-5 sm:px-6">
              {(showAudit ? q.data.auditEvents : q.data.auditEvents.slice(0, 4)).map((e, i, arr) => (
                <li key={e.id} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < arr.length - 1 && <span className="absolute bottom-0 left-[5px] top-4 w-px bg-line" aria-hidden />}
                  <span className={cls("relative z-10 mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-panel", e.status === "OK" ? "bg-ok" : e.status === "ERROR" ? "bg-bad" : e.status === "WARN" ? "bg-warn" : "bg-ai")} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-fg">{e.eventType.replace(/_/g, " ")}</span>
                      <span className="font-mono text-[9.5px] text-dim">{fmtDateTime(e.createdAt)} · {e.actorType === "USER" ? e.actorId : e.actorId.toLowerCase()}</span>
                    </div>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-mut">{e.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {/* right column */}
        <div className="space-y-5">
          <Card glow>
            <PanelHead label="Projected impact" />
            <div className="flex items-center gap-5 px-5 pb-5 sm:px-6">
              <ConfidenceRing value={opp.confidence} />
              <div>
                <p className="font-display text-[30px] font-bold leading-none text-fg">{inrCompact(opp.estimatedRevenue)}</p>
                <p className="mono-label mt-1.5">estimated incremental revenue</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-px border-t border-line/70 bg-line/40">
              {[
                { l: "Customers", v: opp.customerCount ? opp.customerCount.toLocaleString("en-IN") : "Storewide" },
                { l: "Discount", v: rec ? pct(rec.discountPercent) : "—" },
                { l: "Risk level", v: rec ? <RiskTag level={rec.riskLevel} /> : "—" },
                { l: "Est. revenue", v: inr(opp.estimatedRevenue) },
              ].map((kv) => (
                <div key={kv.l} className="bg-panel px-5 py-3.5">
                  <p className="mono-label">{kv.l}</p>
                  <p className="mt-1 text-[14px] font-bold text-fg">{kv.v}</p>
                </div>
              ))}
            </div>
            {rec && (
              <div className="border-t border-line/70 px-5 py-4 sm:px-6">
                <p className="mono-label mb-2">Recommended action</p>
                <p className="text-[13px] font-semibold text-fg">{rec.recommendedAction}</p>
                <p className="mt-1 font-mono text-[11px] text-ai">{rec.offerLabel}</p>
                <p className="mt-2 text-[11.5px] leading-relaxed text-mut">{rec.explanation}</p>
                <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-dim">Target · {rec.targetSegment}</p>
              </div>
            )}
          </Card>

          <Card>
            <PanelHead label="Guardrail checks" right={<ShieldCheck size={13} className={checks.some((c) => c.status === "FAILED") ? "text-bad" : "text-ok"} aria-hidden />} />
            <ul className="space-y-2.5 px-4 pb-5 sm:px-5">
              {latestChecks.length === 0 && (
                <li className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-[12px] text-dim">
                  Guardrail validation runs after the Strategy Agent finalizes the action.
                </li>
              )}
              {latestChecks.map((g) => <GuardrailRow key={g.id} g={g} />)}
            </ul>
          </Card>

          <Card>
            <PanelHead label="Agent executions" />
            <ul className="space-y-2 px-4 pb-5 sm:px-5">
              {q.data.agentExecutions.map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-lg border border-line/60 bg-ink2/50 px-3 py-2.5">
                  <StatusBadge status={a.status} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[10.5px] font-bold uppercase tracking-wider text-fg">{a.agentName.replace(/_/g, " ")}</p>
                    <p className="truncate text-[11px] text-mut">{a.outputSummary}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[9.5px] text-dim">{a.executionTimeMs}ms</span>
                </li>
              ))}
            </ul>
          </Card>

          {q.data.approvals.length > 0 && (
            <Card>
              <PanelHead label="Human decisions" />
              <ul className="space-y-2 px-4 pb-5 sm:px-5">
                {q.data.approvals.map((a) => (
                  <li key={a.id} className="rounded-lg border border-line/60 bg-ink2/50 px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={a.action === "APPROVED" ? "EXECUTED" : a.action === "REJECTED" ? "FAILED" : "APPROVED"} label={a.action} />
                      <span className="text-[12px] font-semibold text-fg">{a.approvedBy}</span>
                      <span className="ml-auto font-mono text-[9.5px] text-dim">{timeAgo(a.createdAt)}</span>
                    </div>
                    {a.modification && <p className="mt-1 font-mono text-[10.5px] text-warn">{a.modification}</p>}
                    {a.comment && <p className="mt-1 text-[11.5px] italic text-mut">“{a.comment}”</p>}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      {/* sticky action bar */}
      {!executed && (
        <div className="sticky bottom-4 z-20 mt-6">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-raise/95 p-4 shadow-2xl shadow-black/50 backdrop-blur-md sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="mono-label">{canReview ? "Human decision required" : "Action status"}</p>
              <p className="mt-0.5 truncate text-[13px] font-semibold text-fg">
                {opp.status === "READY_FOR_REVIEW" && "The AI is waiting for your approval. Nothing executes without it."}
                {opp.status === "APPROVED" && "Approval on record. Ready for safe execution."}
                {opp.status === "ANALYZING" && "Agents are still analyzing this opportunity."}
                {blocked && "Blocked — modify the action to bring it within policy."}
                {failed && "Paused safely — retry requires explicit re-approval."}
                {opp.status === "REJECTED" && "You rejected this opportunity. The decision is audited."}
                {opp.status === "DETECTED" && "Newly detected — analysis is starting."}
                {opp.status === "EXECUTING" && "Execution in progress…"}
              </p>
            </div>
            <div className="flex shrink-0 gap-2.5">
              {opp.status === "READY_FOR_REVIEW" && (
                <>
                  <Btn variant="danger" onClick={() => setRejectOpen(true)}>Reject</Btn>
                  <Btn variant="outline" onClick={() => setModifyOpen(true)}>Modify</Btn>
                  <Btn onClick={() => { setExecMode("full"); setExecOpen(true); }}>Approve action <Zap size={14} aria-hidden /></Btn>
                </>
              )}
              {opp.status === "APPROVED" && (
                <Btn variant="success" onClick={() => { setExecMode("execute"); setExecOpen(true); }}>Execute now <Zap size={14} aria-hidden /></Btn>
              )}
              {blocked && (
                <Btn onClick={() => setModifyOpen(true)}><Pencil size={14} aria-hidden /> Modify action</Btn>
              )}
              {failed && (
                <Btn onClick={() => { setExecMode("full"); setExecOpen(true); }}>Retry after review <Zap size={14} aria-hidden /></Btn>
              )}
              {opp.status === "REJECTED" && (
                <Link to="/opportunities"><Btn variant="outline">Back to opportunities</Btn></Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* modals */}
      <ExecutionModal open={execOpen} onClose={() => setExecOpen(false)} opp={opp} mode={execMode} onFinished={() => q.refetch()} />
      {rec && (
        <ModifyModal open={modifyOpen} onClose={() => setModifyOpen(false)} oppId={opp.id} currentDiscount={rec.discountPercent} estRevenue={rec.estimatedRevenue} maxDiscount={maxDiscount} onDone={() => q.refetch()} />
      )}
      <RejectModal open={rejectOpen} onClose={() => setRejectOpen(false)} oppId={opp.id} onDone={() => q.refetch()} />
    </div>
  );
}
