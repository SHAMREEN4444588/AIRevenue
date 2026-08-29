/* ── Agent orchestrator ──────────────────────────────────────────────────
   Executes the full agentic workflow against the data store:
   DATA_ANALYST → OPPORTUNITY → STRATEGY → GUARDRAIL → ACTION → AUDIT
   Every stage writes an AgentExecution, an immutable AuditEvent and a live
   activity-feed item, exactly as the production orchestrator would. */

import type {
  AgentExecution,
  AgentName,
  AuditEvent,
  AuditEventType,
  DB,
  GuardrailCheck,
  ImpactLevel,
  Opportunity,
  OpportunityType,
  RiskLevel,
  StageUpdate,
} from "../lib/types";
import { delay, inr, uid } from "../lib/utils";
import { persist } from "./db";

export interface ScenarioTemplate {
  type: OpportunityType;
  impact: ImpactLevel;
  title: string;
  description: string;
  customerCount: number;
  confidence: number;
  revenue: number;
  discount: number;
  risk: RiskLevel;
  action: string;
  offer: string;
  segmentLabel: string;
  explanation: string;
  reasoning: [string, string][];
  evidence: string[];
  why: string[];
  violatesDiscountPolicy?: boolean;
}

export const SCENARIOS: ScenarioTemplate[] = [
  {
    type: "CROSS_SELL", impact: "HIGH",
    title: "Weekend bundle for recent smartphone buyers",
    description: "210 customers bought a NovaPhone in the last 21 days without audio or power accessories.",
    customerCount: 210, confidence: 77, revenue: 68000, discount: 5, risk: "LOW",
    action: "Create a weekend accessory bundle offer",
    offer: "NovaBuds Air + Power Bank 20K bundle",
    segmentLabel: "210 smartphone buyers · no accessory in 21d",
    explanation: "Bundle at ₹8,074 after 5% discount. Liability capped at ₹5,100 at full redemption.",
    reasoning: [
      ["SIGNAL", "210 NovaPhone buyers made zero accessory purchases within 21 days of checkout."],
      ["PATTERN DETECTED", "Phone → audio/power attach is 38% store-wide within the first weekend post-purchase."],
      ["OPPORTUNITY", "Offer a NovaBuds Air + Power Bank bundle timed to the first weekend after delivery."],
      ["PROJECTED IMPACT", "₹68,000 incremental revenue at a 31% projected attach rate."],
      ["PROPOSED ACTION", "Personalized 5% weekend bundle, one per customer, 72-hour window."],
    ],
    evidence: [
      "12,458 transactions scanned for phone → accessory sequences",
      "Weekend attach rate 38% vs 22% on weekdays for this category pair",
      "Average delivery-to-unboxing excitement window: 3 days",
    ],
    why: [
      "Accessory attachment peaks inside the first weekend — timing is the whole edge.",
      "The bundle pairs the two most-paired accessories, removing choice friction.",
      "72-hour expiry protects margin and creates honest urgency.",
    ],
  },
  {
    type: "UPSELL", impact: "MEDIUM",
    title: "Extended warranty attach for NovaBook Air owners",
    description: "188 recent NovaBook Air buyers were never offered NovaCare during checkout.",
    customerCount: 188, confidence: 84, revenue: 112000, discount: 4, risk: "LOW",
    action: "Offer NovaCare extended warranty post-purchase",
    offer: "NovaCare 2-year warranty at 4% loyalty rate",
    segmentLabel: "188 NovaBook Air buyers · last 30d",
    explanation: "Warranty attach is near-zero marginal cost; 4% loyalty rate lifts attach by ~9pts.",
    reasoning: [
      ["SIGNAL", "188 NovaBook Air checkouts completed without a warranty attach in the last 30 days."],
      ["PATTERN DETECTED", "Post-purchase warranty offers convert at 2.1× the checkout-widget rate for laptops."],
      ["OPPORTUNITY", "Send a one-time NovaCare offer with a 4% loyalty adjustment."],
      ["PROJECTED IMPACT", "₹1,12,000 in high-margin warranty revenue at a 24% attach rate."],
      ["PROPOSED ACTION", "Single email + in-account notification, 14-day validity."],
    ],
    evidence: [
      "Checkout warranty attach: 6% · post-purchase attach: 13%",
      "NovaBook Air repair claims cluster at month 14–22 — buyers feel the risk",
      "Warranty margin: 81% — the highest-margin line in the catalog",
    ],
    why: [
      "Warranty revenue is almost pure margin and funds future discounting power.",
      "One touch, 14-day window — no cadence fatigue.",
      "The loyalty framing converts better than a straight price cut.",
    ],
  },
  {
    type: "PRODUCT_GROWTH", impact: "HIGH",
    title: "Aggressive clearance on seasonal audio stock",
    description: "Party Speaker Boom has 118 days of inventory cover. A deep clearance is proposed to free up capital.",
    customerCount: 0, confidence: 68, revenue: 140000, discount: 18, risk: "HIGH",
    action: "Run an 18% clearance campaign on Party Speaker Boom",
    offer: "18% off Party Speaker Boom · sitewide",
    segmentLabel: "All visitors · 10-day campaign",
    explanation: "Deep discount moves stock faster but projects ₹25,200 discount liability and trains price anchoring.",
    violatesDiscountPolicy: true,
    reasoning: [
      ["SIGNAL", "Party Speaker Boom carries 118 days of inventory cover against a 60-day target."],
      ["PATTERN DETECTED", "Audio clearance at 15–20% historically lifts velocity 4.2× within 10 days."],
      ["OPPORTUNITY", "An 18% sitewide clearance to convert stock into working capital."],
      ["PROJECTED IMPACT", "₹1,40,000 revenue acceleration, at the cost of margin and price anchoring."],
      ["PROPOSED ACTION", "18% discount for 10 days. Flagged: exceeds the merchant's 10% discount ceiling."],
    ],
    evidence: [
      "Inventory cover 118 days vs 60-day policy target",
      "Historical clearance elasticity for speakers: 4.2× velocity at 15–20% off",
      "Margin after 18% discount drops to 6% — below the 15% floor guideline",
    ],
    why: [
      "Working capital is genuinely locked in slow-moving stock.",
      "However, the required discount breaks the merchant's own safety policy — the Guardrail Agent will intervene.",
      "A compliant alternative: bundle the speaker with faster-moving audio at ≤10%.",
    ],
  },
  {
    type: "UPSELL", impact: "MEDIUM",
    title: "Smartwatch buyers are missing the Classic tier",
    description: "156 Smartwatch Active owners show usage patterns that match Classic-tier buyers.",
    customerCount: 156, confidence: 71, revenue: 54000, discount: 6, risk: "MEDIUM",
    action: "Present a Classic upgrade path with strap credit",
    offer: "Smartwatch Classic upgrade · ₹1,500 strap credit",
    segmentLabel: "156 Active owners · 6+ months usage",
    explanation: "Upgrade net of credit averages ₹3,460. Credit liability capped at ₹4,500.",
    reasoning: [
      ["SIGNAL", "156 Smartwatch Active owners hit health-tracking engagement typical of Classic buyers."],
      ["PATTERN DETECTED", "Active → Classic upgrades occur for 12% of high-engagement owners within 60 days of a nudge."],
      ["OPPORTUNITY", "Offer a Classic upgrade with a ₹1,500 strap credit instead of a flat discount."],
      ["PROJECTED IMPACT", "₹54,000 incremental revenue from 19 projected upgrades."],
      ["PROPOSED ACTION", "In-app upgrade card + one email, 21-day window."],
    ],
    evidence: [
      "Engagement overlap between Active power-users and Classic buyers: 83%",
      "Credit-based upgrades preserve 9% more margin than percent discounts",
      "Strap attach on Classic: 44% — credit accelerates ecosystem lock-in",
    ],
    why: [
      "Usage data — not just purchases — identifies the buyers ready to move up.",
      "A strap credit beats a discount: it protects price and seeds accessory revenue.",
      "The 6-month usage threshold keeps the offer away from recent, satisfied Active buyers.",
    ],
  },
  {
    type: "CUSTOMER_RETENTION", impact: "HIGH",
    title: "Festive win-back for dormant price-sensitive buyers",
    description: "412 price-sensitive customers have been dormant for 75+ days heading into the festive window.",
    customerCount: 412, confidence: 73, revenue: 165000, discount: 9, risk: "MEDIUM",
    action: "Launch a festive win-back campaign",
    offer: "Festive coupon · 9% off orders above ₹2,500",
    segmentLabel: "412 dormant price-sensitive buyers",
    explanation: "Coupon liability projected at ₹8,100 against ₹1.65L revenue. 21-day festive window.",
    reasoning: [
      ["SIGNAL", "412 price-sensitive buyers crossed 75 days of dormancy right before the festive season."],
      ["PATTERN DETECTED", "Dormant price-sensitive segments react 2.6× better to threshold coupons during festive weeks."],
      ["OPPORTUNITY", "A 9% festive coupon above ₹2,500 — protecting basket size while triggering return."],
      ["PROJECTED IMPACT", "₹1,65,000 from 66 projected reactivations at ₹2,500 average basket."],
      ["PROPOSED ACTION", "One WhatsApp + email touch, single-use coupon, 21-day window."],
    ],
    evidence: [
      "Festive-week redemption for this segment: 16% vs 6% baseline",
      "₹2,500 threshold keeps average margin above 19%",
      "75-day dormancy is the last high-probability reactivation window",
    ],
    why: [
      "Festive timing supplies the excuse; the coupon supplies the trigger.",
      "The order threshold stops the discount from eroding small-basket margin.",
      "Single-use + 21 days keeps the campaign strictly bounded.",
    ],
  },
  {
    type: "PRODUCT_GROWTH", impact: "MEDIUM",
    title: "Back-in-stock alerts for Mechanical Keyboard Pro",
    description: "Mechanical Keyboard Pro sold out twice this quarter. 94 wishlist saves are waiting uncontacted.",
    customerCount: 94, confidence: 69, revenue: 41000, discount: 0, risk: "LOW",
    action: "Trigger back-in-stock alert sequence",
    offer: "Restock alert · priority reserve link",
    segmentLabel: "94 wishlist saves · uncontacted",
    explanation: "Zero-discount play: priority reserve converts scarcity into revenue. No liability.",
    reasoning: [
      ["SIGNAL", "Mechanical Keyboard Pro sold out twice this quarter with 94 uncontacted wishlist saves."],
      ["PATTERN DETECTED", "Back-in-stock alerts convert at 31% within 48 hours for enthusiast peripherals."],
      ["OPPORTUNITY", "Send priority reserve links the moment the next batch lands."],
      ["PROJECTED IMPACT", "₹41,000 from 29 projected conversions at full price — zero discount needed."],
      ["PROPOSED ACTION", "Automated alert + 24h reserve hold, no discount, no budget required."],
    ],
    evidence: [
      "2 sell-outs in 90 days · wishlist saves grew 3.1× in the same period",
      "Enthusiast keyboard buyers convert on availability, not price",
      "Reserve holds reduce the cart → payment drop that caused prior stockouts to leak",
    ],
    why: [
      "Demand already exists — this is pure distribution of information, not persuasion.",
      "Zero discount liability makes this the safest growth play in the queue.",
      "Reserve holds convert intent while inventory is actually present.",
    ],
  },
];

