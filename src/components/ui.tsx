import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle, Check, HeartHandshake, Info, Loader2, PackagePlus, ShoppingCart,
  Sparkles, Sprout, TrendingUp, X, XOctagon, type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cls } from "../lib/utils";
import type { AgentStatus, GuardrailStatus, ImpactLevel, OpportunityStatus, OpportunityType, RiskLevel } from "../lib/types";
import { useApp, type Toast } from "../store/appStore";

/* ── buttons ───────────────────────────────────────────────────────────── */

type BtnVariant = "primary" | "ghost" | "outline" | "danger" | "success" | "ai";

export function Btn({
  variant = "primary", size = "md", loading, className, children, ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" | "lg"; loading?: boolean }) {
  const base = "inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-all duration-150 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none select-none";
  const sizes = { sm: "text-xs px-3 py-1.5", md: "text-sm px-4 py-2.5", lg: "text-sm px-5 py-3" };
  const variants: Record<BtnVariant, string> = {
    primary: "bg-accent hover:bg-accent2 hover:text-ink text-fg shadow-[0_0_24px_-6px_rgba(124,58,237,0.55)]",
    ai: "bg-ai/15 text-ai border border-ai/30 hover:bg-ai/25",
    ghost: "text-mut hover:text-fg hover:bg-raise",
    outline: "border border-line text-fg hover:border-line2 hover:bg-raise",
    danger: "bg-bad/12 text-bad border border-bad/30 hover:bg-bad/20",
    success: "bg-ok text-ink hover:brightness-110 shadow-[0_0_24px_-8px_rgba(16,185,129,0.6)]",
  };
  return (
    <button className={cls(base, sizes[size], variants[variant], className)} {...rest}>
      {loading && <Loader2 size={15} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/* ── badges & tags ─────────────────────────────────────────────────────── */

const STATUS_STYLE: Record<string, { fg: string; bg: string; dot: string; pulse?: boolean }> = {
  DETECTED: { fg: "text-mut", bg: "bg-raise", dot: "bg-dim" },
  ANALYZING: { fg: "text-ai", bg: "bg-ai/10", dot: "bg-ai", pulse: true },
  READY_FOR_REVIEW: { fg: "text-warn", bg: "bg-warn/10", dot: "bg-warn", pulse: true },
  APPROVED: { fg: "text-accent2", bg: "bg-accent/15", dot: "bg-accent2" },
  REJECTED: { fg: "text-dim", bg: "bg-raise", dot: "bg-dim" },
  EXECUTING: { fg: "text-ai", bg: "bg-ai/10", dot: "bg-ai", pulse: true },
  EXECUTED: { fg: "text-ok", bg: "bg-ok/10", dot: "bg-ok" },
  SUCCEEDED: { fg: "text-ok", bg: "bg-ok/10", dot: "bg-ok" },
  FAILED: { fg: "text-bad", bg: "bg-bad/10", dot: "bg-bad" },
  BLOCKED: { fg: "text-warn", bg: "bg-warn/10", dot: "bg-warn" },
  PENDING: { fg: "text-warn", bg: "bg-warn/10", dot: "bg-warn", pulse: true },
  IDLE: { fg: "text-dim", bg: "bg-raise", dot: "bg-dim" },
  RUNNING: { fg: "text-ai", bg: "bg-ai/10", dot: "bg-ai", pulse: true },
  COMPLETED: { fg: "text-ok", bg: "bg-ok/10", dot: "bg-ok" },
  WAITING: { fg: "text-warn", bg: "bg-warn/10", dot: "bg-warn", pulse: true },
  PASSED: { fg: "text-ok", bg: "bg-ok/10", dot: "bg-ok" },
  INFO: { fg: "text-ai", bg: "bg-ai/10", dot: "bg-ai" },
  OK: { fg: "text-ok", bg: "bg-ok/10", dot: "bg-ok" },
  WARN: { fg: "text-warn", bg: "bg-warn/10", dot: "bg-warn" },
  ERROR: { fg: "text-bad", bg: "bg-bad/10", dot: "bg-bad" },
};

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.DETECTED;
  return (
    <span className={cls("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase whitespace-nowrap", s.fg, s.bg, className)}>
      <span className="relative flex h-1.5 w-1.5">
        {s.pulse && <span className={cls("absolute inline-flex h-full w-full rounded-full opacity-60 ping-soft", s.dot)} />}
        <span className={cls("relative inline-flex h-1.5 w-1.5 rounded-full", s.dot)} />
      </span>
      {label ?? status.replace(/_/g, " ")}
    </span>
  );
}

export function ImpactTag({ level }: { level: ImpactLevel }) {
  const map: Record<ImpactLevel, string> = {
    HIGH: "text-accent2 bg-accent/12 border-accent/25",
    MEDIUM: "text-ai bg-ai/8 border-ai/20",
    LOW: "text-mut bg-raise border-line",
  };
  return (
    <span className={cls("inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tracking-[0.14em]", map[level])}>
      {level} IMPACT
    </span>
  );
}

export function RiskTag({ level }: { level: RiskLevel }) {
  const map: Record<RiskLevel, string> = { LOW: "text-ok", MEDIUM: "text-warn", HIGH: "text-bad" };
  return <span className={cls("font-mono text-[11px] font-bold tracking-wider", map[level])}>{level}</span>;
}

export const TYPE_ICON: Record<OpportunityType, LucideIcon> = {
  CROSS_SELL: PackagePlus,
  UPSELL: TrendingUp,
  CART_RECOVERY: ShoppingCart,
  CUSTOMER_RETENTION: HeartHandshake,
  PRODUCT_GROWTH: Sprout,
};

export function TypeChip({ type, label }: { type: OpportunityType; label: string }) {
  const Icon = TYPE_ICON[type];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink2 px-2 py-1 text-[11px] font-medium text-mut">
      <Icon size={12} className="text-ai" aria-hidden />
      {label}
    </span>
  );
}

/* ── surfaces ──────────────────────────────────────────────────────────── */

export function Card({ className, children, glow }: { className?: string; children: ReactNode; glow?: boolean }) {
  return (
    <div className={cls("relative rounded-xl border border-line bg-panel", glow && "card-sheen", className)}>
      {children}
    </div>
  );
}

export function PanelHead({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
      <h3 className="mono-label">{label}</h3>
      {right}
    </div>
  );
}

export function Dot({ className, pulse }: { className?: string; pulse?: boolean }) {
  return (
    <span className="relative inline-flex h-2 w-2">
      {pulse && <span className={cls("absolute inline-flex h-full w-full rounded-full opacity-60 ping-soft", className)} />}
      <span className={cls("relative inline-flex h-2 w-2 rounded-full", className)} />
    </span>
  );
}

/* ── count-up number ───────────────────────────────────────────────────── */

export function CountUp({ value, format, className, duration = 900 }: { value: number; format: (n: number) => string; className?: string; duration?: number }) {
  const [display, setDisplay] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const from = prev.current;
    const to = value;
    prev.current = value;
    if (from === to) {
      setDisplay(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span className={cls("tabular", className)}>{format(display)}</span>;
}

/* ── modal ─────────────────────────────────────────────────────────────── */

export function Modal({ open, onClose, children, wide }: { open: boolean; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/80 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
          role="dialog" aria-modal="true"
        >
          <motion.div
            className={cls("relative max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-line bg-panel shadow-2xl shadow-black/60 sm:rounded-2xl", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}
            initial={{ y: 32, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 24, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
          >
            <button onClick={onClose} aria-label="Close dialog" className="absolute right-3.5 top-3.5 z-10 rounded-md p-1.5 text-dim transition hover:bg-raise hover:text-fg">
              <X size={16} />
            </button>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ── form controls ─────────────────────────────────────────────────────── */

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mono-label mb-1.5 block">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-dim">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-lg border border-line bg-ink2 px-3 py-2.5 text-sm text-fg placeholder:text-dim transition focus:border-accent2/60 focus:outline-none focus:ring-2 focus:ring-accent/20";

/* ── loading / empty / error ───────────────────────────────────────────── */

export function Skel({ className }: { className?: string }) {
  return <div className={cls("skeleton", className)} aria-hidden />;
}

export function SkelRows({ rows = 4, h = "h-16" }: { rows?: number; h?: string }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Skel key={i} className={cls("w-full", h)} />
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Sparkles, title, body, action }: { icon?: LucideIcon; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line bg-ink2/40 px-6 py-14 text-center">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-accent/25 blur-xl" aria-hidden />
        <div className="relative rounded-full border border-line bg-panel p-3.5">
          <Icon size={22} className="text-accent2" aria-hidden />
        </div>
      </div>
      <h3 className="font-display text-lg font-semibold text-fg">{title}</h3>
      <p className="max-w-sm text-sm leading-relaxed text-mut">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "We couldn't complete that", body, onRetry, retrying }: { title?: string; body: string; onRetry?: () => void; retrying?: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-bad/25 bg-bad/[0.04] px-6 py-14 text-center" role="alert">
      <div className="rounded-full border border-bad/30 bg-bad/10 p-3.5">
        <AlertTriangle size={22} className="text-bad" aria-hidden />
      </div>
      <h3 className="font-display text-lg font-semibold text-fg">{title}</h3>
      <p className="max-w-md text-sm leading-relaxed text-mut">{body}</p>
      {onRetry && (
        <Btn variant="outline" className="mt-2" onClick={onRetry} loading={retrying}>
          Try again
        </Btn>
      )}
    </div>
  );
}

/* ── toasts ────────────────────────────────────────────────────────────── */

const TOAST_META: Record<Toast["tone"], { icon: LucideIcon; cls: string; bar: string }> = {
  ok: { icon: Check, cls: "text-ok border-ok/30", bar: "bg-ok" },
  warn: { icon: AlertTriangle, cls: "text-warn border-warn/30", bar: "bg-warn" },
  bad: { icon: XOctagon, cls: "text-bad border-bad/30", bar: "bg-bad" },
  info: { icon: Info, cls: "text-ai border-ai/30", bar: "bg-ai" },
  ai: { icon: Sparkles, cls: "text-accent2 border-accent/30", bar: "bg-accent" },
};

export function ToastHost() {
  const toasts = useApp((s) => s.toasts);
  const dismiss = useApp((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(94vw,380px)] flex-col gap-2" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => {
          const m = TOAST_META[t.tone];
          const Icon = m.icon;
          return (
            <motion.div
              key={t.id} layout initial={{ opacity: 0, x: 40, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 30, scale: 0.96 }}
              className={cls("pointer-events-auto relative overflow-hidden rounded-xl border bg-raise/95 p-3.5 pr-9 shadow-xl shadow-black/50 backdrop-blur", m.cls)}
            >
              <span className={cls("absolute left-0 top-0 h-full w-0.5", m.bar)} aria-hidden />
              <div className="flex items-start gap-2.5">
                <Icon size={16} className="mt-0.5 shrink-0" aria-hidden />
                <div>
                  <p className="text-[13px] font-semibold text-fg">{t.title}</p>
                  {t.body && <p className="mt-0.5 text-xs leading-relaxed text-mut">{t.body}</p>}
                </div>
              </div>
              <button onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="absolute right-2 top-2 rounded p-1 text-dim hover:text-fg">
                <X size={13} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
