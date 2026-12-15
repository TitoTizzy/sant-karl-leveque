// GET /actualites/:slug (réécrit vers /api/public/article?slug=…) — page d'article rendue côté serveur,
// pour que les moteurs de recherche et les partages (WhatsApp, Facebook…) voient le vrai titre et l'image.
// Le gabarit est la page Actions du site : en-tête, pied de page, styles et scripts identiques.
// Les trois langues sont dans la page ; le sélecteur de langue du site affiche la bonne.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getServiceClient } from '../_lib/supabase.js';
import { publicUrl, slugify } from '../_lib/content-config.js';
import { LOCALES } from './content.js';

const LABELS = {
  fr: { back: 'Toutes les actualités', field: 'Terrain', advocacy: 'Plaidoyer', network: 'Réseaux', published: 'Publié le', notFound: 'Cette actualité est introuvable', notFoundText: 'Elle a peut-être été retirée ou son adresse a changé.' },
  ht: { back: 'Tout aktyalite yo', field: 'Teren', advocacy: 'Pledwaye', network: 'Rezo', published: 'Pibliye', notFound: 'Nou pa jwenn aktyalite sa a', notFoundText: 'Petèt yo retire li oswa adrès li chanje.' },
  en: { back: 'All news', field: 'Field', advocacy: 'Advocacy', network: 'Networks', published: 'Published', notFound: 'This news item could not be found', notFoundText: 'It may have been removed or its address may have changed.' },
};
const DATE_LOCALE = { fr: 'fr-FR', ht: 'fr-HT', en: 'en-US' };

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const siteUrl = () => String(process.env.SITE_URL || 'https://santkarlleveque.com').replace(/\/+$/, '');

let templateCache = null;
async function template() {
  if (!templateCache) templateCache = await readFile(join(process.cwd(), 'pages', 'actions.html'), 'utf8');
  return templateCache;
}

