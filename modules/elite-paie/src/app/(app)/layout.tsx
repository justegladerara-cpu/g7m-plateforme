import { redirect } from "next/navigation";
import { getCtx } from "@/server/auth";
import { q } from "@/server/db";
import { AppProvider, Me } from "@/components/app-context";
import { AppShell } from "@/components/shell";
import NoCompany from "./no-company";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const c = await getCtx();
  if (!c) redirect("/connexion");
  if (!c.company || !c.role) return <NoCompany name={c.user.name} />;
  const companies = await q<any>(
    `SELECT c.id, c.raison_sociale, m.role FROM memberships m JOIN companies c ON c.id=m.company_id WHERE m.user_id=$1 ORDER BY c.raison_sociale`,
    [c.user.id]);
  const me: Me = {
    user: c.user,
    company: JSON.parse(JSON.stringify(c.company)),
    role: c.role,
    isOwner: c.isOwner,
    perms: c.perms,
    plan: c.plan,
    companies,
  };
  return (
    <AppProvider initial={me}>
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}
