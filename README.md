# 🎯 NotifArc

**NotifArc** est une application web qui permet de souscrire par mail à la notification de dépôt d'un nouveau
de tir à 18m sur le site [crnata.fr](http://crnata.fr)

---

## 🚀 Démarrage local

### 1. Clonez le dépôt

```bash
git clone https://github.com/jbehuet/notif-arc.git
cd notif-arc
```

### 2. Installez les dépendances

```bash
npm install
```

### 3. Créez le fichier `.env.local`

```bash
cp .env.example .env.local   # puis compléter les valeurs
npm run seed:staging         # mandats d'exemple dans le store de test
```

### 4. Exécuter

```bash
npm run dev
```

L'application est accessible sur [http://localhost:5173](http://localhost:5173)

---

## 🧪 Environnements

|                       | Production                 | Deploy Preview, branch deploy, local              |
| --------------------- | -------------------------- | ------------------------------------------------- |
| Store Netlify Blobs   | `notif-arc`                | `notif-arc-staging` (le store de prod est refusé) |
| Emails                | envoyés via Resend         | écrits dans les logs, jamais envoyés              |
| Liens dans les emails | `https://www.notif-arc.fr` | adresse du site courant                           |

Le contexte est déterminé **au build** (variable `CONTEXT` de Netlify) : une preview ne peut pas
se comporter comme la production, même sans configuration. Un bandeau jaune s'affiche hors production.

Variables optionnelles (interface Netlify) : `BLOBS_STORE_NAME`, `EMAIL_MODE` (`send` ou `log`).

### Preview avec les données de prod (`/preview`)

Commenter **`/preview`** sur une pull request (compte avec accès en écriture, branche du dépôt) :
une GitHub Action copie les abonnés et les mandats de prod dans `notif-arc-pr-<n>`, déploie la
branche sur `pr-<n>-donnees-prod--<site>.netlify.app` branchée sur cette copie (emails en logs),
et poste le lien. La copie est supprimée à la fermeture de la PR. Recommenter pour rafraîchir.

Secrets GitHub requis (_Settings → Secrets and variables → Actions_) : `NETLIFY_AUTH_TOKEN`
(jeton personnel Netlify) et `NETLIFY_SITE_ID`.

## 🔐 Administration

`/admin` est accessible avec un email et un mot de passe (session de 7 jours, cookie sécurisé).

1. `npm run admin:password` : saisir le mot de passe (12 caractères minimum), copier le résultat.
2. Dans Netlify (_Site configuration → Environment variables_), créer `ADMIN_EMAIL` et
   `ADMIN_PASSWORD_HASH` (portée « Functions » incluse).
3. Changer le mot de passe ou l'email déconnecte toutes les sessions ouvertes.

---

## 🏗️ Déploiement

Le projet peut être déployé sur [Netlify](https://www.netlify.com/): [notif-arc.fr](https://www.notif-arc.fr/)

---

## 📦 Stack technique

- [SvelteKit](https://svelte.dev/)
- [PicoCSS](https://picocss.com/)

## 🧩 API Externes

- [Resend](https://resend.com)

---

## 📄 Licence

Projet libre et open source – MIT License.

---

## 🙌 Contribuer

Les contributions sont les bienvenues !  
Améliorez une fonctionnalité, proposez en des nouvelles, ou ouvrez une issue ✨
