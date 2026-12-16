// /api/admin/settings — Paramètres du site (permission « Paramètres et maintenance »).
//   GET                                                    → mode maintenance et moyens de paiement
//   POST { action:'maintenance', enabled, message:{fr,ht,en}, version } → active ou retire le bandeau
// Les moyens de paiement restent « Bientôt disponible » : ils s'activeront ici en phase 6,
// une fois les comptes et les clés en place.
import { getServiceClient, requirePermission, httpError } from '../_lib/supabase.js';
import { json, getBody, handleError } from '../_lib/http.js';
import { logStaffAction } from '../_lib/activity.js';
import {
  normalizeMaintenance, parseMaintenanceInput, normalizePayments, readSettings, PAYMENT_METHODS, MAINTENANCE_MESSAGE_MAX,
} from '../_lib/site-settings.js';

async function updaterName(supabase, id) {
  if (!id) return null;
  const { data } = await supabase.from('profiles').select('full_name, email').eq('id', id).maybeSingle();
  return data?.full_name || data?.email || null;
}

async function snapshot(supabase) {
  const rows = await readSettings(supabase, ['maintenance', 'payments']);
  const maintenance = rows.maintenance;
  return {
    maintenance: {
      ...normalizeMaintenance(maintenance?.value),
      version: maintenance?.updated_at || null,
      updated_at: maintenance?.updated_at || null,
      updated_by: await updaterName(supabase, maintenance?.updated_by),
      max_length: MAINTENANCE_MESSAGE_MAX,
    },
    payments: Object.entries(normalizePayments(rows.payments?.value)).map(([key, status]) => ({ key, label: PAYMENT_METHODS[key], status })),
  };
}

export default async function handler(req, res) {
  try {
    const identity = await requirePermission(req, 'gerer_parametres');
    const supabase = getServiceClient();

    if (req.method === 'GET') return json(res, 200, await snapshot(supabase));
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return json(res, 405, { error: 'Méthode non autorisée.' }); }

    const body = getBody(req);
    if (body.action !== 'maintenance') throw httpError(400, 'Action inconnue.');
    const next = parseMaintenanceInput(body, httpError);

    const current = (await readSettings(supabase, ['maintenance'])).maintenance;
    if (current && body.version && current.updated_at !== body.version) {
      throw httpError(409, 'Ces paramètres viennent d’être modifiés par quelqu’un d’autre. Rechargez la page avant d’enregistrer.');
    }
    const before = normalizeMaintenance(current?.value);
    const { error } = await supabase.from('site_settings').upsert({
      setting_key: 'maintenance', value: next, is_public: true, updated_by: identity.user.id, updated_at: new Date().toISOString(),
    }, { onConflict: 'setting_key' });
    if (error) throw error;

    const message = before.enabled === next.enabled
      ? 'Message du mode maintenance modifié.'
      : (next.enabled ? 'Mode maintenance activé : le bandeau est affiché sur le site public.' : 'Mode maintenance retiré du site public.');
    await logStaffAction(supabase, identity.user, {
      categorie: 'systeme', niveau: next.enabled ? 'attention' : 'info', message,
      notify: before.enabled === next.enabled ? null : {
        topic: 'maintenance', title: next.enabled ? 'Mode maintenance activé' : 'Mode maintenance retiré',
        body: next.enabled ? 'Le bandeau de maintenance est affiché sur le site public.' : 'Le site public n’affiche plus de bandeau.',
        link: 'parametres', excludeUserId: identity.user.id,
      },
    });
    return json(res, 200, { ok: true, ...(await snapshot(supabase)) });
  } catch (error) {
    return handleError(res, error, 'Paramètres momentanément indisponibles.');
  }
}
