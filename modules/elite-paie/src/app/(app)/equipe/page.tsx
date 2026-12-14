"use client";

import { useEffect, useState } from "react";
import { UserPlus, Copy, Trash2, Pencil, ShieldCheck, Mail, Crown, RotateCcw, Save, KeyRound } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Spinner, useLoad, useUi } from "@/components/ui";
import { apiFetch, fmtDate } from "@/lib/client";
import { ADMIN_ONLY, DEFAULT_ROLE_PERMISSIONS, PERMISSIONS, Permission, RH_PERMS, ROLES, ROLE_DESCRIPTIONS, Role, PLANS } from "@/lib/permissions";
import { withBase } from "@/lib/base-path";

export default function Page() {
  return <RequirePerm perm="team.manage"><Equipe /></RequirePerm>;
}

function Equipe() {
  const { me } = useApp();
  const { toast, confirm } = useUi();
  const { data, loading, error, reload } = useLoad(() => apiFetch("/api/team"), []);
  const [invite, setInvite] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("comptable");
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editM, setEditM] = useState<any>(null);
  const [mRole, setMRole] = useState<Role>("rh");
  const [resetLink, setResetLink] = useState<{ name: string; url: string; minutes: number } | null>(null);

  const post = async (body: any, ok?: string) => {
    try {
      const r = await apiFetch("/api/team", { body });
      if (ok) toast("success", ok);
      reload();
      return r;
    } catch (e: any) { toast("error", e.message); return null; }
  };
  const send = async () => {
    setBusy(true);
    const r = await post({ action: "invite", email, role }, "Invitation créée");
    setBusy(false);
    if (r) setLink(`${window.location.origin}${withBase(r.link)}`);
  };
  const copy = async (t: string) => { await navigator.clipboard.writeText(t).catch(() => undefined); toast("success", "Lien copié"); };

  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;
  const used = data.members.filter((m: any) => !m.is_owner).length + data.invitations.length;

  return (
    <>
      <PageHeader title="Équipe & permissions" subtitle={`${used} membre(s) invité(s) sur ${data.limit ?? "∞"} autorisés par le plan ${PLANS[me.plan].label}.`}
        actions={<Button icon={<UserPlus className="h-4 w-4" />} onClick={() => { setInvite(true); setLink(null); setEmail(""); }}>Inviter un collaborateur</Button>} />

      <Card pad={false} title="Membres">
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Collaborateur</th><th>Rôle</th><th>Statut</th><th>Depuis</th><th /></tr></thead>
            <tbody>
              {data.members.map((m: any) => (
                <tr key={m.id}>
                  <td><p className="font-medium">{m.name}</p><p className="text-xs text-slate-500">{m.email}</p></td>
                  <td>{m.is_owner ? <Badge tone="ink"><Crown className="h-3 w-3" /> Propriétaire · {ROLES[m.role as Role]}</Badge> : <Badge tone="blue">{ROLES[m.role as Role]}</Badge>}</td>
                  <td><Badge tone="green">Accepté</Badge></td>
                  <td>{fmtDate(m.created_at)}</td>
                  <td className="whitespace-nowrap text-right">
                    {!m.is_owner && m.user_id !== data.me && <>
                      <Button size="sm" variant="ghost" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => { setEditM(m); setMRole(m.role); }}>Modifier</Button>
                      <Button size="sm" variant="ghost" icon={<KeyRound className="h-3.5 w-3.5" />} title="Générer un lien de réinitialisation du mot de passe" onClick={async () => {
                        const r = await post({ action: "resetLink", memberId: m.id });
                        if (r) { setResetLink({ name: m.name, url: r.url, minutes: r.minutes }); }
                      }}>Mot de passe</Button>
                      <Button size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={async () => {
                        if (await confirm({ title: "Retirer ce membre ?", text: <>{m.name} perdra immédiatement l'accès à cette entreprise.</>, danger: true, confirm: "Retirer" }))
                          post({ action: "remove", memberId: m.id }, "Accès retiré");
                      }}>Retirer</Button>
                    </>}
                  </td>
                </tr>
              ))}
              {data.invitations.map((i: any) => (
                <tr key={i.id}>
                  <td><p className="flex items-center gap-1.5 font-medium text-slate-600"><Mail className="h-3.5 w-3.5" /> {i.email}</p></td>
                  <td><Badge tone="blue">{ROLES[i.role as Role]}</Badge></td>
                  <td><Badge tone="orange">Invité</Badge></td>
                  <td>expire le {fmtDate(i.expires_at)}</td>
                  <td className="text-right"><Button size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => post({ action: "revoke", invitationId: i.id }, "Invitation annulée")}>Annuler</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <PermissionMatrix matrix={data.matrix} onSaved={reload} />

      <Modal open={invite} onClose={() => setInvite(false)} title="Inviter un collaborateur"
        footer={link ? <Button onClick={() => setInvite(false)}>Terminer</Button> : <><Button variant="secondary" onClick={() => setInvite(false)}>Annuler</Button><Button loading={busy} disabled={!email} onClick={send}>Créer l'invitation</Button></>}>
        {link ? (
          <div className="space-y-3">
            <Alert tone="success">Invitation créée pour <b>{email}</b>.</Alert>
            <p className="text-sm text-slate-600">L'application fonctionne en local et n'envoie pas d'email : transmettez ce lien (valable 7 jours) à votre collaborateur. Il doit pouvoir accéder à cet ordinateur sur le réseau.</p>
            <div className="flex gap-2"><Input readOnly value={link} onFocus={(e) => e.target.select()} /><Button variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={() => copy(link)}>Copier</Button></div>
          </div>
        ) : (
          <div className="space-y-4">
            <Field label="Adresse email" required><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></Field>
            <Field label="Rôle"><Select value={role} onChange={(e) => setRole(e.target.value as Role)}>{(Object.keys(ROLES) as Role[]).map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}</Select></Field>
            <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{ROLE_DESCRIPTIONS[role]}</p>
          </div>
        )}
      </Modal>
      <Modal open={!!editM} onClose={() => setEditM(null)} title={`Modifier le rôle — ${editM?.name}`} size="sm"
        footer={<><Button variant="secondary" onClick={() => setEditM(null)}>Annuler</Button><Button onClick={async () => { await post({ action: "role", memberId: editM.id, role: mRole }, "Rôle modifié"); setEditM(null); }}>Enregistrer</Button></>}>
        <Field label="Rôle"><Select value={mRole} onChange={(e) => setMRole(e.target.value as Role)}>{(Object.keys(ROLES) as Role[]).map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}</Select></Field>
        <p className="mt-3 text-xs text-slate-500">{ROLE_DESCRIPTIONS[mRole]}</p>
      </Modal>
      <Modal open={!!resetLink} onClose={() => setResetLink(null)} title="Lien de réinitialisation du mot de passe" size="sm"
        footer={<Button onClick={() => setResetLink(null)}>Terminer</Button>}>
        {resetLink && <div className="space-y-3">
          <p className="text-sm leading-relaxed text-slate-600">Transmettez ce lien à <b>{resetLink.name}</b> par un canal sûr. Il est valable {resetLink.minutes} minutes et ne peut servir qu'une fois ; les anciens liens sont annulés.</p>
          <div className="flex gap-2"><Input readOnly value={resetLink.url} onFocus={(e) => e.target.select()} /><Button variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={() => copy(resetLink.url)}>Copier</Button></div>
        </div>}
      </Modal>
    </>
  );
}

function PermissionMatrix({ matrix, onSaved }: { matrix: Record<Role, Permission[]>; onSaved: () => void }) {
  const { toast } = useUi();
  const { me } = useApp();
  const [m, setM] = useState(matrix);
  const [dirty, setDirty] = useState<Set<Role>>(new Set());
  useEffect(() => { setM(matrix); setDirty(new Set()); }, [matrix]);
  const roles = (Object.keys(ROLES) as Role[]).filter((r) => r !== "admin");
  const toggle = (r: Role, p: Permission) => {
    const has = m[r].includes(p);
    let next = has ? m[r].filter((x) => x !== p) : [...m[r], p];
    // Modifier implique voir
    if (!has && p.endsWith(".edit")) { const v = p.replace(".edit", ".view") as Permission; if (PERMISSIONS[v] && !next.includes(v)) next.push(v); }
    if (has && p.endsWith(".view")) next = next.filter((x) => x !== p.replace(".view", ".edit"));
    setM({ ...m, [r]: next });
    setDirty(new Set(dirty).add(r));
  };
  const save = async (reset = false) => {
    try {
      for (const r of reset ? roles : [...dirty]) await apiFetch("/api/team", { body: { action: "permissions", role: r, permissions: reset ? DEFAULT_ROLE_PERMISSIONS[r] : m[r], reset } });
      toast("success", reset ? "Permissions par défaut rétablies" : "Permissions enregistrées");
      onSaved();
    } catch (e: any) { toast("error", e.message); }
  };
  const perms = (Object.keys(PERMISSIONS) as Permission[]).filter((p) => !ADMIN_ONLY.includes(p));
  const rhLocked = !PLANS[me.plan].rh;
  return (
    <Card className="mt-6" pad={false} title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand-600" /> Gestion des permissions par rôle</span>}
      actions={<><Button size="sm" variant="ghost" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => save(true)}>Rétablir les rôles par défaut</Button><Button size="sm" icon={<Save className="h-3.5 w-3.5" />} disabled={!dirty.size} onClick={() => save()}>Enregistrer</Button></>}>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Permission</th><th className="text-center">Administrateur</th>{roles.map((r) => <th key={r} className="text-center">{ROLES[r]}</th>)}</tr></thead>
          <tbody>
            {perms.map((p) => (
              <tr key={p}>
                <td>{PERMISSIONS[p]} {rhLocked && RH_PERMS.includes(p) && <Badge tone="gray">plan Business</Badge>}</td>
                <td className="text-center"><input type="checkbox" checked disabled className="h-4 w-4 accent-brand-600" aria-label="Administrateur" /></td>
                {roles.map((r) => (
                  <td key={r} className="text-center"><input type="checkbox" checked={m[r].includes(p)} onChange={() => toggle(r, p)} className="h-4 w-4 cursor-pointer accent-brand-600" aria-label={`${ROLES[r]} — ${PERMISSIONS[p]}`} /></td>
                ))}
              </tr>
            ))}
            <tr><td className="text-slate-500">Gérer l'entreprise, l'équipe et les permissions</td><td className="text-center text-xs font-semibold text-brand-700">Oui</td>{roles.map((r) => <td key={r} className="text-center text-xs text-slate-400">Réservé</td>)}</tr>
          </tbody>
        </table>
      </div>
    </Card>
  );
}
