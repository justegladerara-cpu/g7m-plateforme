"use client";

import { useMemo, useState } from "react";
import { BookOpen, Building2, FileSpreadsheet, FileText, Layers, Printer, Scale, ShieldCheck, ExternalLink, Search, AlertTriangle, Users } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Pagination, Select, SortTh, Spinner, StatCard, Tabs, Textarea, useLoad, useTable, useUi } from "@/components/ui";
import { apiFetch } from "@/lib/client";
import { num } from "@/lib/company";
import { exportXlsx } from "@/lib/excel";
import { tablePdf } from "@/lib/pdf";
import {
  FIABILITE_LABEL, NATURE_LABEL, STATUT_LABEL, TYPE_AVANTAGE_LABEL,
  type Avantage, type Classification, type Convention, type Fiabilite, type Grille, type Source, type StatutTexte, type TexteReglementaire,
} from "@/lib/reglementaire/types";

export default function Page() {
  return <RequirePerm perm="payroll.view"><BaseReglementaire /></RequirePerm>;
}

type Doc = { fichier: string; titre: string; secteur: string; origine: string; url: string; etat: "extrait" | "partiel" | "a_traiter" | "illisible"; note?: string };
type Verif = { entite: string; entite_id: string; fiabilite: Fiabilite | null; statut: StatutTexte | null; note: string; user_name: string; created_at: string };
type Data = {
  secteurs: { id: string; nom: string; description: string; constat: string | null; conventions: string[] }[];
  textes: TexteReglementaire[]; conventions: Convention[]; classifications: Classification[]; grilles: Grille[]; avantages: Avantage[];
  documents: Doc[]; verifications: Verif[]; meta: Record<string, string>;
};
type TabId = "vue" | "secteurs" | "conventions" | "classifications" | "grilles" | "primes" | "textes" | "historique" | "verifier" | "conformite";

const TABS: { id: TabId; label: string }[] = [
  { id: "vue", label: "Vue d'ensemble" }, { id: "secteurs", label: "Secteurs d'activité" }, { id: "conventions", label: "Conventions collectives" },
  { id: "classifications", label: "Catégories et qualifications" }, { id: "grilles", label: "Grilles salariales" }, { id: "primes", label: "Primes et indemnités" },
  { id: "textes", label: "Textes législatifs et réglementaires" }, { id: "historique", label: "Historique des textes" }, { id: "verifier", label: "Documents à vérifier" },
  { id: "conformite", label: "Contrôle des salaires" },
];

const FIAB_TONE: Record<Fiabilite, "green" | "orange" | "red"> = { verifie: "green", non_verifie: "orange", non_retrouve: "red" };
const STATUT_TONE: Record<StatutTexte, "green" | "orange" | "red" | "gray"> = { en_vigueur: "green", modifie: "orange", abroge: "red", a_verifier: "gray" };
const ETAT_DOC: Record<Doc["etat"], [string, "green" | "blue" | "orange" | "red"]> = {
  extrait: ["Extrait", "green"], partiel: ["Extraction partielle", "blue"], a_traiter: ["À traiter", "orange"], illisible: ["Illisible", "red"],
};
const fd = (d?: string | null) => (!d ? "—" : /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10).split("-").reverse().join("/") : d.length === 7 ? d.split("-").reverse().join("/") : d);
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const match = (q: string, ...parts: (string | undefined | null)[]) => !q || norm(parts.filter(Boolean).join(" ")).includes(norm(q));
const fichierUrl = (f: string) => `/api/reglementaire/fichier/${f.split("/").map(encodeURIComponent).join("/")}`;
const today = () => new Date().toISOString().slice(0, 10);

function FiabBadge({ f }: { f: Fiabilite }) { return <Badge tone={FIAB_TONE[f]}>{FIABILITE_LABEL[f]}</Badge>; }
function StatutBadge({ s }: { s: StatutTexte }) { return <Badge tone={STATUT_TONE[s]}>{STATUT_LABEL[s]}</Badge>; }
function SourceBadge({ sources }: { sources: Source[] }) {
  const off = sources.some((s) => s.type === "officiel");
  return <Badge tone={off ? "blue" : "gray"} title={off ? "Au moins une source officielle (JO / SGG)" : "Sources secondaires uniquement"}>{off ? "Officiel" : "Secondaire"}</Badge>;
}
function SourceLinks({ sources }: { sources: Source[] }) {
  return (
    <div className="flex flex-col gap-1">
      {sources.map((s, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone={s.type === "officiel" ? "blue" : "gray"}>{s.type === "officiel" ? "Officiel" : "Secondaire"}</Badge>
          <span className="text-slate-600">{s.nom}</span>
          {s.fichier && <a className="font-medium text-brand-700 hover:underline" href={fichierUrl(s.fichier)} target="_blank" rel="noreferrer">PDF local</a>}
          {s.url && <a className="inline-flex items-center gap-0.5 font-medium text-brand-700 hover:underline" href={s.url} target="_blank" rel="noreferrer">en ligne <ExternalLink className="h-3 w-3" /></a>}
        </div>
      ))}
    </div>
  );
}
function TableWrap({ children }: { children: React.ReactNode }) {
  return <div className="scroll-thin overflow-x-auto"><table className="tbl">{children}</table></div>;
}
function ExportButtons({ onXlsx, onPdf }: { onXlsx: () => void; onPdf: () => void }) {
  return (
    <div className="flex gap-2">
      <Button variant="secondary" size="sm" icon={<FileSpreadsheet className="h-4 w-4" />} onClick={onXlsx}>Excel</Button>
      <Button variant="secondary" size="sm" icon={<Printer className="h-4 w-4" />} onClick={onPdf}>PDF</Button>
    </div>
  );
}

