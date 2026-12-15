// Paramètres du site (table site_settings) : lecture et validation partagées.
import { plainText } from './sanitize.js';

export const LOCALES = ['fr', 'ht', 'en'];
export const MAINTENANCE_MESSAGE_MAX = 280;
export const PAYMENT_METHODS = {
  stripe: 'Carte bancaire (Stripe)',
  moncash: 'MonCash',
  natcash: 'NatCash',
};

/** Mode maintenance tel que stocké, toujours sous une forme complète. */
export function normalizeMaintenance(value) {
  const message = value && typeof value.message === 'object' ? value.message : {};
  return {
    enabled: value?.enabled === true,
    message: Object.fromEntries(LOCALES.map((l) => [l, typeof message[l] === 'string' ? message[l] : ''])),
  };
}

/** Valide la saisie du back office ; lève une erreur 422 lisible. */
export function parseMaintenanceInput(input, httpError) {
  if (typeof input?.enabled !== 'boolean') throw httpError(422, 'Indiquez si le mode maintenance est actif.');
  const raw = input.message && typeof input.message === 'object' ? input.message : {};
  const message = {};
  for (const locale of LOCALES) {
    const text = plainText(raw[locale] || '', MAINTENANCE_MESSAGE_MAX + 50);
    if (text.length > MAINTENANCE_MESSAGE_MAX) throw httpError(422, `Le message (${locale.toUpperCase()}) dépasse ${MAINTENANCE_MESSAGE_MAX} caractères.`);
    message[locale] = text;
  }
  if (input.enabled && !message.fr) throw httpError(422, 'Écrivez au moins le message en français avant d’activer le mode maintenance.');
  return { enabled: input.enabled, message };
}

export function normalizePayments(value) {
  return Object.fromEntries(Object.keys(PAYMENT_METHODS).map((k) => [k, value?.[k] === 'actif' ? 'actif' : 'bientot']));
}

export async function readSettings(supabase, keys) {
  const { data, error } = await supabase.from('site_settings').select('setting_key, value, updated_at, updated_by').in('setting_key', keys);
  if (error) throw error;
  return Object.fromEntries((data || []).map((row) => [row.setting_key, row]));
}
