// GET /api/public/content — contenus publiés, dans la forme attendue par js/app.js.
// Mis en cache par le CDN de Vercel (1 min, puis 10 min servi en arrière-plan pendant le renouvellement).
// Si l'appel échoue, le site garde les contenus intégrés à ses fichiers : rien ne casse.
import { getServiceClient } from '../_lib/supabase.js';
import { normalizeMaintenance } from '../_lib/site-settings.js';
import { publicUrl } from '../_lib/content-config.js';
import { json, methodGuard, handleError } from '../_lib/http.js';

export const LOCALES = ['fr', 'ht', 'en'];

/** { fr, ht, en } à partir des lignes de traduction ; une langue manquante reprend le français. */
export function localized(rows, field) {
  const byLocale = Object.fromEntries(rows.map((r) => [r.locale, r]));
  const fr = byLocale.fr?.[field] || '';
  return Object.fromEntries(LOCALES.map((l) => [l, byLocale[l]?.[field] || fr]));
}

const group = (rows, key) => rows.reduce((map, row) => {
  (map[row[key]] ||= []).push(row);
  return map;
}, {});

/** Fichiers du dépôt : chemin relatif (le site ajoute son préfixe) ; fichiers téléversés : adresse complète. */
function fileRef(asset) {
  if (!asset) return null;
  return asset.bucket_id === 'site' ? asset.object_path.replace(/^\/+/, '') : publicUrl(asset);
}

