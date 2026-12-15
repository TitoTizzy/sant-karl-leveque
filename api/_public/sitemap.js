// GET /sitemap.xml (réécrit vers /api/public/sitemap) — pages du site + actualités publiées.
// Les pages fixes viennent de sitemap.xml du dépôt (tenu à jour par npm run build), à l'adresse du site.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getServiceClient } from '../_lib/supabase.js';

const escapeXml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

export default async function handler(req, res) {
  const site = String(process.env.SITE_URL || 'https://santkarlleveque.com').replace(/\/+$/, '');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  let staticXml = '';
  try { staticXml = await readFile(join(process.cwd(), 'sitemap.xml'), 'utf8'); } catch { /* aucune page fixe */ }
  // Les entrées du dépôt pointent vers l'ancienne adresse GitHub Pages : on les ramène à l'adresse du site.
  const entries = [...staticXml.matchAll(/<url>[\s\S]*?<\/url>/g)].map(([entry]) => entry
    .replace(/https:\/\/titotizzy\.github\.io\/sant-karl-leveque\/?/g, `${site}/`));

  let articles = [];
  try {
    const { data, error } = await getServiceClient().from('content_items')
      .select('slug, updated_at').eq('kind', 'news').eq('status', 'published').order('updated_at', { ascending: false }).limit(1000);
    if (error) throw error;
    articles = data.map((row) => `<url><loc>${escapeXml(`${site}/actualites/${row.slug}`)}</loc><lastmod>${escapeXml(row.updated_at.slice(0, 10))}</lastmod>`
      + ['fr', 'ht', 'en'].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${escapeXml(`${site}/actualites/${row.slug}?lang=${l}`)}"/>`).join('')
      + '</url>');
  } catch (error) {
    console.error('[sitemap]', error?.message || error);
  }

  res.statusCode = 200;
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  return res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...entries, ...articles].join('\n')}\n</urlset>\n`);
}
