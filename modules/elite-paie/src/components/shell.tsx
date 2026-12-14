"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard, Users, FileText, History, UsersRound, FileSignature, CalendarDays, FolderLock, Landmark,
  BookOpen, Building2, UserCog, LogOut, Menu, X, Lock, ChevronDown, Plus, ChevronLeft, ChevronRight, Check, Bell,
  Search, HelpCircle, Library, CornerDownLeft, User, MoreHorizontal, Upload, Calculator, Zap, ArrowRight,
} from "lucide-react";
import { EliteLogo } from "./logo";
import { useApp } from "./app-context";
import { Button, Field, Input, Modal, cx, useUi } from "./ui";
import { apiFetch } from "@/lib/client";
import { MOIS } from "@/lib/hr";
import { PLANS, Permission, ROLES, RH_PERMS } from "@/lib/permissions";
import { homeFor } from "@/lib/nav";
import { GLOSSAIRE } from "@/lib/glossaire";
import { triggerQuickAction } from "@/lib/quick-action";
import { goTo } from "@/lib/base-path";

interface NavItem { href: string; label: string; icon: React.ElementType; perm: Permission; desc: string }
const NAV: { id: string; title: string; items: NavItem[] }[] = [
  { id: "paie", title: "Paie", items: [
    { href: "/tableau-de-bord", label: "Tableau de bord", icon: LayoutDashboard, perm: "dashboard.view", desc: "Indicateurs du mois et clôture de la paie" },
    { href: "/employes", label: "Employés", icon: Users, perm: "employees.view", desc: "Fiches du personnel" },
    { href: "/bulletins", label: "Paie du mois", icon: FileText, perm: "payroll.view", desc: "Saisie, calcul et génération des bulletins" },
    { href: "/historique", label: "Registre des bulletins", icon: History, perm: "history.view", desc: "Bulletins archivés et états récapitulatifs" },
  ] },
  { id: "rh", title: "Ressources humaines", items: [
    { href: "/contrats", label: "Contrats", icon: FileSignature, perm: "contracts.view", desc: "CDI, CDD, stages et périodes d'essai" },
    { href: "/conges", label: "Congés & absences", icon: CalendarDays, perm: "leaves.view", desc: "Demandes, soldes et calendrier" },
    { href: "/documents", label: "Coffre-fort", icon: FolderLock, perm: "documents.view", desc: "Documents du personnel chiffrés" },
  ] },
  { id: "obligations", title: "Obligations", items: [
    { href: "/declarations", label: "Déclarations", icon: Landmark, perm: "declarations.view", desc: "CNSS, ITS, CAMU, TUS et DAS" },
    { href: "/comptabilite", label: "Comptabilité OHADA", icon: BookOpen, perm: "accounting.view", desc: "Écritures de paie SYSCOHADA" },
  ] },
  { id: "referentiel", title: "Référentiel", items: [
    { href: "/base-reglementaire", label: "Base réglementaire", icon: Library, perm: "payroll.view", desc: "Conventions, classifications, grilles et textes sources" },
  ] },
  { id: "admin", title: "Administration", items: [
    { href: "/entreprise", label: "Mon entreprise", icon: Building2, perm: "company.manage", desc: "Identité, paramètres de paie, barèmes, abonnement" },
    { href: "/equipe", label: "Équipe & permissions", icon: UsersRound, perm: "team.manage", desc: "Utilisateurs, rôles et journal d'activité" },
  ] },
];
const ALL_ITEMS = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));
const COLLAPSE_KEY = "g7m_paie_nav_replie"; // préfixe propre : l'original (/paie) partage la même adresse

