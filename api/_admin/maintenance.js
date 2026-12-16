// /api/admin/maintenance — Bilan de santé et réparations sûres (permission « Paramètres et maintenance »).
//   GET                                  → chaque service avec son état et une explication en clair
//   POST { action:'debloquer_compteurs' } → remet à zéro les compteurs anti-abus
//     (utile quand une personne est bloquée par « trop de tentatives »)
// Chaque réparation est inscrite au journal d'activité. Aucun secret n'est jamais renvoyé.
import { getServiceClient, requirePermission, httpError } from '../_lib/supabase.js';
import { json, getBody, handleError, plainCause } from '../_lib/http.js';
import { logStaffAction } from '../_lib/activity.js';
import { normalizeMaintenance } from '../_lib/site-settings.js';

const DAY = 864e5;
const withTimeout = (promise, ms = 6000) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
]);

/** Un contrôle : { cle, titre, etat: ok|attention|erreur|info, explication } */
async function check(cle, titre, fn) {
  try {
    return { cle, titre, ...(await fn()) };
  } catch (error) {
    return { cle, titre, etat: 'erreur', explication: `Le contrôle a échoué : ${plainCause(error)}.` };
  }
}

export async function healthReport(supabase, env = process.env, now = Date.now()) {
  const checks = await Promise.all([
    check('base', 'Base de données', async () => {
      const { count, error } = await withTimeout(supabase.from('profiles').select('id', { count: 'exact', head: true }));
      if (error) throw error;
      return { etat: 'ok', explication: `La base répond normalement (${count} compte${count > 1 ? 's' : ''} du back office).` };
    }),

    check('migrations', 'Mises à jour de la base', async () => {
      const manquantes = [];
      const probe = async (table, column, label) => {
        const { error } = await withTimeout(supabase.from(table).select(column).limit(1));
        if (error) manquantes.push(label);
      };
      await Promise.all([
        probe('profiles', 'must_change_password', 'accès du back office (phase 2)'),
        probe('content_items', 'category', 'contenus (phase 3)'),
        probe('site_settings', 'setting_key', 'paramètres du site'),
        probe('push_subscriptions', 'endpoint', 'notifications (phase 7b)'),
      ]);
      return manquantes.length
        ? { etat: 'erreur', explication: `Il manque des mises à jour de la base : ${manquantes.join(', ')}. Les fonctions concernées ne marchent pas : la migration correspondante doit être appliquée.` }
        : { etat: 'ok', explication: 'Toutes les mises à jour attendues sont en place.' };
    }),

    check('stockage', 'Stockage des fichiers', async () => {
      const { data, error } = await withTimeout(supabase.storage.getBucket('public-media'));
      if (error || !data) return { etat: 'erreur', explication: 'L’espace « public-media » est introuvable : les photos et PDF ne peuvent plus être envoyés.' };
      return data.public
        ? { etat: 'ok', explication: 'L’espace des photos et PDF est en place et lisible par le site public.' }
        : { etat: 'attention', explication: 'L’espace des photos et PDF n’est pas public : les visiteurs ne verront pas les fichiers.' };
    }),

    check('securite', 'Clés de sécurité', async () => {
      const manquantes = [];
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.SUPABASE_ANON_KEY) manquantes.push('connexion à Supabase');
      if (String(env.ADMIN_PIN_COOKIE_SECRET || '').length < 32) manquantes.push('secret du code PIN');
      if (!env.SITE_URL) manquantes.push('adresse du site (SITE_URL)');
      return manquantes.length
        ? { etat: 'erreur', explication: `Réglage manquant dans Vercel : ${manquantes.join(', ')}.` }
        : { etat: 'ok', explication: `Les clés de sécurité sont en place. Adresse du site : ${env.SITE_URL}.` };
    }),

    check('traduction', 'Traduction automatique (Google)', async () => (env.GOOGLE_TRANSLATE_API_KEY
      ? { etat: 'ok', explication: 'La clé Google Translation est en place : le bouton « Traduire » remplit le kreyòl et l’anglais.' }
      : { etat: 'attention', explication: 'Aucune clé Google Translation : le bouton « Traduire » est inactif. Le kreyòl et l’anglais se saisissent à la main en attendant.' })),

    check('statistiques', 'Statistiques (Google Analytics)', async () => (env.GA_PROPERTY_ID && env.GA_CREDENTIALS
      ? { etat: 'ok', explication: 'Google Analytics est branché.' }
      : { etat: 'info', explication: 'Pas encore branché. Prévu avec la propriété Google Analytics de SKL.' })),

    check('emails', 'Envoi d’emails (newsletter)', async () => (env.RESEND_API_KEY
      ? { etat: 'ok', explication: 'La clé d’envoi Resend est en place.' }
      : { etat: 'info', explication: 'Pas encore branché. Prévu avec la newsletter, après l’achat du domaine santkarlleveque.com.' })),

    check('incidents', 'Incidents des 7 derniers jours', async () => {
      const since = new Date(now - 7 * DAY).toISOString();
      const { data, count, error } = await withTimeout(supabase.from('activity_logs')
        .select('message, created_at', { count: 'exact' }).eq('niveau', 'erreur').gte('created_at', since)
        .order('created_at', { ascending: false }).limit(1));
      if (error) throw error;
      if (!count) return { etat: 'ok', explication: 'Aucun incident enregistré cette semaine.' };
      return { etat: 'attention', explication: `${count} incident${count > 1 ? 's' : ''} cette semaine. Le plus récent : ${data[0].message}` };
    }),

    check('compteurs', 'Compteurs anti-abus', async () => {
      const { count, error } = await withTimeout(supabase.from('api_rate_limits')
        .select('key', { count: 'exact', head: true }).gt('reset_at', new Date(now).toISOString()));
      if (error) throw error;
      return count
        ? { etat: 'info', explication: `${count} compteur${count > 1 ? 's' : ''} en cours. Si quelqu’un est bloqué par « trop de tentatives », utilisez « Débloquer les compteurs ».`, reparation: 'debloquer_compteurs' }
        : { etat: 'ok', explication: 'Aucun compteur en cours : personne n’est bloqué.' };
    }),

    check('maintenance', 'Mode maintenance', async () => {
      const { data, error } = await withTimeout(supabase.from('site_settings').select('value').eq('setting_key', 'maintenance').maybeSingle());
      if (error) throw error;
      return normalizeMaintenance(data?.value).enabled
        ? { etat: 'attention', explication: 'Le bandeau « site en maintenance » est affiché sur le site public.' }
        : { etat: 'ok', explication: 'Le site public fonctionne normalement, sans bandeau.' };
    }),
  ]);
  const order = { erreur: 0, attention: 1, info: 2, ok: 3 };
  const pire = checks.reduce((worst, c) => (order[c.etat] < order[worst] ? c.etat : worst), 'ok');
  return { etat: pire, genere_le: new Date(now).toISOString(), controles: checks };
}

export default async function handler(req, res) {
  try {
    const identity = await requirePermission(req, 'gerer_parametres');
    const supabase = getServiceClient();
    if (req.method === 'GET') return json(res, 200, await healthReport(supabase));
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return json(res, 405, { error: 'Méthode non autorisée.' }); }

    const { action } = getBody(req);
    if (action !== 'debloquer_compteurs') throw httpError(400, 'Réparation inconnue.');
    const { count, error } = await supabase.from('api_rate_limits').delete({ count: 'exact' }).neq('key', '');
    if (error) throw error;
    await logStaffAction(supabase, identity.user, {
      categorie: 'securite', message: `Compteurs anti-abus remis à zéro (${count || 0} compteur${(count || 0) > 1 ? 's' : ''}).`,
    });
    return json(res, 200, { ok: true, message: count ? `${count} compteur${count > 1 ? 's' : ''} remis à zéro.` : 'Aucun compteur à remettre à zéro.' });
  } catch (error) {
    return handleError(res, error, 'Bilan de santé momentanément indisponible.');
  }
}