export interface PipelineResult {
  opportunityId: string;
  title: string;
  blocked: boolean;
}

function addAudit(db: DB, e: Omit<AuditEvent, "id" | "merchantId" | "createdAt">) {
  db.auditEvents.push({ id: uid("evt"), merchantId: db.merchant.id, createdAt: Date.now(), ...e });
}

function pushActivity(db: DB, tone: "ai" | "ok" | "warn" | "info", text: string) {
  db.activity.unshift({ id: uid("actv"), ts: Date.now(), tone, text });
  if (db.activity.length > 30) db.activity.length = 30;
}

function pickScenario(db: DB, mode: "auto" | "violation" | "success"): ScenarioTemplate {
  const used = new Set(db.opportunities.map((o) => o.title));
  if (mode === "violation") return SCENARIOS.find((s) => s.violatesDiscountPolicy)!;
  if (mode === "success") {
    const s = SCENARIOS.find((x) => !x.violatesDiscountPolicy && !used.has(x.title));
    return s ?? SCENARIOS[0];
  }
  const fresh = SCENARIOS.filter((s) => !used.has(s.title));
  return fresh[0] ?? SCENARIOS[db.opportunities.length % SCENARIOS.length];
}

export async function runAgentPipeline(
  db: DB,
  mode: "auto" | "violation" | "success",
  onStage?: (u: StageUpdate) => void,
): Promise<PipelineResult> {
  const s = pickScenario(db, mode);
  const oppId = uid("opp");
  const now = Date.now();

  const run = async (
    agent: AgentName,
    ms: number,
    input: string,
    output: string,
    before: () => void,
    message: string,
    finalStatus: AgentExecution["status"] = "COMPLETED",
    progress: number = 1,
  ) => {
    const ex: AgentExecution = {
      id: uid("agx"), opportunityId: oppId, agentName: agent, status: "RUNNING",
      inputSummary: input, outputSummary: "", executionTimeMs: ms, startedAt: Date.now(), completedAt: null,
    };
    db.agentExecutions.push(ex);
    onStage?.({ agent, status: "RUNNING", message, progress: progress - 0.08 });
    persist();
    await delay(ms);
    before();
    ex.status = finalStatus;
    ex.outputSummary = output;
    ex.completedAt = Date.now();
    persist();
    onStage?.({ agent, status: finalStatus, message, progress });
  };

  /* 1 — Data Analyst */
  await run("DATA_ANALYST", 850, "12,458 transactions · 1,000 customers · 50 products", "Cohort patterns extracted for scenario scan", () => {
    addAudit(db, { opportunityId: oppId, actorType: "AI_AGENT", actorId: "DATA_ANALYST", eventType: "ANALYSIS_STARTED", description: "Revenue scan started across 12,458 transactions.", status: "INFO" });
    addAudit(db, { opportunityId: oppId, actorType: "AI_AGENT", actorId: "DATA_ANALYST", eventType: "DATA_SIGNAL_DETECTED", description: s.reasoning[0][1], status: "INFO" });
    pushActivity(db, "ai", "Analyzing 12,458 transactions");
  }, "Data Analyst is scanning transactions");

  /* 2 — Opportunity Agent */
  const opp: Opportunity = {
    id: oppId, merchantId: db.merchant.id, title: s.title, description: s.description,
    type: s.type, impactLevel: s.impact, status: "ANALYZING", confidence: s.confidence,
    estimatedRevenue: s.revenue, customerCount: s.customerCount,
    reasoning: s.reasoning.map(([phase, detail]) => ({ phase, detail })),
    evidence: s.evidence, why: s.why, createdAt: now, updatedAt: now,
  };
  await run("OPPORTUNITY", 750, "Pattern set from Data Analyst", `Opportunity sized at ${inr(s.revenue)}`, () => {
    db.opportunities.unshift(opp);
    addAudit(db, { opportunityId: oppId, actorType: "AI_AGENT", actorId: "OPPORTUNITY", eventType: "OPPORTUNITY_CREATED", description: `${s.title} · ${inr(s.revenue)} potential.`, status: "INFO" });
    pushActivity(db, "ai", `Revenue signal detected · ${s.title}`);
  }, "Opportunity Agent is sizing the signal");

  /* 3 — Strategy Agent */
  await run("STRATEGY", 750, "Opportunity + merchant policies", `${s.discount}% offer structure generated`, () => {
    db.recommendations.push({
      id: uid("rec"), opportunityId: oppId, recommendedAction: s.action, targetSegment: s.segmentLabel,
      offerLabel: s.offer, discountPercent: s.discount, estimatedRevenue: s.revenue, riskLevel: s.risk,
      explanation: s.explanation, status: "PROPOSED", updatedAt: Date.now(),
    });
    addAudit(db, { opportunityId: oppId, actorType: "AI_AGENT", actorId: "STRATEGY", eventType: "RECOMMENDATION_CREATED", description: `${s.action} · ${s.offer}.`, status: "INFO" });
    pushActivity(db, "ai", `Strategy generated · ${s.offer}`);
  }, "Strategy Agent is drafting the action");

  /* 4 — Guardrail Agent */
  const maxDiscount = Number(
    db.guardrailPolicies.find((p) => p.policyName === "MAX_DISCOUNT_PERCENT")?.policyValue ?? 10,
  );
  const maxBudget = Number(
    db.guardrailPolicies.find((p) => p.policyName === "MAX_CAMPAIGN_BUDGET")?.policyValue ?? 50000,
  );
  const liability = Math.round((s.revenue * s.discount) / 100);
  const discountOk = s.discount <= maxDiscount;
  const budgetOk = liability <= maxBudget;

  const mkCheck = (policyId: string, status: GuardrailCheck["status"], result: string, explanation: string) => {
    const pol = db.guardrailPolicies.find((p) => p.id === policyId)!;
    db.guardrailChecks.push({
      id: uid("gck"), opportunityId: oppId, policyId, policyName: pol.policyName, status, result, explanation,
      createdAt: Date.now(),
    });
  };

  await run(
    "GUARDRAIL", 700, `Proposed action + ${db.guardrailPolicies.length} policies`,
    discountOk && budgetOk ? "All 4 policy checks passed" : `Blocked — discount ${s.discount}% exceeds ${maxDiscount}% policy`,
    () => {
      mkCheck("pol_discount", discountOk ? "PASSED" : "FAILED",
        discountOk ? `${s.discount}% ≤ ${maxDiscount}% max` : `${s.discount}% > ${maxDiscount}% max`,
        discountOk
          ? "Requested discount is within the merchant's maximum discount policy."
          : `The proposed ${s.discount}% discount violates MAX_DISCOUNT_PERCENT (${maxDiscount}%). Lower the discount or split the campaign.`);
      mkCheck("pol_budget", budgetOk ? "PASSED" : "FAILED",
        `${inr(liability)} ${budgetOk ? "≤" : ">"} ${inr(maxBudget)} cap`,
        budgetOk
          ? "Projected discount liability is within the campaign budget ceiling."
          : `Projected liability ${inr(liability)} exceeds MAX_CAMPAIGN_BUDGET (${inr(maxBudget)}).`);
      mkCheck("pol_duplicate", "PASSED", "No active campaign overlap", "No live campaign targets this segment or product set.");
      mkCheck("pol_approval", "PASSED", "Routed to approval queue", "Action will be held until a human approves it.");
      if (discountOk && budgetOk) {
        opp.status = "READY_FOR_REVIEW";
        addAudit(db, { opportunityId: oppId, actorType: "AI_AGENT", actorId: "GUARDRAIL", eventType: "GUARDRAIL_PASSED", description: `All policy checks passed. Discount ${s.discount}% ≤ ${maxDiscount}% maximum.`, status: "OK" });
        addAudit(db, { opportunityId: oppId, actorType: "AI_AGENT", actorId: "GUARDRAIL", eventType: "HUMAN_APPROVAL_REQUIRED", description: "Merchant approval required before execution.", status: "WARN" });
        pushActivity(db, "ok", `Guardrail validation passed · ${inr(s.revenue)} queued for approval`);
      } else {
        opp.status = "BLOCKED";
        addAudit(db, { opportunityId: oppId, actorType: "AI_AGENT", actorId: "GUARDRAIL", eventType: "GUARDRAIL_BLOCKED", description: `Discount ${s.discount}% violates MAX_DISCOUNT_PERCENT (${maxDiscount}%). Action blocked.`, status: "ERROR" });
        pushActivity(db, "warn", `Guardrail blocked an action · discount ${s.discount}% > ${maxDiscount}% policy`);
      }
      opp.updatedAt = Date.now();
    },
    "Guardrail Agent is checking safety policies",
    discountOk && budgetOk ? "COMPLETED" : "BLOCKED",
  );

  /* 5 — Action Agent */
  await run(
    "ACTION", 450, "Guardrail verdict + recommendation",
    opp.status === "BLOCKED" ? "Not started — action blocked upstream" : "Standing by for human approval",
    () => {},
    opp.status === "BLOCKED" ? "Action Agent standing down" : "Action Agent waiting for approval",
    opp.status === "BLOCKED" ? "IDLE" : "WAITING",
  );

  /* 6 — Audit Agent */
  await run("AUDIT", 400, "Full decision context", "Immutable trail written", () => {
    pushActivity(db, "info", "Audit trail sealed for this decision");
  }, "Audit Agent is recording the trail");

  return { opportunityId: oppId, title: s.title, blocked: opp.status === "BLOCKED" };
}