function BaseReglementaire() {
  const { data, loading, error, reload } = useLoad<Data>(() => apiFetch("/api/reglementaire"), []);
  const [tab, setTab] = useState<TabId>("vue");
  const [conv, setConv] = useState("");
  const [verif, setVerif] = useState<{ entite: string; id: string; titre: string } | null>(null);
  const [texte, setTexte] = useState<TexteReglementaire | null>(null);

  const vmap = useMemo(() => new Map((data?.verifications || []).map((v) => [`${v.entite}:${v.entite_id}`, v])), [data]);
  const go = (t: TabId, c?: string) => { if (c !== undefined) setConv(c); setTab(t); window.scrollTo({ top: 0, behavior: "smooth" }); };

  return (
    <>
      <PageHeader title="Base réglementaire" subtitle="Conventions collectives, classifications, grilles salariales, primes et textes officiels du Congo — chaque donnée avec sa source et son niveau de fiabilité." />
      {loading && !data ? <Spinner /> : error ? <Alert tone="error">{error}</Alert> : data && (
        <>
          <Tabs tabs={TABS} value={tab} onChange={setTab} />
          {tab === "vue" && <Vue d={data} go={go} />}
          {tab === "secteurs" && <Secteurs d={data} go={go} />}
          {tab === "conventions" && <Conventions d={data} conv={conv} setConv={setConv} go={go} onTexte={setTexte} />}
          {tab === "classifications" && <Classifications d={data} conv={conv} setConv={setConv} />}
          {tab === "grilles" && <Grilles d={data} conv={conv} setConv={setConv} />}
          {tab === "primes" && <Primes d={data} conv={conv} setConv={setConv} />}
          {tab === "textes" && <Textes d={data} onTexte={setTexte} />}
          {tab === "historique" && <Historique d={data} onTexte={setTexte} />}
          {tab === "verifier" && <AVerifier d={data} vmap={vmap} onVerif={setVerif} onTexte={setTexte} />}
          {tab === "conformite" && <Conformite />}
          <TexteModal t={texte} d={data} vmap={vmap} onClose={() => setTexte(null)} onVerif={(x) => { setTexte(null); setVerif(x); }} />
          <VerifModal v={verif} onClose={() => setVerif(null)} onSaved={reload} />
          <p className="mt-6 text-xs text-slate-500">Données chargées le {fd(data.meta.charge_le)} · Aucun montant n&apos;est estimé : une valeur absente des documents est marquée « Non retrouvé ». Cette base ne modifie jamais un salaire ni un bulletin.</p>
        </>
      )}
    </>
  );
}

