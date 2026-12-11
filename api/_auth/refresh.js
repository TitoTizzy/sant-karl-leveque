// POST /api/auth/refresh — renouvelle le jeton d'accès à partir du cookie HttpOnly.
// Appelé au chargement du back office et avant l'expiration du jeton (1 h).
import { enforceDurableRateLimit } from '../_lib/rate-limit.js';
import { getAnonClient } from '../_lib/supabase.js';
import { json, methodGuard, handleError } from '../_lib/http.js';
import {
  clearRefreshCookie, readRefreshToken, refreshCookie, sessionPayload,
} from '../_lib/session.js';

export default async function handler(req, res) {
  if (!methodGuard(req, res, 'POST')) return;
  if (!await enforceDurableRateLimit(req, res, { key: 'admin-refresh', limit: 60 })) return;

  try {
    const token = readRefreshToken(req);
    if (!token) return json(res, 401, { error: 'Aucune session.', code: 'signed_out' });

    const { data, error } = await getAnonClient().auth.refreshSession({ refresh_token: token });
    if (error || !data?.session) {
      res.setHeader('Set-Cookie', clearRefreshCookie(req));
      return json(res, 401, { error: 'Session expirée. Reconnectez-vous.', code: 'signed_out' });
    }

    res.setHeader('Set-Cookie', refreshCookie(req, data.session.refresh_token));
    return json(res, 200, { ok: true, session: sessionPayload(data.session) });
  } catch (error) {
    return handleError(res, error, 'Renouvellement de la session impossible.');
  }
}
