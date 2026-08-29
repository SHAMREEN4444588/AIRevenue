/* ── Demo workspace seed ─────────────────────────────────────────────────
   Deterministic (DEMO_DATA_SEED = 42): every reset produces the identical
   Nova Electronics workspace. This is the data a production deployment
   would ingest from the merchant's Razorpay account + store in PostgreSQL. */

import type {
  ActivityItem,
  AgentExecution,
  AgentName,
  AgentStatus,
  Approval,
  AuditEvent,
  AuditEventType,
  ActorType,
  Customer,
  CustomerSegment,
  DB,
  GuardrailCheck,
  GuardrailPolicy,
  GuardrailStatus,
  ImpactLevel,
  Merchant,
  Opportunity,
  OpportunityStatus,
  OpportunityType,
  Product,
  Recommendation,
  RiskLevel,
  Tx,
  User,
} from "../lib/types";
import { mulberry32 } from "../lib/utils";

export const DEMO_DATA_SEED = 42;
export const DEMO_EMAIL = "demo@revpilot.ai";
export const DEMO_PASSWORD = "DemoPassword123!";

const NOW = Date.now();
const H = 3600_000;
const D = 24 * H;

/* ── catalog ───────────────────────────────────────────────────────────── */

const PRODUCTS: [string, string, number][] = [
  ["NovaBook Pro 14", "Laptops", 84990],
  ["NovaBook Pro 16", "Laptops", 104990],
  ["NovaBook Air 13", "Laptops", 62990],
  ["NovaBook Air 15", "Laptops", 72490],
  ["NovaBook Lite 14", "Laptops", 44990],
  ["NovaPhone X", "Smartphones", 54999],
  ["NovaPhone X Lite", "Smartphones", 39999],
  ["NovaPhone Pro Max", "Smartphones", 79999],
  ["NovaPhone SE", "Smartphones", 24999],
  ["NovaPhone Fold", "Smartphones", 99999],
  ["Wireless Headphones Pro", "Audio", 12999],
  ["Noise Cancelling Headphones Elite", "Audio", 19999],
  ["NovaBuds Air", "Audio", 5999],
  ["NovaBuds Pro ANC", "Audio", 9499],
  ["Gaming Headset Raptor", "Audio", 7999],
  ["Party Speaker Boom", "Audio", 8499],
  ["Studio Monitor Mini", "Audio", 14999],
  ["Smartwatch Active", "Wearables", 11999],
  ["Smartwatch Classic", "Wearables", 16499],
  ["FitBand Pulse", "Wearables", 3999],
  ["Smartwatch Ultra LTE", "Wearables", 24999],
  ["Wireless Mouse X1", "Peripherals", 1499],
  ["Ergo Vertical Mouse", "Peripherals", 2299],
  ["Mechanical Keyboard Pro", "Peripherals", 6999],
  ["Compact Keyboard K65", "Peripherals", 4499],
  ["Gaming Mouse Viper", "Peripherals", 3499],
  ["4K Webcam ClearView", "Peripherals", 5499],
  ["Precision Trackpad", "Peripherals", 4999],
  ["Laptop Sleeve Premium 14", "Accessories", 1299],
  ["Laptop Sleeve Premium 16", "Accessories", 1499],
  ["USB-C Hub 8-in-1", "Accessories", 3299],
  ["Laptop Stand Aero", "Accessories", 2199],
  ["Privacy Screen Guard", "Accessories", 899],
  ["Screen Cleaning Kit", "Accessories", 499],
  ["Cable Organizer Set", "Accessories", 399],
  ["Backpack Voyager 22L", "Accessories", 3999],
  ["USB-C Fast Charger 65W", "Power", 1799],
  ["GaN Charger 100W", "Power", 2999],
  ["Power Bank 20K mAh", "Power", 2499],
  ["Wireless Charging Pad", "Power", 1299],
  ["Car Charger Duo", "Power", 999],
  ["Charging Dock Station", "Power", 4299],
  ["Portable SSD 1TB", "Storage", 8999],
  ["Portable SSD 2TB", "Storage", 14499],
  ["microSD Card 256GB", "Storage", 1599],
  ["HDMI 2.1 Cable 2m", "Storage", 699],
  ["Monitor Light Bar", "Storage", 2799],
  ["Desk Mat XL", "Storage", 999],
  ["White Noise Focus Machine", "Storage", 3499],
  ["NovaCare Extended Warranty", "Services", 4999],
];

