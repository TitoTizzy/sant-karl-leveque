// GET /api/health — vérifie que l'API tourne et que Supabase répond.
// Ne renvoie que des indicateurs oui / non : jamais de valeur de configuration.
import { getServiceClient } from './_lib/supabase.js';
import { json, methodGuard } from './_lib/http.js';

export default async function handler(req, res) {
  if (!methodGuard(req, res, 'GET')) return;
  res.setHeader('Cache-Control', 'no-store');

  const config = {
    supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_ANON_KEY),
    pinSecret: String(process.env.ADMIN_PIN_COOKIE_SECRET || '').length >= 32,
  };

  let database = false;
  if (config.supabase) {
    try {
      const { error } = await getServiceClient().from('site_settings').select('setting_key', { head: true, count: 'exact' });
      database = !error;
    } catch {
      database = false;
    }
  }

  const ok = config.supabase && config.pinSecret && database;
  return json(res, ok ? 200 : 503, { ok, api: true, config, database });
}
