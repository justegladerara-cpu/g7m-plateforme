"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Save, Upload, Trash2, Plus, Check, Lock, Download, RotateCcw, ShieldAlert } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Select, Tabs, Textarea, Toggle, useUi, cx } from "@/components/ui";
import { apiFetch, downloadBlob, fmtDate } from "@/lib/client";
import { num, companySettings } from "@/lib/company";
import { BASE_LABELS, DEFAULT_PARAMS, PayrollParams, RubriquePerso } from "@/lib/payroll/params";
import { BAREMES_CONGES, BAREMES_PRIME, CONVENTIONS, TUS_REGIMES, baremeCongesConvention, baremePrimeConvention, normalizeConvention } from "@/lib/conventions";
import { MODELES, Modele, PLANS, Plan } from "@/lib/permissions";

type Tab = "identite" | "logo" | "mention" | "modele" | "cotisations" | "parametres" | "abonnement" | "sauvegarde";

export default function Page() {
  return <RequirePerm perm="company.manage"><Suspense fallback={null}><Entreprise /></Suspense></RequirePerm>;
}

function Entreprise() {
  const sp = useSearchParams();
  const [tab, setTab] = useState<Tab>((sp.get("tab") as Tab) || "identite");
  useEffect(() => { const t = sp.get("tab") as Tab; if (t) setTab(t); }, [sp]);
  return (
    <>
      <PageHeader title="Mon entreprise" subtitle="Ces informations apparaissent sur chaque bulletin. Commencez par l'onglet Identité." />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: "identite", label: "Identité" }, { id: "logo", label: "Logo" }, { id: "mention", label: "Mention légale" },
        { id: "modele", label: "Modèle de bulletin" }, { id: "cotisations", label: "Cotisations personnalisées" },
        { id: "parametres", label: "Paramètres de paie" }, { id: "abonnement", label: "Abonnement" }, { id: "sauvegarde", label: "Sauvegarde" },
      ]} />
      {tab === "identite" && <Identite />}
      {tab === "logo" && <Logo />}
      {tab === "mention" && <Mention />}
      {tab === "modele" && <ModeleTab />}
      {tab === "cotisations" && <Cotisations />}
      {tab === "parametres" && <Parametres />}
      {tab === "abonnement" && <Abonnement />}
      {tab === "sauvegarde" && <Sauvegarde />}
    </>
  );
}

function useSave() {
  const { refresh } = useApp();
  const { toast } = useUi();
  const [busy, setBusy] = useState(false);
  const save = async (section: string, data: unknown, msg = "Modifications enregistrées") => {
    setBusy(true);
    try {
      await apiFetch("/api/company", { method: "PUT", body: { section, data } });
      await refresh();
      toast("success", msg);
      return true;
    } catch (e: any) {
      toast("error", e.message);
      return false;
    } finally { setBusy(false); }
  };
  return { save, busy };
}

function Identite() {
  const { me } = useApp();
  const c = me.company;
  const [f, setF] = useState({ raison_sociale: c.raison_sociale, rccm: c.rccm, niu: c.niu, adresse: c.adresse, ville: c.ville, telephone: c.telephone, email: c.email, convention: normalizeConvention(c.convention) });
  const { save, busy } = useSave();
  const b = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value }) });
  const prime = baremePrimeConvention(f.convention);
  const conges = baremeCongesConvention(f.convention);
  return (
    <Card title="Identité de l'entreprise" actions={<Button icon={<Save className="h-4 w-4" />} loading={busy} onClick={() => save("identity", f)}>Enregistrer</Button>}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Raison sociale" required><Input {...b("raison_sociale")} /></Field>
        <Field label="Convention collective" hint={<>Prime d'ancienneté : {prime.nom}. Jours de congé d'ancienneté : {conges ? conges.nom : "aucun barème conventionnel"}.</>}>
          <Select {...b("convention")}>{CONVENTIONS.map((x) => <option key={x}>{x}</option>)}</Select>
        </Field>
        <Field label="RCCM"><Input {...b("rccm")} /></Field>
        <Field label="NIU (numéro fiscal)"><Input {...b("niu")} /></Field>
        <Field label="Adresse"><Input {...b("adresse")} /></Field>
        <Field label="Ville"><Input {...b("ville")} /></Field>
        <Field label="Téléphone"><Input {...b("telephone")} /></Field>
        <Field label="Email"><Input type="email" {...b("email")} /></Field>
      </div>
    </Card>
  );
}

