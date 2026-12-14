/** Préfixe d'URL quand l'application est servie sous un sous-chemin (ex. /paie dans G7M). Vide en local. */
export const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
/** Ajoute le préfixe à un chemin absolu de l'application. */
export const withBase = (path: string) => (path.startsWith("/") && !path.startsWith(BASE + "/") ? BASE + path : path);
/** Navigation complète (rechargement) vers une page de l'application. */
export const goTo = (path: string) => { window.location.href = withBase(path); };