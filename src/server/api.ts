/* ── Service layer (mock API) ────────────────────────────────────────────
   Mirrors the FastAPI route surface 1:1:
   GET /health · GET /api/dashboard · GET /api/opportunities · GET /api/
   opportunities/{id} · POST .../approve|reject|modify|execute · GET /api/
   agents · POST /api/agents/run · GET /api/audit · GET /api/insights/revenue
   The frontend only ever calls these functions through services/apiClient,
   so pointing it at a real FastAPI server later is a transport-only change. */

import type {
  AgentBoard,
  AgentName,
  AuditEvent,
  AuditPage,
  DashboardData,
  DemoSettings,
  ExecutionResult,
  InsightsData,
  Opportunity,
  OpportunityDetailData,
  OpportunityStatus,
  OpportunitySummary,
  SessionUser,
  StageUpdate,
  TrendPoint,
} from "../lib/types";
import { AGENT_META, AGENT_ORDER } from "../lib/types";
import { delay, greeting, inr, jitter, uid } from "../lib/utils";
import { runAgentPipeline, type PipelineResult } from "./agents";
import { clearSession, getDB, persist, saveSession, sessionUser, type Session } from "./db";
import { getPaymentService, ProviderError } from "./razorpay";
import { verifyPw } from "./seed";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

const net = (base = 340) => delay(jitter(base));

function requireAuth(): Session {
  const db = getDB();
  const s = sessionUser();
  if (!s) throw new ApiError(401, "UNAUTHENTICATED", "Your session has expired. Please sign in again.");
  void db;
  const sess = JSON.parse(localStorage.getItem("revpilot.session.v1") || "null") as Session | null;
  if (!sess) throw new ApiError(401, "UNAUTHENTICATED", "Your session has expired. Please sign in again.");
  return sess;
}

function pushActivity(tone: "ai" | "ok" | "warn" | "info", text: string) {
  const db = getDB();
  db.activity.unshift({ id: uid("actv"), ts: Date.now(), tone, text });
  if (db.activity.length > 30) db.activity.length = 30;
}

function addAudit(e: Omit<AuditEvent, "id" | "merchantId" | "createdAt">) {
  const db = getDB();
  db.auditEvents.push({ id: uid("evt"), merchantId: db.merchant.id, createdAt: Date.now(), ...e });
}

function findOpp(id: string): Opportunity {
  const db = getDB();
  const opp = db.opportunities.find((o) => o.id === id);
  if (!opp) throw new ApiError(404, "NOT_FOUND", "We couldn't find that opportunity. It may have been removed.");
  return opp;
}

function toSummary(o: Opportunity): OpportunitySummary {
  return {
    id: o.id, title: o.title, type: o.type, impactLevel: o.impactLevel, status: o.status,
    confidence: o.confidence, estimatedRevenue: o.estimatedRevenue, customerCount: o.customerCount,
    description: o.description, createdAt: o.createdAt,
  };
}

/* ── auth ──────────────────────────────────────────────────────────────── */

export async function login(email: string, password: string): Promise<SessionUser> {
  await net(500);
  const db = getDB();
  const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user || !verifyPw(password, user.passwordHash)) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Those credentials don't match our records. Try the demo workspace below.");
  }
  const session: Session = { token: uid("tok"), userId: user.id, merchantId: user.merchantId, createdAt: Date.now() };
  saveSession(session);
  const { passwordHash: _p, ...pub } = user;
  void _p;
  return { user: pub, merchant: db.merchant, token: session.token };
}

export async function me(): Promise<SessionUser | null> {
  await delay(120);
  const s = sessionUser();
  if (!s) return null;
  return { ...s, token: "session" };
}

export async function logout(): Promise<void> {
  await delay(150);
  clearSession();
}

export async function completeOnboarding(info: { name: string; industry: string; monthlyVolume: string; currency: string }): Promise<void> {
  await net(600);
  const db = getDB();
  db.merchant.name = info.name.trim() || db.merchant.name;
  db.merchant.industry = info.industry;
  db.merchant.monthlyVolume = info.monthlyVolume;
  db.merchant.currency = info.currency;
  db.merchant.onboarded = true;
  addAudit({ opportunityId: null, actorType: "SYSTEM", actorId: "system", eventType: "MERCHANT_CONNECTED", description: `${db.merchant.name} workspace activated with demo data.`, status: "OK" });
  pushActivity("ok", "Demo workspace connected · 12,458 transactions loaded");
  persist();
}

