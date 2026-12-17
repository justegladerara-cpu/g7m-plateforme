// Produit l'empreinte PBKDF2 d'un mot de passe, pour le secret ADMIN_EMPREINTE. Usage : node scripts/empreinte.mjs "mot de passe"
import { empreinte } from '../src/lib.js';
const p = process.argv[2];
if (!p || p.length < 10) { console.error('Mot de passe de 10 caractères au moins requis.'); process.exit(1); }
console.log(await empreinte(p));