export async function loadPublished(supabase) {
  const [items, events, team, org, gallery] = await Promise.all([
    supabase.from('content_items').select('id, kind, slug, category, sort_date, featured, display_order, cover_media_id, published_at')
      .eq('status', 'published').order('sort_date', { ascending: false, nullsFirst: false }).order('display_order').limit(500),
    supabase.from('events').select('id, slug, starts_at, ends_at, location, online_url, cover_media_id')
      .eq('status', 'published').order('starts_at', { ascending: true }).limit(200),
    supabase.from('team_members').select('id, slug, full_name, initials, photo_id, display_order')
      .eq('is_published', true).order('display_order').limit(100),
    supabase.from('organization_positions').select('id, code, tier, parent_id, holder_id, display_order')
      .eq('is_published', true).order('display_order').limit(100),
    supabase.from('media_assets').select('id, bucket_id, object_path, width, height, display_order, album')
      .eq('in_gallery', true).eq('kind', 'image').order('display_order').limit(200),
  ]);
  for (const result of [items, events, team, org, gallery]) if (result.error) throw result.error;

  const contentIds = items.data.map((i) => i.id);
  const [texts, docs, eventTexts, teamTexts, orgTexts] = await Promise.all([
    contentIds.length ? supabase.from('content_translations').select('content_id, locale, title, summary, date_label, body_html').in('content_id', contentIds) : { data: [] },
    contentIds.length ? supabase.from('documents').select('content_id, media_id, document_date, page_count, language').in('content_id', contentIds) : { data: [] },
    events.data.length ? supabase.from('event_translations').select('event_id, locale, title, summary').in('event_id', events.data.map((e) => e.id)) : { data: [] },
    team.data.length ? supabase.from('team_member_translations').select('member_id, locale, role_title, biography').in('member_id', team.data.map((t) => t.id)) : { data: [] },
    org.data.length ? supabase.from('organization_position_translations').select('position_id, locale, title').in('position_id', org.data.map((o) => o.id)) : { data: [] },
  ]);
  for (const result of [texts, docs, eventTexts, teamTexts, orgTexts]) if (result.error) throw result.error;

  const mediaIds = [
    ...items.data.map((i) => i.cover_media_id), ...events.data.map((e) => e.cover_media_id),
    ...team.data.map((t) => t.photo_id), ...docs.data.map((d) => d.media_id),
  ].filter(Boolean);
  const galleryIds = gallery.data.map((g) => g.id);
  const [{ data: assets, error: assetError }, { data: galleryTexts, error: galleryError }] = await Promise.all([
    mediaIds.length ? supabase.from('media_assets').select('id, bucket_id, object_path, file_size, width, height').in('id', [...new Set(mediaIds)]) : { data: [] },
    galleryIds.length ? supabase.from('media_translations').select('media_id, locale, alt_text, caption, label, title').in('media_id', galleryIds) : { data: [] },
  ]);
  if (assetError) throw assetError;
  if (galleryError) throw galleryError;
  const media = Object.fromEntries(assets.map((a) => [a.id, a]));

  const textsBy = group(texts.data, 'content_id');
  const docsBy = Object.fromEntries(docs.data.map((d) => [d.content_id, d]));
  const eventTextsBy = group(eventTexts.data, 'event_id');
  const teamTextsBy = group(teamTexts.data, 'member_id');
  const orgTextsBy = group(orgTexts.data, 'position_id');
  const galleryTextsBy = group(galleryTexts, 'media_id');

  const news = items.data.filter((i) => i.kind === 'news').map((item) => {
    const rows = textsBy[item.id] || [];
    return {
      slug: item.slug,
      category: item.category,
      featured: item.featured,
      date: localized(rows, 'date_label'),
      title: localized(rows, 'title'),
      text: localized(rows, 'summary'),
      hasBody: rows.some((r) => String(r.body_html || '').replace(/<[^>]*>/g, '').trim()),
      cover: fileRef(media[item.cover_media_id]),
    };
  });

  const documentMetadata = {};
  const documents = items.data.filter((i) => i.kind === 'publication' && docsBy[i.id] && media[docsBy[i.id].media_id]).map((item) => {
    const rows = textsBy[item.id] || [];
    const doc = docsBy[item.id];
    const file = fileRef(media[doc.media_id]);
    documentMetadata[file] = { date: doc.document_date || item.sort_date || null, size: media[doc.media_id].file_size || 0, pages: doc.page_count || null };
    return { slug: item.slug, type: item.category, file, year: localized(rows, 'date_label'), title: localized(rows, 'title'), text: localized(rows, 'summary') };
  });

  const eventsOut = events.data.map((event) => {
    const rows = eventTextsBy[event.id] || [];
    return {
      slug: event.slug, startsAt: event.starts_at, endsAt: event.ends_at, location: event.location,
      onlineUrl: event.online_url, cover: fileRef(media[event.cover_media_id]),
      title: localized(rows, 'title'), text: localized(rows, 'summary'),
    };
  });

  const people = team.data.map((member) => {
    const rows = teamTextsBy[member.id] || [];
    return {
      id: member.id, slug: member.slug, name: member.full_name, initials: member.initials,
      image: fileRef(media[member.photo_id]), role: localized(rows, 'role_title'), bio: localized(rows, 'biography'),
    };
  });
  const peopleById = Object.fromEntries(people.map((p) => [p.id, p]));
  const organization = org.data.map((position) => {
    const holder = peopleById[position.holder_id];
    return {
      code: position.code, tier: position.tier,
      title: localized(orgTextsBy[position.id] || [], 'title'),
      holder: holder ? { name: holder.name, initials: holder.initials } : null,
    };
  });

  const galleryOut = gallery.data.map((image) => {
    const rows = galleryTextsBy[image.id] || [];
    return {
      image: fileRef(image), width: image.width, height: image.height,
      alt: localized(rows, 'alt_text'), label: localized(rows, 'label'), title: localized(rows, 'title'), text: localized(rows, 'caption'),
    };
  });

  return {
    news, documents, documentMetadata, events: eventsOut, gallery: galleryOut,
    people: people.map(({ id, ...rest }) => rest), organization,
  };
}

export default async function handler(req, res) {
  if (!methodGuard(req, res, 'GET')) return;
  try {
    const supabase = getServiceClient();
    const [payload, maintenance] = await Promise.all([
      loadPublished(supabase),
      supabase.from('site_settings').select('value').eq('setting_key', 'maintenance').eq('is_public', true).maybeSingle()
        .then(({ data }) => normalizeMaintenance(data?.value), () => normalizeMaintenance(null)),
    ]);
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=600');
    return json(res, 200, { ok: true, generated_at: new Date().toISOString(), ...payload, maintenance: maintenance.enabled ? maintenance : { enabled: false } });
  } catch (error) {
    res.setHeader('Cache-Control', 'no-store');
    return handleError(res, error, 'Contenus momentanément indisponibles.');
  }
}
