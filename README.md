# Plateforme G7M

Plateforme de gestion de **Groupe 7M Services** (Pointe-Noire). Elle est pensée par modules : chaque département
viendra s'y ajouter. Le premier module est **la caisse de la Direction**.

## Module caisse (v1)

| Pièce | Ce que fait la plateforme |
|---|---|
| Brouillard de caisse | Journal des entrées (BE-0001…) et sorties (BS-0001…), solde ligne par ligne, numérotation continue, aucune suppression (annulation motivée et tracée). |
| Demande de décaissement / état de besoin | Saisie par la comptable, validée par la Direction (2 personnes différentes à partir de 50 000 FCFA), refus du paiement en espèces au-delà de 250 000 FCFA, puis paiement : le bon de sortie est créé tout seul. |
| Bon de pièce justificative manquante | Remplace un reçu absent (taxi, petits achats), visé par la Direction. |
| Avances au personnel | Avance = demande de nature « avance » (compte 421) ; remboursement = entrée en caisse. Fiche de suivi par employé. |
| Remise en banque Ecobank | Espèces + chèques ; validée par la Direction, la sortie d'espèces est passée au dépôt. |
| Arrêté de caisse | Comptage billet par billet, comparé au solde théorique, écart noté tel quel. |
| Reçu de paiement client | Numéroté, avec code et QR de vérification dès l'émission ; les espèces entrent en caisse. |
| Bordereau de transmission au comptable externe | Liste automatique de toutes les pièces d'une période. |

Alertes : encaisse au-dessus de 500 000 FCFA, arrêté du jour non fait, pièces à valider ou à payer.

## Validation et vérification (type SFEC)

- Chaque personne a son propre compte et ses droits (`admin`, `valider`, `caisse.saisie`, `caisse.lecture`).
- La Direction valide depuis son téléphone ou son ordinateur en **retapant son mot de passe** ; sa signature scannée
  (enregistrée par l'administrateur) est apposée sur la pièce.
- Une fois validée, la pièce reçoit un **code unique** (`G7M-XXXX-XXXX`), un **QR code** et une **empreinte SHA-256** de son contenu.
- N'importe qui peut vérifier un document sur `/verifier` ou en scannant le QR : la page dit s'il est authentique,
  annulé, ou altéré (si quelqu'un a modifié la base, l'empreinte ne correspond plus). Les signatures n'y sont jamais montrées.

## Sécurité

Mots de passe PBKDF2-SHA256 (100 000 itérations), mot de passe provisoire à changer à la première connexion,
blocage 15 minutes après 5 échecs, session de 12 h en cookie `HttpOnly; Secure; SameSite=Strict`, protection CSRF,
en-têtes CSP stricts, personne ne valide sa propre pièce, journal d'audit de toutes les actions.

## Technique

Cloudflare Workers (`src/`), interface statique (`public/`), base Cloudflare D1 `g7m-plateforme` (`schema.sql`).

```bash
npm ci
npm run db:local                       # base locale
node scripts/creer-admin.mjs admin@test.cg "Admin" "Administrateur" "Provisoire123" > /tmp/seed.sql
npx wrangler d1 execute g7m-plateforme --local --file=/tmp/seed.sql
npm run dev                            # http://127.0.0.1:8787
npm test                               # parcours complet (dans un autre terminal)
```

Mise en ligne : relier ce dépôt dans Cloudflare (Workers & Pages > Workers Builds, commande de déploiement
`npx wrangler deploy`), ou ajouter les secrets `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` au dépôt.

## G7M ERP (décembre 2026)

- Interface : `public/js/` (modules : `app.js` coque et menu par département, `compta.js` tableau de bord et états comptables,
  `caisse.js` brouillard, pièces et formulaires, `admin.js` réglages, `graphiques.js` graphiques SVG, `ui.js` outils communs).
- Base : `src/migrations.js` est appliqué automatiquement au démarrage (table `migrations`) ; une migration en ligne ne se modifie
  jamais, on en ajoute une nouvelle.
- Comptabilité générale : chaque bon de caisse produit une écriture du journal CA (`src/compta/ecritures.js`) ; une annulation produit
  une extourne. Grand livre, balance et exports CSV sous `/api/compta/*`.
- Droits : `admin`, `valider` (DG / DGA), `coordination`, `compta.saisie`, `compta.lecture` (les anciens `caisse.*` sont convertis).

## Premier administrateur (base vide)

Aucun identifiant n'est écrit dans le code. Sur une base sans utilisateur, le Worker crée le premier administrateur à partir de
deux secrets du Worker : `PREMIER_ADMIN_EMAIL` et `PREMIER_ADMIN_EMPREINTE` (empreinte du mot de passe provisoire, obtenue avec
`node scripts/creer-admin.mjs --empreinte "MotDePasseProvisoire"`). Ce compte reçoit les droits administrateur et saisie, et doit
changer son mot de passe à la première connexion. Sur une base qui a déjà des utilisateurs, ces secrets sont ignorés.

## Reprise des données 2026 (migration 3)

- **Date de reprise** (Réglages → Paramètres, par défaut la date d'ouverture de la caisse) : avant elle, les opérations sont
  « historiques ». Elles sont déjà comprises dans les soldes d'ouverture de la caisse et des banques : un paiement ou un
  règlement historique solde la facture mais ne crée ni reçu, ni bon de caisse, ni opération bancaire (aucun double comptage).
- **Facture historique** : garde son numéro d'origine et sa date réelle, statut émise, sans code ni QR (`origine='historique'`).
  La date de saisie et l'auteur sont conservés ; une correction est tracée (avant → après) dans `evenements` et le journal d'audit.
  Écritures du journal **RH** : 411/7xx/443 (facture, clé versionnée `fach:id:tour`), 471/411 (paiement), 6xx/445/401
  (dépense), 401/471 (règlement). Le compte 471 sert de contrepartie aux soldes déjà repris.
- **Nouvelle facture** : circuit inchangé (brouillon → Direction → numéro + QR). Une nouvelle facture datée d'avant la reprise est
  refusée (elle doit être saisie comme historique). La numérotation suit le format paramétré (`{seq}/{mm}/{aaaa}` par défaut),
  continue après le plus grand numéro des factures historiques de l'année et saute tout numéro déjà pris.
- **Remises** : remise en % par ligne et remise globale en FCFA, appliquées au HT avant la taxe.
- **Import Excel / CSV** (`/compta/import`) : clients, fournisseurs, factures historiques (avec paiement), paiements historiques,
  dépenses historiques (avec règlement). Modèle téléchargeable, vérification sans enregistrement (prêtes / doublons / erreurs,
  fiches à créer annoncées), confirmation par lots de 100 lignes, résultat consultable ligne par ligne. Un doublon n'est jamais écrasé.
- **Situation financière** (`/compta/situation`) : filtres année, mois, client, fournisseur, type d'opération, origine et statut.
- **Sauvegarde** : `GET /api/sauvegarde` (administrateur) renvoie toutes les tables en JSON avec, pour chacune, le nombre de lignes et
  une empreinte SHA-256 (`?fichiers=1` pour inclure les pièces jointes).

Tests : `npm test` (parcours API complet, 196 vérifications) puis, sur la même base, `node test/interface.mjs` (parcours dans un vrai
navigateur avec Playwright : facture historique, remises, import d'un fichier Excel, fiche client, paramètres, mot de passe provisoire).
