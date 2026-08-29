import { motion } from "framer-motion";
import { ArrowRight, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Logo } from "../components/layout/AppShell";
import { Btn, Field, inputCls } from "../components/ui";
import { client, ApiError } from "../services/apiClient";
import { useApp } from "../store/appStore";
import { DEMO_EMAIL, DEMO_PASSWORD } from "../server/seed";

const FEED = [
  { tone: "bg-ai", text: "Analyzing 12,458 transactions" },
  { tone: "bg-accent2", text: "Cross-sell signal detected · laptops → accessories" },
  { tone: "bg-ok", text: "Guardrail validation passed · 4/4 policies" },
  { tone: "bg-warn", text: "Waiting for merchant approval · 2 actions" },
  { tone: "bg-ok", text: "Razorpay order created · order_revpilot_8a7f4b" },
];

export default function Login() {
  const nav = useNavigate();
  const setUser = useApp((s) => s.setUser);
  const toast = useApp((s) => s.toast);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<"form" | "demo" | null>(null);

  const doLogin = async (e: string, p: string, kind: "form" | "demo") => {
    setBusy(kind);
    setErr(null);
    try {
      const session = await client.login(e, p);
      setUser(session);
      toast("ok", `Welcome back, ${session.user.name.split(" ")[0]}`, "Your AI revenue team is on shift.");
      nav(session.merchant.onboarded ? "/" : "/onboarding");
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : "We couldn't sign you in. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid min-h-screen bg-ink lg:grid-cols-[1.15fr_1fr]">
      {/* left — mission console */}
      <div className="relative hidden overflow-hidden border-r border-line/70 lg:flex lg:flex-col">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
        <div className="pointer-events-none absolute -left-32 -top-32 h-[480px] w-[480px] rounded-full bg-accent/16 blur-[120px]" aria-hidden />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-[420px] w-[420px] rounded-full bg-ai/9 blur-[120px]" aria-hidden />

        <div className="relative z-10 flex flex-1 flex-col p-10 xl:p-14">
          <Logo />
          <div className="mt-auto max-w-xl">
            <p className="mono-label flex items-center gap-2 text-ai">
              <span className="inline-block h-px w-8 bg-ai/50" /> AI Revenue Operating System
            </p>
            <h1 className="font-display mt-4 text-[44px] font-bold leading-[1.06] tracking-tight text-fg xl:text-[54px]">
              Mission control for <span className="text-accent2">merchant revenue.</span>
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-mut">
              Six AI agents analyze your transactions, surface revenue opportunities, explain their reasoning, and wait
              for <em className="not-italic text-fg">your</em> approval before anything touches money.
            </p>
          </div>

          <div className="relative z-10 mt-12 flex items-end gap-10">
            {/* radar */}
            <div className="relative hidden h-40 w-40 shrink-0 xl:block" aria-hidden>
              {[1, 0.72, 0.45, 0.2].map((s, i) => (
                <span key={i} className="absolute rounded-full border border-accent/25" style={{ inset: `${(1 - s) * 50}%` }} />
              ))}
              <span className="absolute inset-0 overflow-hidden rounded-full">
                <span className="radar-sweep absolute inset-0" style={{ background: "conic-gradient(from 0deg, rgba(34,211,238,0.22), transparent 70deg)" }} />
              </span>
              <span className="absolute left-[68%] top-[24%] h-1.5 w-1.5 rounded-full bg-ai shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
              <span className="absolute left-[30%] top-[58%] h-1.5 w-1.5 rounded-full bg-accent2 shadow-[0_0_10px_rgba(167,139,250,0.9)]" />
            </div>
            {/* live feed */}
            <ul className="w-full max-w-sm space-y-2.5 pb-1">
              {FEED.map((f, i) => (
                <motion.li
                  key={f.text} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + i * 0.18, duration: 0.4 }}
                  className="flex items-center gap-2.5 rounded-lg border border-line/60 bg-panel/70 px-3 py-2 font-mono text-[11px] text-mut backdrop-blur"
                >
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${f.tone} ${i === 0 ? "ping-soft" : ""}`} />
                  {f.text}
                </motion.li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* right — form */}
      <div className="relative flex items-center justify-center px-5 py-10">
        <div className="grid-bg pointer-events-none absolute inset-0 lg:hidden" aria-hidden />
        <div className="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full bg-accent/12 blur-[100px] lg:hidden" aria-hidden />
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="relative w-full max-w-[400px]">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <p className="mono-label">Operator sign in</p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-fg">Open the console</h2>
          <p className="mt-2 text-sm leading-relaxed text-mut">Your revenue agents kept working while you were away.</p>

          <form
            className="mt-7 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void doLogin(email, password, "form");
            }}
          >
            <Field label="Email">
              <input className={inputCls} type="email" autoComplete="email" placeholder="you@merchant.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field label="Password">
              <input className={inputCls} type="password" autoComplete="current-password" placeholder="••••••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            {err && (
              <p role="alert" className="rounded-lg border border-bad/30 bg-bad/8 px-3 py-2.5 text-[12.5px] leading-relaxed text-bad">
                {err}
              </p>
            )}
            <Btn type="submit" size="lg" className="w-full" loading={busy === "form"}>
              Sign in <ArrowRight size={15} aria-hidden />
            </Btn>
          </form>

          <div className="my-6 flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-dim">or</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <button
            onClick={() => void doLogin(DEMO_EMAIL, DEMO_PASSWORD, "demo")}
            disabled={busy !== null}
            className="group flex w-full items-center gap-3.5 rounded-xl border border-accent/35 bg-accent/10 px-4 py-3.5 text-left transition-all hover:border-accent2/50 hover:bg-accent/16 disabled:opacity-60"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/25">
              <Sparkles size={16} className="text-accent2" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block text-[13.5px] font-bold text-fg">Continue with Demo Workspace</span>
              <span className="block font-mono text-[10.5px] text-mut">Nova Electronics · pre-seeded · {DEMO_EMAIL}</span>
            </span>
            <ArrowRight size={16} className="text-accent2 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </button>

          <div className="mt-6 flex items-center justify-center gap-4 font-mono text-[10px] text-dim">
            <span className="flex items-center gap-1.5"><ShieldCheck size={11} className="text-ok" /> JWT sessions</span>
            <span className="flex items-center gap-1.5"><KeyRound size={11} className="text-accent2" /> Hashed credentials</span>
          </div>
          <p className="mt-4 text-center font-mono text-[10px] leading-relaxed text-dim">
            Demo credentials — email <span className="text-mut">{DEMO_EMAIL}</span> · password <span className="text-mut">{DEMO_PASSWORD}</span>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
