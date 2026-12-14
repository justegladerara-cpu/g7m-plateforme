// Aiguillage des applications de paie servies sous l'adresse de G7M ERP (Workers séparés, liaisons de service).
// Chaque application garde son propre Worker, sa propre base et sa propre connexion :
//   /rh/paie   -> GroupSystem – Ressources humaines – Elite Paie (Worker g7m-rh-paie, source modules/elite-paie),
//                 module officiel ouvert par le menu Ressources humaines.
//   /paie      -> Elite Paie originale (Worker elite-paie-g7m), conservée telle quelle comme référence.
// Rien ici ne touche à la base ni aux sessions de G7M (chaque application a son cookie, limité à son chemin).
// Phase suivante possible (connexion unique) : transmettre ici une identité signée au module, sans fusionner les bases.
const MONTAGES = [
  { prefixe: '/rh/paie', liaison: 'PAIE_G7M' },
  { prefixe: '/paie', liaison: 'PAIE' },
];

export function aiguillerPaie(req, env) {
  const p = new URL(req.url).pathname;
  for (const m of MONTAGES) {
    if ((p === m.prefixe || p.startsWith(m.prefixe + '/')) && env[m.liaison]) return env[m.liaison].fetch(req);
  }
  return null;
}
