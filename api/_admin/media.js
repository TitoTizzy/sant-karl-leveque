// /api/admin/media — fichiers : photos de la galerie, couvertures, photos de l'équipe, PDF.
//   GET  ?kind=image|document&gallery=1   liste (avec textes traduits)
//   POST { action:'sign', filename, mime, size }        adresse de téléversement signée (valable 2 h)
//   POST { action:'register', path, mime, size, width?, height? }   enregistre le fichier téléversé
//   POST { action:'save', id, in_gallery, album, display_order, translations }
//   POST { action:'delete', id }
// Le navigateur envoie le fichier directement à Supabase Storage (pas de limite de 4,5 Mo de Vercel).
import { randomUUID } from 'node:crypto';
import { getServiceClient, requireStaff, httpError } from '../_lib/supabase.js';
import { UPLOAD_PERMISSIONS, LOCALES, publicUrl, slugify } from '../_lib/content-config.js';
import { plainText } from '../_lib/sanitize.js';
import { json, getBody, handleError, clean } from '../_lib/http.js';
import { logActivity } from '../_lib/activity.js';
import { enforceDurableRateLimit } from '../_lib/rate-limit.js';

const BUCKET = 'public-media';
const TYPES = {
  'image/jpeg': { ext: 'jpg', kind: 'image', max: 15 * 1024 * 1024 },
  'image/png': { ext: 'png', kind: 'image', max: 15 * 1024 * 1024 },
  'image/webp': { ext: 'webp', kind: 'image', max: 15 * 1024 * 1024 },
  'application/pdf': { ext: 'pdf', kind: 'document', max: 50 * 1024 * 1024 },
};
const PATH = /^uploads\/\d{4}\/\d{2}\/[0-9a-f-]{36}-[a-z0-9-]{0,60}\.(jpg|png|webp|pdf)$/;

const can = (identity, permission) => identity.isSuperAdmin || identity.permissions.includes(permission);

async function requireAny(req, permissions) {
  const identity = await requireStaff(req);
  if (!permissions.some((p) => can(identity, p))) throw httpError(403, 'Droits insuffisants pour gérer les fichiers.');
  return identity;
}

async function listMedia(supabase, { kind, gallery, id } = {}) {
  let query = supabase.from('media_assets').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false }).limit(500);
  if (kind) query = query.eq('kind', kind);
  if (gallery) query = query.eq('in_gallery', true);
  if (id) query = query.eq('id', id);
  const { data, error } = await query;
  if (error) throw error;
  if (!data.length) return [];
  const { data: texts, error: textError } = await supabase.from('media_translations').select('*').in('media_id', data.map((m) => m.id));
  if (textError) throw textError;
  return data.map((m) => ({
    ...m,
    url: publicUrl(m),
    translations: Object.fromEntries(texts.filter((t) => t.media_id === m.id).map((t) => [t.locale, t])),
  }));
}

