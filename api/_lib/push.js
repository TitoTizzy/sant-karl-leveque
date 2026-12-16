// Notifications push aux administrateurs (Web Push / VAPID), reprises d'En Avant.
// Les clés VAPID sont créées par le serveur au premier usage et gardées dans Supabase
// (table push_config, service_role uniquement) : aucune clé à saisir dans Vercel.
// Rien ici ne bloque l'action principale : toute erreur est seulement signalée en console.
import { createHash } from 'node:crypto';
import webpush from 'web-push';
import { getServiceClient } from './supabase.js';
import { effectivePermissions } from './permissions.js';

/** Catégories de notification : qui peut les recevoir, et leur libellé dans « Mon compte ». */
export const PUSH_TOPICS = {
  securite: { label: 'Sécurité', hint: 'Connexions refusées, comptes créés ou suspendus, permissions modifiées.', permission: 'gerer_utilisateurs' },
  incidents: { label: 'Incidents techniques', hint: 'Une erreur grave du serveur.', permission: 'gerer_parametres' },
  contenus: { label: 'Contenus', hint: 'Une actualité, une publication ou un événement publié ou supprimé par quelqu’un d’autre.', permission: null },
  maintenance: { label: 'Mode maintenance', hint: 'Le bandeau de maintenance activé ou retiré.', permission: 'gerer_parametres' },
};

// Pour les catégories sujettes aux rafales (tentatives de connexion, incidents), une seule
// notification par période : le journal d'activité garde le détail.
const THROTTLE_SECONDS = { securite_refus: 600, incidents: 900 };

let cachedKeys = null;

/** Clés VAPID (création au premier appel, partagées par toutes les instances). */
export async function vapidKeys(supabase = getServiceClient()) {
  if (cachedKeys) return cachedKeys;
  const { data, error } = await supabase.from('push_config').select('public_key, private_key').eq('id', 1).maybeSingle();
  if (error) throw error;
  if (data) {
    cachedKeys = { publicKey: data.public_key, privateKey: data.private_key };
    return cachedKeys;
  }
  const keys = webpush.generateVAPIDKeys();
  const { error: insertError } = await supabase.from('push_config').insert({ id: 1, public_key: keys.publicKey, private_key: keys.privateKey });
  if (insertError && insertError.code !== '23505') throw insertError;
  return vapidKeys(supabase); // relire : une autre instance a pu créer les clés en même temps
}

/** Personnes actives autorisées à recevoir cette notification. */
export function allowedRecipients(profiles, notif) {
  return (profiles || []).filter((p) => {
    if (!p.is_active || p.id === notif.excludeUserId) return false;
    if (p.role === 'superadmin') return true;
    const needed = notif.permission || PUSH_TOPICS[notif.topic]?.permission;
    return !needed || effectivePermissions(p).includes(needed);
  }).map((p) => p.id);
}

/** Contenu affiché par le service worker : un titre et une phrase, aucune donnée sensible. */
export function pushPayload(notif, siteUrl = process.env.SITE_URL || '') {
  const base = String(siteUrl).replace(/\/+$/, '');
  return JSON.stringify({
    title: String(notif.title || 'Sant Karl Lévêque').slice(0, 80),
    body: String(notif.body || '').replace(/\s+/g, ' ').trim().slice(0, 180),
    url: `${base}/admin/${notif.link ? `#${notif.link}` : ''}`,
    tag: notif.tag || notif.topic,
  });
}

async function throttled(supabase, name) {
  const seconds = THROTTLE_SECONDS[name];
  if (!seconds) return false;
  const key = createHash('sha256').update(`push:${name}`).digest('hex');
  const { data, error } = await supabase.rpc('skl_take_rate_limit', { p_key: key, p_limit: 1, p_window_seconds: seconds });
  if (error) return false; // en cas de doute, on prévient
  return data !== true;
}

/**
 * Envoie une notification aux appareils abonnés autorisés qui ont choisi cette catégorie.
 * @param {{topic:string,title:string,body?:string,link?:string,permission?:string,excludeUserId?:string,throttle?:string}} notif
 * @returns {Promise<number>} nombre d'appareils atteints (0 en cas d'erreur)
 */
export async function sendPush(notif, { supabase = getServiceClient(), send = webpush.sendNotification.bind(webpush), userIds } = {}) {
  try {
    if (!PUSH_TOPICS[notif.topic]) return 0;
    if (notif.throttle && await throttled(supabase, notif.throttle)) return 0;
    let ids = userIds;
    if (!ids) {
      const { data: profiles, error } = await supabase.from('profiles').select('id, role, permissions, is_active');
      if (error) throw error;
      ids = allowedRecipients(profiles, notif);
    }
    if (!ids.length) return 0;
    const { data: subs, error } = await supabase.from('push_subscriptions')
      .select('id, endpoint, p256dh, auth, categories').in('profile_id', ids);
    if (error) throw error;
    const targets = (subs || []).filter((s) => !Array.isArray(s.categories) || s.categories.includes(notif.topic));
    if (!targets.length) return 0;

    const keys = await vapidKeys(supabase);
    const options = {
      vapidDetails: { subject: 'mailto:santkarlleveque86@gmail.com', publicKey: keys.publicKey, privateKey: keys.privateKey },
      TTL: 24 * 3600, timeout: 5000, urgency: notif.topic === 'securite' || notif.topic === 'incidents' ? 'high' : 'normal',
    };
    const payload = pushPayload(notif);
    const expired = [];
    const reached = [];
    await Promise.all(targets.map(async (s) => {
      try {
        await send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, options);
        reached.push(s.id);
      } catch (e) {
        if (e?.statusCode === 404 || e?.statusCode === 410) expired.push(s.id);
        else console.error('[push] envoi échoué :', e?.statusCode || e?.message);
      }
    }));
    if (expired.length) await supabase.from('push_subscriptions').delete().in('id', expired);
    if (reached.length) await supabase.from('push_subscriptions').update({ last_sent_at: new Date().toISOString() }).in('id', reached);
    return reached.length;
  } catch (error) {
    console.error('[push] échec :', error?.message || error);
    return 0;
  }
}

/** Catégories qu'une personne a le droit de recevoir. */
export function allowedTopics(identity) {
  const has = (perm) => identity.isSuperAdmin || identity.permissions.includes(perm);
  return Object.entries(PUSH_TOPICS).filter(([key, t]) => (key === 'contenus'
    ? ['gerer_actualites', 'gerer_publications', 'gerer_evenements'].some(has)
    : has(t.permission))).map(([key]) => key);
}

/** Notification d'essai vers un seul appareil de la personne connectée. */
export async function sendTest(supabase, subscription, { send = webpush.sendNotification.bind(webpush) } = {}) {
  const keys = await vapidKeys(supabase);
  await send({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
    pushPayload({ topic: 'test', tag: 'test', title: 'Notifications activées', body: 'Cet appareil recevra les alertes du back office Sant Karl Lévêque.', link: 'compte' }),
    { vapidDetails: { subject: 'mailto:santkarlleveque86@gmail.com', publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 600, timeout: 5000 });
}

/** Envoi borné dans le temps : une notification lente ne retarde jamais la réponse de plus de 4 s. */
export function notifyStaff(notif, options) {
  return Promise.race([sendPush(notif, options), new Promise((resolve) => setTimeout(() => resolve(0), 4000))]);
}
