# Site vitrine Groupe 7M Services

Site public, séparé de la plateforme interne. Cloudflare Worker + fichiers statiques + D1 + KV.

## Structure
- `content/` : contenu (société, menu, 5 familles et 21 prestations, articles de départ).
- `shared/` : gabarits HTML et formulaires, utilisés par la génération et par le Worker.
- `scripts/build.mjs` : génère les pages statiques dans `public/`.
- `src/worker.js` : API (demandes, candidatures, suivi, offres, actualités), pages dynamiques (offres d'emploi, actualités), sitemap, administration `/admin/`.
- `src/db.js` : schéma D1 créé automatiquement au premier appel.

Prestations au statut `a_valider` : masquées du site tant que la direction ne les active pas (Admin, onglet Prestations).

## Premier déploiement
    npm install
    npx wrangler secret put ADMIN_EMAIL
    node scripts/empreinte.mjs "mot de passe long"      # copier le résultat
    npx wrangler secret put ADMIN_EMPREINTE
    npm run deploy

Facultatif : `npx wrangler secret put SEL_IP` (sinon un sel aléatoire est créé en base).

D1 (`groupe7m-site`) et KV (`FICHIERS`) sont créés au premier déploiement.

## Tests en local
Fichier `.dev.vars` (jamais versionné) avec ADMIN_EMAIL et ADMIN_EMPREINTE, puis `npm run dev`.