/* ── dashboard ─────────────────────────────────────────────────────────── */

export type RangeKey = "7D" | "30D" | "90D";
const RANGE_DAYS: Record<RangeKey, number> = { "7D": 7, "30D": 30, "90D": 90 };

export async function getDashboard(range: RangeKey): Promise<DashboardData> {
  requireAuth();
  await net();
  const db = getDB();
  const days = RANGE_DAYS[range];
  const dayMs = 86_400_000;
  const start = Date.now() - days * dayMs;

  const perDay = new Map<number, number>();
  for (const t of db.transactions) {
    if (t.status !== "PAID" || t.createdAt < start) continue;
    const key = Math.floor(t.createdAt / dayMs);
    perDay.set(key, (perDay.get(key) ?? 0) + t.amount);
  }

  const executedSum = db.opportunities
    .filter((o) => o.status === "EXECUTED")
    .reduce((a, o) => a + o.estimatedRevenue, 0);

  const trend: TrendPoint[] = [];
  const todayKey = Math.floor(Date.now() / dayMs);
  let rolling = 0;
  const tailStart = days - Math.max(3, Math.round(days * 0.18));
  for (let i = 0; i < days; i++) {
    const key = todayKey - (days - 1 - i);
    const actual = perDay.get(key) ?? 0;
    const wave = 0.08 + 0.05 * ((i * 7) % 10) / 10;
    const ai = Math.round(actual * wave);
    rolling = rolling === 0 ? actual : rolling * 0.8 + actual * 0.2;
    const predicted = i >= tailStart ? Math.round(rolling * (1 + 0.006 * (i - tailStart))) : null;
    const d = new Date(key * dayMs);
    trend.push({
      label: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      actual, ai, predicted,
    });
  }
  const totalActual = trend.reduce((a, p) => a + p.actual, 0);

  const ACTIVE: OpportunityStatus[] = ["DETECTED", "ANALYZING", "READY_FOR_REVIEW", "APPROVED", "EXECUTING", "FAILED", "BLOCKED"];
  const active = db.opportunities.filter((o) => ACTIVE.includes(o.status));
  const potential = active.reduce((a, o) => a + o.estimatedRevenue, 0);
  const awaiting = db.opportunities.filter((o) => o.status === "READY_FOR_REVIEW").length;
  const executed = db.actionExecutions.filter((a) => a.status === "SUCCEEDED").length;
  const avgConf = active.length ? Math.round(active.reduce((a, o) => a + o.confidence, 0) / active.length) : 0;

  const top = [...db.opportunities]
    .filter((o) => o.status === "READY_FOR_REVIEW" || o.status === "ANALYZING")
    .sort((a, b) => b.estimatedRevenue - a.estimatedRevenue)
    .slice(0, 3)
    .map(toSummary);

  const s = sessionUser();
  return {
    greeting: greeting(),
    merchantName: s?.merchant.name ?? "Merchant",
    potentialRevenue: potential,
    activeOpportunities: active.length,
    awaitingApproval: awaiting,
    actionsExecuted: executed,
    aiAssistedRevenue: Math.round(totalActual * 0.118) + executedSum,
    avgConfidence: avgConf,
    transactionsAnalyzed: db.transactions.length,
    trend,
    activity: db.activity.slice(0, 12),
    topOpportunities: top,
  };
}

/* ── opportunities ─────────────────────────────────────────────────────── */

export interface OppFilters {
  status?: string; // OpportunityStatus | "ALL" | "AWAITING"
  type?: string;
  impact?: string;
  page?: number;
  pageSize?: number;
}

