// Produit l'instruction SQL qui crée le premier administrateur (mot de passe provisoire à changer à la 1re connexion).
// Usage : node scripts/creer-admin.mjs email "Nom Prénom" "Fonction" motDePasseProvisoire
import { hashPwd } from '../src/lib.js';
const [email, nom, fonction, mdp] = process.argv.slice(2);
if (!email || !nom || !mdp) { console.error('Usage : node scripts/creer-admin.mjs email "Nom" "Fonction" motDePasse'); process.exit(1); }
const s = (v) => `'${String(v).replace(/'/g, "''")}'`;
const h = await hashPwd(mdp);
console.log(`INSERT INTO users (email,nom,fonction,departement,droits,pwd,actif,doit_changer,created_at) VALUES (${s(email.toLowerCase())},${s(nom)},${s(fonction || '')},'Direction générale','admin',${s(h)},1,1,${s(new Date().toISOString())});`);
