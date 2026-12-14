import { useId } from "react";

/** Identité Elite Paie : monogramme « E » en colonnes sur écusson bleu, point doré. */
export function EliteMark({ className = "h-9 w-9" }: { className?: string }) {
  // Identifiant propre à chaque logo : un dégradé partagé disparaît si le premier logo de la page est masqué.
  const gid = `ep-g-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a6fe0" />
          <stop offset="1" stopColor="#1c3b84" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="#2456c7" />
      <rect width="40" height="40" rx="10" fill={`url(#${gid})`} />
      <rect x="0.5" y="0.5" width="39" height="39" rx="9.5" fill="none" stroke="#fff" strokeOpacity=".14" />
      <rect x="10" y="9" width="5" height="22" rx="1.5" fill="#fff" />
      <rect x="15" y="9" width="15" height="4.5" rx="1.5" fill="#fff" />
      <rect x="15" y="17.75" width="11" height="4.5" rx="1.5" fill="#fff" opacity=".88" />
      <rect x="15" y="26.5" width="15" height="4.5" rx="1.5" fill="#fff" />
      <circle cx="31" cy="20" r="2.4" fill="#d4b26a" />
    </svg>
  );
}

export function EliteLogo({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <EliteMark className="h-8 w-8" />
      <div className="leading-tight">
        <div className={`text-[16px] font-semibold tracking-[-0.01em] ${dark ? "text-white" : "text-ink-900"}`}>
          Elite <span className={dark ? "text-brand-300" : "text-brand-600"}>Paie</span>
        </div>
        <div className={`text-[9.5px] font-medium uppercase tracking-[0.16em] ${dark ? "text-slate-400" : "text-slate-400"}`}>Paie & RH · Congo</div>
      </div>
    </div>
  );
}