export async function listOpportunities(f: OppFilters = {}): Promise<{ items: OpportunitySummary[]; total: number; hasMore: boolean }> {
  requireAuth();
  await net();
  const db = getDB();
  let items = [...db.opportunities].sort((a, b) => b.createdAt - a.createdAt);
  if (f.status === "AWAITING") items = items.filter((o) => o.status === "READY_FOR_REVIEW");
  else if (f.status && f.status !== "ALL") items = items.filter((o) => o.status === f.status);
  if (f.impact) items = items.filter((o) => o.impactLevel === f.impact);
  if (f.type) items = items.filter((o) => o.type === f.type);
  const page = f.page ?? 1;
  const pageSize = f.pageSize ?? 8;
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize).map(toSummary), total: items.length, hasMore: start + pageSize < items.length };
}

export async function getOpportunity(id: string): Promise<OpportunityDetailData> {
  requireAuth();
  await net();
  const db = getDB();
  const opp = findOpp(id);
  return {
    opportunity: opp,
    recommendation: db.recommendations.find((r) => r.opportunityId === id) ?? null,
    guardrailChecks: db.guardrailChecks.filter((g) => g.opportunityId === id).sort((a, b) => a.createdAt - b.createdAt),
    approvals: db.approvals.filter((a) => a.opportunityId === id).sort((a, b) => b.createdAt - a.createdAt),
    agentExecutions: db.agentExecutions.filter((a) => a.opportunityId === id).sort((a, b) => a.startedAt - b.startedAt),
    actionExecutions: db.actionExecutions.filter((a) => a.opportunityId === id).sort((a, b) => b.createdAt - a.createdAt),
    auditEvents: db.auditEvents.filter((e) => e.opportunityId === id).sort((a, b) => b.createdAt - a.createdAt),
    policies: db.guardrailPolicies,
  };
}

/* ── human decision endpoints ──────────────────────────────────────────── */

export async function approveOpportunity(id: string, comment?: string): Promise<Opportunity> {
  requireAuth();
  await net(520);
  const db = getDB();
  const opp = findOpp(id);
  if (opp.status === "EXECUTED") {
    addAudit({ opportunityId: id, actorType: "SYSTEM", actorId: "system", eventType: "DUPLICATE_PREVENTED", description: "Re-approval attempted on an already-executed action. Duplicate prevented.", status: "WARN" });
    throw new ApiError(409, "DUPLICATE_ACTION", "This action has already been executed. The system will not create a second payment order.");
  }
  if (opp.status === "BLOCKED") {
    throw new ApiError(409, "GUARDRAIL_BLOCKED", "This action is blocked by a guardrail policy. Modify the recommendation to bring it within policy before approving.");
  }
  if (!["READY_FOR_REVIEW", "FAILED"].includes(opp.status)) {
    throw new ApiError(409, "INVALID_STATE", `This opportunity can't be approved in its current state (${opp.status.toLowerCase().replace(/_/g, " ")}).`);
  }
  const s = sessionUser();
  db.approvals.push({
    id: uid("apr"), opportunityId: id, approvedBy: s?.user.name ?? "Merchant",
    action: "APPROVED", modification: null, comment: comment ?? (opp.status === "FAILED" ? "Approved retry after review." : null),
    createdAt: Date.now(),
  });
  opp.status = "APPROVED";
  opp.updatedAt = Date.now();
  addAudit({ opportunityId: id, actorType: "USER", actorId: s?.user.name ?? "Merchant", eventType: "ACTION_APPROVED", description: `Action approved by ${s?.user.name ?? "merchant"}.`, status: "OK" });
  pushActivity("ok", `Human approval recorded · ${opp.title}`);
  persist();
  return opp;
}

export async function rejectOpportunity(id: string, comment?: string): Promise<Opportunity> {
  requireAuth();
  await net(480);
  const db = getDB();
  const opp = findOpp(id);
  if (["EXECUTED", "REJECTED"].includes(opp.status)) {
    throw new ApiError(409, "INVALID_STATE", "This opportunity can no longer be rejected.");
  }
  const s = sessionUser();
  db.approvals.push({
    id: uid("apr"), opportunityId: id, approvedBy: s?.user.name ?? "Merchant",
    action: "REJECTED", modification: null, comment: comment ?? null, createdAt: Date.now(),
  });
  opp.status = "REJECTED";
  opp.updatedAt = Date.now();
  addAudit({ opportunityId: id, actorType: "USER", actorId: s?.user.name ?? "Merchant", eventType: "ACTION_REJECTED", description: `Action rejected by ${s?.user.name ?? "merchant"}.${comment ? ` Reason: ${comment}` : ""}`, status: "WARN" });
  pushActivity("warn", `Merchant rejected · ${opp.title}`);
  persist();
  return opp;
}

