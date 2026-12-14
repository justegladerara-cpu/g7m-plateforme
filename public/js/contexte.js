// État partagé : utilisateur connecté, réglages reçus du serveur, navigation.
export const ctx = { moi: null, cfg: null, params: null };
export const a = (d) => !!ctx.moi && ctx.moi.droits.includes(d);
// Mêmes règles que le serveur (anciens noms de droits acceptés).
export const saisie = () => a('compta.saisie') || a('caisse.saisie') || a('admin');
export const lecteur = () => ['compta.lecture', 'compta.saisie', 'caisse.lecture', 'caisse.saisie', 'valider', 'coordination', 'admin'].some(a);
export const direction = () => a('valider');

export function aller(chemin) { if (location.hash !== '#' + chemin) location.hash = chemin; else window.dispatchEvent(new HashChangeEvent('hashchange')); }
export function routeActuelle() {
  const h = decodeURIComponent((location.hash || '').slice(1)) || '/compta/tableau';
  const [chemin, qs] = h.split('?');
  return { chemin, q: new URLSearchParams(qs || '') };
}
