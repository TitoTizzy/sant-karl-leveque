// POST /api/auth/logout — ferme la session : jetons Supabase révoqués, cookies effacés.
import { getServiceClient } from '../_lib/supabase.js';
import { json, methodGuard } from '../_lib/http.js';
import { clearPinCookie } from '../_lib/admin-pin.js';
import { clearRefreshCookie } from '../_lib/session.js';

export default async function handler(req, res) {
  if (!methodGuard(req, res, 'POST')) return;
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    try { await getServiceClient().auth.admin.signOut(token, 'local'); } catch { /* déjà expirée */ }
  }
  res.setHeader('Set-Cookie', [clearPinCookie(req), clearRefreshCookie(req)]);
  return json(res, 200, { ok: true });
}