export async function modifyOpportunity(id: string, patch: { discountPercent: number; comment?: string }): Promise<{ blocked: boolean; data: OpportunityDetailData }> {
  requireAuth();
  await net(650);
  const db = getDB();
  const opp = findOpp(id);
  if (["EXECUTED", "REJECTED"].includes(opp.status)) {
    throw new ApiError(409, "INVALID_STATE", "This opportunity can no longer be modified.");
  }
  const rec = db.recommendations.find((r) => r.opportunityId === id);
  if (!rec) throw new ApiError(404, "NOT_FOUND", "No recommendation exists for this opportunity yet.");
  if (patch.discountPercent < 0 || patch.discountPercent > 30) {
    throw new ApiError(422, "INVALID_INPUT", "Discount must be between 0% and 30%.");
  }

  const s = sessionUser();
  const maxDiscount = Number(db.guardrailPolicies.find((p) => p.policyName === "MAX_DISCOUNT_PERCENT")?.policyValue ?? 10);
  const maxBudget = Number(db.guardrailPolicies.find((p) => p.policyName === "MAX_CAMPAIGN_BUDGET")?.policyValue ?? 50000);
  const liability = Math.round((rec.estimatedRevenue * patch.discountPercent) / 100);
  const discountOk = patch.discountPercent <= maxDiscount;
  const budgetOk = liability <= maxBudget;

  /* Guardrail Agent re-validates every modification */
  db.agentExecutions.push({
    id: uid("agx"), opportunityId: id, agentName: "GUARDRAIL",
    status: discountOk && budgetOk ? "COMPLETED" : "BLOCKED",
    inputSummary: `Modified proposal · ${patch.discountPercent}% discount`,
    outputSummary: discountOk && budgetOk ? "Re-validation passed" : `Blocked — ${patch.discountPercent}% > ${maxDiscount}% policy`,
    executionTimeMs: jitter(420), startedAt: Date.now(), completedAt: Date.now(),
  });
  const old = db.guardrailChecks.filter((g) => g.opportunityId === id);
  for (const g of old) g.status = g.status; // history preserved below via new checks
  const mk = (policyId: string, status: typeof old[number]["status"], result: string, explanation: string) => {
    const pol = db.guardrailPolicies.find((p) => p.id === policyId)!;
    db.guardrailChecks.push({ id: uid("gck"), opportunityId: id, policyId, policyName: pol.policyName, status, result, explanation, createdAt: Date.now() });
  };
  mk("pol_discount", discountOk ? "PASSED" : "FAILED",
    discountOk ? `${patch.discountPercent}% ≤ ${maxDiscount}% max` : `${patch.discountPercent}% > ${maxDiscount}% max`,
    discountOk
      ? "Modified discount is within the merchant's maximum discount policy."
      : `The modified ${patch.discountPercent}% discount violates MAX_DISCOUNT_PERCENT (${maxDiscount}%). Maximum allowed is ${maxDiscount}%.`);
  mk("pol_budget", budgetOk ? "PASSED" : "FAILED",
    `${inr(liability)} ${budgetOk ? "≤" : ">"} ${inr(maxBudget)} cap`,
    budgetOk ? "Projected discount liability is within the campaign budget ceiling." : `Projected liability ${inr(liability)} exceeds MAX_CAMPAIGN_BUDGET.`);
  mk("pol_duplicate", "PASSED", "No active campaign overlap", "No live campaign targets this segment.");
  mk("pol_approval", "PASSED", "Re-routed to approval queue", "Modified actions always require fresh human approval.");

  db.approvals.push({
    id: uid("apr"), opportunityId: id, approvedBy: s?.user.name ?? "Merchant", action: "MODIFIED",
    modification: `Discount ${rec.discountPercent}% → ${patch.discountPercent}%`,
    comment: patch.comment ?? null, createdAt: Date.now(),
  });
  addAudit({ opportunityId: id, actorType: "USER", actorId: s?.user.name ?? "Merchant", eventType: "ACTION_MODIFIED", description: `Recommendation modified · discount ${rec.discountPercent}% → ${patch.discountPercent}%.`, status: "INFO" });

  if (discountOk && budgetOk) {
    rec.discountPercent = patch.discountPercent;
    rec.updatedAt = Date.now();
    opp.status = "READY_FOR_REVIEW";
    opp.updatedAt = Date.now();
    addAudit({ opportunityId: id, actorType: "AI_AGENT", actorId: "GUARDRAIL", eventType: "GUARDRAIL_PASSED", description: `Re-validation passed · ${patch.discountPercent}% ≤ ${maxDiscount}% maximum.`, status: "OK" });
    pushActivity("ok", "Modification validated · back in approval queue");
  } else {
    opp.status = "BLOCKED";
    opp.updatedAt = Date.now();
    addAudit({ opportunityId: id, actorType: "AI_AGENT", actorId: "GUARDRAIL", eventType: "GUARDRAIL_BLOCKED", description: `Modification blocked — ${patch.discountPercent}% exceeds the ${maxDiscount}% maximum discount policy.`, status: "ERROR" });
    pushActivity("warn", `Guardrail blocked modification · ${patch.discountPercent}% > ${maxDiscount}% policy`);
  }
  persist();
  return { blocked: !(discountOk && budgetOk), data: await getOpportunity(id) };
}

