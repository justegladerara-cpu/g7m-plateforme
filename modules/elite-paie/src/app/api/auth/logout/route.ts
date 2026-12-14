import { api, json } from "@/server/api";
import { destroySession } from "@/server/auth";

export const POST = api(async () => {
  await destroySession();
  return json({ ok: true });
});
