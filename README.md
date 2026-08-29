# RevPilot AI — Mission Control for Merchant Revenue

RevPilot AI is an **agentic AI revenue operating system for merchants**. Six specialized AI agents analyze merchant
transaction data, identify revenue opportunities, explain their reasoning, validate every action against safety
guardrails, wait for explicit human approval, execute approved actions through **Razorpay Test Mode**, and seal an
immutable audit trail.

```
CONNECT DATA → AI ANALYZES BUSINESS → FINDS OPPORTUNITY → EXPLAINS WHY → CREATES STRATEGY
→ GUARDRAILS VALIDATE → HUMAN APPROVES / MODIFIES / REJECTS → SAFE EXECUTION → MEASURED → AUDITED
```

---

## Demo credentials

| | |
|---|---|
| **Email** | `demo@revpilot.ai` |
| **Password** | `DemoPassword123!` |
| **Merchant** | Nova Electronics (Consumer Electronics, Bangalore) |

Or click **Continue with Demo Workspace** on the login screen.

## Running locally

```bash
npm install
npm run dev        # local development
npm run build      # production build → dist/
```

The demo workspace seeds itself on first load (deterministic, `DEMO_DATA_SEED=42`) and persists to browser storage —
approvals, executions, modifications and audit events survive refreshes. **Demo Controls** (sidebar footer, or `⌘⇧D`)
can reset the workspace at any time.

## The demo flow (2 minutes)

1. Sign in with the demo workspace → onboarding connects the seeded Nova Electronics data (12,458 transactions,
   1,000 customers, 50 products).
2. **Command Center** shows ₹ of potential revenue identified, live agent activity, and the revenue chart
   (actual / AI-assisted / predicted) with 7D·30D·90D ranges.
3. Open **Opportunities** → "High-intent laptop buyers are missing accessories" (₹1,25,000 · 86% confidence).
4. Review the **AI decision journey**: signal → pattern → opportunity → impact → proposed action, plus structured
   "why" reasoning and evidence.
5. Review the **Guardrail checks** (discount ≤ 10% policy, budget cap, duplicate prevention, human-approval rule).
6. **Approve action** → watch the 4-step execution flow (approval recorded → executing → Razorpay Test Mode order →
   completed) with the returned `order_revpilot_…` reference.
7. Open the **Audit Trail** — every step above is recorded with actor, timestamp and outcome.

## The six agents

| Agent | Job |
|---|---|
| **Data Analyst** | Scans transactions & customers for behavioral patterns |
| **Opportunity Agent** | Turns patterns into sized revenue opportunities |
| **Strategy Agent** | Drafts a bounded, explainable action (offer, discount, audience) |
| **Guardrail Agent** | Validates the action against merchant safety policies |
| **Action Agent** | Executes *approved* actions via the payment provider — never autonomously |
| **Audit Agent** | Writes an immutable event for every decision and action |

Run them live from the **AI Agent Workspace** ("Run full workflow") or the top-bar "Run analysis" button.

## Guardrail system

Policies are configurable per merchant and enforced on *every* action and modification:

| Policy | Default | Effect |
|---|---|---|
| `MAX_DISCOUNT_PERCENT` | 10% | Deeper discounts → action **BLOCKED** with explanation |
| `MAX_CAMPAIGN_BUDGET` | ₹50,000 | Projected discount liability ceiling |
| `REQUIRE_HUMAN_APPROVAL` | true | No money action executes without a recorded human approval |
| `BLOCK_DUPLICATE_ACTIONS` | true | An executed opportunity can never produce a second payment order |

Try it: open any queued opportunity → **Modify** → push the discount to 25% → the Guardrail Agent blocks it and
explains exactly which policy was violated and what to change.

## Razorpay integration

The payment layer sits behind a `PaymentService` interface with two implementations:

- **`MockRazorpayService`** (default, `PAYMENT_PROVIDER_MODE=mock`) — returns realistic Test Mode order/payment IDs.
- **`RealRazorpayService`** (`PAYMENT_PROVIDER_MODE=razorpay_test`) — production path using `RAZORPAY_KEY_ID` /
  `RAZORPAY_KEY_SECRET` **server-side only**. Without keys it reports provider-unavailable, which exercises the
  safe-failure UX.

**Safe failure contract:** if the provider doesn't respond, the action is paused, no duplicate order is created, the
failure is audited, and retry requires *explicit re-approval*. Financial actions are never auto-retried.

## Failure-testing bench (Demo Controls, `⌘⇧D`)

| Simulation | What it demonstrates |
|---|---|
| Provider timeout (one-shot) | "ACTION PAUSED SAFELY" failure state + audited failure + retry-after-review |
| Network failure | Every screen's error + retry state |
| Guardrail violation run | Next agent run discovers an 18%-discount campaign the Guardrail Agent blocks |
| Duplicate action | Re-executing an executed opportunity → blocked by policy, audited |

## Architecture

```
React UI → TanStack Query → services/apiClient → server/api (service layer)
       → server/agents (orchestrator) → server/db (persistence) → seeded demo data
       → server/razorpay (PaymentService: mock | razorpay_test)
```

The service layer mirrors the FastAPI route surface 1:1 (`GET /api/dashboard`, `GET /api/opportunities`,
`POST /api/opportunities/{id}/approve|reject|modify|execute`, `POST /api/agents/run`, `GET /api/audit`,
`GET /api/insights/revenue`, …). Swapping the mock transport for real HTTP against a FastAPI + PostgreSQL backend is
a transport-only change — see `docs/architecture.md`.

## Project structure

```
src/
  components/      ui primitives, charts, layout (sidebar, command palette, demo panel)
  pages/           Command Center · Opportunities · Decision Detail · Agents · Approvals · Insights · Audit
  hooks/           TanStack Query hooks & mutations
  services/        apiClient (network guard, error normalization)
  server/          mock API service layer: api · agents · razorpay · db · seed
  store/           Zustand UI state (session, toasts, palette)
  lib/             domain types, formatters, deterministic PRNG
```

## Security model (as implemented for the demo, and as designed for production)

- Hashed credentials, JWT-style session tokens, protected routes & API endpoints
- Every query is scoped to the signed-in merchant
- Secrets (`RAZORPAY_KEY_SECRET`) never reach the browser
- Human approval is a hard precondition for any money movement

## Future improvements

- Live Razorpay merchant data ingestion (webhooks + reconciliation)
- PostgreSQL + Alembic persistence behind the same service layer (models are already mirrored in `src/lib/types.ts`)
- Cohort-level A/B measurement of executed campaigns (predicted vs. realized revenue)
- Policy editor UI for guardrails, multi-merchant workspaces, SSO