export default async function handler(req, res) {
  try {
    const supabase = getServiceClient();

    if (req.method === 'GET') {
      await requireAny(req, UPLOAD_PERMISSIONS);
      const kind = ['image', 'document'].includes(req.query?.kind) ? req.query.kind : null;
      return json(res, 200, { items: await listMedia(supabase, { kind, gallery: req.query?.gallery === '1' }) });
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return json(res, 405, { error: 'Méthode non autorisée.' });
    }

    const body = getBody(req);
    const action = clean(body.action);

    if (action === 'sign') {
      const identity = await requireAny(req, UPLOAD_PERMISSIONS);
      if (!await enforceDurableRateLimit(req, res, { key: 'media-sign', limit: 60, windowMs: 3600000, subject: identity.user.id })) return;
      const type = TYPES[clean(body.mime)];
      if (!type) return json(res, 422, { error: 'Format non accepté. Utilisez JPG, PNG, WebP ou PDF.' });
      const size = Number(body.size);
      if (!Number.isFinite(size) || size <= 0) return json(res, 422, { error: 'Fichier vide.' });
      if (size > type.max) return json(res, 422, { error: `Fichier trop lourd (${Math.round(type.max / 1048576)} Mo au maximum pour ce format).` });
      const now = new Date();
      const name = slugify(String(body.filename || '').replace(/\.[^.]+$/, '')).slice(0, 60);
      const path = `uploads/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}-${name}.${type.ext}`;
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error) throw error;
      return json(res, 200, { path, signed_url: data.signedUrl, token: data.token });
    }

    if (action === 'register') {
      const identity = await requireAny(req, UPLOAD_PERMISSIONS);
      const path = clean(body.path);
      const type = TYPES[clean(body.mime)];
      if (!PATH.test(path) || !type || !path.endsWith(`.${type.ext}`)) return json(res, 422, { error: 'Fichier invalide.' });
      // Le fichier doit vraiment être arrivé dans Storage, avec une taille plausible.
      const folder = path.slice(0, path.lastIndexOf('/'));
      const file = path.slice(path.lastIndexOf('/') + 1);
      const { data: found, error: findError } = await supabase.storage.from(BUCKET).list(folder, { search: file, limit: 1 });
      if (findError) throw findError;
      const object = (found || []).find((o) => o.name === file);
      if (!object) return json(res, 422, { error: 'Le fichier n’est pas arrivé. Recommencez le téléversement.' });
      const size = Number(object.metadata?.size || body.size || 0);
      if (size > type.max) {
        await supabase.storage.from(BUCKET).remove([path]);
        return json(res, 422, { error: 'Fichier trop lourd.' });
      }
      const width = Number.isInteger(body.width) && body.width > 0 ? body.width : null;
      const height = Number.isInteger(body.height) && body.height > 0 ? body.height : null;
      const { data, error } = await supabase.from('media_assets').insert({
        kind: type.kind, bucket_id: BUCKET, object_path: path, mime_type: clean(body.mime),
        file_size: size, width, height, uploaded_by: identity.user.id,
      }).select('*').single();
      if (error) throw error;
      await logActivity(supabase, {
        categorie: 'contenus', message: `a téléversé un fichier (${type.kind === 'document' ? 'PDF' : 'image'}, ${Math.max(1, Math.round(size / 1024))} Ko).`,
        acteur: identity.profile.full_name || identity.profile.email, acteurId: identity.user.id,
      });
      return json(res, 201, { ok: true, item: { ...data, url: publicUrl(data), translations: {} } });
    }

    if (action === 'save') {
      const identity = await requireAny(req, UPLOAD_PERMISSIONS);
      const id = clean(body.id);
      const [current] = await listMedia(supabase, { id });
      if (!current) return json(res, 404, { error: 'Fichier introuvable.' });
      const update = {};
      // Les réglages de galerie sont réservés à la permission Galerie.
      if (can(identity, 'gerer_galerie')) {
        if (typeof body.in_gallery === 'boolean') update.in_gallery = body.in_gallery;
        if (body.album !== undefined) update.album = plainText(body.album, 80) || null;
        if (body.display_order !== undefined) update.display_order = Math.max(-1000, Math.min(1000, Number.parseInt(body.display_order, 10) || 0));
      }
      if (Object.keys(update).length) {
        const { error } = await supabase.from('media_assets').update(update).eq('id', id);
        if (error) throw error;
      }
      const rows = [];
      for (const locale of LOCALES) {
        const t = body.translations?.[locale] || {};
        const row = {
          media_id: id, locale,
          alt_text: plainText(t.alt_text, 300), caption: plainText(t.caption, 600), credit: plainText(t.credit, 160),
          label: plainText(t.label, 60), title: plainText(t.title, 160),
        };
        if (Object.entries(row).some(([k, v]) => !['media_id', 'locale'].includes(k) && v)) rows.push(row);
      }
      if (rows.length) {
        const { error } = await supabase.from('media_translations').upsert(rows, { onConflict: 'media_id,locale' });
        if (error) throw error;
      }
      const empty = LOCALES.filter((l) => !rows.some((r) => r.locale === l));
      if (empty.length) await supabase.from('media_translations').delete().eq('media_id', id).in('locale', empty);
      const [fresh] = await listMedia(supabase, { id });
      return json(res, 200, { ok: true, item: fresh });
    }

    if (action === 'delete') {
      const identity = await requireAny(req, ['gerer_galerie']);
      const id = clean(body.id);
      const [current] = await listMedia(supabase, { id });
      if (!current) return json(res, 404, { error: 'Fichier introuvable.' });
      const { error } = await supabase.from('media_assets').delete().eq('id', id);
      if (error) {
        if (error.code === '23503') return json(res, 409, { error: 'Ce fichier est le PDF d’une publication. Changez d’abord le fichier de la publication.' });
        throw error;
      }
      if (current.bucket_id === BUCKET) await supabase.storage.from(BUCKET).remove([current.object_path]).catch(() => {});
      await logActivity(supabase, {
        categorie: 'contenus', niveau: 'attention',
        message: `a supprimé un fichier de la médiathèque (${current.translations?.fr?.title || current.object_path.split('/').pop()}).`,
        acteur: identity.profile.full_name || identity.profile.email, acteurId: identity.user.id,
      });
      return json(res, 200, { ok: true });
    }

    return json(res, 400, { error: 'Action inconnue.' });
  } catch (error) {
    return handleError(res, error, 'Gestion des fichiers impossible.');
  }
}
