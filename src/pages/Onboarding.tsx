import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Database, Loader2, PlugZap, Radar, Rocket, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Logo } from "../components/layout/AppShell";
import { Btn, Field, inputCls } from "../components/ui";
import { friendlyMessage } from "../hooks/queries";
import { inr } from "../lib/utils";
import { client } from "../services/apiClient";
import { useApp } from "../store/appStore";

const STAGES = [
  "Analyzing 12,458 transactions",
  "Mapping customer behavior across 1,000 profiles",
  "Detecting revenue patterns in 50 products",
  "Searching for high-confidence opportunities",
];

export default function Onboarding() {
  const nav = useNavigate();
  const user = useApp((s) => s.user);
  const setUser = useApp((s) => s.setUser);
  const toast = useApp((s) => s.toast);
  const [step, setStep] = useState(1);
  const [info, setInfo] = useState({
    name: user?.merchant.name ?? "Nova Electronics",
    industry: user?.merchant.industry ?? "Consumer Electronics",
    monthlyVolume: user?.merchant.monthlyVolume ?? "₹40L – ₹60L",
    currency: user?.merchant.currency ?? "INR",
  });
  const [connecting, setConnecting] = useState(false);
  const [stageDone, setStageDone] = useState(0);

  useEffect(() => {
    if (step !== 4) return;
    setStageDone(0);
    const timers = STAGES.map((_, i) => setTimeout(() => setStageDone(i + 1), 650 * (i + 1)));
    const done = setTimeout(() => setStep(5), 650 * STAGES.length + 700);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(done);
    };
  }, [step]);

  const connect = async (skipTour = false) => {
    setConnecting(true);
    try {
      await client.completeOnboarding(info);
      if (user) setUser({ ...user, merchant: { ...user.merchant, ...info, onboarded: true } });
      setStep(skipTour ? 5 : 4);
    } catch (e) {
      toast("bad", "Couldn't connect the workspace", friendlyMessage(e));
      setConnecting(false);
    }
  };

  const steps = ["Welcome", "Business", "Connect", "Analysis", "Ready"];

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-ink">
      <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
      <div className="pointer-events-none absolute -top-40 left-1/3 h-[420px] w-[420px] rounded-full bg-accent/14 blur-[120px]" aria-hidden />
      <div className="pointer-events-none absolute -bottom-32 right-10 h-[360px] w-[360px] rounded-full bg-ai/8 blur-[110px]" aria-hidden />

      <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
        <Logo />
        <button onClick={() => void connect(true)} className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-dim transition hover:text-mut">
          Skip tour →
        </button>
      </header>

      {/* progress */}
      <div className="relative z-10 mx-auto mt-2 flex w-full max-w-md items-center gap-1.5 px-6">
        {steps.map((s, i) => (
          <div key={s} className="flex flex-1 flex-col gap-1.5">
            <span className={`h-1 rounded-full transition-all duration-500 ${i < step ? "bg-accent" : "bg-line"}`} />
            <span className={`font-mono text-[8.5px] uppercase tracking-[0.14em] ${i + 1 === step ? "text-accent2" : "text-dim/60"}`}>{s}</span>
          </div>
        ))}
      </div>

      <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg text-center"
          >
            {step === 1 && (
              <>
                <div className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-2xl border border-accent/40 bg-accent/12">
                  <Rocket size={26} className="text-accent2" aria-hidden />
                </div>
                <h1 className="font-display text-4xl font-bold tracking-tight text-fg sm:text-5xl">Welcome to RevPilot AI</h1>
                <p className="mx-auto mt-4 max-w-sm text-[15px] leading-relaxed text-mut">
                  Connect your business to an AI revenue team that finds opportunities, explains its reasoning, and only
                  acts with your approval.
                </p>
                <Btn size="lg" className="mt-8" onClick={() => setStep(2)}>
                  Get started <ArrowRight size={15} aria-hidden />
                </Btn>
              </>
            )}

            {step === 2 && (
              <div className="text-left">
                <h1 className="font-display text-3xl font-bold tracking-tight text-fg">Tell us about your business</h1>
                <p className="mt-2 text-sm text-mut">This tunes the agents' benchmarks and guardrail defaults.</p>
                <div className="mt-7 space-y-4">
                  <Field label="Business name">
                    <input className={inputCls} value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} />
                  </Field>
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Industry">
                      <select className={inputCls} value={info.industry} onChange={(e) => setInfo({ ...info, industry: e.target.value })}>
                        {["Consumer Electronics", "Fashion & Apparel", "Home & Kitchen", "Beauty & Wellness", "D2C Food", "SaaS & Digital"].map((i) => (
                          <option key={i} className="bg-panel">{i}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Currency">
                      <select className={inputCls} value={info.currency} onChange={(e) => setInfo({ ...info, currency: e.target.value })}>
                        {["INR", "USD", "AED", "SGD"].map((c) => (
                          <option key={c} className="bg-panel">{c}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label="Monthly transaction volume">
                    <select className={inputCls} value={info.monthlyVolume} onChange={(e) => setInfo({ ...info, monthlyVolume: e.target.value })}>
                      {["< ₹5L", "₹5L – ₹20L", "₹20L – ₹40L", "₹40L – ₹60L", "₹60L – ₹1Cr", "> ₹1Cr"].map((v) => (
                        <option key={v} className="bg-panel">{v}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="mt-7 flex gap-3">
                  <Btn variant="ghost" onClick={() => setStep(1)}>Back</Btn>
                  <Btn className="flex-1" disabled={!info.name.trim()} onClick={() => setStep(3)}>
                    Continue <ArrowRight size={15} aria-hidden />
                  </Btn>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="text-left">
                <h1 className="font-display text-3xl font-bold tracking-tight text-fg">Connect your data</h1>
                <p className="mt-2 text-sm text-mut">The agents need transaction history before they can hunt revenue.</p>
                <div className="mt-7 space-y-3">
                  <div className="flex items-center gap-3.5 rounded-xl border border-line bg-panel px-4 py-3.5 opacity-55">
                    <PlugZap size={18} className="text-dim" aria-hidden />
                    <div className="flex-1">
                      <p className="text-[13.5px] font-semibold text-fg">Connect Razorpay</p>
                      <p className="font-mono text-[10.5px] text-dim">Live merchant account · available in production</p>
                    </div>
                    <span className="rounded border border-line px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-dim">Soon</span>
                  </div>
                  <div className="flex items-center gap-3.5 rounded-xl border border-line bg-panel px-4 py-3.5 opacity-55">
                    <Upload size={18} className="text-dim" aria-hidden />
                    <div className="flex-1">
                      <p className="text-[13.5px] font-semibold text-fg">Upload transaction CSV</p>
                      <p className="font-mono text-[10.5px] text-dim">Manual export · parsed server-side</p>
                    </div>
                    <span className="rounded border border-line px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-dim">Soon</span>
                  </div>
                  <button
                    onClick={() => void connect()}
                    disabled={connecting}
                    className="group flex w-full items-center gap-3.5 rounded-xl border border-accent/40 bg-accent/12 px-4 py-4 text-left transition-all hover:border-accent2/60 hover:bg-accent/18 disabled:opacity-70"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent/25">
                      {connecting ? <Loader2 size={17} className="animate-spin text-accent2" /> : <Database size={17} className="text-accent2" />}
                    </span>
                    <span className="flex-1">
                      <span className="block text-[14px] font-bold text-fg">Use Demo Workspace</span>
                      <span className="block font-mono text-[10.5px] text-mut">Nova Electronics · 12,458 transactions · 1,000 customers · 50 products</span>
                    </span>
                    <ArrowRight size={16} className="text-accent2 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </button>
                </div>
                {connecting && <p className="mt-4 text-center font-mono text-[11px] text-ai">Seeding the workspace…</p>}
              </div>
            )}

            {step === 4 && (
              <div>
                <div className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-2xl border border-ai/40 bg-ai/10">
                  <Radar size={26} className="text-ai" aria-hidden />
                </div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-fg">AI Revenue Team Activated</h1>
                <p className="mt-2 text-sm text-mut">Six agents just came online. Here's their first pass.</p>
                <ul className="mx-auto mt-8 max-w-sm space-y-3 text-left">
                  {STAGES.map((s, i) => {
                    const done = stageDone > i;
                    const active = stageDone === i;
                    return (
                      <motion.li
                        key={s} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}
                        className={`flex items-center gap-3 rounded-lg border px-4 py-3 transition-colors duration-300 ${done ? "border-ok/30 bg-ok/6" : active ? "border-ai/30 bg-ai/6" : "border-line bg-panel"}`}
                      >
                        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${done ? "bg-ok/20 text-ok" : active ? "bg-ai/15 text-ai" : "bg-raise text-dim"}`}>
                          {done ? <Check size={13} /> : active ? <Loader2 size={13} className="animate-spin" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                        </span>
                        <span className={`font-mono text-[12px] ${done ? "text-fg" : active ? "text-ai" : "text-dim"}`}>{s}</span>
                      </motion.li>
                    );
                  })}
                </ul>
              </div>
            )}

            {step === 5 && (
              <>
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }} className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-2xl border border-ok/40 bg-ok/12">
                  <Check size={28} className="text-ok" aria-hidden />
                </motion.div>
                <p className="mono-label text-ok">Analysis complete</p>
                <h1 className="font-display mt-2 text-4xl font-bold tracking-tight text-fg">Your first opportunity is ready</h1>
                <p className="font-display mt-5 text-6xl font-bold tracking-tight text-accent2">{inr(125000)}</p>
                <p className="mt-2 text-sm text-mut">Potential revenue · 347 laptop buyers are missing accessories</p>
                <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                  <Btn size="lg" onClick={() => nav("/opportunities/opp_crosssell_01")}>
                    Review opportunity <ArrowRight size={15} aria-hidden />
                  </Btn>
                  <Btn size="lg" variant="outline" onClick={() => nav("/")}>
                    Go to Command Center
                  </Btn>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
