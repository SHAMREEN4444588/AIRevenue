# RevPilot AI — Architecture & API Reference

## Design principle

The UI never touches data directly. Every read and write flows through the same service-layer contract a production
FastAPI backend would expose:

```
Frontend (React)
  ↓ TanStack Query (cache, invalidation, retries)
services/apiClient.ts            ← error normalization + demo network guard
  ↓
server/api.ts                    ← service layer (auth, validation, orchestration)
  ↓                      ↓
server/agents.ts         server/razorpay.ts
(agent orchestrator)     (PaymentService: Mock | Real Razorpay Test Mode)
  ↓
server/db.ts → seeded demo data (DEMO_DATA_SEED=42, persisted)
```

In production this boundary becomes HTTP: `apiClient` swaps to `fetch("/api/…")` with a bearer token; the FastAPI
app implements the identical route surface against PostgreSQL via SQLAlchemy + Alembic. No component changes.

## Data model (mirrored 1:1 in `src/lib/types.ts`)

```
Merchant 1─* User · Customer · Product · Transaction · GuardrailPolicy · AuditEvent
Opportunity 1─1 Recommendation
Opportunity 1─* Approval · AgentExecution · GuardrailCheck · ActionExecution · AuditEvent
```

Entities: Merchant, User (+role), Customer (+segment, LTV), Product, Transaction (+payment status), Opportunity
(+reasoning steps, evidence, confidence), Recommendation (+discount, risk), Approval, AgentExecution,
GuardrailPolicy, GuardrailCheck, ActionExecution (+provider reference), AuditEvent (immutable, actor-typed).

## API reference

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Liveness |
| POST | `/api/auth/login` · `/logout` · GET `/me` | JWT auth (hashed passwords) |
| GET | `/api/dashboard?range=7D|30D|90D` | Hero metrics, trend series (actual/AI/predicted), live activity |
| GET | `/api/opportunities?status&impact&page&pageSize` | Paginated, filterable opportunity list |
| GET | `/api/opportunities/{id}` | Full decision bundle: reasoning, recommendation, guardrail checks, approvals, agent executions, action executions, audit events |
| POST | `/api/opportunities/{id}/approve` | Records human approval (READY_FOR_REVIEW or FAILED→retry only) |
| POST | `/api/opportunities/{id}/reject` | Records rejection with optional reason |
| POST | `/api/opportunities/{id}/modify` | Re-runs the Guardrail Agent on the modified proposal; blocks or re-queues |
| POST | `/api/opportunities/{id}/execute` | Requires APPROVED; duplicate-checked; creates Razorpay order; EXECUTED or safe FAILED |
| GET | `/api/agents` | Agent board: last run, status, averages |
| POST | `/api/agents/run` | Executes the full 6-agent workflow (staged progress events) |
| GET | `/api/audit?eventType&actorType&page` | Paginated immutable audit trail |
| GET | `/api/insights/revenue` | Weekly revenue, segments, top products, AI-assisted share, pipeline |

Error contract: `{ status, code, message }` with human-readable messages — the UI never renders raw technical errors.
Notable codes: `409 GUARDRAIL_BLOCKED`, `409 DUPLICATE_ACTION`, `409 INVALID_STATE`, `502 PROVIDER_FAILURE`,
`401 UNAUTHENTICATED`.

## Agent orchestrator

`runAgentPipeline` executes DATA_ANALYST → OPPORTUNITY → STRATEGY → GUARDRAIL → ACTION → AUDIT. Each stage:
creates an `AgentExecution` (RUNNING → terminal), emits a stage event (consumed by the UI for live animation),
writes immutable `AuditEvent`s and activity-feed items, and persists — so state survives mid-run refreshes.

The Guardrail stage evaluates the proposal against every active `GuardrailPolicy`. A violation flips the opportunity
to `BLOCKED`, records `GUARDRAIL_BLOCKED` with the exact policy, requested vs. allowed values, and the remediation
("lower the discount or split the campaign"). Modifications always re-enter this stage.

## Payment safety contract

1. Execution requires a recorded human approval (`APPROVED` state).
2. `BLOCK_DUPLICATE_ACTIONS` is checked against prior succeeded `ActionExecution`s.
3. Provider call happens inside a single guarded section: success → order stored + `ACTION_EXECUTED`;
   failure → `ACTION_FAILED`, opportunity `FAILED`, **no retry without a new human approval**.
4. Provider secrets are server-side environment variables only (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
   `PAYMENT_PROVIDER_MODE=mock|razorpay_test`).
