// Aiguillage des applications de paie servies sous l'adresse de G7M ERP (Workers séparés, liaisons de service).
// Chaque application garde son propre Worker, sa propre base et sa propre connexion :
//   /paie      -> Elite Paie originale (Worker elite-paie-g7m), conservée telle quelle comme référence.
// Rien ici ne touche à la base ni aux sessions de G7M.
const MONTAGES = [
  { prefixe: '/paie', liaison: 'PAIE' },
];

export function aiguillerPaie(req, env) {
  const p = new URL(req.url).pathname;
  for (const m of MONTAGES) {
    if ((p === m.prefixe || p.startsWith(m.prefixe + '/')) && env[m.liaison]) return env[m.liaison].fetch(req);
  }
  return null;
}
