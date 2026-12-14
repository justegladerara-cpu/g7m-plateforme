import Link from "next/link";
import { EliteMark } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--app-bg)] px-6 text-center">
      <EliteMark className="h-12 w-12" />
      <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-600">Erreur 404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">Page introuvable</h1>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-slate-500">L'adresse demandée n'existe pas ou n'est plus disponible.</p>
      <Link href="/" className="mt-8 inline-flex min-h-11 items-center rounded-[10px] bg-brand-600 px-5 text-sm font-medium text-white hover:bg-brand-700">Retour à l'accueil</Link>
    </main>
  );
}