const FIRST = [
  "Aarav", "Ananya", "Advait", "Diya", "Ishaan", "Kavya", "Rohan", "Sneha", "Arjun", "Priya",
  "Vikram", "Neha", "Aditya", "Pooja", "Rahul", "Sanya", "Kabir", "Meera", "Nikhil", "Tara",
  "Varun", "Zoya", "Dev", "Aisha", "Karan", "Lakshmi", "Manav", "Nitya", "Om", "Riya",
  "Sahil", "Tanvi",
];
const LAST = [
  "Sharma", "Verma", "Iyer", "Nair", "Reddy", "Patel", "Singh", "Gupta", "Mehta", "Joshi",
  "Kulkarni", "Das", "Bose", "Chopra", "Malhotra", "Rao", "Krishnan", "Menon", "Banerjee", "Chatterjee",
  "Agarwal", "Pillai", "Saxena", "Kapoor", "Bhat", "Deshpande", "Trivedi", "Mishra", "Shetty", "Ghosh",
  "Bajaj", "Kaur",
];
const DOMAINS = ["gmail.com", "yahoo.in", "outlook.com", "proton.me", "icloud.com"];

const SEGMENTS: [CustomerSegment, number][] = [
  ["FREQUENT_BUYER", 0.18],
  ["HIGH_VALUE", 0.12],
  ["NEW_CUSTOMER", 0.22],
  ["PRICE_SENSITIVE", 0.18],
  ["AT_RISK", 0.14],
  ["INACTIVE", 0.16],
];

/* ── helpers ───────────────────────────────────────────────────────────── */

function hashPw(pw: string): string {
  return "pbkdf2$" + btoa(unescape(encodeURIComponent(pw))).split("").reverse().join("");
}