function Logo() {
  const { me } = useApp();
  const { toast } = useUi();
  const { save, busy } = useSave();
  const inp = useRef<HTMLInputElement>(null);
  const pick = (f: File) => {
    if (!["image/png", "image/jpeg", "image/webp"].includes(f.type)) return toast("error", "Formats acceptés : PNG, JPG, WebP.");
    if (f.size > 500 * 1024) return toast("error", "Le logo ne doit pas dépasser 500 Ko.");
    const r = new FileReader();
    r.onload = () => save("logo", r.result, "Logo mis à jour");
    r.readAsDataURL(f);
  };
  return (
    <Card title="Logo">
      <div className="flex flex-wrap items-center gap-6">
        <div className="flex h-32 w-48 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50">
          {me.company.logo ? <img src={me.company.logo} alt="Logo" className="max-h-28 max-w-44 object-contain" /> : <span className="text-sm text-slate-400">Aucun logo</span>}
        </div>
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Affiché en haut à gauche de chaque bulletin. PNG, JPG ou WebP, 500 Ko maximum.</p>
          <div className="flex gap-2">
            <Button icon={<Upload className="h-4 w-4" />} loading={busy} onClick={() => inp.current?.click()}>Choisir une image</Button>
            {me.company.logo && <Button variant="secondary" icon={<Trash2 className="h-4 w-4" />} onClick={() => save("logo", null, "Logo retiré")}>Retirer</Button>}
          </div>
          <input ref={inp} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ""; }} />
        </div>
      </div>
    </Card>
  );
}

function Mention() {
  const { me } = useApp();
  const [v, setV] = useState(me.company.mention_legale || "");
  const { save, busy } = useSave();
  return (
    <Card title="Mention légale" actions={<Button icon={<Save className="h-4 w-4" />} loading={busy} onClick={() => save("mention", v)}>Enregistrer</Button>}>
      <Field label="Texte en bas de chaque bulletin" hint={`${v.length}/500 caractères`}>
        <Textarea maxLength={500} value={v} onChange={(e) => setV(e.target.value)} placeholder="Ex. : Bulletin établi conformément au Code du travail de la République du Congo." />
      </Field>
    </Card>
  );
}

function ModeleTab() {
  const { me } = useApp();
  const { save, busy } = useSave();
  const prev: Record<Modele, string> = { essentiel: "bg-white border-b-4 border-brand-600", corporate: "bg-ink-900", moderne: "bg-gradient-to-r from-brand-100 to-sky-100" };
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {(Object.keys(MODELES) as Modele[]).map((m) => {
        const allowed = (PLANS[me.plan].modeles as readonly string[]).includes(m);
        const active = me.company.modele === m;
        return (
          <button key={m} disabled={!allowed || busy} onClick={() => save("modele", m, "Modèle de bulletin appliqué")}
            className={cx("rounded-xl border-2 bg-white p-4 text-left transition-all cursor-pointer disabled:cursor-not-allowed", active ? "border-brand-600 shadow-md" : "border-slate-200 hover:border-slate-300", !allowed && "opacity-60")}>
            <div className="overflow-hidden rounded-lg border border-slate-200">
              <div className={cx("h-10", prev[m])} />
              <div className="space-y-1.5 p-3">{[80, 60, 70, 50].map((w, i) => <div key={i} className="h-1.5 rounded bg-slate-200" style={{ width: `${w}%` }} />)}<div className="mt-2 h-4 rounded bg-brand-600/80" /></div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="font-semibold capitalize text-ink-900">{m}</span>
              {active ? <Badge tone="green"><Check className="h-3 w-3" /> Actif</Badge> : !allowed ? <Badge tone="gray"><Lock className="h-3 w-3" /> {m === "corporate" ? "Business" : "Enterprise"}</Badge> : null}
            </div>
            <p className="mt-1 text-xs text-slate-500">{MODELES[m].split("— ")[1]}</p>
          </button>
        );
      })}
    </div>
  );
}

