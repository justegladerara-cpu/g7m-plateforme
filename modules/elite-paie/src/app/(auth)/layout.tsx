import { EliteLogo } from "@/components/logo";
import { ShieldCheck, Calculator, FileSpreadsheet, Landmark, Library } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const points = [
    [Calculator, "Calcul de la paie", "ITS par parts, CNSS, CAMU, TUS et TOL selon vos paramètres."],
    [FileSpreadsheet, "Documents de paie", "Bulletins PDF, livre de paie et états récapitulatifs Excel."],
    [Landmark, "Obligations déclaratives", "Bordereaux CNSS et CAMU, DAS et écritures SYSCOHADA."],
    [Library, "Base réglementaire", "Conventions collectives, classifications et textes sources."],
    [ShieldCheck, "Sécurité", "Rôles et permissions, coffre-fort chiffré, journal d'activité."],
  ] as const;
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(480px,1fr)]">
      <div className="relative hidden overflow-hidden bg-ink-950 lg:block">
        {/* Trame fine, statique */}
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
        <div className="relative flex min-h-screen flex-col justify-between gap-12 p-12 xl:p-16">
          <EliteLogo dark />
          <div className="max-w-lg">
            <p className="text-xs font-medium tracking-[0.12em] text-accent-300">PAIE & RESSOURCES HUMAINES · RÉPUBLIQUE DU CONGO</p>
            <p className="mt-5 text-[clamp(2rem,3vw,2.75rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-white">
              La paie de vos équipes, <span className="text-brand-300">exacte et à l'heure.</span>
            </p>
            <ul className="mt-10 divide-y divide-white/[0.07] border-y border-white/[0.07]">
              {points.map(([Icon, t, d]) => (
                <li key={t} className="flex gap-4 py-4">
                  <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand-300" />
                  <span>
                    <span className="block text-sm font-medium text-white">{t}</span>
                    <span className="mt-0.5 block text-[13px] leading-relaxed text-slate-400">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} Elite Media · Elite Paie</p>
        </div>
      </div>
      <div className="flex min-h-screen flex-col bg-white">
        <div className="flex items-center justify-between px-6 pt-6 lg:hidden"><EliteLogo /></div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
          <div className="page-in w-full max-w-[400px]">{children}</div>
        </div>
        <p className="px-6 pb-6 text-center text-xs text-slate-400 lg:hidden">© {new Date().getFullYear()} Elite Media · Elite Paie</p>
      </div>
    </div>
  );
}