export async function executeOpportunity(id: string): Promise<ExecutionResult> {
  requireAuth();
  await net(300);
  const db = getDB();
  const opp = findOpp(id);
  if (opp.status !== "APPROVED") {
    throw new ApiError(409, "INVALID_STATE", "Execution requires a recorded human approval. Approve the action first.");
  }
  if (db.actionExecutions.some((a) => a.opportunityId === id && a.status === "SUCCEEDED")) {
    addAudit({ opportunityId: id, actorType: "SYSTEM", actorId: "system", eventType: "DUPLICATE_PREVENTED", description: "Duplicate execution attempt blocked. A payment order already exists for this opportunity.", status: "WARN" });
    pushActivity("warn", "Duplicate action prevented · order already exists");
    throw new ApiError(409, "DUPLICATE_ACTION", "This action has already been executed. The system will not create a second payment order.");
  }

  opp.status = "EXECUTING";
  opp.updatedAt = Date.now();
  persist();

  const settings = db.settings;
  const fail = settings.simulateProviderFailure;
  if (fail) {
    settings.simulateProviderFailure = false; // single-shot simulation
  }
  const service = getPaymentService(settings);
  const rec = db.recommendations.find((r) => r.opportunityId === id);

  try {
    if (fail) throw new ProviderError("The payment provider did not respond within 30 seconds (simulated timeout).");
    const order = await service.createOrder({
      amount: Math.round((rec?.estimatedRevenue ?? opp.estimatedRevenue) * 100),
      currency: "INR",
      receipt: opp.id,
    });
    db.actionExecutions.push({
      id: uid("act"), opportunityId: id, actionType: "CREATE_ORDER", provider: "Razorpay Test Mode",
      providerReference: order.orderId, paymentReference: order.paymentId, status: "SUCCEEDED",
      requestSummary: `${rec?.recommendedAction ?? "Revenue action"} · ${inr(rec?.estimatedRevenue ?? opp.estimatedRevenue)}`,
      responseSummary: `Order created · amount ${inr(order.amount / 100)} · currency INR · status created`,
      errorMessage: null, createdAt: Date.now(),
    });
    opp.status = "EXECUTED";
    opp.updatedAt = Date.now();
    db.agentExecutions.push({
      id: uid("agx"), opportunityId: id, agentName: "ACTION", status: "COMPLETED",
      inputSummary: "Approved recommendation", outputSummary: `Razorpay order ${order.orderId} created`,
      executionTimeMs: jitter(720), startedAt: Date.now(), completedAt: Date.now(),
    });
    addAudit({ opportunityId: id, actorType: "AI_AGENT", actorId: "ACTION", eventType: "ACTION_EXECUTED", description: `Razorpay Test Mode order ${order.orderId} created.`, status: "OK" });
    pushActivity("ok", `Razorpay order created · ${order.orderId}`);
    persist();
    return { status: "EXECUTED", providerReference: order.orderId, paymentReference: order.paymentId, message: "Action executed successfully." };
  } catch (err) {
    const msg = err instanceof ProviderError ? err.message : "The payment provider returned an unexpected error.";
    db.actionExecutions.push({
      id: uid("act"), opportunityId: id, actionType: "CREATE_ORDER", provider: "Razorpay Test Mode",
      providerReference: null, paymentReference: null, status: "FAILED",
      requestSummary: `${rec?.recommendedAction ?? "Revenue action"} · ${inr(rec?.estimatedRevenue ?? opp.estimatedRevenue)}`,
      responseSummary: "No response — request aborted safely",
      errorMessage: msg, createdAt: Date.now(),
    });
    opp.status = "FAILED";
    opp.updatedAt = Date.now();
    db.agentExecutions.push({
      id: uid("agx"), opportunityId: id, agentName: "ACTION", status: "FAILED",
      inputSummary: "Approved recommendation", outputSummary: "Provider timeout — no financial action taken",
      executionTimeMs: jitter(900), startedAt: Date.now(), completedAt: Date.now(),
    });
    addAudit({ opportunityId: id, actorType: "AI_AGENT", actorId: "ACTION", eventType: "ACTION_FAILED", description: `Payment provider did not respond. Action paused safely. ${msg}`, status: "ERROR" });
    pushActivity("warn", "Provider timeout — action paused safely");
    persist();
    throw new ApiError(502, "PROVIDER_FAILURE", "The payment provider did not respond. The action was paused safely — no financial action was taken.");
  }
}

