// /api/admin/notifications — Notifications push de la personne connectée (tout compte du back office).
//   GET                                                   → clé publique, catégories permises, appareils abonnés
//   POST { action:'subscribe', subscription, label, categories } → abonne cet appareil (ou le met à jour)
//   POST { action:'categories', endpoint, categories }   → change les catégories reçues sur cet appareil
//   POST { action:'unsubscribe', endpoint }               → désabonne cet appareil
//   POST { action:'test', endpoint }                      → envoie une notification d'essai à cet appareil
// Une personne ne voit et ne modifie que ses propres appareils.
import { getServiceClient, requireStaff, httpError } from '../_lib/supabase.js';
import { json, getBody, handleError, clean } from '../_lib/http.js';
import { PUSH_TOPICS, allowedTopics, vapidKeys, sendTest } from '../_lib/push.js';

const ENDPOINT = /^https:\/\/[^\s]{10,990}$/;
const B64URL = /^[A-Za-z0-9_-]+=*$/;

function parseEndpoint(value) {
  const endpoint = clean(value);
  if (!ENDPOINT.test(endpoint)) throw httpError(422, 'Abonnement invalide.');
  return endpoint;
}

function parseCategories(value, allowed) {
  if (!Array.isArray(value)) return allowed;
  return [...new Set(value.map(clean))].filter((c) => allowed.includes(c));
}

async function devices(supabase, profileId) {
  const { data, error } = await supabase.from('push_subscriptions')
    .select('id, endpoint, device_label, categories, created_at, last_sent_at')
    .eq('profile_id', profileId).order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

async function ownSubscription(supabase, profileId, endpoint) {
  const { data, error } = await supabase.from('push_subscriptions')
    .select('id, endpoint, p256dh, auth').eq('profile_id', profileId).eq('endpoint', endpoint).maybeSingle();
  if (error) throw error;
  if (!data) throw httpError(404, 'Cet appareil n’est pas abonné.');
  return data;
}

export default async function handler(req, res) {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const identity = await requireStaff(req);
    const supabase = getServiceClient();
    const allowed = allowedTopics(identity);

    if (req.method === 'GET') {
      const { publicKey } = await vapidKeys(supabase);
      return json(res, 200, {
        publicKey,
        topics: allowed.map((key) => ({ key, label: PUSH_TOPICS[key].label, hint: PUSH_TOPICS[key].hint })),
        devices: await devices(supabase, identity.user.id),
      });
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return json(res, 405, { error: 'Méthode non autorisée.' }); }

    const body = getBody(req);
    if (body.action === 'subscribe') {
      const sub = body.subscription || {};
      const endpoint = parseEndpoint(sub.endpoint);
      const p256dh = clean(sub.keys?.p256dh); const auth = clean(sub.keys?.auth);
      if (!B64URL.test(p256dh) || p256dh.length < 20 || p256dh.length > 200 || !B64URL.test(auth) || auth.length < 8 || auth.length > 100) {
        throw httpError(422, 'Abonnement invalide.');
      }
      if (!allowed.length) throw httpError(403, 'Aucune catégorie de notification ne correspond à vos permissions.');
      // Le même navigateur peut avoir servi à un autre compte : l'abonnement passe à la personne connectée.
      const { error } = await supabase.from('push_subscriptions').upsert({
        profile_id: identity.user.id, endpoint, p256dh, auth,
        device_label: clean(body.label).slice(0, 120),
        categories: parseCategories(body.categories, allowed),
      }, { onConflict: 'endpoint' });
      if (error) throw error;
      return json(res, 200, { ok: true, devices: await devices(supabase, identity.user.id) });
    }
    if (body.action === 'categories') {
      const endpoint = parseEndpoint(body.endpoint);
      await ownSubscription(supabase, identity.user.id, endpoint);
      const { error } = await supabase.from('push_subscriptions')
        .update({ categories: parseCategories(body.categories, allowed) }).eq('profile_id', identity.user.id).eq('endpoint', endpoint);
      if (error) throw error;
      return json(res, 200, { ok: true, devices: await devices(supabase, identity.user.id) });
    }
    if (body.action === 'unsubscribe') {
      const endpoint = parseEndpoint(body.endpoint);
      const { error } = await supabase.from('push_subscriptions').delete().eq('profile_id', identity.user.id).eq('endpoint', endpoint);
      if (error) throw error;
      return json(res, 200, { ok: true, devices: await devices(supabase, identity.user.id) });
    }
    if (body.action === 'test') {
      const sub = await ownSubscription(supabase, identity.user.id, parseEndpoint(body.endpoint));
      try { await sendTest(supabase, sub); } catch (error) {
        if (error?.statusCode === 404 || error?.statusCode === 410) {
          await supabase.from('push_subscriptions').delete().eq('id', sub.id);
          throw httpError(410, 'Cet abonnement a expiré. Réactivez les notifications sur cet appareil.');
        }
        throw error;
      }
      return json(res, 200, { ok: true });
    }
    throw httpError(400, 'Action inconnue.');
  } catch (error) {
    return handleError(res, error, 'Notifications momentanément indisponibles.');
  }
}
