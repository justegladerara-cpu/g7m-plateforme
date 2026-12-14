import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError } from "./auth";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

type Handler<A extends unknown[]> = (...args: A) => Promise<Response>;

/** Enveloppe d'API : transforme les erreurs en réponses JSON lisibles. */
export function api<A extends unknown[]>(fn: Handler<A>): Handler<A> {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e: any) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      if (e instanceof ZodError) {
        const i = e.issues[0];
        return json({ error: `Champ invalide « ${i.path.join(".")} » : ${i.message}` }, 400);
      }
      console.error(e);
      return json({ error: "Erreur interne du serveur." }, 500);
    }
  };
}

export async function body<T = any>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Requête invalide.");
  }
}
