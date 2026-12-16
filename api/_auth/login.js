// POST /api/auth/login — courriel (ou identifiant) + mot de passe.
// La session n'est remise qu'aux comptes actifs du back office.
import { enforceDurableRateLimit } from '../_lib/rate-limit.js';
import { getAnonClient, getServiceClient } from '../_lib/supabase.js';
import { json, methodGuard, getBody, handleError, clean } from '../_lib/http.js';
import { logActivity } from '../_lib/activity.js';
import { refreshCookie, sessionPayload } from '../_lib/session.js';

const REFUSED = 'Courriel ou mot de passe incorrect.';

export default async function handler(req, res) {
  if (!methodGuard(req, res, 'POST')) return;
  if (!await enforceDurableRateLimit(req, res, {
    key: 'admin-login', limit: 8, message: 'Trop de tentatives. Réessayez dans 10 minutes.',
  })) return;

  try {
    const body = getBody(req);
    const identifier = clean(body.identifier).toLowerCase();
    const password = String(body.password || '');
    if (!identifier || !password || identifier.length > 160 || password.length > 200) {
      return json(res, 422, { error: 'Courriel et mot de passe requis.' });
    }

    const service = getServiceClient();
    let email = identifier;
    if (!identifier.includes('@')) {
      const { data } = await service.from('profiles').select('email')
        .ilike('username', identifier.replace(/[%_\\]/g, '\\$&')).limit(1).maybeSingle();
      email = data?.email || 'compte-introuvable@invalid.local';
    }

    const { data, error } = await getAnonClient().auth.signInWithPassword({ email, password });
    const shown = identifier.includes('@') ? identifier.replace(/^(.).*(@.*)$/, '$1•••$2') : identifier.slice(0, 40);
    if (error || !data?.session) {
      await logActivity(service, {
        categorie: 'securite', niveau: 'attention',
        message: `Connexion refusée au back office pour « ${shown} » (courriel ou mot de passe incorrect).`,
        notify: { topic: 'securite', throttle: 'securite_refus', title: 'Connexion refusée', link: 'accueil' },
      });
      return json(res, 401, { error: REFUSED });
    }

    const { data: profile } = await service.from('profiles')
      .select('role, is_active, full_name').eq('id', data.user.id).maybeSingle();
    if (!profile || !['superadmin', 'staff'].includes(profile.role) || !profile.is_active) {
      await service.auth.admin.signOut(data.session.access_token).catch(() => {});
      await logActivity(service, {
        categorie: 'securite', niveau: 'attention',
        message: `Connexion refusée pour « ${shown} » : compte suspendu ou sans accès au back office.`,
        acteurId: data.user.id,
        notify: { topic: 'securite', throttle: 'securite_refus', title: 'Connexion refusée', link: 'accueil' },
      });
      return json(res, 403, { error: 'Ce compte est suspendu ou n’a pas accès au back office.' });
    }

    await service.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', data.user.id);
    await logActivity(service, {
      categorie: 'securite', message: 'Connexion au back office.',
      acteur: profile.full_name || data.user.email, acteurId: data.user.id,
    });

    res.setHeader('Set-Cookie', refreshCookie(req, data.session.refresh_token));
    return json(res, 200, { ok: true, session: sessionPayload(data.session) });
  } catch (error) {
    return handleError(res, error, 'Connexion momentanément indisponible.');
  }
}
