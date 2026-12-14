import { Check, X } from "lucide-react";

export const PW_RULES: [string, (s: string) => boolean][] = [
  ["12 caractères minimum", (s) => s.length >= 12],
  ["Majuscules et minuscules", (s) => /[A-Z]/.test(s) && /[a-z]/.test(s)],
  ["Au moins un chiffre", (s) => /\d/.test(s)],
  ["Au moins un caractère spécial", (s) => /[^A-Za-z0-9]/.test(s)],
];

export function PasswordRules({ value }: { value: string }) {
  return (
    <ul className="mt-2 grid grid-cols-2 gap-1 text-xs">
      {PW_RULES.map(([l, f]) => (
        <li key={l} className={`flex items-center gap-1 ${f(value) ? "text-emerald-600" : "text-slate-400"}`}>
          {f(value) ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />} {l}
        </li>
      ))}
    </ul>
  );
}
