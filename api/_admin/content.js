// /api/admin/content?type=news|publications|events|team|org — moteur générique des contenus.
//   GET                          liste (avec traductions et fichier associé)
//   GET  &id=…                   une fiche complète
//   POST { action:'save', id?, version?, data, translations:{fr,ht,en}, document? }
//   POST { action:'delete', id }
// Chaque type est décrit dans api/_lib/content-config.js. La permission du type est exigée.
// Avant chaque modification ou suppression, l'état précédent est gardé dans content_versions.
import { getServiceClient, requirePermission, httpError } from '../_lib/supabase.js';
import { RESOURCES, LOCALES, publicUrl, slugify } from '../_lib/content-config.js';
import { sanitizeHtml, plainText } from '../_lib/sanitize.js';
import { json, getBody, handleError, clean } from '../_lib/http.js';
import { logActivity } from '../_lib/activity.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resourceOf(req) {
  const type = String(req.query?.type || '');
  const config = RESOURCES[type];
  if (!config) throw httpError(404, 'Type de contenu inconnu.');
  return { type, config };
}

// ----- Validation des champs -----
function coerce(name, spec, raw) {
  const empty = raw === undefined || raw === null || raw === '';
  if (empty) {
    if (spec.required) throw httpError(422, `Le champ « ${name} » est obligatoire.`);
    return spec.default !== undefined ? spec.default : null;
  }
  switch (spec.type) {
    case 'text': return plainText(raw, spec.max || 500);
    case 'slug': {
      const value = slugify(raw);
      if (!value) throw httpError(422, 'Adresse (slug) invalide.');
      return value;
    }
    case 'code': {
      const value = String(raw).trim().toUpperCase();
      if (!/^[A-Z0-9_-]{1,16}$/.test(value)) throw httpError(422, 'Code invalide (lettres, chiffres, 16 caractères au plus).');
      return value;
    }
    case 'enum':
      if (!spec.values.includes(raw)) throw httpError(422, `Valeur invalide pour « ${name} ».`);
      return raw;
    case 'bool': return raw === true || raw === 'true';
    case 'int': {
      const value = Number.parseInt(raw, 10);
      if (!Number.isFinite(value) || value < (spec.min ?? -100000) || value > 100000) throw httpError(422, `Nombre invalide pour « ${name} ».`);
      return value;
    }
    case 'date':
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(raw)) || Number.isNaN(Date.parse(raw))) throw httpError(422, `Date invalide pour « ${name} ».`);
      return String(raw);
    case 'datetime': {
      const date = new Date(raw);
      if (Number.isNaN(date.getTime())) throw httpError(422, `Date et heure invalides pour « ${name} ».`);
      return date.toISOString();
    }
    case 'uuid':
      if (!UUID.test(String(raw))) throw httpError(422, `Référence invalide pour « ${name} ».`);
      return String(raw);
    case 'url': {
      const value = String(raw).trim();
      if (!/^https:\/\/[^\s]+$/i.test(value) || value.length > 500) throw httpError(422, 'Adresse web invalide (elle doit commencer par https://).');
      return value;
    }
    default: throw httpError(500, 'Type de champ inconnu.');
  }
}

function readFields(specs, input = {}) {
  const out = {};
  for (const [name, spec] of Object.entries(specs)) {
    if (spec.type === 'slug') continue; // traité à part
    out[name] = coerce(name, spec, input[name]);
  }
  return out;
}

function readTranslations(config, input = {}) {
  const rows = {};
  for (const locale of LOCALES) {
    const source = input?.[locale] || {};
    const row = {};
    let filled = false;
    for (const [name, spec] of Object.entries(config.text)) {
      const value = spec.html ? sanitizeHtml(source[name], { maxLength: spec.max }) : plainText(source[name], spec.max);
      row[name] = value;
      if (value) filled = true;
    }
    if (locale === 'fr') {
      for (const [name, spec] of Object.entries(config.text)) {
        if (spec.required && !row[name]) throw httpError(422, 'Le texte en français est obligatoire (titre ou intitulé).');
      }
    }
    if (filled) {
      const origin = ['manual', 'machine', 'reviewed'].includes(source.origin) ? source.origin : 'manual';
      if (config.translations.table !== 'organization_position_translations') row.origin = locale === 'fr' ? 'manual' : origin;
      // Une traduction incomplète reprend le titre français plutôt que d'être refusée.
      for (const [name, spec] of Object.entries(config.text)) {
        if (spec.required && !row[name]) row[name] = rows.fr?.[name] || '';
      }
      rows[locale] = row;
    }
  }
  return rows;
}

// ----- Lecture -----
async function loadMedia(supabase, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};
  const { data, error } = await supabase.from('media_assets')
    .select('id, kind, bucket_id, object_path, mime_type, file_size, width, height').in('id', unique);
  if (error) throw error;
  return Object.fromEntries((data || []).map((m) => [m.id, { ...m, url: publicUrl(m) }]));
}

