# Backend SKL : Vercel + API Node.js + Supabase

Architecture reprise d'En Avant (voir `docs/PLAN-MODERNISATION.md`).

- **Site public** : fichiers statiques (HTML/CSS/JS vanilla) servis par Vercel.
- **API** : fonctions serverless Node.js dans `api/`. Les fichiers et dossiers préfixés par `_` (`api/_lib/…`) ne sont pas exposés.
- **Base de données et fichiers** : Supabase (PostgreSQL + Storage).
- **Back office** : `santkarlleveque.com/admin`, sur le même domaine que le site.

## Sécurité

- Le navigateur n'accède **jamais** directement aux tables : toutes les opérations passent par l'API, qui utilise la clé `service_role` côté serveur et applique les permissions du back office.
- Toutes les tables ont la Row Level Security activée et aucun droit pour les rôles `anon` et `authenticated`.
- Connexion au back office : identifiant + mot de passe (Supabase Auth), puis **code PIN** (4 à 8 chiffres, haché avec bcrypt). Le PIN est mémorisé 15 minutes dans un cookie signé `HttpOnly`.
- Les inscriptions publiques sont désactivées : seuls le super admin et les personnes ayant la permission « Utilisateurs et permissions » créent des comptes.
- Chaque changement d'accès exige un motif (10 caractères minimum) et est conservé dans `access_changes`.
- Les tentatives de connexion et de PIN sont limitées (`skl_take_rate_limit`).

## Variables d'environnement (Vercel)

Voir `.env.example`. À définir dans Vercel → Settings → Environment Variables :

| Variable | Où la trouver |
|---|---|
| `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | Supabase → Project Settings → API → clé `anon` / publishable |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → clé `service_role` / secret (**ne jamais la partager**) |
| `ADMIN_PIN_COOKIE_SECRET` | chaîne aléatoire d'au moins 32 caractères |
| `SITE_URL` | adresse publique du site, sans barre finale |

## Installation du schéma

1. Supabase → SQL Editor → coller le contenu de `supabase/migrations/202612100001_plateforme.sql` → Run.
2. Authentication → Sign In / Providers : désactiver « Allow new users to sign up ».
3. Authentication → Users → Add user : créer le premier compte (courriel + mot de passe).
4. SQL Editor : exécuter la requête de `supabase/seed.sql` avec l'UUID de ce compte pour en faire le super admin.

Vérification : `https://<adresse-du-site>/api/health` doit répondre `"ok": true`.

## Développement local

```bash
npm install
cp .env.example .env   # puis remplir les valeurs
npm run dev            # http://localhost:3000 — site, /admin/ et /api/* comme sur Vercel
```

## Contrôles

```bash
npm run build
```

Vérifie la syntaxe, le pré-rendu, les traductions, les liens, les PDF, la syntaxe de l'API, le verrouillage RLS de chaque table et l'absence de secret côté navigateur.

Sur Vercel, `npm run vercel-build` (`scripts/vercel-output.mjs`) copie seulement les fichiers publics dans `public/`, le dossier servi par Vercel. Les pages sont déjà pré-rendues dans le dépôt. Le dossier `api/` reste à la racine et devient des fonctions serverless.
