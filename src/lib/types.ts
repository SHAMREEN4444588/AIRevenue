/* ── RevPilot AI domain types ─────────────────────────────────────────────
   Mirrors the SQLAlchemy models of the FastAPI service layer 1:1 so the
   in-browser mock API can be swapped for the real backend without UI work. */

export type Role = "MERCHANT_ADMIN" | "MERCHANT_MEMBER" | "SYSTEM_ADMIN";
export type CustomerSegment =
  | "HIGH_VALUE"
  | "FREQUENT_BUYER"
  | "NEW_CUSTOMER"
  | "AT_RISK"
  | "INACTIVE"
  | "PRICE_SENSITIVE";
export type PaymentStatus = "PAID" | "PENDING" | "FAILED" | "REFUNDED";
export type OpportunityType = "CROSS_SELL" | "UPSELL" | "CART_RECOVERY" | "CUSTOMER_RETENTION" | "PRODUCT_GROWTH";
export type ImpactLevel = "HIGH" | "MEDIUM" | "LOW";
export type OpportunityStatus =
  | "DETECTED"
  | "ANALYZING"
  | "READY_FOR_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "EXECUTING"
  | "EXECUTED"
  | "FAILED"
  | "BLOCKED";
export type AgentName = "DATA_ANALYST" | "OPPORTUNITY" | "STRATEGY" | "GUARDRAIL" | "ACTION" | "AUDIT";
export type AgentStatus = "IDLE" | "RUNNING" | "COMPLETED" | "WAITING" | "BLOCKED" | "FAILED";
export type ApprovalAction = "APPROVED" | "REJECTED" | "MODIFIED";
export type GuardrailStatus = "PASSED" | "FAILED" | "BLOCKED";
export type ActorType = "USER" | "AI_AGENT" | "SYSTEM";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export interface Merchant {
  id: string;
  name: string;
  industry: string;
  website: string;
  currency: string;
  timezone: string;
  monthlyVolume: string;
  onboarded: boolean;
  createdAt: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  merchantId: string;
  avatarHue: number;
  createdAt: number;
}

export interface Customer {
  id: string;
  merchantId: string;
  name: string;
  email: string;
  segment: CustomerSegment;
  totalOrders: number;
  totalSpend: number;
  lastPurchaseAt: number | null;
}

export interface Product {
  id: string;
  merchantId: string;
  name: string;
  category: string;
  price: number;
  inventory: number;
}

export interface Tx {
  id: string;
  merchantId: string;
  customerId: string;
  productId: string;
  orderId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  provider: string;
  createdAt: number;
}

export interface ReasoningStep {
  phase: string; // SIGNAL | PATTERN DETECTED | OPPORTUNITY | PROJECTED IMPACT | PROPOSED ACTION
  detail: string;
}

