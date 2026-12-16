// POST /api/auth/pin — tout ce qui concerne le code PIN du back office.
//   { action: 'create', pin, confirm }      premier PIN (compte sans PIN)
//   { action: 'verify', pin }               saisie du PIN → cookie de 15 minutes
//   { action: 'touch' }                     prolonge le cookie s'il est encore valide (activité)
//   { action: 'change', current_pin, new_pin }
import { enforceDurableRateLimit } from '../_lib/rate-limit.js';
import { createPinCookie, hasValidPinCookie } from '../_lib/admin-pin.js';
import { getServiceClient, requireStaff } from '../_lib/supabase.js';
import { json, methodGuard, getBody, handleError, clean } from '../_lib/http.js';
import { logActivity } from '../_lib/activity.js';

const PIN_FORMAT = /^\d{4,8}$/;
const FORMAT_ERROR = 'Le PIN doit contenir entre 4 et 8 chiffres.';
const WEAK = new Set(['0000', '1111', '1234', '4321', '00000000', '12345678', '123456', '000000', '111111', '1986']);

export default async function handler(req, res) {
  if (!methodGuard(req, res, 'POST')) return;
  const body = getBody(req);
  const action = clean(body.action);

  try {
    if (action === 'touch') {
      const { user } = await requireStaff(req);
      res.setHeader('Set-Cookie', createPinCookie(req, user.id));
      return json(res, 200, { ok: true });
    }

    if (!await enforceDurableRateLimit(req, res, {
      key: `admin-pin-${action}`, limit: 6, message: 'Trop de tentatives de PIN. Réessayez dans 10 minutes.',
    })) return;

    const identity = await requireStaff(req, { requirePin: false });
    const { user, profile } = identity;
    const supabase = getServiceClient();
    const actor = profile.full_name || profile.email;

    if (action === 'create') {
      const pin = clean(body.pin);
      if (!PIN_FORMAT.test(pin)) return json(res, 422, { error: FORMAT_ERROR });
      if (pin !== clean(body.confirm)) return json(res, 422, { error: 'Les deux PIN ne correspondent pas.' });
      if (WEAK.has(pin) || /^(\d)\1+$/.test(pin)) return json(res, 422, { error: 'Ce PIN est trop facile à deviner. Choisissez-en un autre.' });
      const { data: created, error } = await supabase.rpc('skl_set_first_pin', { target_user_id: user.id, new_pin: pin });
      if (error) throw error;
      if (!created) return json(res, 409, { error: 'Ce compte a déjà un PIN. Saisissez-le.' });
      await logActivity(supabase, { categorie: 'securite', message: 'a créé son code PIN du back office.', acteur: actor, acteurId: user.id });
      res.setHeader('Set-Cookie', createPinCookie(req, user.id));
      return json(res, 200, { ok: true });
    }

    if (action === 'verify') {
      const pin = clean(body.pin);
      if (!PIN_FORMAT.test(pin)) return json(res, 422, { error: FORMAT_ERROR });
      const { data: valid, error } = await supabase.rpc('skl_verify_pin', { target_user_id: user.id, candidate_pin: pin });
      if (error) throw error;
      if (!valid) {
        await logActivity(supabase, { categorie: 'securite', niveau: 'attention', message: 'PIN incorrect saisi au back office.', acteur: actor, acteurId: user.id, notify: { topic: 'securite', throttle: 'securite_refus', title: 'PIN incorrect', body: `${actor || 'Un compte'} : PIN incorrect saisi au back office.`, link: 'accueil' } });
        return json(res, 401, { error: 'PIN incorrect.' });
      }
      res.setHeader('Set-Cookie', createPinCookie(req, user.id));
      return json(res, 200, { ok: true });
    }

    if (action === 'change') {
      if (!hasValidPinCookie(req, user.id)) return json(res, 401, { error: 'Code PIN requis ou expiré.', code: 'pin_required' });
      const currentPin = clean(body.current_pin);
      const newPin = clean(body.new_pin);
      if (!PIN_FORMAT.test(currentPin) || !PIN_FORMAT.test(newPin)) return json(res, 422, { error: FORMAT_ERROR });
      if (currentPin === newPin) return json(res, 422, { error: 'Le nouveau PIN doit être différent de l’ancien.' });
      if (WEAK.has(newPin) || /^(\d)\1+$/.test(newPin)) return json(res, 422, { error: 'Ce PIN est trop facile à deviner. Choisissez-en un autre.' });
      const { data: changed, error } = await supabase.rpc('skl_change_pin', { target_user_id: user.id, current_pin: currentPin, new_pin: newPin });
      if (error) throw error;
      if (!changed) return json(res, 401, { error: 'PIN actuel incorrect.' });
      await logActivity(supabase, { categorie: 'securite', niveau: 'attention', message: 'a modifié son code PIN.', acteur: actor, acteurId: user.id });
      res.setHeader('Set-Cookie', createPinCookie(req, user.id));
      return json(res, 200, { ok: true, message: 'PIN modifié.' });
    }

    return json(res, 400, { error: 'Action inconnue.' });
  } catch (error) {
    return handleError(res, error, 'Opération sur le PIN impossible.');
  }
}
