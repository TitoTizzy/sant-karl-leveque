# Sant Karl Lévêque - Site institutionnel

Site institutionnel trilingue de SANT KARL LÉVÊQUE (SKL) : front-end public statique, API serverless Node.js sur Vercel, Supabase et back office sur `/admin`. Le plan de modernisation est dans `docs/PLAN-MODERNISATION.md`.

## Structure

- `index.html` : accueil institutionnel.
- `pages/` : une page HTML distincte par sujet, y compris les cinq domaines d’intervention et les pages légales.
- `css/styles.css` : design system, navigation, composants, responsive et impression.
- `js/app.js` : interactions, navigation, filtres et changement de langue.
- `js/translations.js` : textes français, kreyòl ayisyen et anglais.
- `js/content-data.js` : domaines, actualités, galerie et catalogue documentaire.
- `js/institution-data.js` : source unique pour l’année de fondation, les coordonnées officielles, l’équipe, l’organigramme, les territoires, la méthodologie, les partenaires et les résultats.
- `assets/docs/` : publications PDF officielles.
- `assets/photos-4k/` : images originales et variantes WebP responsives.
- `scripts/` : optimisation des images, pré-rendu HTML et validation automatique.
- `.github/workflows/frontend-quality.yml` : contrôle automatique du front-end à chaque push et pull request.
- `docs/wcag-2.2-audit.md` : audit d’accessibilité front-end et contrôles réalisés.
- `admin/` : back office, servi sur `/admin` du domaine public.
- `api/` : fonctions serverless Vercel (Node.js) ; `api/_lib/` contient les modules partagés, non exposés.
- `supabase/` : schéma PostgreSQL, verrouillage RLS et fonctions du code PIN.
- `vercel.json` : en-têtes de sécurité, redirections et cache.
- `docs/backend-supabase.md` : architecture, sécurité, variables d’environnement et installation.
- `docs/PLAN-MODERNISATION.md` : décisions validées et phases de livraison.

## Développement local

```bash
npm install
npm run dev
```

Le site, le back office (`/admin/`) et l’API (`/api/*`) sont servis sur http://localhost:3000, comme sur Vercel. Les clés se placent dans un fichier `.env` (modèle : `.env.example`). Les langues sont partageables avec `?lang=fr`, `?lang=ht` ou `?lang=en`.

## Construction et contrôles

```bash
npm run build
```

La commande vérifie la syntaxe JavaScript, pré-rend les composants essentiels, génère les métadonnées SEO et le sitemap, puis contrôle les traductions, liens, assets et PDF. Elle protège également les données institutionnelles validées : fondation en 1986, courriel général, absence de coordonnées personnelles et exclusion des références à la sécurité alimentaire.

Pour régénérer les variantes WebP et les icônes après l’ajout d’une image :

```bash
npm run optimize:images
```

## Déploiement

Le site est déployé sur **Vercel** (projet relié à ce dépôt GitHub ; chaque pull request reçoit un aperçu). Il inclut `robots.txt`, `sitemap.xml`, une page `404.html`, un manifeste PWA, un service worker, une page hors connexion et un contrôle continu GitHub Actions.

Tant que `santkarlleveque.com` n’est pas acheté et branché sur Vercel (phase 8 du plan), l’adresse canonique reste `https://titotizzy.github.io/sant-karl-leveque/` et GitHub Pages reste en ligne. Le back office n’est lié depuis aucune page publique et n’est pas indexé.
