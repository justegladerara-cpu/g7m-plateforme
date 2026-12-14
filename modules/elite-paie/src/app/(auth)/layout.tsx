import { EliteLogo } from "@/components/logo";
import { ShieldCheck, Calculator, FileSpreadsheet, Landmark, Library, ArrowLeft } from "lucide-react";

/**
 * Écrans de connexion du module, à la charte de GroupSystem (même présentation que la connexion G7M ERP :
 * panneau marine dégradé, cercle orange, formulaire blanc). La connexion reste propre à Elite Paie.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const points = [
    [Calculator, "Calcul de la paie", "ITS par parts, CNSS, CAMU, TUS et TOL selon vos paramètres."],
    [FileSpreadsheet, "Documents de paie", "Bulletins PDF, livre de paie et états récapitulatifs Excel."],
    [Landmark, "Obligations déclaratives", "Bordereaux CNSS et CAMU, DAS et écritures SYSCOHADA."],
    [Library, "Base réglementaire", "Conventions collectives, classifications et textes sources."],
    [ShieldCheck, "Sécurité", "Rôles et permissions, coffre-fort chiffré, journal d'activité."],
  ] as const;
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1.1fr)_minmax(420px,.9fr)]">
      <div className="relative hidden overflow-hidden bg-[linear-gradient(150deg,#13305F_0%,#0d2347_100%)] lg:block">
        <div aria-hidden="true" className="absolute -bottom-[120px] -right-[120px] h-[360px] w-[360px] rounded-full border-[60px] border-[rgba(243,107,18,.18)]" />
        <div className="relative flex min-h-screen flex-col justify-between gap-12 p-12 xl:p-16">
          <EliteLogo dark />
          <div className="max-w-lg">
            <p className="text-xs font-bold tracking-[0.12em] text-[#f9a76f]">GROUPSYSTEM – RESSOURCES HUMAINES – ELITE PAIE</p>
            <h1 className="mt-5 text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-[1.15] text-white">
              La paie et le personnel de Groupe 7M Services.
            </h1>
            <ul className="mt-10 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {points.map(([Icon, t, d]) => (
                <li key={t} className="flex gap-4 py-4">
                  <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#f9a76f]" />
                  <span>
                    <span className="block text-sm font-semibold text-white">{t}</span>
                    <span className="mt-0.5 block text-[13px] leading-relaxed text-[#c9d5ea]">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-[#9fb0cf]">Pointe-Noire, République du Congo · © {new Date().getFullYear()} Groupe 7M Services</p>
        </div>
      </div>
      <div className="flex min-h-screen flex-col bg-white">
        <div className="flex items-center justify-between gap-3 px-6 pt-6">
          <span className="lg:hidden"><EliteLogo /></span>
          {/* Retour au logiciel principal : la connexion à GroupSystem est distincte de celle d'Elite Paie (phase 1). */}
          <a href="/#/compta/tableau" className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand-600 hover:underline">
            <ArrowLeft className="h-4 w-4" />GroupSystem
          </a>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
          <div className="page-in w-full max-w-[400px]">
            {children}
            <p className="mt-6 rounded-lg bg-[#fff3ea] px-3 py-2 text-center text-xs leading-relaxed text-[#9a4a0e]">
              Module Elite Paie : ses comptes sont propres au module et distincts de ceux de GroupSystem.
            </p>
          </div>
        </div>
        <p className="px-6 pb-6 text-center text-xs text-slate-400 lg:hidden">© {new Date().getFullYear()} Groupe 7M Services · GroupSystem</p>
      </div>
    </div>
  );
}