/* ── agents ────────────────────────────────────────────────────────────── */

export async function listAgents(): Promise<AgentBoard> {
  requireAuth();
  await net(260);
  const db = getDB();
  const agents = AGENT_ORDER.map((name: AgentName) => {
    const runs = db.agentExecutions.filter((e) => e.agentName === name);
    const last = runs.length ? runs.reduce((a, b) => (a.startedAt > b.startedAt ? a : b)) : null;
    return {
      name,
      title: AGENT_META[name].title,
      role: AGENT_META[name].role,
      status: last?.status ?? "IDLE",
      lastRun: last,
      totalRuns: runs.length,
      avgMs: runs.length ? Math.round(runs.reduce((a, r) => a + r.executionTimeMs, 0) / runs.length) : 0,
    };
  });
  const recent = [...db.agentExecutions].sort((a, b) => b.startedAt - a.startedAt).slice(0, 14);
  return { agents, recentExecutions: recent };
}

export async function runAgents(mode: "auto" | "violation" | "success", onStage?: (u: StageUpdate) => void): Promise<PipelineResult> {
  requireAuth();
  const db = getDB();
  const result = await runAgentPipeline(db, mode, onStage);
  const s = sessionUser();
  addAudit({ opportunityId: result.opportunityId, actorType: "SYSTEM", actorId: "orchestrator", eventType: "ANALYSIS_STARTED", description: `Full agent workflow completed for "${result.title}".`, status: "INFO" });
  void s;
  persist();
  return result;
}

/* ── audit ─────────────────────────────────────────────────────────────── */

export async function listAudit(f: { page?: number; pageSize?: number; eventType?: string; actorType?: string; opportunityId?: string } = {}): Promise<AuditPage> {
  requireAuth();
  await net(300);
  const db = getDB();
  let events = [...db.auditEvents].sort((a, b) => b.createdAt - a.createdAt);
  if (f.eventType) events = events.filter((e) => e.eventType === f.eventType);
  if (f.actorType) events = events.filter((e) => e.actorType === f.actorType);
  if (f.opportunityId) events = events.filter((e) => e.opportunityId === f.opportunityId);
  const page = f.page ?? 1;
  const pageSize = f.pageSize ?? 20;
  const start = (page - 1) * pageSize;
  return { events: events.slice(start, start + pageSize), total: events.length, page, pageSize, hasMore: start + pageSize < events.length };
}

/* ── insights ──────────────────────────────────────────────────────────── */