async function list(supabase, type, config, id) {
  let query = supabase.from(config.table).select('*');
  for (const [column, value] of Object.entries(config.scope || {})) query = query.eq(column, value);
  if (id) query = query.eq('id', id);
  for (const [column, ascending] of config.order) query = query.order(column, { ascending, nullsFirst: false });
  const { data: rows, error } = await query.limit(500);
  if (error) throw error;
  if (!rows.length) return [];

  const ids = rows.map((r) => r.id);
  const { data: texts, error: textError } = await supabase.from(config.translations.table)
    .select('*').in(config.translations.key, ids);
  if (textError) throw textError;

  let documents = {};
  if (config.document) {
    const { data: docs, error: docError } = await supabase.from('documents').select('*').in('content_id', ids);
    if (docError) throw docError;
    documents = Object.fromEntries((docs || []).map((d) => [d.content_id, d]));
  }

  const mediaIds = rows.flatMap((r) => [r.cover_media_id, r.photo_id]).concat(Object.values(documents).map((d) => d.media_id));
  const media = await loadMedia(supabase, mediaIds);

  return rows.map((row) => {
    const translations = {};
    for (const t of texts.filter((x) => x[config.translations.key] === row.id)) translations[t.locale] = t;
    const document = documents[row.id] || null;
    return {
      ...row,
      version: row.updated_at,
      translations,
      document: document ? { ...document, file: media[document.media_id] || null } : undefined,
      cover: media[row.cover_media_id] || null,
      photo: media[row.photo_id] || null,
    };
  });
}

// ----- Enregistrement -----
async function uniqueSlug(supabase, config, wanted, excludeId) {
  let base = wanted;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidate = attempt ? `${base}-${attempt + 1}` : base;
    let query = supabase.from(config.table).select('id').eq('slug', candidate).limit(1);
    if (excludeId) query = query.neq('id', excludeId);
    const { data, error } = await query;
    if (error) throw error;
    if (!data.length) return candidate;
  }
  base = `${base}-${Date.now().toString(36)}`;
  return base;
}

async function snapshot(supabase, config, id, userId, label) {
  const [current] = await list(supabase, null, config, id);
  if (!current) return null;
  await supabase.from('content_versions').insert({
    entity_table: config.table, entity_id: id, snapshot: current, created_by: userId, label,
  });
  return current;
}

async function save(supabase, identity, type, config, body) {
  const id = body.id ? coerce('id', { type: 'uuid', required: true }, body.id) : null;
  const fields = readFields(config.fields, body.data);
  const translations = readTranslations(config, body.translations);
  const title = translations.fr?.title || fields.full_name || fields.code || 'sans titre';

  let previous = null;
  if (id) {
    previous = await snapshot(supabase, config, id, identity.user.id, `Avant modification de « ${plainText(title, 80)} »`);
    if (!previous) throw httpError(404, 'Contenu introuvable.');
    if (!body.version || String(body.version) !== String(previous.updated_at)) {
      throw Object.assign(httpError(409, 'Ce contenu a été modifié entre-temps par quelqu’un d’autre. Rechargez-le avant d’enregistrer.'), { code: 'stale' });
    }
  }

  // Adresse (slug) : saisie, sinon dérivée du titre ; unique dans la table.
  if (config.fields.slug) {
    const spec = config.fields.slug;
    const wanted = slugify(body.data?.slug) || slugify(spec.from === 'full_name' ? fields.full_name : translations.fr?.[spec.from]) || `${type}-${Date.now().toString(36)}`;
    fields.slug = await uniqueSlug(supabase, config, wanted, id);
  }
  Object.assign(fields, config.scope || {});
  if (config.publishedAt && fields.status === 'published' && !previous?.published_at) fields.published_at = new Date().toISOString();
  if (config.table === 'events' && fields.ends_at && fields.ends_at < fields.starts_at) throw httpError(422, 'La fin de l’événement doit suivre son début.');
  if (type === 'org' && id && fields.parent_id === id) throw httpError(422, 'Un poste ne peut pas dépendre de lui-même.');
  if (['content_items', 'events'].includes(config.table)) {
    fields.updated_by = identity.user.id;
    if (!id) fields.created_by = identity.user.id;
  }

  let document = null;
  if (config.document) document = readFields(config.document, body.document);

  let savedId = id;
  if (id) {
    const { data, error } = await supabase.from(config.table).update(fields)
      .eq('id', id).eq('updated_at', previous.updated_at).select('id').maybeSingle();
    if (error) throw error;
    if (!data) throw Object.assign(httpError(409, 'Ce contenu a été modifié entre-temps. Rechargez-le avant d’enregistrer.'), { code: 'stale' });
  } else {
    const { data, error } = await supabase.from(config.table).insert(fields).select('id').single();
    if (error) {
      if (error.code === '23505') throw httpError(409, 'Un contenu avec ce code ou cette adresse existe déjà.');
      throw error;
    }
    savedId = data.id;
  }

  // Traductions : remplacement complet (une langue vide disparaît et reprend le français à l'affichage).
  const key = config.translations.key;
  const rows = Object.entries(translations).map(([locale, row]) => ({ ...row, [key]: savedId, locale }));
  const { error: upsertError } = await supabase.from(config.translations.table).upsert(rows, { onConflict: `${key},locale` });
  if (upsertError) throw upsertError;
  const missing = LOCALES.filter((l) => !translations[l]);
  if (missing.length) {
    const { error: deleteError } = await supabase.from(config.translations.table).delete().eq(key, savedId).in('locale', missing);
    if (deleteError) throw deleteError;
  }

  if (document) {
    const { error: docError } = await supabase.from('documents').upsert({ ...document, content_id: savedId }, { onConflict: 'content_id' });
    if (docError) throw docError;
  }

  await logActivity(supabase, {
    categorie: config.table === 'content_items' && type === 'publications' ? 'publications' : 'contenus',
    message: `${id ? 'a modifié' : 'a créé'} « ${plainText(title, 120)} » (${config.label}${fields.status ? `, ${({ draft: 'brouillon', published: 'publié', archived: 'archivé' })[fields.status]}` : ''}).`,
    acteur: identity.profile.full_name || identity.profile.email,
    acteurId: identity.user.id,
    notify: fields.status === 'published' && previous?.status !== 'published'
      ? contentNotice(type, config, identity, type === 'events' ? 'publié' : 'publiée', title, savedId) : null,
  });

  const [fresh] = await list(supabase, type, config, savedId);
  return fresh;
}