function setMeta(html, { title, description, url, image, imageAlt }) {
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${escapeHtml(description)}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${escapeHtml(url)}">`)
    .replace(/<link rel="alternate" hreflang="([a-z-]+)" href="[^"]*">/g, (_, lang) => `<link rel="alternate" hreflang="${lang}" href="${escapeHtml(lang === 'x-default' ? url : `${url}?lang=${lang}`)}">`)
    .replace(/<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="article">')
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${escapeHtml(title)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${escapeHtml(description)}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${escapeHtml(url)}">`)
    .replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${escapeHtml(title)}">`)
    .replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${escapeHtml(description)}">`);
  if (image) {
    out = out
      .replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${escapeHtml(image)}">`)
      .replace(/<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${escapeHtml(imageAlt || title)}">`)
      .replace(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${escapeHtml(image)}">`)
      .replace(/<meta property="og:image:width" content="[^"]*">/, '')
      .replace(/<meta property="og:image:height" content="[^"]*">/, '');
  }
  // Pas de données structurées de la page Actions sur un article.
  return out.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
}

function replaceMain(html, main) {
  const start = html.indexOf('<main id="main">');
  const end = html.indexOf('</main>', start);
  if (start === -1 || end === -1) throw new Error('Gabarit de page invalide.');
  return `${html.slice(0, start)}<main id="main">${main}</main>${html.slice(end + '</main>'.length)}`;
}

function articleMain(article, wanted) {
  const blocks = LOCALES.map((lang) => {
    const t = article.texts[lang];
    const label = LABELS[lang];
    const published = article.published_at
      ? new Intl.DateTimeFormat(DATE_LOCALE[lang], { dateStyle: 'long', timeZone: 'America/Port-au-Prince' }).format(new Date(article.published_at))
      : '';
    return `
      <div class="article-lang" lang="${lang}" data-article-lang="${lang}"${lang === wanted ? '' : ' hidden'}>
        <header class="page-hero article-hero">
          <p class="eyebrow">${escapeHtml([label[article.category], t.date_label].filter(Boolean).join(' · '))}</p>
          <h1>${escapeHtml(t.title)}</h1>
          ${t.summary ? `<p>${escapeHtml(t.summary)}</p>` : ''}
          ${published ? `<p class="article-date"><time datetime="${escapeHtml(article.published_at)}">${escapeHtml(label.published)} ${escapeHtml(published)}</time></p>` : ''}
        </header>
        ${article.cover ? `<figure class="article-cover"><img src="${escapeHtml(article.cover)}" alt="${escapeHtml(t.cover_alt || '')}" loading="eager" decoding="async"></figure>` : ''}
        <div class="article-body">${t.body_html || ''}</div>
        <p class="article-back"><a class="text-link" href="../pages/actions.html">← ${escapeHtml(label.back)}</a></p>
      </div>`;
  }).join('');
  return `<article class="section article-page" data-article="${escapeHtml(article.slug)}">${blocks}</article>`;
}

function notFoundMain() {
  return `<section class="page-hero article-hero">${LOCALES.map((lang) => `
    <div class="article-lang" lang="${lang}" data-article-lang="${lang}"${lang === 'fr' ? '' : ' hidden'}>
      <p class="eyebrow">404</p><h1>${escapeHtml(LABELS[lang].notFound)}</h1><p>${escapeHtml(LABELS[lang].notFoundText)}</p>
      <p><a class="btn btn-primary" href="../pages/actions.html">${escapeHtml(LABELS[lang].back)}</a></p>
    </div>`).join('')}</section>`;
}

const asBody = (html) => html.replace('data-page="news"', 'data-page="article"');

export default async function handler(req, res) {
  const slug = slugify(req.query?.slug);
  const wanted = LOCALES.includes(req.query?.lang) ? req.query.lang : 'fr';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  try {
    const supabase = getServiceClient();
    const { data: item, error } = slug
      ? await supabase.from('content_items').select('id, slug, category, cover_media_id, published_at')
        .eq('kind', 'news').eq('status', 'published').eq('slug', slug).maybeSingle()
      : { data: null, error: null };
    if (error) throw error;

    const base = await template();
    if (!item) {
      res.statusCode = 404;
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
      const html = setMeta(asBody(base), { title: `${LABELS.fr.notFound} - SKL`, description: LABELS.fr.notFoundText, url: `${siteUrl()}/actualites/${slug}` });
      return res.end(replaceMain(html, notFoundMain()).replace('<head>', '<head>\n    <meta name="robots" content="noindex">'));
    }

    const [{ data: rows, error: textError }, { data: cover }] = await Promise.all([
      supabase.from('content_translations').select('locale, title, summary, date_label, body_html, seo_title, seo_description').eq('content_id', item.id),
      item.cover_media_id
        ? supabase.from('media_assets').select('id, bucket_id, object_path').eq('id', item.cover_media_id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    if (textError) throw textError;
    const byLocale = Object.fromEntries(rows.map((r) => [r.locale, r]));
    const fr = byLocale.fr || {};
    const texts = Object.fromEntries(LOCALES.map((l) => [l, { ...fr, ...(byLocale[l] || {}), body_html: byLocale[l]?.body_html || fr.body_html || '' }]));
    for (const l of LOCALES) if (!byLocale[l]?.title) texts[l].title = fr.title;

    let coverUrl = null;
    if (cover) coverUrl = cover.bucket_id === 'site' ? `../${cover.object_path}` : publicUrl(cover);
    const absoluteCover = cover ? (cover.bucket_id === 'site' ? `${siteUrl()}/${cover.object_path}` : publicUrl(cover)) : null;

    const lang = texts[wanted];
    const url = `${siteUrl()}/actualites/${item.slug}`;
    const html = setMeta(asBody(base), {
      title: `${lang.seo_title || lang.title} - Sant Karl Lévêque`,
      description: lang.seo_description || lang.summary || lang.title,
      url, image: absoluteCover, imageAlt: lang.title,
    }).replace(/<html lang="[a-z]+">/, `<html lang="${wanted}">`);

    res.statusCode = 200;
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=120, stale-while-revalidate=3600');
    return res.end(replaceMain(html, articleMain({ ...item, cover: coverUrl, texts }, wanted)));
  } catch (error) {
    console.error('[article]', error?.message || error);
    res.statusCode = 503;
    res.setHeader('Cache-Control', 'no-store');
    return res.end('<!doctype html><meta charset="utf-8"><title>SKL</title><p>Page momentanément indisponible. <a href="/pages/actions.html">Retour aux actualités</a></p>');
  }
}