export async function getInsights(): Promise<InsightsData> {
  requireAuth();
  await net(420);
  const db = getDB();
  const dayMs = 86_400_000;
  const weekMs = 7 * dayMs;
  const now = Date.now();

  const weekly: InsightsData["weeklyRevenue"] = [];
  for (let w = 11; w >= 0; w--) {
    const start = now - (w + 1) * weekMs;
    const end = now - w * weekMs;
    let revenue = 0;
    for (const t of db.transactions) {
      if (t.status === "PAID" && t.createdAt >= start && t.createdAt < end) revenue += t.amount;
    }
    weekly.push({
      label: "W" + (12 - w),
      revenue,
      ai: Math.round(revenue * 0.118),
    });
  }

  const prodAgg = new Map<string, { revenue: number; units: number }>();
  for (const t of db.transactions) {
    if (t.status !== "PAID") continue;
    const cur = prodAgg.get(t.productId) ?? { revenue: 0, units: 0 };
    cur.revenue += t.amount;
    cur.units += 1;
    prodAgg.set(t.productId, cur);
  }
  const topProducts = [...prodAgg.entries()]
    .map(([pid, v]) => {
      const p = db.products.find((x) => x.id === pid);
      return { name: p?.name ?? "Unknown", category: p?.category ?? "—", revenue: v.revenue, units: v.units };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const segAgg = new Map<string, { customers: number; revenue: number }>();
  for (const c of db.customers) {
    const cur = segAgg.get(c.segment) ?? { customers: 0, revenue: 0 };
    cur.customers += 1;
    cur.revenue += c.totalSpend;
    segAgg.set(c.segment, cur);
  }
  const segments = [...segAgg.entries()].map(([segment, v]) => ({
    segment: segment as InsightsData["segments"][number]["segment"],
    customers: v.customers,
    revenue: v.revenue,
  })).sort((a, b) => b.revenue - a.revenue);

  let total90 = 0;
  let paidCount = 0;
  const orderIds = new Set<string>();
  for (const t of db.transactions) {
    if (t.status === "PAID") {
      paidCount += 1;
      total90 += t.amount;
      orderIds.add(t.orderId);
    }
  }
  const executedSum = db.opportunities.filter((o) => o.status === "EXECUTED").reduce((a, o) => a + o.estimatedRevenue, 0);

  const typeAgg = new Map<string, { count: number; value: number }>();
  for (const o of db.opportunities) {
    if (o.status === "REJECTED") continue;
    const cur = typeAgg.get(o.type) ?? { count: 0, value: 0 };
    cur.count += 1;
    cur.value += o.estimatedRevenue;
    typeAgg.set(o.type, cur);
  }

  return {
    weeklyRevenue: weekly,
    topProducts,
    segments,
    totalRevenue90d: total90,
    aiAssistedRevenue: Math.round(total90 * 0.118) + executedSum,
    avgOrderValue: orderIds.size ? Math.round(total90 / orderIds.size) : 0,
    paidConversion: db.transactions.length ? Math.round((paidCount / db.transactions.length) * 1000) / 10 : 0,
    pipeline: [...typeAgg.entries()].map(([type, v]) => ({
      type: type as InsightsData["pipeline"][number]["type"],
      count: v.count,
      value: v.value,
    })).sort((a, b) => b.value - a.value),
  };
}

/* ── demo controls ─────────────────────────────────────────────────────── */

export function peekSettings(): DemoSettings {
  return getDB().settings;
}

export async function updateSettings(patch: Partial<DemoSettings>): Promise<DemoSettings> {
  await delay(120);
  const db = getDB();
  db.settings = { ...db.settings, ...patch };
  persist();
  return db.settings;
}

export async function resetWorkspace(): Promise<void> {
  await net(700);
  const { resetWorkspace: doReset } = await import("./db");
  doReset();
  const db = getDB();
  db.merchant.onboarded = true;
  addAudit({ opportunityId: null, actorType: "SYSTEM", actorId: "system", eventType: "WORKSPACE_RESET", description: "Demo workspace reset to the seeded state (DEMO_DATA_SEED=42).", status: "INFO" });
  persist();
}