/* ——— 1. Vue d'ensemble ——— */
function Vue({ d, go }: { d: Data; go: (t: TabId, c?: string) => void }) {
  const smig = d.avantages.find((a) => a.id === "legal-smig");
  const lignes = d.grilles.flatMap((g) => g.lignes);
  const off = d.textes.filter((t) => t.sources.some((s) => s.type === "officiel")).length;
  const aVerif = d.documents.filter((x) => x.etat !== "extrait").length;
  const enVigueur = d.grilles.filter((g) => g.statut !== "abroge" && (!g.date_fin || g.date_fin >= today()));
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Conventions exploitées" value={d.conventions.length} sub={`${d.documents.length} documents collectés`} icon={<BookOpen className="h-5 w-5" />} />
        <StatCard label="Textes référencés" value={d.textes.length} sub={`${off} avec source officielle`} icon={<Scale className="h-5 w-5" />} tone="ink" />
        <StatCard label="Classifications" value={d.classifications.length} sub={`${lignes.filter((l) => l.montant != null).length} montants de grille`} icon={<Layers className="h-5 w-5" />} tone="sky" />
        <StatCard label="Documents à traiter" value={aVerif} sub={`${lignes.filter((l) => l.fiabilite !== "verifie").length} montants non vérifiés`} icon={<AlertTriangle className="h-5 w-5" />} tone="accent" />
      </div>
      {smig && (
        <Alert tone="info">
          <b>SMIG : {num(smig.montant || 0)} FCFA par mois</b> depuis le 1er janvier 2025 (décret n°2024-2762). Toute ligne de grille inférieure est signalée : le SMIG s&apos;applique.{" "}
          {smig.fiabilite !== "verifie" && <span>Statut : {FIABILITE_LABEL[smig.fiabilite].toLowerCase()} — {smig.note}</span>}
        </Alert>
      )}
      <Card title="Grilles en vigueur" subtitle="Grille la plus récente de chaque convention" pad={false}>
        <TableWrap>
          <thead><tr><th>Convention</th><th>Grille</th><th>Date d&apos;effet</th><th className="r">Minimum</th><th className="r">Maximum</th><th>Fiabilité</th><th /></tr></thead>
          <tbody>
            {d.conventions.map((c) => {
              const g = enVigueur.filter((x) => x.convention_id === c.id).sort((a, b) => (b.date_effet || "").localeCompare(a.date_effet || ""))[0];
              const m = g?.lignes.map((l) => l.montant).filter((x): x is number => x != null) || [];
              return (
                <tr key={c.id}>
                  <td className="font-medium">{c.nom}</td>
                  <td>{g?.intitule || <Badge tone="red">Non retrouvée</Badge>}</td>
                  <td>{fd(g?.date_effet) === "—" && g ? "Non précisée" : fd(g?.date_effet)}</td>
                  <td className="r">{m.length ? num(Math.min(...m)) : "—"}</td>
                  <td className="r">{m.length ? num(Math.max(...m)) : "—"}</td>
                  <td>{g ? <FiabBadge f={g.fiabilite} /> : null}</td>
                  <td><Button size="sm" variant="secondary" onClick={() => go("grilles", c.id)}>Voir</Button></td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Règles de la base">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
            <li>Aucun montant n&apos;est estimé ni reconstitué : une valeur absente est marquée « Non retrouvé ».</li>
            <li>Une donnée lue sur un scan de mauvaise qualité reste « Non vérifié » jusqu&apos;au contrôle sur l&apos;original (rubrique 9).</li>
            <li>Officiel = Journal officiel ou Secrétariat général du Gouvernement ; Secondaire = OARH, UNICONGO, presse, CLEISS.</li>
            <li>Le rattachement d&apos;un salarié à une classification sert au contrôle ; aucun salaire n&apos;est modifié automatiquement.</li>
          </ul>
        </Card>
        <Card title="Secteurs sans convention retrouvée">
          <ul className="space-y-2 text-sm">
            {d.secteurs.filter((s) => !s.conventions.length).map((s) => (
              <li key={s.id}><b>{s.nom}</b> — <span className="text-slate-600">{s.constat || "Non retrouvé."}</span></li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

/* ——— 2. Secteurs ——— */
function Secteurs({ d, go }: { d: Data; go: (t: TabId, c?: string) => void }) {
  const docs = (id: string) => d.documents.filter((x) => x.secteur === id);
  const rows = d.secteurs.map((s) => [s.nom, s.conventions.map((c) => d.conventions.find((x) => x.id === c)?.nom || c).join(", ") || "Non retrouvé", String(docs(s.id).length), s.constat || ""]);
  const head = ["Secteur", "Conventions exploitées", "Documents collectés", "Constat"];
  return (
    <Card title="Secteurs d'activité" actions={<ExportButtons onXlsx={() => exportXlsx("secteurs-conventions", [{ name: "Secteurs", head, rows }])} onPdf={() => tablePdf({ title: "Secteurs d'activité et conventions", head, body: rows, landscape: true }).save("secteurs.pdf")} />} pad={false}>
      <TableWrap>
        <thead><tr><th>Secteur</th><th>Conventions exploitées</th><th>Documents collectés</th><th>Constat de la recherche</th></tr></thead>
        <tbody>
          {d.secteurs.map((s) => (
            <tr key={s.id}>
              <td><div className="font-medium">{s.nom}</div><div className="text-xs text-slate-500">{s.description}</div></td>
              <td>{s.conventions.length ? <div className="flex flex-wrap gap-1">{s.conventions.map((c) => <button key={c} onClick={() => go("conventions", c)} className="text-left font-medium text-brand-700 hover:underline">{d.conventions.find((x) => x.id === c)?.nom || c}</button>)}</div> : <Badge tone="red">Non retrouvé</Badge>}</td>
              <td>{docs(s.id).length ? docs(s.id).map((x) => <div key={x.fichier} className="text-xs"><a className="text-brand-700 hover:underline" href={fichierUrl(x.fichier)} target="_blank" rel="noreferrer">{x.titre}</a> <Badge tone={ETAT_DOC[x.etat][1]}>{ETAT_DOC[x.etat][0]}</Badge></div>) : "—"}</td>
              <td className="max-w-sm text-sm text-slate-600">{s.constat || "—"}</td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
    </Card>
  );
}

function ConvSelect({ d, conv, setConv, all = true, legal }: { d: Data; conv: string; setConv: (v: string) => void; all?: boolean; legal?: boolean }) {
  return (
    <Field label="Convention">
      <Select value={conv} onChange={(e) => setConv(e.target.value)}>
        {all && <option value="">Toutes</option>}
        {legal && <option value="__legal">Dispositions légales générales</option>}
        {d.conventions.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
      </Select>
    </Field>
  );
}

/* ——— 3. Conventions ——— */
function Conventions({ d, conv, setConv, go, onTexte }: { d: Data; conv: string; setConv: (v: string) => void; go: (t: TabId, c?: string) => void; onTexte: (t: TexteReglementaire) => void }) {
  const c = d.conventions.find((x) => x.id === conv) || d.conventions[0];
  if (!c) return <EmptyState title="Aucune convention" />;
  const t = d.textes.find((x) => x.id === c.texte_id);
  const lies = c.textes_lies.map((id) => d.textes.find((x) => x.id === id)).filter(Boolean) as TexteReglementaire[];
  const nCls = d.classifications.filter((k) => k.convention_id === c.id).length;
  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <Card pad={false}>
        <ul className="divide-y divide-slate-100">
          {d.conventions.map((x) => (
            <li key={x.id}><button onClick={() => setConv(x.id)} className={`w-full px-4 py-3 text-left text-sm ${x.id === c.id ? "bg-brand-50 font-semibold text-brand-800" : "hover:bg-slate-50"}`}>{x.nom}<div className="mt-1"><FiabBadge f={x.fiabilite} /></div></button></li>
          ))}
        </ul>
      </Card>
      <div className="space-y-4">
        <Card title={c.intitule_officiel} subtitle={<span className="flex flex-wrap gap-2"><StatutBadge s={c.statut} />{t && <SourceBadge sources={t.sources} />}</span>}>
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs font-semibold uppercase text-slate-500">Signature</dt><dd>{fd(c.date_signature)}</dd></div>
            <div><dt className="text-xs font-semibold uppercase text-slate-500">Entrée en vigueur</dt><dd>{fd(c.date_effet)}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase text-slate-500">Champ d&apos;application</dt><dd>{c.champ_application}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase text-slate-500">Parties signataires</dt><dd>{c.parties.join(", ")}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase text-slate-500">Structure de la classification</dt><dd>{c.structure}</dd></div>
            {c.convention_paie && <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase text-slate-500">Paramètres de paie liés</dt><dd>Convention « {c.convention_paie} » dans les paramètres de l&apos;entreprise</dd></div>}
          </dl>
          {c.remarques.length > 0 && <div className="mt-4"><Alert tone="warn"><ul className="list-disc pl-4">{c.remarques.map((r, i) => <li key={i}>{r}</li>)}</ul></Alert></div>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => go("classifications", c.id)}>{nCls} classifications</Button>
            <Button size="sm" variant="secondary" onClick={() => go("grilles", c.id)}>Grilles salariales</Button>
            <Button size="sm" variant="secondary" onClick={() => go("primes", c.id)}>Primes et indemnités</Button>
          </div>
        </Card>
        {t && (
          <Card title="Texte et sources">
            <p className="mb-3 text-sm text-slate-700">{t.resume}</p>
            <SourceLinks sources={t.sources} />
            <div className="mt-3"><Button size="sm" variant="secondary" onClick={() => onTexte(t)}>Fiche complète du texte</Button></div>
          </Card>
        )}
        {lies.length > 0 && (
          <Card title="Avenants, accords et arrêtés liés" pad={false}>
            <TableWrap>
              <thead><tr><th>Texte</th><th>Date</th><th>Statut</th><th /></tr></thead>
              <tbody>{lies.map((x) => <tr key={x.id}><td>{x.titre}</td><td>{fd(x.date_signature || x.date_effet)}</td><td><StatutBadge s={x.statut} /></td><td><Button size="sm" variant="secondary" onClick={() => onTexte(x)}>Ouvrir</Button></td></tr>)}</tbody>
            </TableWrap>
          </Card>
        )}
      </div>
    </div>
  );
}

/* ——— 4. Classifications ——— */
function Classifications({ d, conv, setConv }: { d: Data; conv: string; setConv: (v: string) => void }) {
  const [qq, setQ] = useState("");
  const [groupe, setGroupe] = useState("");
  const base = d.classifications.filter((k) => !conv || k.convention_id === conv);
  const groupes = [...new Set(base.map((k) => k.groupe))];
  const rows = base.filter((k) => (!groupe || k.groupe === groupe) && match(qq, k.categorie, k.classe, k.echelon, k.definition, k.emplois.join(" ")));
  const t = useTable(rows, { pageSize: 50 });
  const cn = (id: string) => d.conventions.find((c) => c.id === id)?.nom || id;
  const head = ["Convention", "Groupe", "Catégorie", "Classe", "Échelon", "Indice / coef.", "Définition", "Emplois", "Conditions d'accès", "Source", "Fiabilité"];
  const body = () => rows.map((k) => [cn(k.convention_id), k.groupe, k.categorie, k.classe || "", k.echelon || "", k.indice ?? k.coefficient ?? "", k.definition, k.emplois.join(" ; "), k.conditions_acces || "", k.source_ref, FIABILITE_LABEL[k.fiabilite]]);
  return (
    <Card pad={false} title="Catégories, qualifications et emplois" actions={<ExportButtons onXlsx={() => exportXlsx("classifications", [{ name: "Classifications", head, rows: body() as any }])} onPdf={() => tablePdf({ title: "Classifications professionnelles", subtitle: conv ? cn(conv) : "Toutes conventions", head, body: body() as any, landscape: true }).save("classifications.pdf")} />}>
      <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-3">
        <ConvSelect d={d} conv={conv} setConv={(v) => { setConv(v); setGroupe(""); }} />
        <Field label="Groupe / collège"><Select value={groupe} onChange={(e) => setGroupe(e.target.value)}><option value="">Tous</option>{groupes.map((g) => <option key={g}>{g}</option>)}</Select></Field>
        <Field label="Recherche (emploi, catégorie…)"><Input value={qq} onChange={(e) => setQ(e.target.value)} placeholder="ex. comptable, chauffeur" /></Field>
      </div>
      {rows.length === 0 ? <EmptyState icon={<Search className="h-6 w-6" />} title="Aucun résultat" /> : (
        <>
          <TableWrap>
            <thead><tr>{!conv && <th>Convention</th>}<th>Groupe</th><th>Catégorie / classe</th><th>Échelon</th><th className="r">Indice / coef.</th><th>Définition et emplois</th><th>Fiabilité</th></tr></thead>
            <tbody>
              {t.rows.map((k) => (
                <tr key={k.id}>
                  {!conv && <td className="whitespace-nowrap">{cn(k.convention_id)}</td>}
                  <td className="whitespace-nowrap text-xs text-slate-600">{k.groupe}</td>
                  <td className="font-medium">{k.categorie}{k.classe ? ` — ${k.classe}` : ""}</td>
                  <td className="whitespace-nowrap">{k.echelon || "—"}</td>
                  <td className="r">{k.indice ?? (k.coefficient != null ? String(k.coefficient).replace(".", ",") : "—")}</td>
                  <td className="max-w-xl text-sm">
                    <div>{k.definition}</div>
                    {k.emplois.length > 0 && <div className="mt-1 text-xs text-slate-600">{k.emplois.join(" · ")}</div>}
                    {k.conditions_acces && <div className="mt-1 text-xs italic text-slate-500">{k.conditions_acces}</div>}
                    <div className="mt-1 text-[11px] text-slate-400">{k.source_ref}</div>
                  </td>
                  <td><FiabBadge f={k.fiabilite} /></td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <div className="p-4"><Pagination t={t} label="classifications" /></div>
        </>
      )}
    </Card>
  );
}

/* ——— 5. Grilles ——— */
function Grilles({ d, conv, setConv }: { d: Data; conv: string; setConv: (v: string) => void }) {
  const c = conv || d.conventions[0]?.id || "";
  const grilles = d.grilles.filter((g) => g.convention_id === c).sort((a, b) => (b.date_effet || "").localeCompare(a.date_effet || ""));
  const [gid, setGid] = useState("");
  const g = grilles.find((x) => x.id === gid) || grilles[0];
  const smig = d.avantages.find((a) => a.id === "legal-smig")?.montant || null;
  const cls = new Map(d.classifications.map((k) => [k.id, k]));
  const lignes = (g?.lignes || []).map((l) => ({ l, k: cls.get(l.classification_id) })).sort((a, b) => (a.k?.rang ?? 0) - (b.k?.rang ?? 0));
  const cn = d.conventions.find((x) => x.id === c)?.nom || c;
  const label = (k?: Classification) => (k ? [k.categorie, k.classe, k.echelon].filter(Boolean).join(" — ") : "?");
  const head = ["Groupe", "Classification", "Indice", "Salaire minimum (FCFA)", "Fiabilité", "Note"];
  const body = () => lignes.map(({ l, k }) => [k?.groupe || "", label(k), l.indice ?? "", l.montant ?? "Non retrouvé", FIABILITE_LABEL[l.fiabilite], l.note || ""]);
  const exportAll = () => exportXlsx("grilles-salariales", d.grilles.map((x) => ({
    name: `${d.conventions.find((v) => v.id === x.convention_id)?.nom || x.convention_id} ${x.date_effet?.slice(0, 4) || ""}`.slice(0, 31),
    title: `${x.intitule} — effet ${fd(x.date_effet)} — ${x.source_ref}`,
    head, rows: x.lignes.map((l) => { const k = cls.get(l.classification_id); return [k?.groupe || "", label(k), l.indice ?? "", l.montant ?? "Non retrouvé", FIABILITE_LABEL[l.fiabilite], l.note || ""]; }),
  })));
  return (
    <Card pad={false} title="Grilles salariales" subtitle="Salaires minima conventionnels mensuels, tels qu'écrits dans les documents" actions={
      <div className="flex flex-wrap gap-2">
        {g && <ExportButtons onXlsx={() => exportXlsx(`grille-${g.id}`, [{ name: "Grille", title: `${cn} — ${g.intitule} — effet ${fd(g.date_effet)}`, head, rows: body() as any }])} onPdf={() => tablePdf({ title: `${cn} — ${g.intitule}`, subtitle: `Date d'effet : ${fd(g.date_effet)} · Source : ${g.source_ref}`, head, body: body() as any, note: g.remarques.join(" "), numericFrom: 3 }).save(`grille-${g.id}.pdf`)} />}
        <Button size="sm" variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" />} onClick={exportAll}>Toutes les grilles</Button>
      </div>
    }>
      <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2">
        <ConvSelect d={d} conv={c} setConv={(v) => { setConv(v); setGid(""); }} all={false} />
        <Field label="Version de la grille"><Select value={g?.id || ""} onChange={(e) => setGid(e.target.value)}>{grilles.map((x) => <option key={x.id} value={x.id}>{x.intitule} — effet {fd(x.date_effet)} ({STATUT_LABEL[x.statut]})</option>)}</Select></Field>
      </div>
      {!g ? <EmptyState title="Aucune grille retrouvée pour cette convention" text="Les montants ne sont jamais reconstitués." /> : (
        <>
          <div className="flex flex-wrap items-center gap-2 p-4 text-sm">
            <StatutBadge s={g.statut} /><FiabBadge f={g.fiabilite} />
            <span className="text-slate-600">Effet : <b>{fd(g.date_effet)}</b>{g.date_fin ? ` · fin : ${fd(g.date_fin)}` : ""} · {g.mode === "indice_point" ? `salaire = indice × ${num(g.valeur_point || 0)} FCFA` : "montants fixés par le texte"} · {g.source_ref}</span>
          </div>
          {g.remarques.length > 0 && <div className="px-4 pb-3"><Alert tone="warn"><ul className="list-disc pl-4">{g.remarques.map((r, i) => <li key={i}>{r}</li>)}</ul></Alert></div>}
          <TableWrap>
            <thead><tr><th>Groupe</th><th>Classification</th><th className="r">Indice</th><th className="r">Salaire minimum</th><th>Fiabilité</th><th>Note</th></tr></thead>
            <tbody>
              {lignes.map(({ l, k }) => (
                <tr key={l.classification_id}>
                  <td className="whitespace-nowrap text-xs text-slate-600">{k?.groupe}</td>
                  <td className="font-medium">{label(k)}</td>
                  <td className="r">{l.indice ?? "—"}</td>
                  <td className="r font-semibold tabular-nums">{l.montant != null ? <>{num(l.montant)} {smig && l.montant < smig && <Badge tone="red" title="Inférieur au SMIG : le SMIG s'applique">&lt; SMIG</Badge>}</> : <Badge tone="red">Non retrouvé</Badge>}</td>
                  <td><FiabBadge f={l.fiabilite} /></td>
                  <td className="text-xs text-slate-500">{l.note}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </>
      )}
    </Card>
  );
}

/* ——— 6. Primes ——— */
function Primes({ d, conv, setConv }: { d: Data; conv: string; setConv: (v: string) => void }) {
  const [type, setType] = useState("");
  const [qq, setQ] = useState("");
  const rows = d.avantages.filter((a) => (!conv || (conv === "__legal" ? a.convention_id === null : a.convention_id === conv)) && (!type || a.type === type) && match(qq, a.libelle, a.conditions, a.taux, a.note));
  const types = [...new Set(d.avantages.map((a) => a.type))];
  const cn = (id: string | null) => (id ? d.conventions.find((c) => c.id === id)?.nom || id : "Légal (toutes entreprises)");
  const val = (a: Avantage) => [a.montant != null ? `${num(a.montant)} FCFA` : a.montant === null ? "Non retrouvé" : "", a.taux || "", a.bareme ? `Barème : ${a.bareme.map(([y, v]) => `${y} ans → ${v}${a.unite_bareme === "%" ? " %" : a.unite_bareme === "jours" ? " j" : " mois"}`).join(", ")}` : ""].filter(Boolean).join(" · ");
  const t = useTable(rows, { pageSize: 50, sort: { conv: (a) => cn(a.convention_id), type: (a) => TYPE_AVANTAGE_LABEL[a.type] } });
  const head = ["Convention", "Type", "Libellé", "Conditions", "Montant / taux / barème", "Plafond", "Référence", "Fiabilité", "Note"];
  const body = () => rows.map((a) => [cn(a.convention_id), TYPE_AVANTAGE_LABEL[a.type], a.libelle, a.conditions, val(a), a.plafond || "", a.article, FIABILITE_LABEL[a.fiabilite], a.note || ""]);
  return (
    <Card pad={false} title="Primes, indemnités et avantages" actions={<ExportButtons onXlsx={() => exportXlsx("primes-indemnites", [{ name: "Primes", head, rows: body() as any }])} onPdf={() => tablePdf({ title: "Primes, indemnités et avantages", head, body: body() as any, landscape: true }).save("primes-indemnites.pdf")} />}>
      <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-3">
        <ConvSelect d={d} conv={conv} setConv={setConv} legal />
        <Field label="Type"><Select value={type} onChange={(e) => setType(e.target.value)}><option value="">Tous</option>{types.map((x) => <option key={x} value={x}>{TYPE_AVANTAGE_LABEL[x]}</option>)}</Select></Field>
        <Field label="Recherche"><Input value={qq} onChange={(e) => setQ(e.target.value)} placeholder="ex. transport, ancienneté" /></Field>
      </div>
      {rows.length === 0 ? <EmptyState title="Aucun résultat" /> : (
        <>
          <TableWrap>
            <thead><tr><SortTh k="conv" label="Convention" t={t} /><SortTh k="type" label="Type" t={t} /><th>Libellé et conditions</th><th>Montant / taux</th><th>Référence</th><th>Fiabilité</th></tr></thead>
            <tbody>
              {t.rows.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap">{cn(a.convention_id)}</td>
                  <td className="whitespace-nowrap text-xs">{TYPE_AVANTAGE_LABEL[a.type]}</td>
                  <td className="max-w-md text-sm"><div className="font-medium">{a.libelle}</div><div className="text-xs text-slate-600">{a.conditions}</div></td>
                  <td className="max-w-md text-sm">{val(a) || "—"}{a.plafond && <div className="text-xs text-slate-500">Plafond : {a.plafond}</div>}{a.note && <div className="text-xs italic text-slate-500">{a.note}</div>}</td>
                  <td className="text-xs text-slate-600">{a.article}</td>
                  <td><FiabBadge f={a.fiabilite} /></td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <div className="p-4"><Pagination t={t} label="lignes" /></div>
        </>
      )}
    </Card>
  );
}

/* ——— 7. Textes ——— */
function Textes({ d, onTexte }: { d: Data; onTexte: (t: TexteReglementaire) => void }) {
  const [nature, setNature] = useState("");
  const [statut, setStatut] = useState("");
  const [src, setSrc] = useState("");
  const [qq, setQ] = useState("");
  const rows = d.textes.filter((t) => (!nature || t.nature === nature) && (!statut || t.statut === statut)
    && (!src || (src === "officiel") === t.sources.some((s) => s.type === "officiel")) && match(qq, t.titre, t.numero, t.resume, t.emetteur, t.reference_jo));
  const t = useTable(rows, { pageSize: 25, sort: { date: (x) => x.date_signature || x.date_effet || "", titre: (x) => x.titre }, initial: ["date", "desc"] });
  const natures = [...new Set(d.textes.map((x) => x.nature))];
  const head = ["Intitulé", "Numéro", "Nature", "Émetteur", "Signature", "Publication / JO", "Entrée en vigueur", "Statut", "Source", "Fiabilité", "Lien"];
  const body = () => rows.map((x) => [x.titre, x.numero || "", NATURE_LABEL[x.nature], x.emetteur, fd(x.date_signature), x.reference_jo || fd(x.date_publication), fd(x.date_effet), STATUT_LABEL[x.statut], x.sources.some((s) => s.type === "officiel") ? "Officiel" : "Secondaire", FIABILITE_LABEL[x.fiabilite], x.sources.find((s) => s.url)?.url || ""]);
  return (
    <Card pad={false} title="Textes législatifs, réglementaires et conventionnels" actions={<ExportButtons onXlsx={() => exportXlsx("textes-reglementaires", [{ name: "Textes", head, rows: body() }])} onPdf={() => tablePdf({ title: "Textes législatifs et réglementaires", head: head.slice(0, 10), body: body().map((r) => r.slice(0, 10)), landscape: true }).save("textes.pdf")} />}>
      <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-4">
        <Field label="Nature"><Select value={nature} onChange={(e) => setNature(e.target.value)}><option value="">Toutes</option>{natures.map((n) => <option key={n} value={n}>{NATURE_LABEL[n]}</option>)}</Select></Field>
        <Field label="Statut"><Select value={statut} onChange={(e) => setStatut(e.target.value)}><option value="">Tous</option>{Object.entries(STATUT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Type de source"><Select value={src} onChange={(e) => setSrc(e.target.value)}><option value="">Toutes</option><option value="officiel">Officielle (JO / SGG)</option><option value="secondaire">Secondaire uniquement</option></Select></Field>
        <Field label="Recherche"><Input value={qq} onChange={(e) => setQ(e.target.value)} placeholder="ex. SMIG, CAMU, 2024-2762" /></Field>
      </div>
      <TableWrap>
        <thead><tr><SortTh k="titre" label="Intitulé" t={t} /><th>Nature</th><SortTh k="date" label="Date" t={t} /><th>JO</th><th>Statut</th><th>Source</th><th>Fiabilité</th></tr></thead>
        <tbody>
          {t.rows.map((x) => (
            <tr key={x.id} className="cursor-pointer" onClick={() => onTexte(x)}>
              <td className="max-w-xl"><div className="font-medium text-brand-800">{x.titre}</div><div className="text-xs text-slate-500">{x.emetteur}</div></td>
              <td className="whitespace-nowrap text-xs">{NATURE_LABEL[x.nature]}</td>
              <td className="whitespace-nowrap">{fd(x.date_signature || x.date_effet)}</td>
              <td className="whitespace-nowrap text-xs">{x.reference_jo || "—"}</td>
              <td><StatutBadge s={x.statut} /></td>
              <td><SourceBadge sources={x.sources} /></td>
              <td><FiabBadge f={x.fiabilite} /></td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
      <div className="p-4"><Pagination t={t} label="textes" /></div>
    </Card>
  );
}

function TexteModal({ t, d, vmap, onClose, onVerif }: { t: TexteReglementaire | null; d: Data; vmap: Map<string, Verif>; onClose: () => void; onVerif: (x: { entite: string; id: string; titre: string }) => void }) {
  const { can } = useApp();
  if (!t) return null;
  const titre = (id: string) => d.textes.find((x) => x.id === id)?.titre || id;
  const v = vmap.get(`texte:${t.id}`);
  const rel: [string, string[] | undefined][] = [["Modifie", t.modifie], ["Abroge", t.abroge], ["Modifié par", t.modifie_par], ["Abrogé par", t.abroge_par]];
  return (
    <Modal open onClose={onClose} title={t.titre} size="xl" footer={<>{can("company.manage") && <Button variant="secondary" icon={<ShieldCheck className="h-4 w-4" />} onClick={() => onVerif({ entite: "texte", id: t.id, titre: t.titre })}>Enregistrer une vérification</Button>}<Button onClick={onClose}>Fermer</Button></>}>
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap gap-2"><Badge tone="gray">{NATURE_LABEL[t.nature]}</Badge><StatutBadge s={t.statut} /><SourceBadge sources={t.sources} /><FiabBadge f={t.fiabilite} /></div>
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          <div><dt className="text-xs font-semibold uppercase text-slate-500">Numéro</dt><dd>{t.numero || "—"}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-slate-500">Émetteur</dt><dd>{t.emetteur}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-slate-500">Signature</dt><dd>{fd(t.date_signature)}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-slate-500">Publication</dt><dd>{t.reference_jo || fd(t.date_publication)}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-slate-500">Entrée en vigueur</dt><dd>{fd(t.date_effet)}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-slate-500">Portée</dt><dd>{t.portee === "generale" ? "Générale" : t.portee === "sectorielle" ? `Sectorielle (${t.secteurs.map((s) => d.secteurs.find((x) => x.id === s)?.nom || s).join(", ")})` : "Entreprise"}</dd></div>
        </dl>
        <p className="text-slate-700">{t.resume}</p>
        {t.articles.length > 0 && <div><h4 className="mb-1 font-semibold">Articles importants</h4><ul className="space-y-1.5">{t.articles.map((a, i) => <li key={i}><b>{a.ref} — {a.titre} :</b> {a.contenu}</li>)}</ul></div>}
        {rel.some(([, ids]) => ids?.length) && <div><h4 className="mb-1 font-semibold">Textes liés</h4><ul className="space-y-1">{rel.filter(([, ids]) => ids?.length).map(([l, ids]) => <li key={l}><b>{l} :</b> {ids!.map(titre).join(" ; ")}</li>)}</ul></div>}
        <div><h4 className="mb-1 font-semibold">Sources</h4><SourceLinks sources={t.sources} /></div>
        {t.a_verifier && t.a_verifier.length > 0 && <Alert tone="warn"><b>À vérifier :</b><ul className="list-disc pl-4">{t.a_verifier.map((x, i) => <li key={i}>{x}</li>)}</ul></Alert>}
        {v && <Alert tone="success">Dernière vérification par {v.user_name} le {fd(v.created_at)} : {[v.fiabilite && FIABILITE_LABEL[v.fiabilite], v.statut && STATUT_LABEL[v.statut], v.note].filter(Boolean).join(" — ")}</Alert>}
      </div>
    </Modal>
  );
}

/* ——— 8. Historique ——— */
function Historique({ d, onTexte }: { d: Data; onTexte: (t: TexteReglementaire) => void }) {
  const evts = d.textes.map((t) => ({ t, date: t.date_signature || t.date_effet || t.date_publication || "" })).filter((e) => e.date).sort((a, b) => b.date.localeCompare(a.date));
  const versions = d.conventions.map((c) => ({ c, g: d.grilles.filter((g) => g.convention_id === c.id).sort((a, b) => (a.date_effet || "").localeCompare(b.date_effet || "")) }));
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <Card title="Chronologie des textes" subtitle="Les versions anciennes sont conservées avec leur statut">
        <ol className="relative space-y-4 border-l border-slate-200 pl-5">
          {evts.map(({ t, date }) => (
            <li key={t.id} className="relative">
              <span className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-500 ring-4 ring-white" />
              <div className="text-xs font-semibold text-slate-500">{fd(date)}</div>
              <button className="text-left text-sm font-medium text-brand-800 hover:underline" onClick={() => onTexte(t)}>{t.titre}</button>
              <div className="mt-1 flex flex-wrap gap-1.5"><StatutBadge s={t.statut} />{t.abroge_par?.length ? <Badge tone="red">Abrogé par {t.abroge_par.length} texte(s)</Badge> : null}{t.modifie_par?.length ? <Badge tone="orange">Modifié par {t.modifie_par.length} texte(s)</Badge> : null}</div>
            </li>
          ))}
        </ol>
      </Card>
      <Card title="Versions des grilles par convention">
        <ul className="space-y-4 text-sm">
          {versions.map(({ c, g }) => (
            <li key={c.id}><div className="font-semibold">{c.nom}</div>
              {g.length ? <ul className="mt-1 space-y-1">{g.map((x) => <li key={x.id} className="flex flex-wrap items-center gap-2"><span>{fd(x.date_effet) === "—" ? "Date non précisée" : `Effet ${fd(x.date_effet)}`}{x.date_fin ? ` → ${fd(x.date_fin)}` : ""}</span><StatutBadge s={x.statut} /></li>)}</ul> : <div className="text-slate-500">Aucune grille retrouvée</div>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/* ——— 9. À vérifier ——— */
function AVerifier({ d, vmap, onVerif, onTexte }: { d: Data; vmap: Map<string, Verif>; onVerif: (x: { entite: string; id: string; titre: string }) => void; onTexte: (t: TexteReglementaire) => void }) {
  const { can } = useApp();
  const manage = can("company.manage");
  const items = [
    ...d.documents.filter((x) => x.etat !== "extrait").map((x) => ({ entite: "document", id: x.fichier, titre: x.titre, motif: `${ETAT_DOC[x.etat][0]}${x.note ? ` — ${x.note}` : ""}`, fiab: null as Fiabilite | null, doc: x, texte: null as TexteReglementaire | null })),
    ...d.textes.filter((t) => t.fiabilite !== "verifie" || t.a_verifier?.length).map((t) => ({ entite: "texte", id: t.id, titre: t.titre, motif: (t.a_verifier || []).join(" ") || "Contenu non relu sur l'original.", fiab: t.fiabilite, doc: null, texte: t })),
    ...d.grilles.filter((g) => g.fiabilite !== "verifie").map((g) => ({ entite: "grille", id: g.id, titre: `${d.conventions.find((c) => c.id === g.convention_id)?.nom} — ${g.intitule}`, motif: g.remarques.join(" "), fiab: g.fiabilite, doc: null, texte: null })),
    ...d.avantages.filter((a) => a.fiabilite !== "verifie").map((a) => ({ entite: "avantage", id: a.id, titre: `${a.convention_id ? d.conventions.find((c) => c.id === a.convention_id)?.nom : "Légal"} — ${a.libelle}`, motif: a.note || "Valeur non confirmée.", fiab: a.fiabilite, doc: null, texte: null })),
  ];
  const [filtre, setFiltre] = useState("");
  const rows = items.filter((i) => !filtre || i.entite === filtre);
  const head = ["Élément", "Type", "Motif", "Fiabilité", "Dernière vérification"];
  const body = () => rows.map((i) => { const v = vmap.get(`${i.entite}:${i.id}`); return [i.titre, i.entite, i.motif, i.fiab ? FIABILITE_LABEL[i.fiab] : "", v ? `${v.user_name} ${fd(v.created_at)} ${v.note}` : ""]; });
  return (
    <Card pad={false} title="Documents et données à vérifier" subtitle="Contrôle humain sur l'original : la vérification est tracée et ne modifie pas les données sources" actions={<ExportButtons onXlsx={() => exportXlsx("a-verifier", [{ name: "À vérifier", head, rows: body() }])} onPdf={() => tablePdf({ title: "Documents et données à vérifier", head, body: body(), landscape: true }).save("a-verifier.pdf")} />}>
      <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-3">
        <Field label="Type"><Select value={filtre} onChange={(e) => setFiltre(e.target.value)}><option value="">Tous ({items.length})</option><option value="document">Documents à traiter</option><option value="texte">Textes</option><option value="grille">Grilles</option><option value="avantage">Primes et indemnités</option></Select></Field>
      </div>
      <TableWrap>
        <thead><tr><th>Élément</th><th>Motif</th><th>Fiabilité</th><th>Dernière vérification</th><th /></tr></thead>
        <tbody>
          {rows.map((i) => {
            const v = vmap.get(`${i.entite}:${i.id}`);
            return (
              <tr key={`${i.entite}:${i.id}`}>
                <td className="max-w-sm"><div className="font-medium">{i.titre}</div>{i.doc && <a className="text-xs text-brand-700 hover:underline" href={fichierUrl(i.doc.fichier)} target="_blank" rel="noreferrer">Ouvrir le PDF</a>}{i.texte && <button className="text-xs text-brand-700 hover:underline" onClick={() => onTexte(i.texte!)}>Fiche du texte</button>}</td>
                <td className="max-w-md text-xs text-slate-600">{i.motif}</td>
                <td>{i.fiab ? <FiabBadge f={i.fiab} /> : i.doc ? <Badge tone={ETAT_DOC[i.doc.etat][1]}>{ETAT_DOC[i.doc.etat][0]}</Badge> : null}</td>
                <td className="text-xs">{v ? <><b>{v.fiabilite ? FIABILITE_LABEL[v.fiabilite] : v.statut ? STATUT_LABEL[v.statut] : "Note"}</b> — {v.user_name}, {fd(v.created_at)}<div className="text-slate-500">{v.note}</div></> : "—"}</td>
                <td>{manage && <Button size="sm" variant="secondary" onClick={() => onVerif({ entite: i.entite, id: i.id, titre: i.titre })}>Vérifier</Button>}</td>
              </tr>
            );
          })}
        </tbody>
      </TableWrap>
    </Card>
  );
}

function VerifModal({ v, onClose, onSaved }: { v: { entite: string; id: string; titre: string } | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useUi();
  const [fiab, setFiab] = useState("");
  const [statut, setStatut] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  if (!v) return null;
  const save = async () => {
    setBusy(true);
    try {
      await apiFetch("/api/reglementaire/verifications", { method: "POST", body: { entite: v.entite, entite_id: v.id, fiabilite: fiab || undefined, statut: statut || undefined, note } });
      toast("success", "Vérification enregistrée");
      setFiab(""); setStatut(""); setNote("");
      onSaved(); onClose();
    } catch (e: any) { toast("error", e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="Enregistrer une vérification" footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button loading={busy} onClick={save} disabled={!fiab && !statut && !note.trim()}>Enregistrer</Button></>}>
      <p className="mb-4 text-sm text-slate-600">{v.titre}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Constat de fiabilité"><Select value={fiab} onChange={(e) => setFiab(e.target.value)}><option value="">—</option><option value="verifie">Vérifié sur l&apos;original</option><option value="non_verifie">Toujours non vérifié</option><option value="non_retrouve">Non retrouvé</option></Select></Field>
        {v.entite === "texte" && <Field label="Statut juridique constaté"><Select value={statut} onChange={(e) => setStatut(e.target.value)}><option value="">—</option>{Object.entries(STATUT_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>}
        <Field label="Note (source consultée, page, écart constaté)" className="sm:col-span-2"><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
      <p className="mt-3 text-xs text-slate-500">La vérification est horodatée et nominative. Elle ne modifie ni les données sources ni aucun salaire.</p>
    </Modal>
  );
}

/* ——— Contrôle des salaires ——— */
function Conformite() {
  const { can } = useApp();
  const ok = can("employees.view");
  const { data, loading, error } = useLoad<any>(() => (ok ? apiFetch("/api/reglementaire/conformite") : Promise.resolve(null)), [ok]);
  const [f, setF] = useState("");
  const rows: any[] = (data?.lignes || []).filter((l: any) => !f || l.statut === f);
  const t = useTable(rows, { pageSize: 50 });
  if (!ok) return <Alert tone="info">Le contrôle des salaires nécessite le droit de consulter les salariés.</Alert>;
  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const all: any[] = data?.lignes || [];
  const n = (s: string) => all.filter((l) => l.statut === s).length;
  const head = ["Matricule", "Salarié", "Poste", "Convention", "Classification", "Salaire de base", "Minimum", "Écart", "Grille", "Anomalies"];
  const body = () => rows.map((l) => [l.matricule, l.nom, l.poste, l.convention || "", l.classification || "Non rattaché", l.salaire_base, l.minimum ?? "", l.ecart ?? "", l.grille || "", l.anomalies.join(" ; ")]);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Anomalies" value={n("anomalie")} icon={<AlertTriangle className="h-5 w-5" />} tone="accent" />
        <StatCard label="Conformes" value={n("conforme")} icon={<ShieldCheck className="h-5 w-5" />} />
        <StatCard label="Non rattachés" value={n("non_rattache")} sub="Classification à choisir dans la fiche salarié" icon={<Users className="h-5 w-5" />} tone="ink" />
        <StatCard label="Minimum non retrouvé" value={n("minimum_non_retrouve")} icon={<FileText className="h-5 w-5" />} tone="sky" />
      </div>
      <Alert tone="info">Comparaison du salaire de base avec le SMIG ({num(data?.smig || 0)} FCFA) et avec le minimum de la classification rattachée. Rien n&apos;est corrigé automatiquement : toute régularisation se fait dans la fiche salarié, après validation.</Alert>
      <Card pad={false} title="Contrôle des salaires" actions={<ExportButtons onXlsx={() => exportXlsx("controle-salaires", [{ name: "Contrôle", head, rows: body() }])} onPdf={() => tablePdf({ title: "Contrôle des salaires minima", head, body: body(), landscape: true, numericFrom: 5 }).save("controle-salaires.pdf")} />}>
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-3">
          <Field label="Statut"><Select value={f} onChange={(e) => setF(e.target.value)}><option value="">Tous ({all.length})</option><option value="anomalie">Anomalies</option><option value="conforme">Conformes</option><option value="non_rattache">Non rattachés</option><option value="minimum_non_retrouve">Minimum non retrouvé</option></Select></Field>
        </div>
        {rows.length === 0 ? <EmptyState icon={<Building2 className="h-6 w-6" />} title="Aucun salarié dans cette sélection" /> : (
          <>
            <TableWrap>
              <thead><tr><th>Salarié</th><th>Classification</th><th className="r">Salaire de base</th><th className="r">Minimum</th><th className="r">Écart</th><th>Constat</th></tr></thead>
              <tbody>
                {t.rows.map((l: any) => (
                  <tr key={l.id}>
                    <td><div className="font-medium">{l.nom}</div><div className="text-xs text-slate-500">{l.matricule} · {l.poste}</div></td>
                    <td className="text-sm">{l.classification ? <><div>{l.classification}</div><div className="text-xs text-slate-500">{l.convention}</div></> : <span className="text-slate-500">Non rattaché</span>}</td>
                    <td className="r tabular-nums">{num(l.salaire_base)}</td>
                    <td className="r tabular-nums">{l.minimum != null ? <>{num(l.minimum)}{l.fiabilite_minimum && l.fiabilite_minimum !== "verifie" && <div className="text-[11px] text-amber-700">{FIABILITE_LABEL[l.fiabilite_minimum as Fiabilite]}</div>}</> : "—"}</td>
                    <td className={`r tabular-nums ${l.ecart != null && l.ecart < 0 ? "font-semibold text-red-700" : ""}`}>{l.ecart != null ? num(l.ecart) : "—"}</td>
                    <td>{l.anomalies.length ? l.anomalies.map((a: string) => <div key={a}><Badge tone="red">{a}</Badge></div>) : l.statut === "conforme" ? <Badge tone="green">Conforme</Badge> : l.statut === "non_rattache" ? <Badge tone="gray">À rattacher</Badge> : <Badge tone="orange">Minimum non retrouvé</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <div className="p-4"><Pagination t={t} label="salariés" /></div>
          </>
        )}
      </Card>
    </div>
  );
}
