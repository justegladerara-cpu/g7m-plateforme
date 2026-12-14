"use client";

import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X, Loader2, AlertTriangle, CheckCircle2, Info, XCircle, HelpCircle, ChevronUp, ChevronDown, ChevronsUpDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { GLOSSAIRE, TermeId } from "@/lib/glossaire";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ==========================================================================
   Boutons
   ========================================================================== */
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "dark" | "accent";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-g7m-500 font-semibold text-white hover:bg-g7m-600 shadow-[0_1px_2px_rgb(19_48_95/0.12)]" /* G7M : .btn.primaire orange */,
  accent: "bg-ink-900 font-semibold text-white hover:bg-ink-800 shadow-[0_1px_2px_rgb(19_48_95/0.12)]" /* G7M : .btn.secondaire marine */,
  secondary: "bg-white text-slate-700 border border-[#d0d5dd] hover:bg-slate-50 hover:text-ink-900 shadow-[0_1px_2px_rgb(13_31_60/0.05)]",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-ink-900",
  danger: "bg-red-600 text-white hover:bg-red-700 shadow-sm",
  dark: "bg-ink-900 text-white hover:bg-ink-800",
};
export function Button({
  variant = "primary", size = "md", loading, icon, className, children, ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md"; loading?: boolean; icon?: React.ReactNode }) {
  return (
    <button
      {...p}
      disabled={p.disabled || loading}
      className={cx(
        "inline-flex select-none items-center justify-center gap-2 rounded-lg font-medium transition-[background-color,border-color,color,box-shadow] duration-150 disabled:pointer-events-none disabled:opacity-50 cursor-pointer whitespace-nowrap",
        size === "sm" ? "min-h-9 px-2.5 py-1 text-[13px] sm:min-h-8" : "min-h-11 px-3.5 py-2 text-sm sm:min-h-9",
        BTN[variant], className)}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

/** Bouton icône carré (actions de ligne, barres d'outils). */
export function IconButton({ label, children, className, tone = "default", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: "default" | "danger" }) {
  return (
    <button type="button" aria-label={label} title={label} {...p}
      className={cx("inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors cursor-pointer disabled:opacity-40 sm:h-8 sm:w-8",
        tone === "danger" ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-slate-100 hover:text-ink-900", className)}>
      {children}
    </button>
  );
}

/* ==========================================================================
   Champs
   ========================================================================== */
const inputBase =
  "min-h-11 sm:min-h-9 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-[0_1px_2px_rgb(13_31_60/0.04)] transition-[border-color,box-shadow] duration-150 hover:border-slate-400 focus:border-brand-500 focus:outline-none focus:ring-[3px] focus:ring-brand-500/20 disabled:bg-slate-50 disabled:text-slate-500 aria-[invalid=true]:border-red-400 aria-[invalid=true]:focus:ring-red-500/20";
/** Pleine largeur par défaut, sauf si l'appelant fixe sa propre largeur (w-40, sm:w-64…). */
const inputCls = (className?: string) =>
  cx(inputBase, /(^|\s)([a-z]+:)?w-/.test(className || "") ? "" : "w-full", className);
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...p }, ref) {
    return <input ref={ref} {...p} className={inputCls(className)} />;
  });
export function Select({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(inputCls(className), "pr-8 cursor-pointer")}>{children}</select>;
}
export function Textarea({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={cx(inputCls(className), "min-h-[88px]")} />;
}
export function Field({ label, hint, required, error, term, children, className }: {
  label: string; hint?: React.ReactNode; required?: boolean; error?: string | null; term?: TermeId; children: React.ReactNode; className?: string;
}) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-[13px] font-medium text-slate-700">
        {label}{required && <span className="text-red-600" aria-hidden="true">*</span>}
        {required && <span className="sr-only">(obligatoire)</span>}
        {term && <InfoTip term={term} />}
      </span>
      {children}
      {error ? <span role="alert" className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600"><XCircle className="h-3.5 w-3.5" />{error}</span>
        : hint && <span className="mt-1 block text-xs leading-relaxed text-slate-500">{hint}</span>}
    </label>
  );
}
export function MoneyInput({ value, onChange, ...p }: { value: number; onChange: (v: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <div className="relative">
      <Input type="number" min={0} step="1" inputMode="numeric" value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))} className="pr-14 text-right num" {...p} />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">FCFA</span>
    </div>
  );
}
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className="inline-flex min-h-9 items-center gap-2.5 text-left text-sm text-slate-700 disabled:opacity-50 cursor-pointer">
      <span className={cx("relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200", checked ? "bg-g7m-500" : "bg-slate-300")}>
        <span className={cx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all duration-200", checked ? "left-[18px]" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}

/** Champ de recherche avec icône et effacement. */
export function SearchInput({ value, onChange, placeholder = "Rechercher…", className, label = "Rechercher" }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; label?: string }) {
  return (
    <div className={cx("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} className="pl-9 pr-9" />
      {value && <button type="button" onClick={() => onChange("")} aria-label="Effacer la recherche" className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 sm:h-7 sm:w-7 cursor-pointer"><X className="h-3.5 w-3.5" /></button>}
    </div>
  );
}

/**
 * Filtre en pastille : « Département : Finance ». Un sélecteur natif est posé dessus,
 * ce qui garde le clavier, le lecteur d'écran et le sélecteur natif du mobile.
 */
export function FilterChip({ label, value, onChange, options, allLabel = "Tous" }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; allLabel?: string;
}) {
  const cur = options.find((o) => o.value === value);
  const on = !!value && !!cur;
  return (
    <span className={cx("relative inline-flex min-h-11 items-center rounded-full border text-[13px] transition-colors sm:min-h-8",
      on ? "border-brand-200 bg-brand-50 text-brand-800" : "border-dashed border-[#c4cbd6] bg-white text-slate-600 hover:border-slate-400")}>
      <span className="pointer-events-none flex items-center gap-1 pl-3 pr-2">
        <span className={on ? "text-brand-700/80" : ""}>{label}</span>
        {on && <><span className="text-brand-300">|</span><span className="max-w-[160px] truncate font-medium">{cur!.label}</span></>}
        {!on && <ChevronDown className="h-3.5 w-3.5 text-slate-400" />}
      </span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 w-full cursor-pointer opacity-0">
        <option value="">{allLabel}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {on && <button type="button" onClick={() => onChange("")} aria-label={`Retirer le filtre ${label}`} className="relative z-[1] mr-1 flex h-8 w-8 items-center justify-center rounded-full text-brand-600 hover:bg-brand-100 sm:h-6 sm:w-6 cursor-pointer"><X className="h-3 w-3" /></button>}
    </span>
  );
}

/** Onglets segmentés avec compteurs (statuts d'une liste). */
export function Segmented<T extends string>({ items, value, onChange, label, full }: { items: { id: T; label: React.ReactNode; count?: number }[]; value: T; onChange: (v: T) => void; label?: string; full?: boolean }) {
  return (
    <div role="tablist" aria-label={label} className="scroll-thin flex max-w-full gap-1 overflow-x-auto">
      {items.map((t) => {
        const on = t.id === value;
        return (
          <button key={t.id} role="tab" aria-selected={on} onClick={() => onChange(t.id)}
            className={cx("inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer sm:min-h-8", full ? "flex-1 px-1.5" : "px-3",
              on ? "bg-ink-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-ink-900")}>
            {t.label}
            {t.count !== undefined && <span className={cx("num rounded-md px-1.5 text-[11px] font-semibold", on ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500")}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   Infobulles et glossaire
   ========================================================================== */
/** Infobulle accessible (survol, focus clavier, appui tactile), affichée hors des conteneurs qui débordent. */
export function Tooltip({ content, children, className }: { content: React.ReactNode; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean } | null>(null);
  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const below = r.top < 140;
    setPos({ x: Math.min(Math.max(r.left + r.width / 2, 150), window.innerWidth - 150), y: below ? r.bottom + 8 : r.top - 8, below });
  };
  const hide = () => setPos(null);
  useEffect(() => {
    if (!pos) return;
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [pos]);
  return (
    <span ref={ref} className={cx("inline-flex", className)} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (pos) hide(); else show(); }} aria-describedby={pos ? id : undefined}>
      {children}
      {pos && typeof document !== "undefined" && createPortal(
        <span id={id} role="tooltip" style={{ left: pos.x, top: pos.y }}
          className={cx("pointer-events-none fixed z-[80] w-max max-w-[280px] -translate-x-1/2 rounded-lg bg-ink-900 px-3 py-2 text-xs font-normal normal-case leading-relaxed tracking-normal text-slate-100 shadow-[var(--shadow-overlay)] animate-fade-in",
            !pos.below && "-translate-y-full")}>
          {content}
        </span>, document.body)}
    </span>
  );
}

/** Petite icône « ? » qui explique un terme métier du glossaire. */
export function InfoTip({ term, text }: { term?: TermeId; text?: React.ReactNode }) {
  const g = term ? GLOSSAIRE[term] : null;
  return (
    <Tooltip content={g ? <><b className="font-semibold text-white">{g.terme}</b> — {g.def}</> : text}>
      <span tabIndex={0} role="button" aria-label={g ? `Définition : ${g.terme}` : "Aide"} className="inline-flex cursor-help text-slate-400 transition-colors hover:text-brand-600">
        <HelpCircle className="h-3.5 w-3.5" />
      </span>
    </Tooltip>
  );
}

/** Libellé avec définition au survol (souligné en pointillés). */
export function Term({ id, children }: { id: TermeId; children?: React.ReactNode }) {
  const g = GLOSSAIRE[id];
  return (
    <Tooltip content={<><b className="font-semibold text-white">{g.terme}</b> — {g.def}</>}>
      <span tabIndex={0} className="cursor-help underline decoration-slate-300 decoration-dotted underline-offset-4">{children ?? g.terme}</span>
    </Tooltip>
  );
}

/* ==========================================================================
   Montants
   ========================================================================== */
const fmt = (n: number) => Math.round(n || 0).toLocaleString("fr-FR");
/** Montant en FCFA : chiffres tabulaires, devise atténuée. */
export function Money({ value, currency = true, className, signed }: { value: number; currency?: boolean; className?: string; signed?: boolean }) {
  const s = signed && value > 0 ? "+" : "";
  return <span className={cx("num whitespace-nowrap", className)}>{s}{fmt(value)}{currency && <span className="cur">FCFA</span>}</span>;
}

/* ==========================================================================
   Conteneurs
   ========================================================================== */
export function Card({ className, children, title, actions, pad = true, subtitle }: { className?: string; children: React.ReactNode; title?: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; pad?: boolean }) {
  return (
    <section className={cx("min-w-0 rounded-xl border border-[var(--line)] bg-white shadow-[var(--shadow-card)]", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--line-soft)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-ink-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </header>
      )}
      <div className={pad ? "p-4 sm:p-5" : ""}>{children}</div>
    </section>
  );
}

/** Barre d'outils au-dessus d'un tableau : recherche, filtres, compteur. */
export function Toolbar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx("flex flex-wrap items-center gap-2 border-b border-[var(--line-soft)] px-3 py-3 sm:px-4", className)}>{children}</div>;
}

/** Titre de section sans boîte (hiérarchie par la typographie, pas par les cadres). */
export function SectionTitle({ children, actions, sub }: { children: React.ReactNode; actions?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="text-[15px] font-semibold text-ink-900">{children}</h2>
        {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export type Crumb = { label: string; href?: string };
export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Fil d'Ariane" className="mb-2">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
        {items.map((c, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3 w-3 text-slate-300" />}
            {c.href ? <Link href={c.href} className="hover:text-brand-700 hover:underline">{c.label}</Link> : <span aria-current="page" className="font-medium text-slate-700">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({ title, subtitle, actions, crumbs }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; crumbs?: Crumb[] }) {
  return (
    <div className="mb-6">
      {crumbs && <Breadcrumb items={crumbs} />}
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink-900 sm:text-2xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
      </div>
    </div>
  );
}

/** Nombre animé (compteur) : se met à jour en douceur, sans animation si l'utilisateur la refuse. */
export function AnimatedNumber({ value, format = (n) => Math.round(n).toLocaleString("fr-FR") }: { value: number; format?: (n: number) => React.ReactNode }) {
  const [v, setV] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const start = from.current;
    if (reduce || start === value) { setV(value); from.current = value; return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 500);
      const e = 1 - Math.pow(1 - k, 3);
      setV(start + (value - start) * e);
      if (k < 1) raf = requestAnimationFrame(step); else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format(v)}</>;
}

/** Grille d'indicateurs : un seul panneau découpé par des filets (lecture « relevé de compte »). */
export function StatGrid({ children, className, cols = 4 }: { children: React.ReactNode; className?: string; cols?: 3 | 4 }) {
  return (
    <div className={cx("grid gap-px overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--line)] shadow-[var(--shadow-card)] [&>*]:rounded-none [&>*]:border-0 [&>*]:shadow-none",
      cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 xl:grid-cols-4", className)}>
      {children}
    </div>
  );
}

export function StatCard({ label, value, sub, icon, term, href }: {
  label: string; value: React.ReactNode; sub?: React.ReactNode; icon?: React.ReactNode; tone?: string; term?: TermeId; href?: string;
}) {
  const body = (
    <>
      <p className="flex items-center gap-1.5 text-[13px] font-medium text-slate-500">
        {icon && <span className="text-slate-400 [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
        {label}{term && <InfoTip term={term} />}
        {href && <ChevronRight className="ml-auto h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />}
      </p>
      <p className="mt-2 truncate text-[22px] font-semibold tracking-[-0.02em] text-ink-900 num sm:text-[26px]">{value}</p>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </>
  );
  const cls = "group block min-w-0 rounded-xl border border-[var(--line)] bg-white px-4 py-4 shadow-[var(--shadow-card)] sm:px-5";
  return href ? <Link href={href} className={cx(cls, "transition-colors hover:bg-[#fbfcfe]")}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** Variation en pourcentage par rapport à une période de référence. */
export function Delta({ cur, prev, suffix = "vs mois précédent", invert }: { cur: number; prev: number; suffix?: string; invert?: boolean }) {
  if (!prev) return <span className="text-slate-400">Pas de référence le mois précédent</span>;
  const d = ((cur - prev) / prev) * 100;
  if (Math.abs(d) < 0.05) return <span className="text-slate-500">Stable {suffix}</span>;
  const good = invert ? d < 0 : d > 0;
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cx("num rounded px-1 font-medium", good ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>
        {d > 0 ? "+" : "−"}{Math.abs(d).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %
      </span>
      <span className="text-slate-500">{suffix}</span>
    </span>
  );
}

const BADGE = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  orange: "bg-amber-50 text-amber-800 ring-amber-600/20",
  orangeStrong: "bg-orange-50 text-orange-800 ring-orange-600/25",
  red: "bg-red-50 text-red-700 ring-red-600/15",
  gray: "bg-slate-50 text-slate-600 ring-slate-500/20",
  blue: "bg-brand-50 text-brand-700 ring-brand-600/15",
  ink: "bg-white text-ink-800 ring-slate-300",
};
const DOT = { green: "bg-emerald-500", orange: "bg-amber-500", orangeStrong: "bg-orange-500", red: "bg-red-500", gray: "bg-slate-400", blue: "bg-brand-500", ink: "bg-ink-700" };
export type Tone = keyof typeof BADGE;
export function Badge({ tone = "gray", children, title, dot }: { tone?: Tone; children: React.ReactNode; title?: string; dot?: boolean }) {
  return (
    <span title={title} className={cx("inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", BADGE[tone])}>
      {dot && <span className={cx("h-1.5 w-1.5 rounded-full", DOT[tone])} />}
      {children}
    </span>
  );
}
/** Statut : point coloré + libellé (lecture immédiate, sans saturer la page de couleurs). */
export function Status({ tone = "gray", children }: { tone?: Tone; children: React.ReactNode }) {
  return <Badge tone={tone} dot>{children}</Badge>;
}

export function Progress({ value, max, className, tone = "brand" }: { value: number; max: number; className?: string; tone?: "brand" | "green" }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className={cx("progress", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <span style={{ width: `${pct}%`, background: tone === "green" ? "#12b76a" : undefined }} />
    </div>
  );
}

/** Liste de propriétés « libellé : valeur » (panneaux de détail). */
export function Dl({ items, className }: { items: [React.ReactNode, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cx("divide-y divide-[var(--line-soft)]", className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
          <dt className="shrink-0 text-slate-500">{k}</dt>
          <dd className="min-w-0 text-right font-medium text-ink-900">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: React.ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="scroll-thin mb-6 flex gap-5 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--line)]">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cx("min-h-11 whitespace-nowrap border-b-2 px-0.5 py-2.5 text-sm font-medium transition-colors duration-150 cursor-pointer",
            value === t.id ? "border-ink-900 text-ink-900" : "border-transparent text-slate-500 hover:text-slate-800")}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center animate-fade-in">
      {icon && <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line)] bg-white text-slate-500 shadow-[var(--shadow-card)] [&>svg]:h-5 [&>svg]:w-5">{icon}</div>}
      <p className="text-sm font-semibold text-ink-900">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ==========================================================================
   Chargement
   ========================================================================== */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx("skeleton", className)} />;
}

/** Squelette de page (en-tête, indicateurs, tableau) affiché pendant le chargement. */
export function Spinner({ label = "Chargement…", compact }: { label?: string; compact?: boolean }) {
  if (compact) return <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin text-brand-600" /> {label}</div>;
  return (
    <div role="status" aria-live="polite" className="animate-fade-in">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-7 w-56" />
      <Skeleton className="mt-2.5 h-4 w-80 max-w-full" />
      <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="bg-white p-5"><Skeleton className="h-3 w-24" /><Skeleton className="mt-4 h-7 w-32" /></div>)}
      </div>
      <div className="mt-6 rounded-xl border border-[var(--line)] bg-white p-5">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-4 border-b border-[var(--line-soft)] py-3.5 last:border-0">
            <Skeleton className="h-8 w-8 rounded-full" /><Skeleton className="h-3.5 flex-1" /><Skeleton className="hidden h-3.5 w-28 sm:block" /><Skeleton className="h-3.5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Alert({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "success"; children: React.ReactNode }) {
  const t = {
    info: ["bg-brand-50/60 border-brand-200/80 text-brand-900", <Info key="i" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />],
    warn: ["bg-amber-50/80 border-amber-200 text-amber-900", <AlertTriangle key="w" className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />],
    error: ["bg-red-50 border-red-200 text-red-800", <XCircle key="e" className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />],
    success: ["bg-emerald-50 border-emerald-200 text-emerald-900", <CheckCircle2 key="s" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />],
  }[tone] as [string, React.ReactNode];
  return <div role={tone === "error" ? "alert" : undefined} className={cx("flex gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-relaxed animate-fade-in", t[0])}>{t[1]}<div className="min-w-0">{children}</div></div>;
}

/* ==========================================================================
   Tableaux : tri et pagination
   ========================================================================== */
export type SortDir = "asc" | "desc";
/** Tri et pagination côté client pour les tableaux de gestion. */
export function useTable<T>(rows: T[], opts: { sort?: Record<string, (r: T) => string | number>; initial?: [string, SortDir]; pageSize?: number } = {}) {
  const [sort, setSort] = useState<[string, SortDir] | null>(opts.initial || null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(opts.pageSize || 25);
  const sorted = useMemo(() => {
    if (!sort || !opts.sort?.[sort[0]]) return rows;
    const get = opts.sort[sort[0]];
    const k = sort[1] === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = get(a), y = get(b);
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "fr", { numeric: true })) * k;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const cur = Math.min(page, pages);
  useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);
  return {
    rows: sorted.slice((cur - 1) * pageSize, cur * pageSize),
    all: sorted, total: rows.length, page: cur, pages, pageSize,
    setPage, setPageSize: (n: number) => { setPageSize(n); setPage(1); },
    sort, setSort: (s: [string, SortDir] | null) => { setSort(s); setPage(1); },
    toggle: (key: string) => setSort((s) => (s?.[0] === key ? (s[1] === "asc" ? [key, "desc"] : null) : [key, "asc"])),
  };
}

/** En-tête de colonne triable. */
export function SortTh({ label, k, t, right, className }: { label: React.ReactNode; k: string; t: { sort: [string, SortDir] | null; toggle: (k: string) => void }; right?: boolean; className?: string }) {
  const on = t.sort?.[0] === k ? t.sort[1] : null;
  return (
    <th className={cx(right && "r", className)} aria-sort={on === "asc" ? "ascending" : on === "desc" ? "descending" : "none"}>
      <button type="button" onClick={() => t.toggle(k)} className={cx("inline-flex items-center gap-1 hover:text-ink-900 cursor-pointer", right && "flex-row-reverse", on && "text-ink-900")}>
        {label}
        {on === "asc" ? <ChevronUp className="h-3.5 w-3.5" /> : on === "desc" ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronsUpDown className="h-3.5 w-3.5 opacity-40" />}
      </button>
    </th>
  );
}

export function Pagination({ t, label = "lignes" }: { t: { page: number; pages: number; total: number; pageSize: number; setPage: (n: number) => void; setPageSize: (n: number) => void }; label?: string }) {
  if (t.total <= 10) return null;
  const from = (t.page - 1) * t.pageSize + 1;
  const to = Math.min(t.total, t.page * t.pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line-soft)] px-4 py-3 text-xs text-slate-500 sm:px-5">
      <span className="num">{from}–{to} sur {t.total} {label}</span>
      <div className="flex items-center gap-2">
        <select aria-label="Lignes par page" value={t.pageSize} onChange={(e) => t.setPageSize(Number(e.target.value))} className="min-h-9 rounded-lg border border-[#d0d5dd] bg-white px-2 text-xs cursor-pointer sm:min-h-8">
          {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
        </select>
        <button aria-label="Page précédente" disabled={t.page <= 1} onClick={() => t.setPage(t.page - 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#d0d5dd] bg-white hover:bg-slate-50 disabled:opacity-40 sm:h-8 sm:w-8 cursor-pointer"><ChevronLeft className="h-4 w-4" /></button>
        <span className="num min-w-[48px] text-center font-medium text-slate-700">{t.page} / {t.pages}</span>
        <button aria-label="Page suivante" disabled={t.page >= t.pages} onClick={() => t.setPage(t.page + 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#d0d5dd] bg-white hover:bg-slate-50 disabled:opacity-40 sm:h-8 sm:w-8 cursor-pointer"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

/* ==========================================================================
   Fenêtres : modale et panneau latéral
   ========================================================================== */
function useOverlay(open: boolean, onClose: () => void, box: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Focus initial dans la fenêtre (sauf si un champ a déjà autoFocus)
    requestAnimationFrame(() => {
      if (box.current && !box.current.contains(document.activeElement)) {
        (box.current.querySelector<HTMLElement>("input,select,textarea") || box.current.querySelector<HTMLElement>("button"))?.focus();
      }
    });
    return () => { window.removeEventListener("keydown", h); document.body.style.overflow = overflow; prev?.focus?.(); };
  }, [open, onClose, box]);
}

export function Modal({ open, onClose, title, children, footer, size = "md" }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; size?: "sm" | "md" | "lg" | "xl" }) {
  const box = useRef<HTMLDivElement>(null);
  useOverlay(open, onClose, box);
  if (!open) return null;
  const w = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl", xl: "sm:max-w-5xl" }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-ink-950/45 animate-fade-in sm:items-start sm:p-4 sm:pt-16" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} className={cx("anim-in flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-[var(--shadow-overlay)] sm:max-h-none sm:rounded-xl", w)}>
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] px-5 py-3.5 sm:px-6">
          <h2 className="text-base font-semibold text-ink-900">{title}</h2>
          <button onClick={onClose} aria-label="Fermer" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-5 py-5 sm:max-h-[70vh] sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--line-soft)] bg-[#fbfcfd] px-5 py-3 sm:rounded-b-xl sm:px-6 [&>*]:flex-1 sm:[&>*]:flex-none">{footer}</div>}
      </div>
    </div>
  );
}

/**
 * Panneau latéral de détail : on consulte une ligne sans quitter la liste
 * (le défilement et les filtres restent en place).
 */
export function Drawer({ open, onClose, title, subtitle, children, footer, width = "md" }: {
  open: boolean; onClose: () => void; title: React.ReactNode; subtitle?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; width?: "md" | "lg";
}) {
  const box = useRef<HTMLDivElement>(null);
  useOverlay(open, onClose, box);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink-950/30 animate-fade-in" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "Détail"}
        className={cx("flex h-full w-full flex-col bg-white shadow-[var(--shadow-overlay)] animate-slide-left", width === "lg" ? "sm:max-w-2xl" : "sm:max-w-[460px]")}>
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line-soft)] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-ink-900">{title}</h2>
            {subtitle && <div className="mt-0.5 text-sm text-slate-500">{subtitle}</div>}
          </div>
          <button onClick={onClose} aria-label="Fermer le panneau" className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"><X className="h-5 w-5" /></button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap gap-2 border-t border-[var(--line-soft)] bg-[#fbfcfd] px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-6 [&>*]:flex-1">{footer}</div>}
      </div>
    </div>
  );
}

/* ==========================================================================
   Notifications & confirmations
   ========================================================================== */
type Toast = { id: number; tone: "success" | "error" | "info" | "warn"; text: string };
type ConfirmOpts = { title: string; text: React.ReactNode; confirm?: string; danger?: boolean };
const UiCtx = createContext<{ toast: (tone: Toast["tone"], text: string) => void; confirm: (o: ConfirmOpts) => Promise<boolean> } | null>(null);

export function UiProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [conf, setConf] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const seq = useRef(0);
  const toast = useCallback((tone: Toast["tone"], text: string) => {
    const id = ++seq.current;
    setToasts((t) => [...t, { id, tone, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 7000 : 4000);
  }, []);
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setConf({ ...o, resolve })), []);
  const close = (v: boolean) => { conf?.resolve(v); setConf(null); };
  const icon = { success: <CheckCircle2 className="h-5 w-5 text-emerald-400" />, error: <XCircle className="h-5 w-5 text-red-400" />, info: <Info className="h-5 w-5 text-brand-300" />, warn: <AlertTriangle className="h-5 w-5 text-amber-400" /> };
  return (
    <UiCtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="no-print fixed inset-x-4 bottom-20 z-[60] flex flex-col gap-2 sm:bottom-5 sm:left-auto sm:right-5 sm:w-[380px] lg:bottom-5" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role={t.tone === "error" ? "alert" : "status"} className="anim-in flex items-start gap-3 rounded-xl bg-ink-900 px-4 py-3 text-sm text-slate-100 shadow-[var(--shadow-overlay)]">
            {icon[t.tone]}<span className="flex-1 leading-relaxed">{t.text}</span>
            <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="text-slate-400 hover:text-white cursor-pointer" aria-label="Fermer"><X className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      <Modal open={!!conf} onClose={() => close(false)} title={conf?.title || ""} size="sm"
        footer={<><Button variant="secondary" onClick={() => close(false)}>Annuler</Button><Button variant={conf?.danger ? "danger" : "primary"} onClick={() => close(true)}>{conf?.confirm || "Confirmer"}</Button></>}>
        <div className="text-sm leading-relaxed text-slate-600">{conf?.text}</div>
      </Modal>
    </UiCtx.Provider>
  );
}

export function useUi() {
  const c = useContext(UiCtx);
  if (!c) throw new Error("UiProvider manquant");
  return c;
}

/** Petit hook de chargement de données. */
export function useLoad<T>(fn: () => Promise<T>, deps: React.DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fn().then((d) => { if (alive) { setData(d); setError(null); } })
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, loading, reload: () => setTick((t) => t + 1), setData };
}