// Notifications « Contenus » : actualités, publications et événements publiés ou supprimés.
const NOTIFIED = { news: ['actualites', 'Actualité'], publications: ['publications', 'Publication'], events: ['evenements', 'Événement'] };
function contentNotice(type, config, identity, verb, title, id) {
  const target = NOTIFIED[type];
  if (!target) return null;
  return {
    topic: 'contenus', permission: config.permission, excludeUserId: identity.user.id,
    title: `${target[1]} ${verb}`, body: `${identity.profile.full_name || identity.profile.email} : « ${plainText(title, 100)} ».`,
    link: id ? `${target[0]}/${id}` : target[0],
  };
}

async function remove(supabase, identity, type, config, body) {
  const id = coerce('id', { type: 'uuid', required: true }, body.id);
  const previous = await snapshot(supabase, config, id, identity.user.id, 'Avant suppression');
  if (!previous) throw httpError(404, 'Contenu introuvable.');
  const title = previous.translations?.fr?.title || previous.full_name || previous.code || '';
  const { error } = await supabase.from(config.table).delete().eq('id', id);
  if (error) {
    if (error.code === '23503') throw httpError(409, 'Ce contenu est utilisé ailleurs (par exemple dans l’organigramme). Retirez d’abord ce lien.');
    throw error;
  }
  await logActivity(supabase, {
    categorie: type === 'publications' ? 'publications' : 'contenus', niveau: 'attention',
    message: `a supprimé « ${plainText(title, 120)} » (${config.label} ; une copie reste dans l’historique des versions).`,
    acteur: identity.profile.full_name || identity.profile.email, acteurId: identity.user.id,
    notify: contentNotice(type, config, identity, type === 'events' ? 'supprimé' : 'supprimée', title, null),
  });
}

export default async function handler(req, res) {
  try {
    const { type, config } = resourceOf(req);
    const identity = await requirePermission(req, config.permission);
    const supabase = getServiceClient();

    if (req.method === 'GET') {
      const id = req.query?.id;
      if (id && !UUID.test(String(id))) throw httpError(422, 'Référence invalide.');
      const items = await list(supabase, type, config, id || null);
      if (id) {
        if (!items[0]) throw httpError(404, 'Contenu introuvable.');
        return json(res, 200, { item: items[0] });
      }
      return json(res, 200, { items });
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return json(res, 405, { error: 'Méthode non autorisée.' });
    }

    const body = getBody(req);
    const action = clean(body.action);
    if (action === 'save') return json(res, 200, { ok: true, item: await save(supabase, identity, type, config, body) });
    if (action === 'delete') { await remove(supabase, identity, type, config, body); return json(res, 200, { ok: true }); }
    return json(res, 400, { error: 'Action inconnue.' });
  } catch (error) {
    return handleError(res, error, 'Enregistrement du contenu impossible.');
  }
}
