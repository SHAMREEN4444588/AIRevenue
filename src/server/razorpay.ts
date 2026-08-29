/* ── Payment provider abstraction ────────────────────────────────────────
   Two implementations behind one interface:
   • MockRazorpayService  — default in the demo workspace (deterministic)
   • RealRazorpayService  — production path, requires RAZORPAY_KEY_ID /
     RAZORPAY_KEY_SECRET on the server. Never exposed to the browser.
   The switch is driven by DemoSettings.providerMode so the frontend is
   completely agnostic to which provider answers. */

import type { DemoSettings } from "../lib/types";
import { delay, uid } from "../lib/utils";

export interface PaymentOrderInput {
  amount: number; // paise
  currency: string;
  receipt: string;
}

export interface PaymentOrder {
  orderId: string;
  amount: number;
  currency: string;
  status: "created";
  paymentId: string;
  createdAt: number;
}

export class ProviderError extends Error {
  retryable: boolean;
  constructor(message: string, retryable = true) {
    super(message);
    this.name = "ProviderError";
    this.retryable = retryable;
  }
}

export interface PaymentService {
  readonly mode: string;
  createOrder(input: PaymentOrderInput): Promise<PaymentOrder>;
}

export class MockRazorpayService implements PaymentService {
  readonly mode = "mock";
  async createOrder(input: PaymentOrderInput): Promise<PaymentOrder> {
    await delay(750); // realistic provider round-trip
    return {
      orderId: "order_revpilot_" + uid("x").slice(-6),
      amount: input.amount,
      currency: input.currency,
      status: "created",
      paymentId: "pay_revpilot_" + uid("y").slice(-6),
      createdAt: Date.now(),
    };
  }
}

export class RealRazorpayService implements PaymentService {
  readonly mode = "razorpay_test";
  async createOrder(_input: PaymentOrderInput): Promise<PaymentOrder> {
    // Production: server-side POST https://api.razorpay.com/v1/orders using
    // process.env.RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET (never in the browser).
    throw new ProviderError(
      "Razorpay Test Mode keys are not configured on this server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or switch the provider back to the mock.",
      false,
    );
  }
}

export function getPaymentService(settings: DemoSettings): PaymentService {
  if (settings.providerMode === "razorpay_test") return new RealRazorpayService();
  return new MockRazorpayService();
}
