"use client";

import { useState } from "react";
import { num } from "@/lib/company";

const short = (v: number) => (v >= 1e9 ? `${(v / 1e9).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Md` : v >= 1e6 ? `${(v / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : v >= 1e3 ? `${Math.round(v / 1e3)} k` : String(Math.round(v)));

/**
 * Histogramme mensuel d'un indicateur : la période choisie est en bleu plein,
 * les autres mois en bleu pâle ; une info-bulle donne le montant exact.
 */
export function MonthlyBars({ data, metric = "brut", label }: { data: { label: string; brut: number; net: number; cout: number }[]; metric?: "brut" | "net" | "cout"; label?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 220, P = { l: 44, r: 8, t: 16, b: 26 };
  const vals = data.map((d) => d[metric]);
  const max = Math.max(1, ...vals);
  const nice = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / nice) * nice;
  const iw = W - P.l - P.r, ih = H - P.t - P.b;
  const bw = iw / Math.max(1, data.length);
  const y = (v: number) => P.t + ih - (v / top) * ih;
  const ticks = [0, 0.5, 1].map((t) => t * top);
  const lastIdx = data.length - 1;
  const h = hover ?? lastIdx;
  return (
    <div className="relative">
      <div className="mb-2 flex items-baseline gap-2">
        <span className="text-xs text-slate-500">{data[h]?.label}</span>
        <span className="num text-sm font-semibold text-ink-900">{num(vals[h] || 0)} <span className="cur">FCFA</span></span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label || "Évolution mensuelle"} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="#eef1f5" />
            <text x={P.l - 8} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#98a2b3">{short(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = P.l + i * bw;
          const w = Math.min(30, bw * 0.56);
          const cx = x + bw / 2;
          const v = d[metric];
          const on = i === h;
          return (
            <g key={i} onMouseEnter={() => setHover(i)}>
              <rect x={x} y={P.t} width={bw} height={ih} fill="transparent" />
              <rect x={cx - w / 2} y={y(v)} width={w} height={Math.max(v ? 2 : 0, P.t + ih - y(v))} rx="3" fill={on ? "#2456c7" : i === lastIdx ? "#93b4f8" : "#dbe6fe"} />
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="10" fill={on ? "#0d1f3c" : "#98a2b3"} fontWeight={on ? 600 : 400}>{d.label}</text>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{data.map((d, i) => <tr key={i}><th>{d.label}</th><td>{num(d[metric])} FCFA</td></tr>)}</tbody>
      </table>
    </div>
  );
}

/** Barres horizontales (répartition). */
export function HBars({ data }: { data: { label: string; value: number; sub?: string }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-3.5">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-1.5 flex justify-between gap-3 text-[13px]"><span className="truncate text-slate-700">{d.label}</span><span className="num shrink-0 text-slate-500">{d.sub}</span></div>
          <div className="h-1.5 rounded-full bg-[#eef1f5]"><div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${(d.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Barre empilée unique avec légende chiffrée (décomposition d'un total). */
export function SplitBar({ parts }: { parts: { label: string; value: number; color: string; hint?: string }[] }) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-[#eef1f5]" role="img" aria-label={parts.map((p) => `${p.label} ${num(p.value)} FCFA`).join(", ")}>
        {total > 0 && parts.map((p) => <span key={p.label} style={{ width: `${(Math.max(0, p.value) / total) * 100}%`, background: p.color }} className="h-full first:rounded-l-full last:rounded-r-full" />)}
      </div>
      <ul className="mt-4 divide-y divide-[var(--line-soft)]">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-3 py-2.5 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
            <span className="min-w-0 flex-1 text-slate-600">{p.label}{p.hint && <span className="block text-xs text-slate-400">{p.hint}</span>}</span>
            <span className="num font-medium text-ink-900">{num(p.value)}</span>
            <span className="num w-12 text-right text-xs text-slate-400">{total ? Math.round((p.value / total) * 100) : 0} %</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
