import { redirect } from "next/navigation";
import { getCtx } from "@/server/auth";
import { homeFor } from "@/lib/nav";

export const dynamic = "force-dynamic";

export default async function Home() {
  const c = await getCtx();
  if (!c) redirect("/connexion");
  redirect(homeFor(c.perms));
}