export function verifyPw(pw: string, hash: string): boolean {
  return hashPw(pw) === hash;
}

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}_${seq.toString(16).padStart(5, "0")}`;
}

/* ── opportunity blueprint helper ──────────────────────────────────────── */

interface OppSeed {
  id: string;
  title: string;
  description: string;
  type: OpportunityType;
  impact: ImpactLevel;
  status: OpportunityStatus;
  confidence: number;
  revenue: number;
  customers: number;
  hoursAgo: number;
  reasoning: [string, string][];
  evidence: string[];
  why: string[];
  rec: { action: string; offer: string; segment: string; discount: number; risk: RiskLevel; explanation: string };
  guardrails: [string, GuardrailStatus, string, string][];
}

export function seedWorkspace(): DB {
  seq = 0;
  const rand = mulberry32(DEMO_DATA_SEED);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

  /* merchant + user */
  const merchant: Merchant = {
    id: "mer_nova_01",
    name: "Nova Electronics",
    industry: "Consumer Electronics",
    website: "novaelectronics.in",
    currency: "INR",
    timezone: "Asia/Kolkata",
    monthlyVolume: "₹40L – ₹60L",
    onboarded: false,
    createdAt: NOW - 92 * D,
  };
  const demoUser: User & { passwordHash: string } = {
    id: "usr_demo_01",
    name: "Alex Morgan",
    email: DEMO_EMAIL,
    role: "MERCHANT_ADMIN",
    merchantId: merchant.id,
    avatarHue: 262,
    createdAt: NOW - 92 * D,
    passwordHash: hashPw(DEMO_PASSWORD),
  };

  /* products */
  const products: Product[] = PRODUCTS.map(([name, category, price]) => ({
    id: nextId("prd"),
    merchantId: merchant.id,
    name,
    category,
    price,
    inventory: 40 + Math.floor(rand() * 460),
  }));
  const byCat = (c: string) => products.filter((p) => p.category === c);
  const laptops = byCat("Laptops");
  const phones = byCat("Smartphones");
  const accessoryPool = [...byCat("Peripherals"), ...byCat("Accessories"), ...byCat("Power")];

  /* customers (ordered by activity so the power-law picker favours them) */
  const customers: Customer[] = [];
  for (let i = 0; i < 1000; i++) {
    let segment: CustomerSegment = "NEW_CUSTOMER";
    let roll = rand();
    for (const [s, w] of SEGMENTS) {
      if (roll < w) {
        segment = s;
        break;
      }
      roll -= w;
    }
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    const email = `${name.toLowerCase().replace(/[^a-z]+/g, ".")}${Math.floor(rand() * 90) + 10}@${pick(DOMAINS)}`;
    customers.push({
      id: nextId("cus"),
      merchantId: merchant.id,
      name,
      email,
      segment,
      totalOrders: 0,
      totalSpend: 0,
      lastPurchaseAt: null,
    });
  }
  const activityOrder: Record<CustomerSegment, number> = {
    FREQUENT_BUYER: 0, HIGH_VALUE: 1, NEW_CUSTOMER: 2, PRICE_SENSITIVE: 3, AT_RISK: 4, INACTIVE: 5,
  };
  customers.sort((a, b) => activityOrder[a.segment] - activityOrder[b.segment]);

  /* transactions — 12,458 rows across 90 days with realistic basket affinity */
  const transactions: Tx[] = [];
  const TARGET_TX = 12458;
  for (let day = 89; day >= 0 && transactions.length < TARGET_TX; day--) {
    const t0 = NOW - day * D;
    const dow = new Date(t0).getDay();
    const weekend = dow === 0 || dow === 6 ? 1.35 : 1;
    const recency = 0.55 + ((89 - day) / 89) * 1.45;
    const orders = Math.round(66 * recency * weekend * (0.85 + rand() * 0.3));
    for (let o = 0; o < orders && transactions.length < TARGET_TX; o++) {
      const ci = Math.floor(Math.pow(rand(), 1.7) * customers.length);
      const customer = customers[ci];
      const orderId = nextId("ord");
      const createdAt = t0 - Math.floor(rand() * 22 * H);
      const basket: Product[] = [];
      const lead = rand();
      if (lead < 0.18) {
        basket.push(pick(laptops));
        if (rand() < 0.45) {
          basket.push(pick(accessoryPool));
          if (rand() < 0.4) basket.push(pick(accessoryPool));
        }
      } else if (lead < 0.34) {
        basket.push(pick(phones));
        if (rand() < 0.35) basket.push(pick([...byCat("Power"), ...byCat("Audio")]));
      } else {
        basket.push(pick(products));
        if (rand() < 0.35) basket.push(pick(accessoryPool));
      }
      const sr = rand();
      const status = sr < 0.86 ? "PAID" : sr < 0.91 ? "PENDING" : sr < 0.97 ? "FAILED" : "REFUNDED";
      for (const p of basket) {
        if (transactions.length >= TARGET_TX) break;
        transactions.push({
          id: nextId("txn"),
          merchantId: merchant.id,
          customerId: customer.id,
          productId: p.id,
          orderId,
          amount: p.price,
          currency: "INR",
          status,
          provider: "Razorpay",
          createdAt,
        });
        if (status === "PAID") {
          customer.totalOrders += 1;
          customer.totalSpend += p.price;
          customer.lastPurchaseAt = Math.max(customer.lastPurchaseAt ?? 0, createdAt);
        }
      }
    }
  }

  /* guardrail policies */
  const guardrailPolicies: GuardrailPolicy[] = [
    { id: "pol_discount", merchantId: merchant.id, policyName: "MAX_DISCOUNT_PERCENT", policyType: "LIMIT", policyValue: 10, unit: "%", isActive: true, description: "No campaign may offer a discount deeper than this." },
    { id: "pol_budget", merchantId: merchant.id, policyName: "MAX_CAMPAIGN_BUDGET", policyType: "LIMIT", policyValue: 50000, unit: "INR", isActive: true, description: "Maximum projected discount liability per campaign." },
    { id: "pol_approval", merchantId: merchant.id, policyName: "REQUIRE_HUMAN_APPROVAL", policyType: "RULE", policyValue: true, unit: "", isActive: true, description: "Every revenue action needs explicit merchant approval." },
    { id: "pol_duplicate", merchantId: merchant.id, policyName: "BLOCK_DUPLICATE_ACTIONS", policyType: "RULE", policyValue: true, unit: "", isActive: true, description: "The same opportunity can never be executed twice." },
  ];

  /* opportunities */
  const oppSeeds: OppSeed[] = [
    {
      id: "opp_crosssell_01",
      title: "High-intent laptop buyers are missing accessories",
      description: "347 customers who purchased a NovaBook laptop in the last 60 days have not purchased a single accessory.",
      type: "CROSS_SELL", impact: "HIGH", status: "READY_FOR_REVIEW", confidence: 86, revenue: 125000, customers: 347, hoursAgo: 3.1,
      reasoning: [
        ["SIGNAL", "347 laptop customers have not purchased any accessory within 30 days of their NovaBook purchase."],
        ["PATTERN DETECTED", "42% of similar customers purchased a wireless mouse or sleeve within 14 days when prompted with a bundle."],
        ["OPPORTUNITY", "Recommend a Laptop Sleeve Premium + Wireless Mouse X1 bundle to the 347 unmatched buyers."],
        ["PROJECTED IMPACT", "₹1,25,000 estimated incremental revenue at a 29% attach rate, net of discount liability."],
        ["PROPOSED ACTION", "Create a personalized 5% bundle offer, delivered by email + WhatsApp, valid for 7 days."],
      ],
      evidence: [
        "12,458 transactions analyzed across the trailing 90 days",
        "Laptop → accessory attach rate is 42% store-wide, 0% for this cohort",
        "Average accessory basket for laptop buyers: ₹3,606",
        "Similar campaigns converted at 24–31% in this merchant's history",
      ],
      why: [
        "The cohort already demonstrated high intent with a ₹45K+ purchase — accessory attach is the lowest-friction next sale.",
        "A 5% bundle discount costs ₹6,250 in liability but unlocks ₹1.25L of revenue that is currently leaking to competitors.",
        "The offer is bounded: one per customer, 7-day window, no stacking with other campaigns.",
      ],
      rec: {
        action: "Create personalized bundle offer",
        offer: "Laptop Sleeve Premium + Wireless Mouse X1",
        segment: "347 laptop buyers · no accessory purchase in 30d",
        discount: 5, risk: "LOW",
        explanation: "Bundle priced at ₹2,668 after 5% discount. Liability capped at ₹6,250 even at 100% redemption.",
      },
      guardrails: [
        ["pol_discount", "PASSED", "5% ≤ 10% max", "Requested discount is within the merchant's maximum discount policy."],
        ["pol_budget", "PASSED", "₹6,250 ≤ ₹50,000 cap", "Projected discount liability is 87% below the campaign budget ceiling."],
        ["pol_duplicate", "PASSED", "No active campaign overlap", "No live campaign targets laptop buyers without accessories."],
        ["pol_approval", "PASSED", "Routed to approval queue", "Action is held until a human approves it. The AI cannot execute alone."],
      ],
    },
    {
      id: "opp_cartrecovery_02",
      title: "Recover high-value abandoned carts",
      description: "128 customers left carts worth ₹4,500+ in the last 14 days. Most contain audio and wearable products.",
      type: "CART_RECOVERY", impact: "HIGH", status: "READY_FOR_REVIEW", confidence: 79, revenue: 82500, customers: 128, hoursAgo: 2.2,
      reasoning: [
        ["SIGNAL", "128 carts above ₹4,500 were abandoned at payment or address step in the last 14 days."],
        ["PATTERN DETECTED", "61% of abandoned carts convert when the buyer is reminded within 48 hours with a small incentive."],
        ["OPPORTUNITY", "Send a personalized recovery reminder with a limited-time 5% nudge on the exact reserved items."],
        ["PROJECTED IMPACT", "₹82,500 recoverable revenue from 41 expected conversions at average cart value ₹2,012 net."],
        ["PROPOSED ACTION", "Trigger automated recovery messages at the 4h and 24h marks, capped at 2 touches per customer."],
      ],
      evidence: [
        "Abandoned cart value in window: ₹6,08,400",
        "Payment-step drop-offs are 2.3× more recoverable than browse abandonments",
        "Audio + wearable carts convert 18% better than store average",
        "2-touch cadence has the best recovery-to-annoyance ratio in cohort tests",
      ],
      why: [
        "These buyers reached payment — intent is proven, not inferred.",
        "The 4h/24h cadence recovers buyers before they purchase elsewhere, without spamming.",
        "Incentive is capped at 5% and only applies to the reserved items, protecting margin.",
      ],
      rec: {
        action: "Send personalized cart recovery sequence",
        offer: "48-hour 5% nudge on reserved cart items",
        segment: "128 customers · cart ≥ ₹4,500 · last 14d",
        discount: 5, risk: "LOW",
        explanation: "Two-touch sequence (4h + 24h). Discount liability capped at ₹4,125 at full redemption.",
      },
      guardrails: [
        ["pol_discount", "PASSED", "5% ≤ 10% max", "Requested discount is within the merchant's maximum discount policy."],
        ["pol_budget", "PASSED", "₹4,125 ≤ ₹50,000 cap", "Projected discount liability is well below the campaign budget ceiling."],
        ["pol_duplicate", "PASSED", "No active recovery flow", "No cart-recovery campaign is currently live for this merchant."],
        ["pol_approval", "PASSED", "Routed to approval queue", "Action is held until a human approves it."],
      ],
    },
    {
      id: "opp_retention_03",
      title: "Prevent high-value customer churn",
      description: "74 high-value customers show a 60+ day purchase gap — a pattern that preceded churn for 68% of similar profiles.",
      type: "CUSTOMER_RETENTION", impact: "HIGH", status: "ANALYZING", confidence: 91, revenue: 240000, customers: 74, hoursAgo: 0.7,
      reasoning: [
        ["SIGNAL", "74 high-value customers (lifetime spend > ₹80K) have crossed a 60-day purchase gap."],
        ["PATTERN DETECTED", "68% of profiles with this gap never returned after day 90 — the intervention window is now."],
        ["OPPORTUNITY", "Launch a personalized retention campaign with early access to the NovaBook Pro refresh."],
        ["PROJECTED IMPACT", "₹2,40,000 of lifetime revenue at risk; expected save rate 34% → ₹81,600 recovered in 30 days."],
        ["PROPOSED ACTION", "Strategy Agent is finalizing offer shape and budget envelope. Analysis in progress."],
      ],
      evidence: [
        "Cohort lifetime value: ₹1.14L average per customer",
        "68% of 90-day gap profiles historically never repurchased",
        "Early-access campaigns retained 34% of at-risk premium buyers",
        "74 customers × ₹1.14L LTV = ₹84.4L lifetime value in play",
      ],
      why: [
        "Acquiring a replacement premium customer costs ~4.2× more than retaining one.",
        "The gap pattern is a leading indicator — acting in the 60–90 day window doubles save rates.",
        "Retention offers for this tier convert best when they grant status, not just discounts.",
      ],
      rec: {
        action: "Create personalized retention campaign",
        offer: "Early access + loyalty credit for premium tier",
        segment: "74 high-value customers · 60d+ gap",
        discount: 8, risk: "MEDIUM",
        explanation: "Strategy under final review. Projected liability ₹12,800 against ₹2.4L of revenue at risk.",
      },
      guardrails: [],
    },
    {
      id: "opp_product_04",
      title: "Boost underperforming premium headphone sales",
      description: "Noise Cancelling Headphones Elite converts 3.1× below category average despite strong review scores.",
      type: "PRODUCT_GROWTH", impact: "MEDIUM", status: "APPROVED", confidence: 74, revenue: 95000, customers: 0, hoursAgo: 5.4,
      reasoning: [
        ["SIGNAL", "Headphones Elite has 4.7★ reviews but converts at 0.9% vs 2.8% category average on product pages."],
        ["PATTERN DETECTED", "Buyers who watch the comparison video convert 3.4× better; the video is buried below the fold."],
        ["OPPORTUNITY", "Re-position the product with a bundle (Elite + Laptop Stand Aero) and surface the comparison content."],
        ["PROJECTED IMPACT", "₹95,000 incremental revenue over 30 days at a conservative 1.6% conversion lift."],
        ["PROPOSED ACTION", "Approved — execute the merchandising change and 7% bundle offer on product and cart pages."],
      ],
      evidence: [
        "Product page conversion 0.9% vs 2.8% audio category average",
        "Comparison-video viewers convert 3.4× better",
        "Inventory position: 412 units — 96 days of cover at current velocity",
        "Bundle margin remains 22% after the 7% offer",
      ],
      why: [
        "The product is under-marketed, not under-loved — reviews are strong, discovery is weak.",
        "Bundling with a stand raises AOV while the content change fixes the conversion root cause.",
        "High inventory cover makes this a low-risk velocity play.",
      ],
      rec: {
        action: "Run bundle + merchandising campaign",
        offer: "Headphones Elite + Laptop Stand Aero bundle",
        segment: "Product-page and cart-page visitors · 30d",
        discount: 7, risk: "MEDIUM",
        explanation: "Bundle at ₹20,718 after 7% offer. Merchandising change requires no discount liability.",
      },
      guardrails: [
        ["pol_discount", "PASSED", "7% ≤ 10% max", "Requested discount is within the merchant's maximum discount policy."],
        ["pol_budget", "PASSED", "₹9,310 ≤ ₹50,000 cap", "Projected discount liability is within the campaign budget ceiling."],
        ["pol_duplicate", "PASSED", "No overlapping campaign", "No live campaign features the Headphones Elite."],
        ["pol_approval", "PASSED", "Approved by Alex Morgan", "Human approval recorded. Ready for safe execution."],
      ],
    },
    {
      id: "opp_upsell_05",
      title: "Upgrade frequent buyers to premium product bundles",
      description: "188 frequent buyers on NovaBook Lite/Air are strong candidates for the NovaBook Pro upgrade path.",
      type: "UPSELL", impact: "HIGH", status: "EXECUTED", confidence: 82, revenue: 180000, customers: 188, hoursAgo: 26,
      reasoning: [
        ["SIGNAL", "188 frequent buyers purchased NovaBook Lite or Air 10–14 months ago — the typical upgrade window."],
        ["PATTERN DETECTED", "21% of such profiles upgrade within 60 days when offered a trade-in credit path."],
        ["OPPORTUNITY", "Present a NovaBook Pro upgrade offer with trade-in valuation on their exact previous model."],
        ["PROJECTED IMPACT", "₹1,80,000 incremental revenue from 12 expected upgrades at ₹15,000 net uplift each."],
        ["PROPOSED ACTION", "Executed — personalized upgrade offers created via Razorpay Test Mode payment links."],
      ],
      evidence: [
        "188 customers inside the 10–14 month upgrade window",
        "Historical upgrade rate with trade-in credit: 21%",
        "Average net uplift per Lite/Air → Pro upgrade: ₹15,000",
        "NPS of this cohort: 71 — receptive to premium offers",
      ],
      why: [
        "Timing aligns with hardware refresh cycles — demand exists, it just needs a trigger.",
        "Trade-in credit lowers the perceived jump to the Pro tier without a deep discount.",
        "Cohort NPS of 71 means the offer lands as service, not noise.",
      ],
      rec: {
        action: "Create premium upgrade offers",
        offer: "NovaBook Pro upgrade with trade-in credit",
        segment: "188 frequent buyers · Lite/Air owners · upgrade window",
        discount: 6, risk: "LOW",
        explanation: "Trade-in credit up to ₹18,000 + 6% loyalty adjustment. Executed successfully.",
      },
      guardrails: [
        ["pol_discount", "PASSED", "6% ≤ 10% max", "Requested discount was within the merchant's maximum discount policy."],
        ["pol_budget", "PASSED", "₹14,400 ≤ ₹50,000 cap", "Projected liability was within the campaign budget ceiling."],
        ["pol_duplicate", "PASSED", "No overlapping campaign", "No live upsell campaign targeted this cohort."],
        ["pol_approval", "PASSED", "Approved by Alex Morgan", "Human approval recorded before execution."],
      ],
    },
  ];

  const opportunities: Opportunity[] = [];
  const recommendations: Recommendation[] = [];
  const guardrailChecks: GuardrailCheck[] = [];
  const approvals: Approval[] = [];
  const agentExecutions: AgentExecution[] = [];
  const actionExecutions: DB["actionExecutions"] = [];
  const auditEvents: AuditEvent[] = [];

  const audit = (
    hoursAgo: number,
    eventType: AuditEventType,
    description: string,
    actorType: ActorType,
    actorId: string,
    status: AuditEvent["status"],
    opportunityId: string | null,
  ) => {
    auditEvents.push({
      id: nextId("evt"), merchantId: merchant.id, opportunityId, actorType, actorId,
      eventType, description, status, createdAt: NOW - hoursAgo * H,
    });
  };

  const exec = (oppId: string | null, agent: AgentName, status: AgentStatus, hoursAgo: number, ms: number, input: string, output: string) => {
    agentExecutions.push({
      id: nextId("agx"), opportunityId: oppId, agentName: agent, status,
      inputSummary: input, outputSummary: output, executionTimeMs: ms,
      startedAt: NOW - hoursAgo * H, completedAt: status === "RUNNING" || status === "WAITING" ? null : NOW - hoursAgo * H + ms,
    });
  };

  for (const s of oppSeeds) {
    const created = NOW - s.hoursAgo * H;
    opportunities.push({
      id: s.id, merchantId: merchant.id, title: s.title, description: s.description,
      type: s.type, impactLevel: s.impact, status: s.status, confidence: s.confidence,
      estimatedRevenue: s.revenue, customerCount: s.customers,
      reasoning: s.reasoning.map(([phase, detail]) => ({ phase, detail })),
      evidence: s.evidence, why: s.why, createdAt: created, updatedAt: created,
    });
    recommendations.push({
      id: nextId("rec"), opportunityId: s.id, recommendedAction: s.rec.action, targetSegment: s.rec.segment,
      offerLabel: s.rec.offer, discountPercent: s.rec.discount, estimatedRevenue: s.revenue,
      riskLevel: s.rec.risk, explanation: s.rec.explanation, status: s.status, updatedAt: created,
    });
    for (const [pid, st, result, expl] of s.guardrails) {
      const pol = guardrailPolicies.find((p) => p.id === pid)!;
      guardrailChecks.push({
        id: nextId("gck"), opportunityId: s.id, policyId: pid, policyName: pol.policyName,
        status: st, result, explanation: expl, createdAt: created + 60000,
      });
    }

    /* agent chain depth per status */
    const base = s.hoursAgo;
    const chain: [AgentName, AgentStatus, number, string, string][] = [
      ["DATA_ANALYST", "COMPLETED", base + 0.02, "12,458 transactions · 1,000 customers", "Segment-level purchase patterns extracted"],
      ["OPPORTUNITY", "COMPLETED", base + 0.016, "Pattern set from Data Analyst", `Opportunity sized at ₹${Math.round(s.revenue / 1000)}K potential`],
      ["STRATEGY", "COMPLETED", base + 0.012, "Opportunity + merchant policies", `${s.rec.discount}% offer structure generated`],
      ["GUARDRAIL", s.status === "ANALYZING" ? "IDLE" : "COMPLETED", base + 0.008, "Proposed action + 4 policies", s.status === "ANALYZING" ? "Queued — strategy under review" : "All 4 policy checks passed"],
      ["ACTION", s.status === "EXECUTED" ? "COMPLETED" : s.status === "APPROVED" ? "WAITING" : s.status === "ANALYZING" ? "IDLE" : "WAITING", base + 0.004, "Approved recommendation", s.status === "EXECUTED" ? "Razorpay order created" : "Awaiting human approval"],
      ["AUDIT", "COMPLETED", base, "Full decision context", "Trail written to audit store"],
    ];
    for (const [agent, st, ago, inp, out] of chain) {
      exec(s.id, agent, st, ago, 240 + Math.floor(rand() * 660), inp, out);
    }
  }

  /* approvals + action execution for the advanced opportunities */
  approvals.push(
    { id: nextId("apr"), opportunityId: "opp_product_04", approvedBy: "Alex Morgan", action: "APPROVED", modification: null, comment: "Bundle margin checks out. Proceed.", createdAt: NOW - 4.8 * H },
    { id: nextId("apr"), opportunityId: "opp_upsell_05", approvedBy: "Alex Morgan", action: "APPROVED", modification: null, comment: "Trade-in values look right for this cohort.", createdAt: NOW - 25.9 * H },
  );
  actionExecutions.push({
    id: nextId("act"), opportunityId: "opp_upsell_05", actionType: "CREATE_PAYMENT_LINKS", provider: "Razorpay Test Mode",
    providerReference: "order_revpilot_8a7f4b", paymentReference: "pay_revpilot_92cd31", status: "SUCCEEDED",
    requestSummary: "188 personalized upgrade payment links · ₹15,000 net uplift each",
    responseSummary: "Order created · amount ₹2,820,000 · currency INR · status created",
    errorMessage: null, createdAt: NOW - 25.85 * H,
  });

  /* audit history */
  audit(90 * 24, "MERCHANT_CONNECTED", "Nova Electronics connected via Razorpay Test Mode.", "SYSTEM", "system", "OK", null);
  audit(90 * 24 - 0.1, "DATA_SYNC_COMPLETED", "12,458 transactions · 1,000 customers · 50 products synced.", "SYSTEM", "system", "OK", null);

  audit(26.2, "ANALYSIS_STARTED", "Scheduled revenue scan started across 12,458 transactions.", "AI_AGENT", "DATA_ANALYST", "INFO", "opp_upsell_05");
  audit(26.15, "DATA_SIGNAL_DETECTED", "188 frequent buyers inside the 10–14 month upgrade window.", "AI_AGENT", "DATA_ANALYST", "INFO", "opp_upsell_05");
  audit(26.1, "OPPORTUNITY_CREATED", "Upsell opportunity identified · ₹1,80,000 potential.", "AI_AGENT", "OPPORTUNITY", "INFO", "opp_upsell_05");
  audit(26.05, "RECOMMENDATION_CREATED", "NovaBook Pro upgrade path with trade-in credit recommended.", "AI_AGENT", "STRATEGY", "INFO", "opp_upsell_05");
  audit(26.02, "GUARDRAIL_PASSED", "All 4 policy checks passed. Discount 6% ≤ 10% maximum.", "AI_AGENT", "GUARDRAIL", "OK", "opp_upsell_05");
  audit(26.0, "HUMAN_APPROVAL_REQUIRED", "Merchant approval required before execution.", "AI_AGENT", "GUARDRAIL", "WARN", "opp_upsell_05");
  audit(25.9, "ACTION_APPROVED", "Action approved by Alex Morgan.", "USER", "Alex Morgan", "OK", "opp_upsell_05");
  audit(25.85, "ACTION_EXECUTED", "Razorpay Test Mode order order_revpilot_8a7f4b created.", "AI_AGENT", "ACTION", "OK", "opp_upsell_05");

  audit(5.5, "ANALYSIS_STARTED", "Revenue scan started across 12,458 transactions.", "AI_AGENT", "DATA_ANALYST", "INFO", "opp_product_04");
  audit(5.45, "OPPORTUNITY_CREATED", "Product growth opportunity identified · ₹95,000 potential.", "AI_AGENT", "OPPORTUNITY", "INFO", "opp_product_04");
  audit(5.42, "GUARDRAIL_PASSED", "All 4 policy checks passed. Discount 7% ≤ 10% maximum.", "AI_AGENT", "GUARDRAIL", "OK", "opp_product_04");
  audit(5.4, "HUMAN_APPROVAL_REQUIRED", "Merchant approval required before execution.", "AI_AGENT", "GUARDRAIL", "WARN", "opp_product_04");
  audit(4.8, "ACTION_APPROVED", "Action approved by Alex Morgan.", "USER", "Alex Morgan", "OK", "opp_product_04");

  audit(3.15, "ANALYSIS_STARTED", "Revenue scan started across 12,458 transactions.", "AI_AGENT", "DATA_ANALYST", "INFO", "opp_crosssell_01");
  audit(3.12, "DATA_SIGNAL_DETECTED", "347 laptop customers with zero accessory purchases detected.", "AI_AGENT", "DATA_ANALYST", "INFO", "opp_crosssell_01");
  audit(3.1, "OPPORTUNITY_CREATED", "Cross-sell opportunity identified · ₹1,25,000 potential.", "AI_AGENT", "OPPORTUNITY", "INFO", "opp_crosssell_01");
  audit(3.07, "RECOMMENDATION_CREATED", "5% personalized bundle offer recommended.", "AI_AGENT", "STRATEGY", "INFO", "opp_crosssell_01");
  audit(3.05, "GUARDRAIL_PASSED", "Discount 5% is within the 10% maximum policy limit.", "AI_AGENT", "GUARDRAIL", "OK", "opp_crosssell_01");
  audit(3.04, "HUMAN_APPROVAL_REQUIRED", "Merchant approval required before execution.", "AI_AGENT", "GUARDRAIL", "WARN", "opp_crosssell_01");

  audit(2.25, "ANALYSIS_STARTED", "Cart analytics pass over 14-day window.", "AI_AGENT", "DATA_ANALYST", "INFO", "opp_cartrecovery_02");
  audit(2.22, "DATA_SIGNAL_DETECTED", "128 high-value abandoned carts detected (₹6.08L at risk).", "AI_AGENT", "DATA_ANALYST", "INFO", "opp_cartrecovery_02");
  audit(2.2, "OPPORTUNITY_CREATED", "Cart recovery opportunity identified · ₹82,500 potential.", "AI_AGENT", "OPPORTUNITY", "INFO", "opp_cartrecovery_02");
  audit(2.18, "GUARDRAIL_PASSED", "All policy checks passed for the recovery sequence.", "AI_AGENT", "GUARDRAIL", "OK", "opp_cartrecovery_02");
  audit(2.17, "HUMAN_APPROVAL_REQUIRED", "Merchant approval required before execution.", "AI_AGENT", "GUARDRAIL", "WARN", "opp_cartrecovery_02");

  audit(0.75, "ANALYSIS_STARTED", "Churn-risk analysis started for high-value cohort.", "AI_AGENT", "DATA_ANALYST", "INFO", "opp_retention_03");
  audit(0.7, "DATA_SIGNAL_DETECTED", "74 high-value customers crossed the 60-day gap threshold.", "AI_AGENT", "DATA_ANALYST", "INFO", "opp_retention_03");

  const activity: ActivityItem[] = [
    { id: nextId("actv"), ts: NOW - 4 * 60000, tone: "ai", text: "Analyzing 12,458 transactions" },
    { id: nextId("actv"), ts: NOW - 9 * 60000, tone: "ai", text: "Mapping purchase patterns across 1,000 customers" },
    { id: nextId("actv"), ts: NOW - 16 * 60000, tone: "ok", text: "Cross-sell opportunity detected · ₹1,25,000" },
    { id: nextId("actv"), ts: NOW - 21 * 60000, tone: "ok", text: "Guardrail validation passed · 4/4 policies" },
    { id: nextId("actv"), ts: NOW - 26 * 60000, tone: "warn", text: "Waiting for merchant approval · 2 actions queued" },
    { id: nextId("actv"), ts: NOW - 38 * 60000, tone: "ai", text: "Strategy Agent finalized bundle pricing at 5%" },
    { id: nextId("actv"), ts: NOW - 52 * 60000, tone: "info", text: "Data sync completed · 0 schema drift issues" },
    { id: nextId("actv"), ts: NOW - 4.8 * H, tone: "ok", text: "Product growth campaign approved by Alex Morgan" },
    { id: nextId("actv"), ts: NOW - 25.85 * H, tone: "ok", text: "Razorpay order order_revpilot_8a7f4b created" },
  ];

  return {
    version: 1,
    seed: DEMO_DATA_SEED,
    seededAt: NOW,
    merchant,
    users: [demoUser],
    customers,
    products,
    transactions,
    opportunities,
    recommendations,
    guardrailPolicies,
    guardrailChecks,
    approvals,
    agentExecutions,
    actionExecutions,
    auditEvents,
    activity,
    settings: {
      providerMode: "mock",
      simulateProviderFailure: false,
      simulateNetworkFailure: false,
      nextRunScenario: "auto",
    },
  };
}