/** Actions de création accessibles partout (menu « Nouveau » et recherche). */
interface QuickAction { key: string; path: string; label: string; desc: string; icon: React.ElementType; perm: Permission }
const ACTIONS: QuickAction[] = [
  { key: "nouveau", path: "/employes", label: "Nouvel employé", desc: "Créer une fiche salarié", icon: User, perm: "employees.edit" },
  { key: "saisie", path: "/bulletins", label: "Saisir la paie du mois", desc: "Heures, primes et retenues de la période", icon: Calculator, perm: "payroll.edit" },
  { key: "nouveau", path: "/conges", label: "Demande de congé", desc: "Enregistrer une absence ou un congé", icon: CalendarDays, perm: "leaves.edit" },
  { key: "nouveau", path: "/contrats", label: "Nouveau contrat", desc: "CDI, CDD, stage ou avenant", icon: FileSignature, perm: "contracts.edit" },
  { key: "nouveau", path: "/documents", label: "Déposer un document", desc: "Pièce chiffrée dans le coffre-fort", icon: FolderLock, perm: "documents.edit" },
  { key: "import", path: "/employes", label: "Importer des employés", desc: "Fichier Excel du personnel", icon: Upload, perm: "employees.edit" },
];

function useVisibleNav() {
  const { me, can } = useApp();
  const rhLocked = !PLANS[me.plan].rh;
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(i.perm) || (rhLocked && RH_PERMS.includes(i.perm) && me.role === "admin")) }))
    .filter((g) => g.items.length);
}
const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/");

