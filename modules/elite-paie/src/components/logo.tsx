import { BASE } from "@/lib/base-path";

/**
 * Identité G7M ERP (G7M ERP) : logo officiel Groupe 7M Services et intitulé du module.
 * Le module s'affiche comme « GROUPE 7M SERVICES – RESSOURCES HUMAINES – ELITE PAIE ».
 * (Les noms EliteMark / EliteLogo sont gardés pour ne pas toucher aux écrans qui les importent.)
 */
export const LOGO_G7M = `${BASE}/logo-g7m.png`;

export function EliteMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-[10px] bg-white ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LOGO_G7M} alt="Groupe 7M Services" className="h-full w-full object-contain" />
    </span>
  );
}

export function EliteLogo({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <EliteMark className="h-[42px] w-[42px]" />
      <div className="min-w-0 leading-tight">
        <div className={`truncate text-[15.5px] font-bold ${dark ? "text-white" : "text-ink-900"}`}>Groupe 7M Services</div>
        <div className={`truncate text-[11.5px] ${dark ? "text-[#9fb0cf]" : "text-slate-500"}`}>Ressources humaines · <span className={dark ? "text-[#f9a76f]" : "text-g7m-600"}>Elite Paie</span></div>
      </div>
    </div>
  );
}

/** Intitulé complet du module, pour les fils d'Ariane et les en-têtes. */
export const INTITULE_MODULE = "Groupe 7M Services – Ressources humaines – Elite Paie";