export interface Opportunity {
  id: string;
  merchantId: string;
  title: string;
  description: string;
  type: OpportunityType;
  impactLevel: ImpactLevel;
  status: OpportunityStatus;
  confidence: number; // 0..100
  estimatedRevenue: number;
  customerCount: number;
  reasoning: ReasoningStep[];
  evidence: string[];
  why: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Recommendation {
  id: string;
  opportunityId: string;
  recommendedAction: string;
  targetSegment: string;
  offerLabel: string;
  discountPercent: number;
  estimatedRevenue: number;
  riskLevel: RiskLevel;
  explanation: string;
  status: string;
  updatedAt: number;
}

export interface Approval {
  id: string;
  opportunityId: string;
  approvedBy: string;
  action: ApprovalAction;
  modification: string | null;
  comment: string | null;
  createdAt: number;
}

export interface AgentExecution {
  id: string;
  opportunityId: string | null;
  agentName: AgentName;
  status: AgentStatus;
  inputSummary: string;
  outputSummary: string;
  executionTimeMs: number;
  startedAt: number;
  completedAt: number | null;
}

export interface GuardrailPolicy {
  id: string;
  merchantId: string;
  policyName: string;
  policyType: string;
  policyValue: number | boolean;
  unit: string;
  isActive: boolean;
  description: string;
}

export interface GuardrailCheck {
  id: string;
  opportunityId: string;
  policyId: string;
  policyName: string;
  status: GuardrailStatus;
  result: string;
  explanation: string;
  createdAt: number;
}

export interface ActionExecution {
  id: string;
  opportunityId: string;
  actionType: string;
  provider: string;
  providerReference: string | null;
  paymentReference: string | null;
  status: "SUCCEEDED" | "FAILED" | "PENDING";
  requestSummary: string;
  responseSummary: string;
  errorMessage: string | null;
  createdAt: number;
}

export type AuditEventType =
  | "MERCHANT_CONNECTED"
  | "DATA_SYNC_COMPLETED"
  | "ANALYSIS_STARTED"
  | "DATA_SIGNAL_DETECTED"
  | "OPPORTUNITY_CREATED"
  | "RECOMMENDATION_CREATED"
  | "GUARDRAIL_PASSED"
  | "GUARDRAIL_BLOCKED"
  | "HUMAN_APPROVAL_REQUIRED"
  | "ACTION_APPROVED"
  | "ACTION_REJECTED"
  | "ACTION_MODIFIED"
  | "ACTION_EXECUTED"
  | "ACTION_FAILED"
  | "DUPLICATE_PREVENTED"
  | "WORKSPACE_RESET";

export interface AuditEvent {
  id: string;
  merchantId: string;
  opportunityId: string | null;
  actorType: ActorType;
  actorId: string;
  eventType: AuditEventType;
  description: string;
  status: "OK" | "INFO" | "WARN" | "ERROR";
  createdAt: number;
}

export interface ActivityItem {
  id: string;
  ts: number;
  tone: "ai" | "ok" | "warn" | "info";
  text: string;
}

export interface DemoSettings {
  providerMode: "mock" | "razorpay_test";
  simulateProviderFailure: boolean;
  simulateNetworkFailure: boolean;
  nextRunScenario: "auto" | "violation" | "success";
}

export interface DB {
  version: number;
  seed: number;
  seededAt: number;
  merchant: Merchant;
  users: (User & { passwordHash: string })[];
  customers: Customer[];
  products: Product[];
  transactions: Tx[];
  opportunities: Opportunity[];
  recommendations: Recommendation[];
  approvals: Approval[];
  agentExecutions: AgentExecution[];
  guardrailPolicies: GuardrailPolicy[];
  guardrailChecks: GuardrailCheck[];
  actionExecutions: ActionExecution[];
  auditEvents: AuditEvent[];
  activity: ActivityItem[];
  settings: DemoSettings;
}

/* ── API payload / response shapes ─────────────────────────────────────── */

export interface SessionUser {
  user: User;
  merchant: Merchant;
  token: string;
}

export interface TrendPoint {
  label: string;
  actual: number;
  ai: number;
  predicted: number | null;
}

export interface DashboardData {
  greeting: string;
  merchantName: string;
  potentialRevenue: number;
  activeOpportunities: number;
  awaitingApproval: number;
  actionsExecuted: number;
  aiAssistedRevenue: number;
  avgConfidence: number;
  transactionsAnalyzed: number;
  trend: TrendPoint[];
  activity: ActivityItem[];
  topOpportunities: OpportunitySummary[];
}

export interface OpportunitySummary {
  id: string;
  title: string;
  type: OpportunityType;
  impactLevel: ImpactLevel;
  status: OpportunityStatus;
  confidence: number;
  estimatedRevenue: number;
  customerCount: number;
  description: string;
  createdAt: number;
}

export interface OpportunityDetailData {
  opportunity: Opportunity;
  recommendation: Recommendation | null;
  guardrailChecks: GuardrailCheck[];
  approvals: Approval[];
  agentExecutions: AgentExecution[];
  actionExecutions: ActionExecution[];
  auditEvents: AuditEvent[];
  policies: GuardrailPolicy[];
}

export interface AgentBoard {
  agents: {
    name: AgentName;
    title: string;
    role: string;
    status: AgentStatus;
    lastRun: AgentExecution | null;
    totalRuns: number;
    avgMs: number;
  }[];
  recentExecutions: AgentExecution[];
}

export interface AuditPage {
  events: AuditEvent[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface InsightsData {
  weeklyRevenue: { label: string; revenue: number; ai: number }[];
  topProducts: { name: string; category: string; revenue: number; units: number }[];
  segments: { segment: CustomerSegment; customers: number; revenue: number }[];
  totalRevenue90d: number;
  aiAssistedRevenue: number;
  avgOrderValue: number;
  paidConversion: number;
  pipeline: { type: OpportunityType; count: number; value: number }[];
}

export interface ExecutionResult {
  status: "EXECUTED" | "FAILED";
  providerReference: string | null;
  paymentReference: string | null;
  message: string;
}

export interface StageUpdate {
  agent: AgentName;
  status: AgentStatus;
  message: string;
  progress: number; // 0..1
}

/* ── Label maps ────────────────────────────────────────────────────────── */

export const SEGMENT_LABEL: Record<CustomerSegment, string> = {
  HIGH_VALUE: "High Value",
  FREQUENT_BUYER: "Frequent Buyer",
  NEW_CUSTOMER: "New Customer",
  AT_RISK: "At Risk",
  INACTIVE: "Inactive",
  PRICE_SENSITIVE: "Price Sensitive",
};

export const TYPE_LABEL: Record<OpportunityType, string> = {
  CROSS_SELL: "Cross-sell",
  UPSELL: "Upsell",
  CART_RECOVERY: "Cart Recovery",
  CUSTOMER_RETENTION: "Retention",
  PRODUCT_GROWTH: "Product Growth",
};

export const STATUS_LABEL: Record<OpportunityStatus, string> = {
  DETECTED: "Detected",
  ANALYZING: "Analyzing",
  READY_FOR_REVIEW: "Awaiting Approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  EXECUTING: "Executing",
  EXECUTED: "Executed",
  FAILED: "Failed",
  BLOCKED: "Blocked",
};

export const AGENT_META: Record<AgentName, { title: string; role: string }> = {
  DATA_ANALYST: { title: "Data Analyst", role: "Analyzes transaction patterns and customer behavior" },
  OPPORTUNITY: { title: "Opportunity Agent", role: "Identifies revenue signals and sizes their impact" },
  STRATEGY: { title: "Strategy Agent", role: "Generates a bounded, explainable revenue strategy" },
  GUARDRAIL: { title: "Guardrail Agent", role: "Validates every action against merchant safety policies" },
  ACTION: { title: "Action Agent", role: "Executes approved actions through the payment provider" },
  AUDIT: { title: "Audit Agent", role: "Records an immutable trail of every decision and action" },
};

export const AGENT_ORDER: AgentName[] = ["DATA_ANALYST", "OPPORTUNITY", "STRATEGY", "GUARDRAIL", "ACTION", "AUDIT"];
