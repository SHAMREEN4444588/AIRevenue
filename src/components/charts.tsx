import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { cls, inrCompact } from "../lib/utils";
import type { CustomerSegment, TrendPoint } from "../lib/types";
import { SEGMENT_LABEL } from "../lib/types";
import type { RangeKey } from "../services/apiClient";

const AXIS = { fill: "#64748b", fontSize: 10.5, fontFamily: "JetBrains Mono" } as const;
const GRID = "rgba(148,163,184,0.07)";

function ChartTip({ active, payload, label, money = true }: { active?: boolean; payload?: { name: string; value: number | null; color: string }[]; label?: string; money?: boolean }) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => p.value !== null && p.value !== undefined);
  if (!rows.length) return null;
  return (
    <div className="rounded-lg border border-line bg-raise/95 px-3 py-2.5 shadow-xl shadow-black/50 backdrop-blur">
      <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-dim">{label}</p>
      {rows.map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-5 py-0.5">
          <span className="flex items-center gap-1.5 text-[11px] text-mut">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="font-mono text-[11px] font-semibold text-fg tabular">{money ? inrCompact(p.value as number) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

export function RangeSwitch({ value, onChange }: { value: RangeKey; onChange: (r: RangeKey) => void }) {
  const opts: RangeKey[] = ["7D", "30D", "90D"];
  return (
    <div className="flex rounded-lg border border-line bg-ink2 p-0.5" role="tablist" aria-label="Time range">
      {opts.map((o) => (
        <button
          key={o} role="tab" aria-selected={value === o} onClick={() => onChange(o)}
          className={cls(
            "rounded-md px-3 py-1 font-mono text-[11px] font-semibold tracking-wider transition-all",
            value === o ? "bg-accent/20 text-accent2 shadow-[inset_0_0_0_1px_rgba(167,139,250,0.35)]" : "text-dim hover:text-mut",
          )}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function RevenueChart({ data, className }: { data: TrendPoint[]; className?: string }) {
  return (
    <div className={cls("h-[280px] w-full", className)}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="gActual" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.42} />
              <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gAi" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} minTickGap={42} />
          <YAxis tick={AXIS} axisLine={false} tickLine={false} width={52} tickFormatter={(v: number) => inrCompact(v)} />
          <Tooltip content={<ChartTip />} cursor={{ stroke: "rgba(167,139,250,0.3)", strokeWidth: 1 }} />
          <Area type="monotone" dataKey="actual" name="Actual revenue" stroke="#a78bfa" strokeWidth={2} fill="url(#gActual)" dot={false} activeDot={{ r: 3.5, fill: "#a78bfa", strokeWidth: 0 }} animationDuration={700} />
          <Area type="monotone" dataKey="ai" name="AI-assisted" stroke="#22d3ee" strokeWidth={1.6} fill="url(#gAi)" dot={false} activeDot={{ r: 3, fill: "#22d3ee", strokeWidth: 0 }} animationDuration={700} />
          <Area type="monotone" dataKey="predicted" name="Predicted" stroke="#64748b" strokeWidth={1.4} strokeDasharray="5 5" fill="none" dot={false} animationDuration={700} connectNulls={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeeklyBars({ data }: { data: { label: string; revenue: number; ai: number }[] }) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS} axisLine={false} tickLine={false} width={52} tickFormatter={(v: number) => inrCompact(v)} />
          <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(148,163,184,0.05)" }} />
          <Bar dataKey="revenue" name="Revenue" fill="#7c3aed" radius={[3, 3, 0, 0]} maxBarSize={26} animationDuration={650} />
          <Bar dataKey="ai" name="AI-assisted" fill="#22d3ee" radius={[3, 3, 0, 0]} maxBarSize={26} animationDuration={650} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export const SEGMENT_COLORS: Record<CustomerSegment, string> = {
  HIGH_VALUE: "#7c3aed",
  FREQUENT_BUYER: "#22d3ee",
  NEW_CUSTOMER: "#a78bfa",
  PRICE_SENSITIVE: "#f59e0b",
  AT_RISK: "#ef4444",
  INACTIVE: "#475569",
};

export function SegmentDonut({ data }: { data: { segment: CustomerSegment; customers: number; revenue: number }[] }) {
  const total = data.reduce((a, d) => a + d.customers, 0);
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-[190px] w-[190px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="customers" nameKey="segment" innerRadius={58} outerRadius={84} paddingAngle={3} stroke="none" animationDuration={700}>
              {data.map((d) => (
                <Cell key={d.segment} fill={SEGMENT_COLORS[d.segment]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTip money={false} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-xl font-bold text-fg tabular">{total.toLocaleString("en-IN")}</span>
          <span className="mono-label mt-0.5">customers</span>
        </div>
      </div>
      <ul className="w-full space-y-2">
        {data.map((d) => (
          <li key={d.segment} className="flex items-center justify-between gap-3 text-[12.5px]">
            <span className="flex items-center gap-2 text-mut">
              <span className="h-2 w-2 rounded-sm" style={{ background: SEGMENT_COLORS[d.segment] }} />
              {SEGMENT_LABEL[d.segment]}
            </span>
            <span className="font-mono text-[11.5px] font-semibold text-fg tabular">
              {d.customers} · {inrCompact(d.revenue)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProductBars({ data }: { data: { name: string; category: string; revenue: number; units: number }[] }) {
  const max = Math.max(...data.map((d) => d.revenue), 1);
  return (
    <ul className="space-y-3.5">
      {data.map((p, i) => (
        <li key={p.name}>
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <span className="truncate text-[12.5px] font-medium text-fg">
              <span className="mr-2 font-mono text-[10px] text-dim">{String(i + 1).padStart(2, "0")}</span>
              {p.name}
            </span>
            <span className="shrink-0 font-mono text-[11px] font-semibold text-accent2 tabular">{inrCompact(p.revenue)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-ink2">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent to-accent2 transition-[width] duration-700"
              style={{ width: `${Math.max(4, (p.revenue / max) * 100)}%` }}
            />
          </div>
          <p className="mt-0.5 font-mono text-[10px] text-dim">{p.category} · {p.units} units</p>
        </li>
      ))}
    </ul>
  );
}
