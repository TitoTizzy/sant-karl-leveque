// POST /api/admin/translate — propose le kreyòl et l'anglais à partir du français (Google Cloud Translation).
//   { fields: { title: '…', summary: '…', body_html: '<p>…</p>' }, html: ['body_html'] }
//   → { translations: { ht: {…}, en: {…} } }
// La traduction n'est qu'une proposition : l'interface la marque « à relire » (origin = machine).
import { requireStaff, httpError } from '../_lib/supabase.js';
import { UPLOAD_PERMISSIONS } from '../_lib/content-config.js';
import { sanitizeHtml, plainText } from '../_lib/sanitize.js';
import { json, methodGuard, getBody, handleError } from '../_lib/http.js';
import { enforceDurableRateLimit } from '../_lib/rate-limit.js';

const TARGETS = ['ht', 'en'];
const MAX_CHARACTERS = 30000; // par demande

async function google(texts, target, format) {
  const key = process.env.GOOGLE_TRANSLATE_API_KEY;
  const response = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: texts, source: 'fr', target, format }),
    signal: AbortSignal.timeout(20000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const reason = payload?.error?.message || `HTTP ${response.status}`;
    throw Object.assign(new Error(`Google Translation : ${reason}`), { status: 502 });
  }
  return (payload.data?.translations || []).map((t) => t.translatedText);
}

const decode = (value) => String(value).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export default async function handler(req, res) {
  if (!methodGuard(req, res, 'POST')) return;
  try {
    const identity = await requireStaff(req);
    if (!identity.isSuperAdmin && !UPLOAD_PERMISSIONS.some((p) => identity.permissions.includes(p))) {
      throw httpError(403, 'Droits insuffisants.');
    }
    if (!process.env.GOOGLE_TRANSLATE_API_KEY) {
      return json(res, 503, { error: 'La traduction automatique n’est pas encore configurée (clé Google Cloud Translation manquante).', code: 'translation_unconfigured' });
    }
    if (!await enforceDurableRateLimit(req, res, { key: 'translate', limit: 60, windowMs: 3600000, subject: identity.user.id })) return;

    const body = getBody(req);
    const htmlFields = new Set(Array.isArray(body.html) ? body.html : []);
    const entries = Object.entries(body.fields || {})
      .filter(([name, value]) => /^[a-z_]{1,40}$/.test(name) && typeof value === 'string' && value.trim())
      .map(([name, value]) => [name, htmlFields.has(name) ? sanitizeHtml(value) : plainText(value, 4000)]);
    if (!entries.length) return json(res, 422, { error: 'Rien à traduire : remplissez d’abord le français.' });
    const total = entries.reduce((sum, [, v]) => sum + v.length, 0);
    if (total > MAX_CHARACTERS) return json(res, 422, { error: 'Texte trop long pour une seule traduction.' });

    const translations = {};
    for (const target of TARGETS) {
      translations[target] = {};
      const plain = entries.filter(([n]) => !htmlFields.has(n));
      const rich = entries.filter(([n]) => htmlFields.has(n));
      if (plain.length) {
        const out = await google(plain.map(([, v]) => v), target, 'text');
        plain.forEach(([n], i) => { translations[target][n] = plainText(decode(out[i] || ''), 4000); });
      }
      if (rich.length) {
        const out = await google(rich.map(([, v]) => v), target, 'html');
        rich.forEach(([n], i) => { translations[target][n] = sanitizeHtml(out[i] || ''); });
      }
    }
    return json(res, 200, { translations, characters: total });
  } catch (error) {
    return handleError(res, error, 'Traduction automatique impossible.');
  }
}
