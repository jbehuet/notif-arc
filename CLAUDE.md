# NotifArc — consignes pour Claude

NotifArc envoie un email aux archers quand un nouveau mandat de compétition est publié sur [crnata.fr](https://www.crnata.fr) (ligue Nouvelle-Aquitaine).

**Le site est en production avec de vrais abonnés.** Toute modification doit préserver leurs inscriptions, leurs préférences et la réception des alertes.

## Règles impératives

- Ne jamais pousser sur `main` : Netlify déploie la production depuis `main`. Toujours travailler sur une branche et ouvrir une pull request.
- Ne jamais lire, écrire ni supprimer de données dans le store Netlify Blobs de production (`notif-arc`), et ne jamais envoyer de vrai email via Resend. Seule exception : le workflow `/preview` (`.github/workflows/preview-donnees-prod.yml`, déclenché par le propriétaire) lit la prod pour la copier vers `notif-arc-pr-<n>` via `scripts/preview-data.mjs`. Ne jamais lancer ce script soi-même, ne pas élargir ce qu'il copie ni ce qu'il peut écrire.
- Hors production, le code utilise automatiquement le store `notif-arc-staging` et n'envoie aucun email (mode log) : voir `src/lib/shared/runtimeConfig.js`. Ne pas contourner ce garde-fou. Tout envoi d'email passe par le mailer (`src/lib/server/mailer.js` ou `createMailer`), jamais par un appel direct à Resend.
- Ne jamais ajouter de secret au dépôt (`.env*`, clés API, tokens).
- Le format des données stockées (`subscribers.json`, `nouvelle_aquitaine_events.json`) est utilisé par la production : tout changement doit rester compatible avec les données existantes ou fournir une migration explicite, décrite dans la PR.
- Ne pas modifier les URL publiques `/confirm`, `/unsubscribe`, `/preferences` et `/r` sans compatibilité : elles figurent dans des emails déjà envoyés.
- Ne pas décrire de faille de sécurité en détail dans une issue, une PR ou un commit (dépôt public). Rester factuel et sobre.

## Stack

- SvelteKit 3 + Svelte 5 (syntaxes legacy et runes mélangées), JavaScript (pas de TypeScript), Pico CSS + SCSS.
- Hébergement Netlify (`@sveltejs/adapter-netlify`), stockage Netlify Blobs, emails via l'API Resend.
- Tâches planifiées Netlify (`netlify.toml`) : `check-crnata` toutes les 6 h, `clean-logs` chaque nuit.

## Organisation du code

- `netlify/functions/` : **uniquement des fonctions Netlify** (chaque fichier y est déployé comme fonction ; un autre fichier fait échouer le déploiement). Les tests vont dans `netlify/tests/`. Toute nouvelle fonction doit être ajoutée à la liste vérifiée dans `.github/workflows/ci.yml`.
- `netlify/functions/_check-crnata-core.mjs` : scraping CRNATA (cheerio), détection des nouveaux mandats, envoi des alertes par lots. `dryRun: true` n'envoie rien.
- `src/lib/shared/` : catégories, stores (abonnés, événements, logs), gabarits d'email. Partagé entre les fonctions Netlify et SvelteKit.
- `src/routes/api/` : inscription, préférences, administration (`/api/subscribers`, `/api/events` : session admin requise).
- `src/routes/{confirm,unsubscribe,preferences,r}` : pages ouvertes depuis les emails.
- `src/routes/admin/` : back-office, accessible après connexion (email + mot de passe, session signée en cookie). La garde est dans `src/hooks.server.js` (`src/lib/utils/adminGuard.js`) : toute nouvelle route ou API d'administration doit y être couverte.

## Commandes

```bash
npm ci
npm run dev        # nécessite un .env.local (copier .env.example) — store de test, emails en log
npm run seed:staging  # mandats d'exemple dans le store de test
npm run admin:password  # génère ADMIN_PASSWORD_HASH
npm run lint       # prettier --check + eslint
npm run format     # prettier --write
npm test           # vitest : store en mémoire et emails interceptés, aucun appel réel
```

Le build a besoin des variables obligatoires déclarées dans `src/env.js` (importées depuis `$app/env/private`). Sans accès aux secrets, utiliser des valeurs factices :

```bash
NETLIFY_SITE_ID=x NETLIFY_AUTH_TOKEN=x RESEND_API_KEY=x RESEND_FROM=x SECRET_KEY=x \
APP_BASE_URL=http://localhost npm run build
```

## Avant d'ouvrir une PR

1. Le build et `npm test` passent. Toute correction de bug s'accompagne d'un test (voir `src/lib/testing/`).
2. `npm run lint` passe (vérifié en CI, bloquant). Lancer `npm run format` avant de commiter si besoin, sans toucher aux fichiers sans rapport avec la tâche.
3. La description de la PR indique l'impact pour les abonnés existants (aucun, migration, comportement modifié) et comment la tester.

Fusion automatique (`.github/workflows/fusion-auto.yml`) : une PR du propriétaire qui ne touche que l'affichage (`.svelte`, styles, `static/`), les tests ou la documentation est fusionnée dès que Build et Lint passent (étiquette « fusion auto »). Le périmètre est une liste blanche dans `.github/scripts/perimetre-auto.sh` ; tout le reste reçoit l'étiquette « relecture » et attend le propriétaire. L'étiquette « revue manuelle » désactive la fusion automatique d'une PR. Ne pas élargir ce périmètre sans accord explicite du propriétaire.

## Conventions

- Textes de l'interface et des emails en français, vouvoiement.
- Messages de commit courts, en français ou en anglais, à l'impératif.
- Préférer des changements petits et ciblés : une PR = un sujet.
