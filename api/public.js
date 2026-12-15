// Dispatcher public /api/public/* (sans authentification, contenus publiés uniquement).
//   /api/public/content            → contenus publiés (JSON, mis en cache par le CDN)
//   /actualites/:slug              → page d'article (réécrite vers action=article)
//   /sitemap.xml                   → plan du site (réécrit vers action=sitemap)
import contentHandler from './_public/content.js';
import articleHandler from './_public/article.js';
import sitemapHandler from './_public/sitemap.js';
import { json } from './_lib/http.js';

const ROUTES = {
  content: contentHandler,
  article: articleHandler,
  sitemap: sitemapHandler,
};

export default async function handler(req, res) {
  const route = ROUTES[String(req.query?.action || '')];
  if (!route) return json(res, 404, { error: 'Route inconnue.' });
  return route(req, res);
}
