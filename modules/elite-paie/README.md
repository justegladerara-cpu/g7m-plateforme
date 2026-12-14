# Elite Paie

Logiciel de paie et de gestion RH pour les entreprises du Congo-Brazzaville :
bulletins (ITS, CNSS, CAMU, TUS, TOL, heures supplémentaires), employés, contrats,
congés, coffre-fort documentaire, déclarations CNSS / CAMU / DAS et comptabilité OHADA.
Multi-entreprises, avec rôles et permissions.

## Lancement rapide

Double-cliquer sur **`demarrer.cmd`** : il compile l'application si besoin, la lance et
ouvre **http://localhost:3000**. Fermer la fenêtre pour l'arrêter.

## Lancement en ligne de commande (PowerShell)

Node.js est installé en version portable dans `%USERPROFILE%\.elite-tools\node-v26.15.0-win-x64`.
À chaque nouvelle fenêtre PowerShell :

```powershell
$env:PATH="$env:USERPROFILE\.elite-tools\node-v26.15.0-win-x64;$env:PATH"
```

| Commande | Rôle |
|---|---|
| `npm run dev` | mode développement (rechargement à chaud) sur http://localhost:3000 |
| `npm run build` puis `npm run start` | mode production sur http://localhost:3000 |
| `npm test` | tests du moteur de paie et des PDF |
| `node scripts/e2e.mjs` | 91 contrôles de bout en bout de l'API (serveur lancé) |
| `node scripts/demo.mjs` | crée une entreprise de démonstration (serveur lancé) |

## Comptes de test (données fictives)

| Compte | Mot de passe | Contenu |
|---|---|---|
| `demo@elitepaie.test` | `Demo-Elite#2026` | Société Démo Congo SA : 8 employés, 3 mois de bulletins, contrats, congés |
| `admin@elite.test` | `Elite-Paie#2026` | Elite Media SARL |

Changez ou supprimez ces comptes avant toute utilisation réelle.

## Données

- Base PostgreSQL embarquée (PGlite) dans `data/pgdata` ; aucun serveur à installer.
- Pour utiliser un vrai serveur PostgreSQL : définir `DATABASE_URL` (ex. `postgres://user:pass@hote:5432/elitepaie`).
- Documents du coffre-fort chiffrés (AES-256-GCM) dans `data/vault`, clé dans `data/vault.key`.
  **Sauvegardez le dossier `data` entier** : sans `vault.key`, les documents sont illisibles.
- Sauvegarde / restauration des données d'une entreprise : Mon entreprise → Sauvegarde (JSON contrôlé).
- Aucun serveur d'e-mails n'est configuré : les messages (liens « Mot de passe oublié ») sont déposés dans `data/boite-envoi`
  et affichés dans la console du serveur. L'administrateur peut aussi générer un lien depuis Équipe & permissions.

## Paramètres légaux

Taux et barèmes (SMIG, CNSS, CAMU, ITS, TUS, TOL, majorations HS, ancienneté, congés)
sont modifiables par entreprise dans **Mon entreprise → Paramètres de paie**. Les valeurs par
défaut reprennent la réglementation connue en 2026 mais ne valent pas garantie de conformité :
faites-les valider par un expert-comptable ou l'administration.

## Structure

- `src/lib/payroll` : moteur de calcul (testé dans `tests/engine.test.ts`)
- `src/lib/ohada.ts` : écritures comptables
- `src/server` : base, authentification, permissions, logique serveur
- `src/app/api` : API ; `src/app/(app)` : écrans
