# GroupSystem – Ressources humaines – Elite Paie

Copie indépendante d'Elite Paie, intégrée à GroupSystem (G7M ERP) comme module officiel de paie.

## Les deux projets

| | Elite Paie originale (référence) | Elite Paie G7M (ce dossier) |
|---|---|---|
| Source | `C:\Users\DELL\Desktop\Congo Paie` (PC DESKTOP-K2SOOD8), non versionnée | `modules/elite-paie/` du dépôt `g7m-plateforme` |
| Worker Cloudflare | `elite-paie-g7m` | `g7m-rh-paie` |
| Base D1 | `elite-paie` | `g7m-rh-paie` (créée au premier déploiement) |
| Fichiers (KV `FICHIERS`) | espace KV de l'original | espace KV propre (créé au premier déploiement) |
| Clé du coffre-fort | secret `ELITE_VAULT_KEY` de l'original | secret `ELITE_VAULT_KEY` propre, différent |
| Adresse | `https://g7m-plateforme.elitemediacg.workers.dev/paie` | `https://g7m-plateforme.elitemediacg.workers.dev/rh/paie` |
| Cookie de session | `ep_session` (chemin `/`) | `g7m_paie_session` (chemin `/rh/paie`, Secure) |
| Menu GroupSystem | aucun (adresse directe) | Ressources humaines → Elite Paie |

Les deux évoluent séparément : rien dans ce dossier ne lit ni n'écrit la base, les fichiers ou la
configuration de l'original, et l'original n'a pas été modifié.

## Comment le module s'insère dans GroupSystem

- `src/paie.js` (Worker `g7m-plateforme`) aiguille `/rh/paie/*` vers le Worker `g7m-rh-paie` par la liaison
  de service `PAIE_G7M`, avant tout le reste du routeur ; `/paie/*` reste aiguillé vers l'original (`PAIE`).
  Les routes de GroupSystem (`/`, `/#/…`, `/api/*`, `/v/*`, `/verifier`, `/qr/*`, `/imprimer/*`) ne se
  chevauchent pas avec `/rh/paie`.
- L'application Next.js est compilée avec `basePath = /rh/paie` : toutes ses pages, ses API
  (`/rh/paie/api/...`) et ses fichiers statiques (`/rh/paie/_next/...`) restent sous ce préfixe.
- Le menu Ressources humaines de GroupSystem (`public/js/app.js`, `DEPARTEMENTS`) ouvre `/rh/paie`.
  Dans le module, la barre latérale reprend celle de GroupSystem (Départements, Comptabilité et finances,
  Ressources humaines → Elite Paie) et ramène à la Comptabilité par `/#/compta/tableau`.

## Modifications apportées à la copie (par rapport à l'original)

Uniquement l'identité visuelle et l'isolement ; aucune fonctionnalité retirée.

- Charte G7M : `src/app/globals.css` (jetons de couleur marine `#13305F`, orange `#F36B12`, bleu `#2f62b5`,
  typographie Segoe UI, en-têtes de tableaux), `src/components/ui.tsx` (bouton principal orange, bouton
  marine, interrupteurs), `src/components/logo.tsx` (logo Groupe 7M Services, « GroupSystem · Ressources
  humaines · Elite Paie »), `public/logo-g7m.png`, `public/favicon.svg`.
- Navigation : `src/components/shell.tsx` (barre latérale marine de GroupSystem, fil d'Ariane
  GroupSystem › Ressources humaines › Elite Paie, bouton « Nouveau » orange).
- Écrans de connexion : `src/app/(auth)/layout.tsx` (présentation de la connexion GroupSystem, lien de
  retour, mention que les comptes du module sont distincts).
- Textes : titre des pages, objet du message de réinitialisation, mention des conditions d'utilisation,
  pied des PDF (« GroupSystem · Elite Paie ») et couleurs des bulletins PDF (`src/lib/pdf.ts`).
- Isolement : cookie `g7m_paie_session` limité à `/rh/paie` (`src/server/auth.ts`), clés `localStorage`
  préfixées `g7m_paie_`, `basePath` `/rh/paie` (`scripts/cf-build.mjs`, `wrangler.jsonc`), Worker, base et
  stockage propres (`wrangler.jsonc`), `COOKIE_SECURE=1`.
- Inchangé volontairement : format des sauvegardes (`elite-paie-backup`, compatible avec l'original),
  moteur de paie, paramètres légaux, rôles et permissions, invitations et liens de réinitialisation générés
  depuis Équipe & permissions (aucun serveur d'e-mails configuré).

## Configuration

| Nom | Type | Valeur | Rôle |
|---|---|---|---|
| `DB` | D1 | base `g7m-rh-paie` | données de paie (schéma créé au premier appel) |
| `FICHIERS` | KV | espace propre | coffre-fort chiffré (AES-256-GCM) |
| `ASSETS` | fichiers statiques | `.open-next/assets` | |
| `NEXT_PUBLIC_TARGET` | variable | `cloudflare` | version en ligne (D1 au lieu de PostgreSQL) |
| `NEXT_PUBLIC_BASE_PATH` | variable | `/rh/paie` | préfixe des adresses (aussi figé à la compilation) |
| `COOKIE_SECURE` | variable | `1` | cookie de session HTTPS seulement |
| `ELITE_VAULT_KEY` | **secret** | 32 octets aléatoires en base64 | clé du coffre-fort ; propre à cette copie, jamais dans le dépôt. À sauvegarder : sans elle, les documents du coffre-fort sont illisibles. |

Aucune clé de G7M n'est partagée avec le module : il n'en a pas besoin (base, session et fichiers propres).

## Compiler, tester, déployer

```powershell
cd modules\elite-paie
npm install
npm test                      # moteur de paie, PDF, règles (vitest)
npx tsc --noEmit              # types
node scripts/cf-build.mjs     # version Cloudflare (basePath /rh/paie)
npx wrangler deploy           # Worker g7m-rh-paie (base et KV créés au premier déploiement)
npx wrangler secret put ELITE_VAULT_KEY   # une seule fois
node scripts/e2e.mjs https://g7m-plateforme.elitemediacg.workers.dev/rh/paie   # 91 contrôles (crée des données de test : à faire en local de préférence)
```

Le Worker `g7m-rh-paie` doit exister avant le déploiement de `g7m-plateforme`, qui le lie par `PAIE_G7M`.

## Phase suivante : connexion unique et échanges

Prévu, non activé : GroupSystem pourra transmettre au module une identité signée (en-tête ajouté dans
`src/paie.js`, vérifié par le module avec un secret partagé dédié), et le module pourra exposer à la
Comptabilité les écritures de paie déjà produites (`/api/accounting`, écritures SYSCOHADA) sans fusion
des bases.