function Cotisations() {
  const { me } = useApp();
  const S = companySettings(me.company);
  const [rows, setRows] = useState<RubriquePerso[]>(S.rubriques);
  const { save, busy } = useSave();
  const upd = (i: number, k: keyof RubriquePerso, v: any) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const add = (sens: RubriquePerso["sens"]) => {
    if (rows.filter((r) => r.sens === sens).length >= 10) return;
    setRows([...rows, { id: Math.random().toString(36).slice(2, 10), nom: "", sens, mode: "pct", valeur: 0, base: "brut", actif: true }]);
  };
  const section = (sens: RubriquePerso["sens"], title: string, text: string) => (
    <Card title={title} actions={<Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => add(sens)} disabled={rows.filter((r) => r.sens === sens).length >= 10}>Ajouter une ligne</Button>}>
      <p className="mb-3 text-xs text-slate-500">{text} (10 lignes maximum)</p>
      {rows.filter((r) => r.sens === sens).length === 0 ? <p className="text-sm text-slate-400">Aucune ligne.</p> : (
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Nom</th><th>Mode</th><th>Valeur</th><th>Base de calcul</th><th>Active</th><th /></tr></thead>
            <tbody>
              {rows.map((r, i) => r.sens !== sens ? null : (
                <tr key={r.id}>
                  <td><Input value={r.nom} onChange={(e) => upd(i, "nom", e.target.value)} placeholder="ex. Fonds de construction" /></td>
                  <td><Select value={r.mode} onChange={(e) => upd(i, "mode", e.target.value)} className="w-32"><option value="pct">%</option><option value="fixe">Montant fixe</option></Select></td>
                  <td><Input type="number" step="0.01" min={0} value={r.valeur} onChange={(e) => upd(i, "valeur", Number(e.target.value))} className="w-32 num" /></td>
                  <td><Select value={r.base} disabled={r.mode === "fixe"} onChange={(e) => upd(i, "base", e.target.value)} className="w-48">{Object.entries(BASE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></td>
                  <td><Toggle checked={r.actif} onChange={(v) => upd(i, "actif", v)} /></td>
                  <td><button onClick={() => setRows(rows.filter((_, j) => j !== i))} className="p-1 text-slate-400 hover:text-red-600 cursor-pointer" aria-label="Supprimer la ligne"><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
  return (
    <div className="space-y-5">
      <Alert tone="info">Ajoutez ici les cotisations prévues par votre convention collective. Elles sont appliquées automatiquement à tous les bulletins calculés ensuite.</Alert>
      {section("retenue", "Retenues salariales", "Déduites du salaire de l'employé.")}
      {section("patronale", "Charges patronales", "Payées par l'employeur en plus du salaire.")}
      <div className="flex justify-end"><Button icon={<Save className="h-4 w-4" />} loading={busy} disabled={rows.some((r) => !r.nom.trim())} onClick={() => save("rubriques", rows)}>Enregistrer les cotisations</Button></div>
    </div>
  );
}

function Parametres() {
  const { me } = useApp();
  const S = companySettings(me.company);
  const [p, setP] = useState<PayrollParams>(S.params);
  const [anc, setAnc] = useState<[number, number][]>(S.baremeAnciennete);
  const [cg, setCg] = useState<[number, number][]>(S.majorationConges);
  const { save, busy } = useSave();
  const { confirm } = useUi();
  const primeConv = baremePrimeConvention(me.company.convention);
  const congesConv = baremeCongesConvention(me.company.convention);
  const resetConv = async (section: "anciennete" | "conges") => {
    if (!(await save(section, null, "Barème de la convention rétabli"))) return;
    if (section === "anciennete") setAnc(primeConv.paliers.map((x) => [x[0], x[1]]));
    else setCg((congesConv?.paliers || []).map((x) => [x[0], x[1]]));
  };
  const pctField =(k: keyof PayrollParams, label: string) => (
    <Field label={label}><div className="relative"><Input type="number" step="0.001" value={Math.round((p[k] as number) * 100000) / 1000} onChange={(e) => setP({ ...p, [k]: Number(e.target.value) / 100 })} className="pr-8 num" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span></div></Field>
  );
  const amt = (k: keyof PayrollParams, label: string, unit = "FCFA") => (
    <Field label={label}><div className="relative"><Input type="number" value={p[k] as number} onChange={(e) => setP({ ...p, [k]: Number(e.target.value) })} className="pr-14 num" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{unit}</span></div></Field>
  );
  const paliers = (v: [number, number][], set: (x: [number, number][]) => void, unit: string) => (
    <div>
      <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
        {v.map(([a, t], i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">À partir de</span><Input type="number" min={0} value={a} onChange={(e) => set(v.map((x, j) => (j === i ? [Number(e.target.value), x[1]] : x)))} className="w-20 num" />
            <span className="text-slate-500">ans :</span><Input type="number" min={0} value={t} onChange={(e) => set(v.map((x, j) => (j === i ? [x[0], Number(e.target.value)] : x)))} className="w-20 num" />
            <span className="text-slate-500">{unit}</span>
            <button onClick={() => set(v.filter((_, j) => j !== i))} className="p-1 text-slate-400 hover:text-red-600 cursor-pointer" aria-label="Supprimer"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      <Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set([...v, [v.length ? v[v.length - 1][0] + 1 : 1, 0]])}>Ajouter un palier</Button>
    </div>
  );
  const resetAll = async () => {
    if (await confirm({ title: "Rétablir les valeurs par défaut ?", text: "Les taux et le barème ITS reviennent aux valeurs par défaut d'Elite Paie (barème 2026)." })) setP(DEFAULT_PARAMS);
  };
  return (
    <div className="space-y-5">
      <Alert tone="warn"><b>Vérifiez ces paramètres.</b> Les valeurs par défaut reprennent le barème ITS 2026 (loi de finances n° 42-2025) et les taux CNSS, CAMU, TUS et TOL documentés. Elles ne valent pas garantie de conformité : contrôlez-les à chaque évolution légale. Les bulletins déjà générés ne sont pas recalculés.</Alert>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Salaire et temps de travail">
          <div className="grid gap-4 sm:grid-cols-3">{amt("smig", "SMIG")}{amt("joursMois", "Jours par mois", "j")}{amt("heuresMois", "Heures par mois", "h")}</div>
          <div className="mt-4 grid gap-4 sm:grid-cols-4">{pctField("majHs10", "Majoration HS 1")}{pctField("majHs25", "Majoration HS 2")}{pctField("majHs50", "Majoration HS 3")}{pctField("majHs100", "Majoration HS 4")}</div>
        </Card>
        <Card title="Cotisations sociales (CNSS)">
          <div className="grid gap-4 sm:grid-cols-3">
            {pctField("cnssSal", "CNSS salariale")}{pctField("cnssPension", "CNSS patronale vieillesse")}{amt("plafondCnss", "Plafond vieillesse")}
            {pctField("pf", "Prestations familiales")}{pctField("at", "Accidents du travail")}{amt("plafondPF", "Plafond PF / AT")}
          </div>
        </Card>
        <Card title="Impôts et taxes">
          <Field label="Régime de TUS déclaré" className="mb-4">
            <Select value={p.tusRegime} onChange={(e) => {
              const reg = TUS_REGIMES.find((r) => r.id === e.target.value)!;
              setP({ ...p, tusRegime: reg.id, tus: reg.taux ?? p.tus });
            }}>
              {TUS_REGIMES.map((r) => <option key={r.id} value={r.id}>{r.nom}{r.taux !== null ? ` (${(r.taux * 100).toLocaleString("fr-FR")} %)` : ""}</option>)}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            {p.tusRegime === "convention" ? pctField("tus", "Taux de TUS convenu") : <Field label="TUS (patronale)" term="tus"><div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm num">{(p.tus * 100).toLocaleString("fr-FR")} %</div></Field>}
            {amt("tol", "TOL (forfait mensuel)")}{pctField("camuSolidarite", "Solidarité CAMU")}
            {amt("seuilCamu", "Seuil CAMU")}{pctField("abattement", "Abattement ITS")}{amt("forfaitIts", "Forfait ITS 1re tranche")}
            {amt("partsMax", "Parts maximum", "parts")}
          </div>
          <p className="mt-3 text-xs text-slate-500">Sur 1 000 000 FCFA de salaires bruts, TUS de {num(1000000 * p.tus)} FCFA.</p>
        </Card>
        <Card title="Cotisations à la caisse CAMU">
          <div className="flex items-start justify-between gap-4">
            <p className="text-sm text-slate-600">
              Cotisations d'assurance maladie universelle versées à la caisse CAMU, à activer seulement si l'entreprise y est immatriculée.
              Elles s'ajoutent à la contribution de solidarité, toujours calculée.
            </p>
            <Toggle checked={!!p.camuCaisse} onChange={(v) => setP({ ...p, camuCaisse: v ? 1 : 0 })} label="Activer" />
          </div>
          {!!p.camuCaisse && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {pctField("camuCaisseSal", "Part salariale")}{pctField("camuCaissePat", "Part employeur")}
              <p className="text-xs text-slate-500 sm:col-span-2">Sur 1 000 000 FCFA de brut : {num(1000000 * p.camuCaisseSal)} FCFA retenus au salarié, {num(1000000 * p.camuCaissePat)} FCFA à la charge de l'employeur.</p>
            </div>
          )}
        </Card>
        <Card title="Barème ITS annuel (par part)">
          <table className="tbl">
            <thead><tr><th>Tranche jusqu'à</th><th>Taux</th></tr></thead>
            <tbody>
              {p.tranches.map(([lim, t], i) => (
                <tr key={i}>
                  <td>{i === p.tranches.length - 1 ? <span className="text-slate-500">au-delà</span> : <Input type="number" value={lim} onChange={(e) => setP({ ...p, tranches: p.tranches.map((x, j) => (j === i ? [Number(e.target.value), x[1]] : x)) })} className="num" />}</td>
                  <td><Input type="number" step="0.1" value={Math.round(t * 1000) / 10} onChange={(e) => setP({ ...p, tranches: p.tranches.map((x, j) => (j === i ? [x[0], Number(e.target.value) / 100] : x)) })} className="w-28 num" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500">La 1re tranche (jusqu'à {num(p.tranches[0][0])} FCFA) supporte le forfait de {num(p.forfaitIts)} FCFA.</p>
        </Card>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={resetAll}>Valeurs par défaut</Button>
        <Button icon={<Save className="h-4 w-4" />} loading={busy} onClick={() => save("params", p, "Paramètres de paie enregistrés")}>Enregistrer les paramètres</Button>
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Barème de la prime d'ancienneté (% du salaire de base)"
          actions={<Button size="sm" loading={busy} onClick={() => save("anciennete", anc, "Barème d'ancienneté enregistré")}>Enregistrer</Button>}>
          <p className="mb-2 text-xs text-slate-500">
            {S.ancienneteConvention
              ? <>Barème de votre convention : <b>{primeConv.nom}</b> ({primeConv.regle}).</>
              : <>Barème propre à l'entreprise. <button className="font-medium text-brand-700 hover:underline cursor-pointer" onClick={() => resetConv("anciennete")}>Revenir au barème de la convention</button></>}
          </p>
          <Field label="Partir d'un barème conventionnel" className="mb-3">
            <Select value="" onChange={(e) => { const b = BAREMES_PRIME.find((x) => x.id === e.target.value); if (b) setAnc(b.paliers.map((x) => [x[0], x[1]])); }}>
              <option value="">Choisir…</option>
              {BAREMES_PRIME.map((b) => <option key={b.id} value={b.id}>{b.nom}</option>)}
            </Select>
          </Field>
          {paliers(anc, setAnc, "%")}
        </Card>
        <Card title="Jours de congé supplémentaires selon l'ancienneté"
          actions={<Button size="sm" loading={busy} onClick={() => save("conges", cg, "Barème des congés d'ancienneté enregistré")}>Enregistrer</Button>}>
          <p className="mb-2 text-xs text-slate-500">
            Base légale : 26 jours ouvrables par an.{" "}
            {S.congesConvention
              ? (congesConv ? <>Jours ajoutés selon <b>{congesConv.nom}</b>.</> : <>Votre convention ne prévoit pas de barème connu : complétez-le si besoin.</>)
              : <>Barème propre à l'entreprise. <button className="font-medium text-brand-700 hover:underline cursor-pointer" onClick={() => resetConv("conges")}>Revenir au barème de la convention</button></>}
          </p>
          <Field label="Partir d'un barème conventionnel" className="mb-3">
            <Select value="" onChange={(e) => { const b = BAREMES_CONGES.find((x) => x.id === e.target.value); if (b) setCg(b.paliers.map((x) => [x[0], x[1]])); }}>
              <option value="">Choisir…</option>
              {BAREMES_CONGES.map((b) => <option key={b.id} value={b.id}>{b.nom}</option>)}
            </Select>
          </Field>
          {paliers(cg, setCg, "jour(s)")}
        </Card>
      </div>
    </div>
  );
}

function Abonnement() {
  const { me } = useApp();
  const { save, busy } = useSave();
  const { confirm } = useUi();
  const [usage, setUsage] = useState<any>(null);
  useEffect(() => { apiFetch("/api/company").then((r) => setUsage(r.usage)).catch(() => undefined); }, [me.plan]);
  const change = async (p: Plan) => {
    if (await confirm({ title: `Passer au plan ${PLANS[p].label} ?`, text: "Application locale : le changement est immédiat et n'engage aucun paiement. Le module de paiement en ligne n'est pas branché." }))
      save("plan", p, `Plan ${PLANS[p].label} activé`);
  };
  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">Plan actuel</p>
            <p className="text-2xl font-bold text-ink-900">{PLANS[me.plan].label}</p>
            <p className="text-sm text-slate-500">Renouvellement : {fmtDate(me.company.plan_renouvellement)}</p>
          </div>
          {usage && (
            <div className="flex gap-6 text-sm">
              <div><p className="text-slate-500">Employés actifs</p><p className="font-semibold">{usage.employes} / {PLANS[me.plan].employes}</p></div>
              <div><p className="text-slate-500">Membres invités</p><p className="font-semibold">{usage.membres + usage.invitations} / {PLANS[me.plan].membres === Infinity ? "illimité" : PLANS[me.plan].membres}</p></div>
            </div>
          )}
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        {(Object.keys(PLANS) as Plan[]).map((k) => {
          const p = PLANS[k];
          const cur = me.plan === k;
          return (
            <div key={k} className={cx("rounded-xl border-2 bg-white p-5", cur ? "border-brand-600" : "border-slate-200")}>
              <div className="flex items-center justify-between"><p className="text-lg font-bold text-ink-900">{p.label}</p>{k === "business" && <Badge tone="orange">Le plus choisi</Badge>}</div>
              <p className="mt-1 text-2xl font-extrabold text-ink-900 num">{num(p.prix)} <span className="text-sm font-medium text-slate-500">FCFA / mois</span></p>
              <ul className="mt-4 space-y-1.5 text-sm text-slate-600">
                <li>Jusqu'à {p.employes} employés</li>
                <li>{p.membres === Infinity ? "Utilisateurs illimités" : `Propriétaire + ${p.membres} membres`}</li>
                <li>{p.modeles.length} modèle(s) de bulletin</li>
                <li className={p.rh ? "" : "text-slate-400 line-through"}>Contrats, congés, coffre-fort</li>
                <li className={p.rh ? "" : "text-slate-400 line-through"}>Déclarations et comptabilisation OHADA</li>
              </ul>
              <Button className="mt-5 w-full" variant={cur ? "secondary" : "primary"} disabled={cur} loading={busy} onClick={() => change(k)}>{cur ? "Plan actuel" : "Choisir ce plan"}</Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Sauvegarde() {
  const { me } = useApp();
  const { toast, confirm } = useUi();
  const inp = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const exporter = async () => {
    try {
      const d = await apiFetch("/api/company/backup");
      downloadBlob(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" }), `sauvegarde-elite-paie-${new Date().toISOString().slice(0, 10)}.json`);
    } catch (e: any) { toast("error", e.message); }
  };
  const restore = async (f: File) => {
    let data: any;
    try { data = JSON.parse(await f.text()); } catch { return toast("error", "Fichier JSON illisible."); }
    if (data?.format !== "elite-paie-backup") return toast("error", "Ce fichier n'est pas une sauvegarde Elite Paie.");
    const ok = await confirm({ title: "Restaurer cette sauvegarde ?", danger: true, confirm: "Remplacer les données",
      text: <>Les employés, bulletins, contrats et congés actuels de <b>{me.company.raison_sociale}</b> seront <b>remplacés</b> par ceux du fichier ({data.employees?.length ?? 0} employé(s), {data.payslips?.length ?? 0} bulletin(s)). Les documents du coffre-fort ne sont pas inclus. Faites d'abord une sauvegarde de l'état actuel.</> });
    if (!ok) return;
    setBusy(true);
    try {
      const r = await apiFetch("/api/company/backup", { body: { ...data, confirm: true } });
      toast("success", `Restauration terminée : ${r.employees} employé(s), ${r.payslips} bulletin(s).`);
    } catch (e: any) { toast("error", e.message); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Card title="Exporter une sauvegarde">
        <p className="mb-4 text-sm text-slate-600">Télécharge un fichier JSON contenant l'entreprise, les employés, saisies, bulletins, contrats, congés et statuts de déclarations.</p>
        <Button icon={<Download className="h-4 w-4" />} onClick={exporter}>Télécharger la sauvegarde</Button>
      </Card>
      <Card title="Restaurer une sauvegarde">
        <p className="mb-4 flex gap-2 text-sm text-slate-600"><ShieldAlert className="h-5 w-5 shrink-0 text-amber-500" /> Le fichier est contrôlé intégralement (format, champs, montants) avant toute écriture. En cas d'erreur, rien n'est modifié.</p>
        <Button variant="secondary" loading={busy} icon={<Upload className="h-4 w-4" />} onClick={() => inp.current?.click()}>Choisir un fichier JSON</Button>
        <input ref={inp} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = ""; }} />
      </Card>
    </div>
  );
}
