"use client";

import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "./ui";

/** En-tête commun des écrans d'authentification. */
export function AuthTitle({ eyebrow, title, text }: { eyebrow?: string; title: string; text?: React.ReactNode }) {
  return (
    <div className="mb-8">
      {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-600">{eyebrow}</p>}
      <h1 className="mt-2 text-[28px] font-semibold tracking-tight text-ink-900">{title}</h1>
      {text && <p className="mt-2 text-[15px] leading-relaxed text-slate-500">{text}</p>}
    </div>
  );
}

/** Champ mot de passe avec bouton afficher / masquer. */
export function PasswordInput(p: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...p} type={show ? "text" : "password"} className="pr-12 text-base sm:text-sm" />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
