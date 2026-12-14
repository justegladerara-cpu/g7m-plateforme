"use client";

import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileDown, Printer, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-context";
import { RequirePerm } from "@/components/shell";
import { Alert, Button, PageHeader, Spinner, useLoad, useUi } from "@/components/ui";
import { PayslipView } from "@/components/payslip-view";
import { apiFetch, periodLabel } from "@/lib/client";
import { companySettings } from "@/lib/company";
import { payslipsPdf } from "@/lib/pdf";
import { fetchPayslip, openPrint } from "@/lib/payslip-actions";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <RequirePerm perm={["history.view", "payroll.view", "dashboard.view"]}><Detail id={id} /></RequirePerm>;
}

function Detail({ id }: { id: string }) {
  const { me, can } = useApp();
  const { toast, confirm } = useUi();
  const router = useRouter();
  const { data, loading, error } = useLoad(() => fetchPayslip(id), [id]);
  if (loading) return <Spinner />;
  if (error || !data) return <Alert tone="error">{error}</Alert>;
  const { p, logo, modele } = data;
  const file = `bulletin-${p.data.employee.matricule}-${p.annee}-${String(p.mois).padStart(2, "0")}.pdf`;
  const del = async () => {
    if (!(await confirm({ title: "Supprimer ce bulletin ?", text: "Le bulletin sera retiré de l'historique et des déclarations. Il pourra être régénéré depuis l'écran Bulletins.", danger: true, confirm: "Supprimer" }))) return;
    try {
      await apiFetch(`/api/payslips/${id}`, { method: "DELETE" });
      toast("success", "Bulletin supprimé");
      router.push("/historique");
    } catch (e: any) { toast("error", e.message); }
  };
  return (
    <>
      <PageHeader title={`Bulletin ${p.numero}`} subtitle={`${p.data.employee.nom} ${p.data.employee.prenom} · ${periodLabel(p.annee, p.mois)}`}
        actions={<>
          <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => router.back()}>Retour</Button>
          <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => openPrint(payslipsPdf([p], logo, modele))}>Imprimer</Button>
          <Button icon={<FileDown className="h-4 w-4" />} onClick={() => payslipsPdf([p], logo, modele).save(file)}>Télécharger le PDF</Button>
          {can("payroll.edit") && <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={del}>Supprimer</Button>}
        </>} />
      <div className="mx-auto max-w-4xl">
        <PayslipView p={p} logo={logo} modele={modele} comptes={can("accounting.view") ? companySettings(me.company).comptes : undefined} nonNational={p.personnel === "non_national"} />
        {can("payroll.edit") && <p className="mt-3 text-xs text-slate-500">Pour corriger ce bulletin, modifiez la saisie dans <Link href="/bulletins" className="text-brand-700 hover:underline">Bulletins</Link> puis régénérez-le : le numéro est conservé.</p>}
      </div>
    </>
  );
}
