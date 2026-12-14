"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Zap, Upload, ArrowRight, CheckCircle2, Circle, CircleDot, Calculator, Landmark, BookOpen, FileText, ChevronRight, Activity } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { AnimatedNumber, Term, Button, Card, EmptyState, PageHeader, Spinner, StatCard, StatGrid, Alert, Delta, Progress, Segmented, Status, useLoad, useUi, cx } from "@/components/ui";
import { MonthlyBars, HBars, SplitBar } from "@/components/charts";
import { ImportModal } from "@/components/import-modal";
import { apiFetch, periodLabel } from "@/lib/client";
import { num } from "@/lib/company";
import { echeanceDeclaration } from "@/lib/hr";
const MOIS_COURT = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];
import { CONTRAT } from "@/lib/payslip-types";

export default function Dashboard() {
  return <RequirePerm perm="dashboard.view"><DashboardInner /></RequirePerm>;
}

const Fcfa = ({ v }: { v: number }) => <AnimatedNumber value={v} format={(n) => <>{num(n)}<span className="cur">FCFA</span></>} />;

function DashboardInner() {
  const { annee, mois, can, me } = useApp();
  const { toast, confirm } = useUi();
  const router = useRouter();
  const [importOpen, setImportOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [metric, setMetric] = useState<"brut" | "net" | "cout">("brut");
  const { data, loading, error, reload } = useLoad(() => apiFetch(`/api/dashboard?annee=${annee}&mois=${mois}`), [annee, mois]);

  const generateAll = async () => {
    const ok = await confirm({
      title: "Générer tous les bulletins",
      text: <>Calculer les bulletins de <b>tous les employés actifs</b> pour <b>{periodLabel(annee, mois)}</b> avec les saisies déjà enregistrées ? Les bulletins existants de ce mois seront recalculés.</>,
      confirm: "Générer",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const r = await apiFetch("/api/payroll", { body: { action: "generateAll", annee, mois } });
      toast("success", `${r.count} bulletin(s) générés pour ${periodLabel(annee, mois)}`);
      r.warnings.slice(0, 3).forEach((w: string) => toast("warn", w));
      reload();
    } catch (e: any) {
      toast("error", e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const d = data!;
  const cur = { brut: +d.current.brut, net: +d.current.net, cout: +d.current.cout, patronal: +d.current.patronal, n: +d.current.n };
  const series = Array.from({ length: 12 }, (_, i) => {
    const t = annee * 12 + (mois - 1) - 11 + i;
    const a = Math.floor(t / 12), m = (t % 12) + 1;
    const s = d.series.find((x: any) => x.annee === a && x.mois === m);
    return { label: `${MOIS_COURT[m - 1]}${a !== annee ? ` ${String(a).slice(2)}` : ""}`, brut: +(s?.brut || 0), net: +(s?.net || 0), cout: +(s?.cout || 0) };
  });
  const actifs = +d.effectif.actifs;
  const c = me.company;

  // Étapes de démarrage (masquées une fois faites)
  const etapes = [
    { ok: !!(c.rccm && c.niu && c.adresse), titre: "Renseigner l'entreprise", texte: "RCCM, NIU, adresse, convention", lien: "/entreprise", perm: "company.manage" },
    { ok: actifs > 0, titre: "Ajouter les salariés", texte: "Saisie ou import Excel", lien: "/employes", perm: "employees.edit" },
    { ok: d.recent.length > 0, titre: "Générer un premier bulletin", texte: "Saisie du mois puis calcul", lien: "/bulletins", perm: "payroll.edit" },
  ] as const;
  const faites = etapes.filter((e) => e.ok).length;
  const showOnboarding = faites < etapes.length && etapes.some((e) => can(e.perm));

  // Clôture de la période
  const decl = (t: string) => d.cloture.declarations.find((x: any) => x.type === t);
  const echeance = new Date(echeanceDeclaration(annee, mois) + "T00:00:00").toLocaleDateString("fr-FR");
  const steps = [
    { icon: Calculator, titre: "Saisies du mois", detail: `${d.cloture.saisies} sur ${actifs} salarié(s)`, done: actifs > 0 && d.cloture.saisies >= actifs, partial: d.cloture.saisies > 0, href: "/bulletins", perm: "payroll.view",
      prog: [d.cloture.saisies, actifs] as [number, number] },
    { icon: FileText, titre: "Bulletins générés", detail: `${cur.n} sur ${actifs}`, done: actifs > 0 && cur.n >= actifs, partial: cur.n > 0, href: "/bulletins", perm: "payroll.view", prog: [cur.n, actifs] as [number, number] },
    { icon: Landmark, titre: "Déclaration CNSS", detail: decl("CNSS")?.statut === "depose" ? "Déposée" : `À déposer avant le ${echeance}`, done: decl("CNSS")?.statut === "depose", partial: false, href: "/declarations", perm: "declarations.view" },
    { icon: BookOpen, titre: "Écritures comptables", detail: cur.n ? "Journal de paie disponible" : "Après génération des bulletins", done: false, partial: cur.n > 0, href: "/comptabilite", perm: "accounting.view" },
  ].filter((s) => can(s.perm as any));
  const pctDone = steps.filter((s) => s.done).length;

  const metricLabel = { brut: "Masse salariale brute", net: "Nets versés", cout: "Coût employeur" }[metric];

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle={<>{c.raison_sociale} · paie de <span className="font-medium text-slate-700">{periodLabel(annee, mois)}</span></>}
        actions={<>
          {can("employees.edit") && <Button variant="secondary" icon={<Upload className="h-4 w-4" />} onClick={() => setImportOpen(true)}>Importer des salariés</Button>}
          {can("payroll.edit") && <Button icon={<Zap className="h-4 w-4" />} loading={busy} disabled={!actifs} onClick={generateAll}>Générer les bulletins ({actifs})</Button>}
        </>} />

      {showOnboarding && (
        <section className="mb-6 rounded-xl border border-[var(--line)] bg-white p-4 shadow-[var(--shadow-card)] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink-900">Mise en route</h2>
              <p className="text-xs text-slate-500">{faites} étape(s) sur {etapes.length} terminée(s)</p>
            </div>
            <Progress value={faites} max={etapes.length} className="w-40" />
          </div>
          <ol className="mt-4 grid gap-2 md:grid-cols-3">
            {etapes.map((e, i) => (
              <li key={e.titre}>
                <Link href={can(e.perm) ? e.lien : "#"} className={cx("flex min-h-14 items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors", e.ok ? "border-transparent bg-slate-50" : "border-[var(--line)] hover:border-slate-300")}>
                  {e.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-300 text-[11px] font-semibold text-slate-500">{i + 1}</span>}
                  <span className="min-w-0 flex-1">
                    <span className={cx("block text-sm font-medium", e.ok ? "text-slate-500 line-through" : "text-ink-900")}>{e.titre}</span>
                    <span className="block text-xs text-slate-500">{e.texte}</span>
                  </span>
                  {!e.ok && <ArrowRight className="h-4 w-4 text-slate-400" />}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <StatGrid>
        <StatCard label="Masse salariale brute" term="masse" value={<Fcfa v={cur.brut} />} sub={<Delta cur={cur.brut} prev={+d.previous.brut} />} />
        <StatCard label="Nets à verser" term="net" value={<Fcfa v={cur.net} />} sub={`${cur.n} bulletin(s) sur ${actifs} salarié(s) actif(s)`} href={can("payroll.view") ? "/bulletins" : undefined} />
        <StatCard label="Coût employeur" term="cout" value={<Fcfa v={cur.cout} />} sub={<>dont charges patronales <span className="num font-medium text-slate-700">{num(cur.patronal)}</span></>} />
        <StatCard label="Effectif actif" value={<AnimatedNumber value={actifs} />}
          sub={d.cloture.contrats.length ? d.cloture.contrats.map((k: any) => `${k.n} ${CONTRAT[k.type as keyof typeof CONTRAT] || k.type}`).join(" · ") : "Aucun salarié actif"}
          href={can("employees.view") ? "/employes" : undefined} />
      </StatGrid>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Évolution sur 12 mois" subtitle="Survolez un mois pour lire le montant exact"
          actions={<Segmented label="Indicateur" value={metric} onChange={setMetric} items={[{ id: "brut", label: "Brut" }, { id: "net", label: "Net" }, { id: "cout", label: "Coût" }]} />}>
          <MonthlyBars data={series} metric={metric} label={`${metricLabel} sur 12 mois`} />
        </Card>

        <Card title={`Clôture de ${periodLabel(annee, mois).toLowerCase()}`} subtitle={`${pctDone} étape(s) sur ${steps.length} terminée(s)`} pad={false}>
          <ol className="divide-y divide-[var(--line-soft)]">
            {steps.map((s) => {
              const Icon = s.icon;
              return (
                <li key={s.titre}>
                  <Link href={s.href} className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/70 sm:px-5">
                    {s.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : s.partial ? <CircleDot className="h-5 w-5 shrink-0 text-amber-500" /> : <Circle className="h-5 w-5 shrink-0 text-slate-300" />}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-medium text-ink-900"><Icon className="h-3.5 w-3.5 text-slate-400" />{s.titre}</span>
                      <span className="block text-xs text-slate-500">{s.detail}</span>
                      {s.prog && s.prog[1] > 0 && <Progress value={s.prog[0]} max={s.prog[1]} tone={s.done ? "green" : "brand"} className="mt-2" />}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />
                  </Link>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="À traiter" subtitle={d.alerts.length ? `${d.alerts.length} point(s) en attente` : undefined} pad={false}>
          {d.alerts.length ? (
            <ul className="divide-y divide-[var(--line-soft)]">
              {d.alerts.map((a: any, i: number) => (
                <li key={i}>
                  <Link href={a.lien} className="flex items-start gap-3 px-4 py-3 text-sm transition-colors hover:bg-slate-50/70 sm:px-5">
                    <span className="flex-1 leading-relaxed text-slate-700">{a.texte}</span>
                    <Status tone={a.niveau === "urgent" || a.niveau === "expire" ? "red" : a.niveau === "proche" ? "orange" : "blue"}>
                      {a.niveau === "info" ? "Info" : a.niveau === "proche" ? "Bientôt" : "Urgent"}
                    </Status>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={<CheckCircle2 />} title="Rien à traiter" text="Contrats, documents et déclarations sont à jour." />}
        </Card>

        <Card title="Décomposition du coût employeur" subtitle={periodLabel(annee, mois)}>
          {cur.n ? (
            <SplitBar parts={[
              { label: "Nets versés aux salariés", value: cur.net, color: "#2456c7" },
              { label: "Retenues sur salaires", hint: "Cotisations, impôts, acomptes et autres retenues", value: Math.max(0, cur.cout - cur.net - cur.patronal), color: "#93b4f8" },
              { label: "Charges patronales", hint: "CNSS employeur, TUS, autres", value: cur.patronal, color: "#0d1f3c" },
            ]} />
          ) : <p className="py-6 text-center text-sm text-slate-500">Aucun bulletin pour cette période.</p>}
        </Card>

        <Card title="Masse salariale par département" subtitle={periodLabel(annee, mois)} className="lg:col-span-2 xl:col-span-1">
          {d.depts.length ? <HBars data={d.depts.map((x: any) => ({ label: x.departement, value: +x.brut, sub: `${x.n} pers. · ${num(x.brut)}` }))} />
            : <p className="py-6 text-center text-sm text-slate-500">Aucun bulletin pour cette période.</p>}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Derniers bulletins" pad={false}
          actions={can("history.view") && <Link href="/historique" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:underline">Registre complet <ArrowRight className="h-3.5 w-3.5" /></Link>}>
          {d.recent.length ? (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Salarié</th><th>Période</th><th className="r"><Term id="brut">Brut</Term></th><th className="r"><Term id="net">Net</Term></th><th className="r hidden sm:table-cell"><Term id="cout">Coût employeur</Term></th></tr></thead>
                <tbody>
                  {d.recent.map((p: any) => (
                    <tr key={p.id} className="is-link" onClick={() => router.push(`/bulletins/${p.id}`)}>
                      <td><Link href={`/bulletins/${p.id}`} className="font-medium text-ink-900 hover:underline" onClick={(e) => e.stopPropagation()}>{p.nom} {p.prenom}</Link></td>
                      <td className="whitespace-nowrap text-slate-500">{periodLabel(p.annee, p.mois)}</td>
                      <td className="r">{num(p.brut)}</td><td className="r font-medium text-ink-900">{num(p.net)}</td><td className="r hidden sm:table-cell">{num(p.cout)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={<FileText />} title="Aucun bulletin pour l'instant"
              text="Ajoutez vos salariés, enregistrez les saisies du mois puis générez les bulletins."
              action={can("employees.edit") ? <Link href="/employes"><Button>Ajouter des salariés</Button></Link> : undefined} />
          )}
        </Card>
        <Card title="Activité récente" pad={false}
          actions={can("team.manage") && <Link href="/equipe" className="text-[13px] font-medium text-brand-700 hover:underline">Journal</Link>}>
          {d.activity.length ? (
            <ol className="px-4 py-2 sm:px-5">
              {d.activity.map((a: any, i: number) => (
                <li key={i} className="relative flex gap-3 pb-3 pt-1 last:pb-1">
                  {i < d.activity.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-[var(--line)]" />}
                  <span className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-white bg-slate-300 ring-1 ring-slate-200" />
                  <div className="min-w-0 text-[13px]">
                    <p className="text-slate-700"><span className="font-medium text-ink-900">{a.action}</span>{a.detail && <span className="text-slate-500"> · {a.detail}</span>}</p>
                    <p className="text-xs text-slate-400">{a.name || "Système"} · {new Date(a.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : <EmptyState icon={<Activity />} title="Aucune activité" />}
        </Card>
      </div>
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onDone={reload} />
    </>
  );
}
