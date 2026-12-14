import { api, json } from "@/server/api";
import { requireCtx } from "@/server/auth";
import { notificationsFor } from "@/server/notifications";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const c = await requireCtx();
  return json({ notifications: await notificationsFor(c) });
});