export function AppShell({ children }: { children: React.ReactNode }) {
  const { me, can } = useApp();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState<string[]>([]);
  const [search, setSearch] = useState(false);
  const [help, setHelp] = useState(false);
  const groups = useVisibleNav();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { try { setReplies(JSON.parse(localStorage.getItem(COLLAPSE_KEY) || "[]")); } catch { /* préférences absentes */ } }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearch(true); }
      // « / » ouvre la recherche, comme sur les consoles financières (hors champ de saisie)
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(tag) && !(e.target as HTMLElement)?.isContentEditable) { e.preventDefault(); setSearch(true); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  const toggleGroup = (id: string) => {
    const v = replies.includes(id) ? replies.filter((x) => x !== id) : [...replies, id];
    setReplies(v);
    localStorage.setItem(COLLAPSE_KEY, JSON.stringify(v));
  };

  // Barre latérale à la charte GroupSystem (G7M ERP, public/app.css .lat / .dep-tete / .dep-sous) :
  // les départements de GroupSystem, Ressources humaines ouvert sur Elite Paie et ses rubriques.
  const nav = (
    <nav aria-label="Navigation principale" className="scroll-dark flex-1 overflow-y-auto px-2.5 pb-4 pt-2">
      <div className="mx-2.5 mb-1.5 mt-4 text-[11px] font-bold uppercase tracking-[0.8px] text-[#8fa2c4]">Départements</div>
      <a href="/#/compta/tableau" className="flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 text-[14.5px] font-semibold text-[#e6ecf6] no-underline hover:bg-white/[0.07]">
        <Calculator className="h-5 w-5 shrink-0" /><span className="flex-1 truncate">Comptabilité et finances</span>
      </a>
      <div className="flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 text-[14.5px] font-semibold text-white">
        <UsersRound className="h-5 w-5 shrink-0" /><span className="flex-1 truncate">Ressources humaines</span><ChevronDown className="h-4 w-4 opacity-70" />
      </div>
      <div className="ml-2.5 border-l border-white/[0.12] pb-1.5 pl-3">
        <div className="mx-2.5 mb-0.5 mt-1.5 text-[11px] font-bold uppercase tracking-[0.6px] text-[#f9a76f]">Elite Paie</div>
        {groups.map((g) => {
          const replie = replies.includes(g.id) && !g.items.some((i) => isActive(path, i.href));
          return (
            <div key={g.id} className="pt-1.5">
              <button onClick={() => toggleGroup(g.id)} aria-expanded={!replie}
                className="group flex w-full items-center justify-between rounded-md px-2.5 pb-0.5 pt-1 text-[11px] font-bold uppercase tracking-[0.6px] text-[#8fa2c4] hover:text-white cursor-pointer">
                {g.title}
                <ChevronDown className={cx("h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100", replie && "-rotate-90 opacity-100")} />
              </button>
              <div className={cx("grid transition-[grid-template-rows] duration-200", replie ? "grid-rows-[0fr]" : "grid-rows-[1fr]")}>
                <ul className="space-y-px overflow-hidden">
                  {g.items.map((i) => {
                    const locked = !can(i.perm);
                    const active = isActive(path, i.href);
                    const Icon = i.icon;
                    return (
                      <li key={i.href}>
                        <Link href={locked ? "/entreprise?tab=abonnement" : i.href} tabIndex={replie ? -1 : undefined}
                          title={locked ? "Module inclus à partir du plan Business" : i.desc}
                          aria-current={active ? "page" : undefined}
                          className={cx("group flex min-h-11 items-center gap-2.5 rounded-[7px] px-2.5 text-[14px] no-underline transition-colors duration-150 lg:min-h-9",
                            active ? "bg-white font-bold text-ink-900" : "text-[#c9d4e7] hover:bg-white/[0.07] hover:text-white",
                            locked && "opacity-60")}>
                          <Icon className={cx("h-[17px] w-[17px] shrink-0", active ? "text-g7m-500" : "text-[#8fa2c4] group-hover:text-white")} />
                          <span className="flex-1 truncate">{i.label}</span>
                          {locked && <Lock className="h-3.5 w-3.5" />}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
      {/* Même liste que le menu de GroupSystem : Comptabilité, Ressources humaines, Secrétariat de direction. */}
      <a href="/#/module/secretariat" className="flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 text-[14.5px] font-medium text-[#aebbd3] no-underline hover:bg-white/[0.07]">
        <FileText className="h-5 w-5 shrink-0" /><span className="flex-1 truncate">Secrétariat de direction</span>
        <small className="shrink-0 rounded-[10px] border border-white/[0.18] px-1.5 text-[10px] text-[#8fa2c4]">Bientôt</small>
      </a>
    </nav>
  );

  return (
    <div className="min-h-screen lg:pl-[272px]">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-700 focus:shadow-lg">Aller au contenu</a>
      {/* Barre latérale claire */}
      <aside className={cx("no-print fixed inset-y-0 left-0 z-50 flex w-[284px] max-w-[86vw] flex-col bg-ink-900 text-[#dbe3f1] transition-transform duration-300 ease-out lg:w-[272px] lg:translate-x-0",
        open ? "translate-x-0 shadow-2xl" : "-translate-x-full")}>
        <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-white/[0.08] px-3.5">
          <Link href={homeFor(me.perms)} aria-label="Accueil Elite Paie (GroupSystem)" className="rounded-lg no-underline"><EliteLogo dark /></Link>
          <button className="flex h-10 w-10 items-center justify-center rounded-lg text-white hover:bg-white/10 lg:hidden cursor-pointer" onClick={() => setOpen(false)} aria-label="Fermer le menu"><X className="h-5 w-5" /></button>
        </div>
        <div className="pt-3"><CompanySwitcher /></div>
        {nav}
        <div className="border-t border-white/[0.08] px-4 py-3 text-[11px] text-[#9fb0cf]">
          <span className="font-semibold text-white">{ROLES[me.role]}</span> · Plan {PLANS[me.plan].label}
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-40 bg-ink-950/40 animate-fade-in lg:hidden" onClick={() => setOpen(false)} />}

      {/* Barre supérieure */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--line)] bg-white/90 backdrop-blur-md">
        <div className="flex h-[60px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
          <button className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer" onClick={() => setOpen(true)} aria-label="Ouvrir le menu"><Menu className="h-5 w-5" /></button>
          <nav aria-label="Fil d'Ariane" className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap text-sm text-[#5d6879] xl:flex">
            <a href="/#/compta/tableau" className="hover:underline">GroupSystem</a><ChevronRight className="h-3.5 w-3.5" />
            <span>Ressources humaines</span><ChevronRight className="h-3.5 w-3.5" /><b className="text-[#1b2433]">Elite Paie</b>
          </nav>
          <button onClick={() => setSearch(true)} aria-label="Rechercher (Ctrl+K)"
            className="hidden h-9 min-w-0 w-[min(30rem,42vw)] xl:w-[min(22rem,24vw)] items-center gap-2 rounded-lg border border-transparent bg-slate-100/80 px-3 text-sm text-slate-500 transition-colors hover:border-[var(--line)] hover:bg-white md:flex cursor-pointer">
            <Search className="h-4 w-4 shrink-0" /><span className="flex-1 truncate text-left">Rechercher un salarié, une page, une action…</span>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-medium text-slate-500">Ctrl K</kbd>
          </button>
          <div className="flex-1" />
          <button onClick={() => setSearch(true)} aria-label="Rechercher" className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:hidden cursor-pointer"><Search className="h-5 w-5" /></button>
          <div className="hidden sm:block"><PeriodPicker /></div>
          <QuickCreate />
          <button onClick={() => setHelp(true)} aria-label="Aide et glossaire" className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ink-900 sm:flex cursor-pointer"><HelpCircle className="h-[18px] w-[18px]" /></button>
          <NotificationBell />
          <ProfileMenu onHelp={() => setHelp(true)} />
        </div>
        <div className="flex justify-center border-t border-[var(--line-soft)] px-3 py-2 sm:hidden"><PeriodPicker /></div>
      </header>
      <main id="contenu" className="mx-auto max-w-[1320px] px-4 pb-28 pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pb-12">
        <div key={path} className="page-in">{children}</div>
      </main>
      <MobileTabBar onMenu={() => setOpen(true)} />
      <SearchPalette open={search} onClose={() => setSearch(false)} />
      <HelpPanel open={help} onClose={() => setHelp(false)} />
    </div>
  );
}

/** Menu « Nouveau » : créer sans passer par la navigation. */
function QuickCreate() {
  const { can } = useApp();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const items = ACTIONS.filter((a) => can(a.perm));
  if (!items.length) return null;
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" aria-label="Créer"
        className="flex h-11 w-11 items-center justify-center gap-1.5 rounded-lg bg-g7m-500 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-g7m-600 sm:h-9 sm:w-auto sm:px-3 cursor-pointer">
        <Plus className="h-4 w-4" /><span className="hidden sm:inline">Nouveau</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div role="menu" className="anim-in fixed inset-x-3 top-16 z-40 overflow-hidden rounded-xl border border-[var(--line)] bg-white p-1.5 shadow-[var(--shadow-raised)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80">
            {items.map((a) => {
              const Icon = a.icon;
              return (
                <button key={a.path + a.key} role="menuitem" onClick={() => { setOpen(false); triggerQuickAction(a.path, a.key, router.push); }}
                  className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50 cursor-pointer">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-white text-slate-500"><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink-900">{a.label}</span>
                    <span className="block truncate text-xs text-slate-500">{a.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/** Barre d'onglets mobile : accès direct aux écrans les plus utilisés. */
function MobileTabBar({ onMenu }: { onMenu: () => void }) {
  const { can } = useApp();
  const path = usePathname();
  const items = ALL_ITEMS.filter((i) => ["/tableau-de-bord", "/employes", "/bulletins", "/conges"].includes(i.href) && can(i.perm));
  const short: Record<string, string> = { "/tableau-de-bord": "Accueil", "/employes": "Employés", "/bulletins": "Paie", "/conges": "Congés" };
  return (
    <nav aria-label="Navigation rapide" className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line)] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <ul className="flex">
        {items.map((i) => {
          const Icon = i.icon;
          const active = isActive(path, i.href);
          return (
            <li key={i.href} className="flex-1">
              <Link href={i.href} aria-current={active ? "page" : undefined} className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium", active ? "text-ink-900" : "text-slate-500")}>
                <Icon className={cx("h-5 w-5", active && "text-brand-600")} />{short[i.href]}
              </Link>
            </li>
          );
        })}
        <li className="flex-1">
          <button onClick={onMenu} className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 cursor-pointer"><MoreHorizontal className="h-5 w-5" />Plus</button>
        </li>
      </ul>
    </nav>
  );
}

type Hit = { key: string; label: string; sub: string; icon: React.ElementType; group: string; run: () => void; hint?: string };
/** Recherche globale (Ctrl+K ou /) : salariés, actions, pages et définitions. */
function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { can } = useApp();
  const router = useRouter();
  const groups = useVisibleNav();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [emps, setEmps] = useState<any[] | null>(null);
  const [def, setDef] = useState<{ terme: string; def: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!open) return;
    setQ(""); setSel(0); setDef(null);
    setTimeout(() => input.current?.focus(), 10);
    if (can("employees.view")) apiFetch("/api/employees").then((r) => setEmps(r.employees)).catch(() => setEmps([]));
  }, [open, can]);
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const hits: Hit[] = useMemo(() => {
    const s = norm(q.trim());
    const match = (t: string) => !s || norm(t).includes(s);
    const people = !s ? [] : (emps || []).filter((e) => match(`${e.nom} ${e.prenom} ${e.matricule} ${e.poste} ${e.departement}`)).slice(0, 6)
      .map((e) => ({ key: `e-${e.id}`, group: "Salariés", label: `${e.nom} ${e.prenom}`, sub: `${e.matricule} · ${e.poste || "Poste non renseigné"}${e.statut !== "actif" ? " · inactif" : ""}`, icon: User,
        run: () => router.push(`/employes?fiche=${e.id}`) }));
    const actions = ACTIONS.filter((a) => can(a.perm) && match(`${a.label} ${a.desc} créer nouveau ajouter`)).slice(0, s ? 4 : 6)
      .map((a) => ({ key: `a-${a.path}-${a.key}`, group: "Actions", label: a.label, sub: a.desc, icon: a.icon, run: () => triggerQuickAction(a.path, a.key, router.push) }));
    const pages = groups.flatMap((g) => g.items.map((i) => ({ key: i.href, group: "Pages", label: i.label, sub: `${g.title} · ${i.desc}`, icon: i.icon, run: () => router.push(i.href) })))
      .filter((h) => match(`${h.label} ${h.sub}`)).slice(0, s ? 6 : 20);
    const terms = !s ? [] : Object.values(GLOSSAIRE).filter((g) => match(`${g.terme} ${g.def}`)).slice(0, 3)
      .map((g) => ({ key: `t-${g.terme}`, group: "Définitions", label: g.terme, sub: g.def, icon: HelpCircle, hint: "def", run: () => setDef(g) }));
    return [...people, ...actions, ...pages, ...terms];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, emps, groups, can]);
  useEffect(() => setSel(0), [q]);
  useEffect(() => { list.current?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" }); }, [sel]);
  const go = (h?: Hit) => {
    if (!h) return;
    if (h.hint === "def") { h.run(); return; }
    onClose();
    h.run();
  };
  if (!open) return null;
  let last = "";
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-ink-950/40 p-3 pt-[10vh] animate-fade-in" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Recherche" className="anim-in w-full max-w-xl overflow-hidden rounded-xl bg-white shadow-[var(--shadow-overlay)] ring-1 ring-black/5">
        <div className="flex items-center gap-3 border-b border-[var(--line-soft)] px-4">
          <Search className="h-5 w-5 text-slate-400" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setDef(null); }} placeholder="Salarié, matricule, action, page, terme (ITS, CNSS…)"
            aria-label="Rechercher" className="h-14 flex-1 bg-transparent text-[15px] text-ink-900 placeholder:text-slate-400 focus:outline-none focus-visible:shadow-none"
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, hits.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
              if (e.key === "Enter") go(hits[sel]);
            }} />
          <button onClick={onClose} className="rounded-md border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 cursor-pointer">Échap</button>
        </div>
        {def && (
          <div className="border-b border-[var(--line-soft)] bg-brand-50/50 px-5 py-4">
            <p className="text-sm font-semibold text-ink-900">{def.terme}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{def.def}</p>
          </div>
        )}
        <ul ref={list} className="scroll-thin max-h-[56vh] overflow-y-auto p-2" role="listbox" aria-label="Résultats">
          {!hits.length && <li className="px-3 py-10 text-center text-sm text-slate-500">Aucun résultat pour « {q} ».</li>}
          {hits.map((h, i) => {
            const Icon = h.icon;
            const head = h.group !== last ? (last = h.group) : null;
            return (
              <React.Fragment key={h.key}>
                {head && <li role="presentation" className="px-3 pb-1 pt-3 text-[11px] font-medium uppercase tracking-[0.08em] text-slate-400 first:pt-1">{head}</li>}
                <li role="option" aria-selected={i === sel} data-i={i}>
                  <button onMouseEnter={() => setSel(i)} onClick={() => go(h)}
                    className={cx("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left cursor-pointer", i === sel ? "bg-slate-100" : "hover:bg-slate-50")}>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-white text-slate-500"><Icon className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink-900">{h.label}</span>
                      <span className={cx("block text-xs text-slate-500", h.hint === "def" ? "line-clamp-1" : "truncate")}>{h.sub}</span>
                    </span>
                    {i === sel && (h.hint === "def" ? <ArrowRight className="h-4 w-4 text-slate-400" /> : <CornerDownLeft className="h-4 w-4 text-slate-400" />)}
                  </button>
                </li>
              </React.Fragment>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 border-t border-[var(--line-soft)] bg-[#fbfcfd] px-4 py-2 text-[11px] text-slate-500">
          <span><kbd className="rounded border border-slate-200 bg-white px-1">↑</kbd> <kbd className="rounded border border-slate-200 bg-white px-1">↓</kbd> naviguer</span>
          <span><kbd className="rounded border border-slate-200 bg-white px-1">Entrée</kbd> ouvrir</span>
          <span className="hidden sm:inline"><kbd className="rounded border border-slate-200 bg-white px-1">/</kbd> ou <kbd className="rounded border border-slate-200 bg-white px-1">Ctrl K</kbd> depuis n'importe quelle page</span>
        </div>
      </div>
    </div>
  );
}

/** Panneau d'aide : glossaire des notions de paie et raccourcis. */
function HelpPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-ink-950/40 animate-fade-in" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label="Aide" className="flex h-full w-full max-w-md flex-col bg-white shadow-[var(--shadow-overlay)] animate-fade-up">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink-900">Aide et glossaire</h2>
            <p className="text-xs text-slate-500">Les notions de paie utilisées dans Elite Paie (GroupSystem)</p>
          </div>
          <button onClick={onClose} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"><X className="h-5 w-5" /></button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-6 py-5">
          <dl className="space-y-4">
            {Object.values(GLOSSAIRE).map((g) => (
              <div key={g.terme} className="border-b border-slate-100 pb-4 last:border-0">
                <dt className="text-sm font-semibold text-ink-900">{g.terme}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-slate-600">{g.def}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-700">Raccourcis</p>
            <p className="mt-1"><kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5">Ctrl K</kbd> recherche globale · <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5">Échap</kbd> fermer une fenêtre</p>
            <p className="mt-3">Les taux, plafonds et barèmes appliqués sont ceux de <Link href="/entreprise?tab=parametres" onClick={onClose} className="font-medium text-brand-700 hover:underline">Mon entreprise › Paramètres de paie</Link>. Vérifiez-les avec les textes en vigueur.</p>
          </div>
        </div>
      </aside>
    </div>
  );
}

function ProfileMenu({ onHelp }: { onHelp: () => void }) {
  const { me } = useApp();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const logout = async () => {
    await apiFetch("/api/auth/logout", { body: {} }).catch(() => undefined);
    goTo("/connexion");
  };
  const initials = (me.user.name || me.user.email).split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Mon profil"
        className="flex h-11 items-center gap-1 rounded-lg pl-1 pr-1 hover:bg-slate-100 sm:h-9 cursor-pointer">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-[11px] font-semibold text-brand-800">{initials}</span>
        <ChevronDown className="hidden h-4 w-4 text-slate-400 sm:block" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="anim-in absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-xl border border-[var(--line)] bg-white shadow-[var(--shadow-raised)]">
            <div className="border-b border-slate-100 px-4 py-3.5">
              <p className="truncate text-sm font-semibold text-ink-900">{me.user.name}</p>
              <p className="truncate text-xs text-slate-500">{me.user.email}</p>
              <p className="mt-2 truncate text-xs text-slate-500"><Building2 className="mr-1 inline h-3.5 w-3.5" />{me.company?.raison_sociale} · {ROLES[me.role]}</p>
            </div>
            <div className="p-1.5">
              <Link href="/compte" className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-sm text-slate-700 hover:bg-slate-50"><UserCog className="h-4 w-4 text-slate-400" />Mon compte et sécurité</Link>
              <button onClick={() => { setOpen(false); onHelp(); }} className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"><HelpCircle className="h-4 w-4 text-slate-400" />Aide et glossaire</button>
              <button onClick={logout} className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-sm text-red-600 hover:bg-red-50 cursor-pointer"><LogOut className="h-4 w-4" />Déconnexion</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

type Notif = { id: string; niveau: "urgent" | "attention" | "info"; titre: string; texte: string; lien: string };
const LUES_KEY = "g7m_paie_notifs_lues";

/** Cloche des échéances : alertes calculées par le serveur, marquées lues dans ce navigateur. */
function NotificationBell() {
  const { me } = useApp();
  const path = usePathname();
  const [items, setItems] = useState<Notif[]>([]);
  const [lues, setLues] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const key = `${LUES_KEY}_${me.company?.id}`;
  useEffect(() => {
    try { setLues(JSON.parse(localStorage.getItem(key) || "[]")); } catch { setLues([]); }
    apiFetch("/api/notifications").then((r) => setItems(r.notifications)).catch(() => undefined);
  }, [key, path]);
  useEffect(() => setOpen(false), [path]);
  const nonLues = items.filter((n) => !lues.includes(n.id));
  const urgentes = nonLues.filter((n) => n.niveau === "urgent").length;
  const marquer = (ids: string[]) => {
    const v = Array.from(new Set([...lues.filter((x) => items.some((n) => n.id === x)), ...ids]));
    setLues(v);
    localStorage.setItem(key, JSON.stringify(v));
  };
  const TONE = { urgent: "border-l-red-500 bg-red-50/50", attention: "border-l-amber-500 bg-amber-50/40", info: "border-l-brand-500" };
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Notifications${nonLues.length ? ` (${nonLues.length} non lues)` : ""}`}
        className="relative flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ink-900 sm:h-9 sm:w-9 cursor-pointer">
        <Bell className="h-[18px] w-[18px]" />
        {nonLues.length > 0 && (
          <span className={cx("absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ring-2 ring-white", urgentes ? "bg-red-600" : "bg-amber-500")}>{nonLues.length}</span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="anim-in fixed inset-x-3 top-16 z-40 overflow-hidden rounded-xl border border-[var(--line)] bg-white shadow-[var(--shadow-raised)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[400px]">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-semibold text-ink-900">Échéances et alertes</p>
              {nonLues.length > 0 && <button className="text-xs font-medium text-brand-700 hover:underline cursor-pointer" onClick={() => marquer(items.map((n) => n.id))}>Tout marquer comme lu</button>}
            </div>
            <div className="scroll-thin max-h-[60vh] overflow-y-auto">
              {!items.length && <p className="px-4 py-10 text-center text-sm text-slate-500">Aucune échéance proche.</p>}
              {items.map((n) => (
                <Link key={n.id} href={n.lien} onClick={() => marquer([n.id])}
                  className={cx("block border-b border-l-4 border-b-slate-100 px-4 py-3 transition-colors hover:bg-slate-50", TONE[n.niveau], lues.includes(n.id) && "opacity-60")}>
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink-900">{n.titre}{!lues.includes(n.id) && <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{n.texte}</p>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function PeriodPicker() {
  const { annee, mois, setPeriod } = useApp();
  const shift = (d: number) => {
    const t = annee * 12 + (mois - 1) + d;
    setPeriod(Math.floor(t / 12), (t % 12) + 1);
  };
  const years = Array.from({ length: 8 }, (_, i) => new Date().getFullYear() - 5 + i);
  return (
    <div className="flex items-center gap-0.5 rounded-lg border border-[var(--line)] bg-white p-0.5" title="Période de paie">
      <button onClick={() => shift(-1)} className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 sm:h-7 sm:w-7 cursor-pointer" aria-label="Mois précédent"><ChevronLeft className="h-4 w-4" /></button>
      <select aria-label="Mois" value={mois} onChange={(e) => setPeriod(annee, Number(e.target.value))} className="h-9 bg-transparent px-1 text-[13px] font-medium text-slate-700 sm:h-7 focus:outline-none cursor-pointer">
        {MOIS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <select aria-label="Année" value={annee} onChange={(e) => setPeriod(Number(e.target.value), mois)} className="h-9 bg-transparent px-1 text-[13px] font-medium text-slate-700 sm:h-7 focus:outline-none cursor-pointer">
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      <button onClick={() => shift(1)} className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 sm:h-7 sm:w-7 cursor-pointer" aria-label="Mois suivant"><ChevronRight className="h-4 w-4" /></button>
    </div>
  );
}

function CompanySwitcher() {
  const { me } = useApp();
  const { toast } = useUi();
  const [open, setOpen] = useState(false);
  const [create, setCreate] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (body: any) => {
    setBusy(true);
    try {
      await apiFetch("/api/me", { body });
      goTo("/");
    } catch (e: any) {
      toast("error", e.message);
      setBusy(false);
    }
  };
  const initiales = (me.company?.raison_sociale || "?").replace(/[^A-Za-zÀ-ÿ0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((s: string) => s[0]).join("").toUpperCase();
  return (
    <div className="relative px-3">
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Changer d'entreprise"
        className="flex min-h-11 w-full items-center gap-2.5 rounded-lg border border-[var(--line)] bg-white px-2.5 py-2 text-left text-sm shadow-[0_1px_2px_rgb(13_31_60/0.04)] transition-colors hover:border-slate-300 cursor-pointer">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-ink-900 text-[11px] font-semibold text-white">{initiales}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-ink-900">{me.company?.raison_sociale}</span>
          <span className="block text-[11px] text-slate-500">Entreprise active</span>
        </span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="anim-in absolute left-3 right-3 top-full z-50 mt-1 overflow-hidden rounded-xl border border-[var(--line)] bg-white py-1 shadow-[var(--shadow-raised)]">
            <p className="px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-slate-400">Mes entreprises</p>
            {me.companies.map((c) => (
              <button key={c.id} disabled={busy} onClick={() => c.id !== me.company?.id && go({ action: "switch", companyId: c.id })}
                className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 cursor-pointer">
                <span className="flex-1 truncate">{c.raison_sociale}<span className="block text-xs text-slate-400">{ROLES[c.role]}</span></span>
                {c.id === me.company?.id && <Check className="h-4 w-4 text-brand-600" />}
              </button>
            ))}
            <button onClick={() => { setOpen(false); setCreate(true); }} className="flex min-h-11 w-full items-center gap-2 border-t border-[var(--line-soft)] px-3 py-2 text-left text-sm font-medium text-brand-700 hover:bg-brand-50 cursor-pointer">
              <Plus className="h-4 w-4" /> Nouvelle entreprise
            </button>
          </div>
        </>
      )}
      <Modal open={create} onClose={() => setCreate(false)} title="Créer une nouvelle entreprise" size="sm"
        footer={<><Button variant="secondary" onClick={() => setCreate(false)}>Annuler</Button><Button loading={busy} disabled={!name.trim()} onClick={() => go({ action: "createCompany", raisonSociale: name })}>Créer</Button></>}>
        <p className="mb-4 text-sm leading-relaxed text-slate-600">Chaque entreprise dispose de son propre espace : employés, bulletins et paramètres sont isolés. Vous en serez l'administrateur.</p>
        <Field label="Raison sociale" required><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field>
      </Modal>
    </div>
  );
}

/** Garde de page côté client (le serveur vérifie aussi chaque appel API). */
export function RequirePerm({ perm, children }: { perm: Permission | Permission[]; children: React.ReactNode }) {
  const { can, me } = useApp();
  const list = Array.isArray(perm) ? perm : [perm];
  if (list.some(can)) return <>{children}</>;
  const lockedByPlan = list.some((p) => RH_PERMS.includes(p)) && !PLANS[me.plan].rh;
  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-[var(--shadow-card)]">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100"><Lock className="h-7 w-7 text-slate-400" /></span>
      <h1 className="mt-4 text-lg font-semibold text-ink-900">{lockedByPlan ? "Module verrouillé" : "Accès non autorisé"}</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">
        {lockedByPlan ? "Ce module est inclus à partir du plan Business." : "Votre rôle ne donne pas accès à cette page. Contactez l'administrateur de l'entreprise."}
      </p>
      {lockedByPlan && me.role === "admin" && <Link href="/entreprise?tab=abonnement" className="mt-4 inline-block text-sm font-semibold text-brand-700 hover:underline">Voir les plans</Link>}
    </div>
  );
}
