/* ── API client ──────────────────────────────────────────────────────────
   The only module the UI talks to. Today it routes to the in-browser mock
   API; tomorrow it swaps to fetch("/api/...") against FastAPI without any
   component changes. Also enforces the demo "network failure" simulation
   so every screen's error path can be exercised. */

import type {
  AgentBoard,
  AuditPage,
  DashboardData,
  DemoSettings,
  ExecutionResult,
  InsightsData,
  Opportunity,
  OpportunityDetailData,
  OpportunitySummary,
  SessionUser,
  StageUpdate,
} from "../lib/types";
import { delay } from "../lib/utils";
import * as api from "../server/api";
import type { OppFilters, RangeKey } from "../server/api";
import type { PipelineResult } from "../server/agents";

export { ApiError } from "../server/api";

export class NetworkError extends Error {
  constructor() {
    super("We couldn't reach the revenue API. Your connection may be down — nothing was changed on our side.");
    this.name = "NetworkError";
  }
}

async function through<T>(fn: () => Promise<T>): Promise<T> {
  if (api.peekSettings().simulateNetworkFailure) {
    await delay(420);
    throw new NetworkError();
  }
  try {
    return await fn();
  } catch (e) {
    /* Known contract errors pass through untouched. Anything else is an
       internal service bug — surface it honestly instead of masquerading
       as a network outage, and keep the original for debugging. */
    if (e instanceof api.ApiError || e instanceof NetworkError) throw e;
    console.error("[revpilot] internal service error:", e);
    throw new api.ApiError(
      500,
      "INTERNAL",
      "The revenue service hit an unexpected problem. No data was changed — please try again.",
    );
  }
}

export const client = {
  /* auth */
  login: (email: string, password: string) => api.login(email, password),
  me: () => api.me(),
  logout: () => api.logout(),
  completeOnboarding: (info: { name: string; industry: string; monthlyVolume: string; currency: string }) =>
    through(() => api.completeOnboarding(info)),

  /* data */
  dashboard: (range: RangeKey) => through(() => api.getDashboard(range)),
  opportunities: (f: OppFilters) => through(() => api.listOpportunities(f)),
  opportunity: (id: string) => through(() => api.getOpportunity(id)),
  agents: () => through(() => api.listAgents()),
  audit: (f: { page?: number; pageSize?: number; eventType?: string; actorType?: string; opportunityId?: string }) =>
    through(() => api.listAudit(f)),
  insights: () => through(() => api.getInsights()),

  /* decisions */
  approve: (id: string, comment?: string) => through(() => api.approveOpportunity(id, comment)),
  reject: (id: string, comment?: string) => through(() => api.rejectOpportunity(id, comment)),
  modify: (id: string, patch: { discountPercent: number; comment?: string }) =>
    through(() => api.modifyOpportunity(id, patch)),
  execute: (id: string) => through(() => api.executeOpportunity(id)),
  runAgents: (mode: "auto" | "violation" | "success", onStage?: (u: StageUpdate) => void) =>
    through(() => api.runAgents(mode, onStage)),

  /* demo controls (never network-guarded) */
  updateSettings: (patch: Partial<DemoSettings>) => api.updateSettings(patch),
  resetWorkspace: () => api.resetWorkspace(),
};

export type { OppFilters, RangeKey, PipelineResult };
export type {
  AgentBoard,
  AuditPage,
  DashboardData,
  ExecutionResult,
  InsightsData,
  Opportunity,
  OpportunityDetailData,
  OpportunitySummary,
  SessionUser,
};
