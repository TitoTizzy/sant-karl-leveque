// POST /api/auth/password — changer son mot de passe.
//   Après un mot de passe temporaire (must_change_password), seul le nouveau est demandé.
//   Sinon, l'actuel est vérifié d'abord.
import { enforceDurableRateLimit } from '../_lib/rate-limit.js';
import { getAnonClient, getServiceClient, requireStaff } from '../_lib/supabase.js';
import { json, methodGuard, getBody, handleError } from '../_lib/http.js';
import { logActivity } from '../_lib/activity.js';
import { hasValidPinCookie } from '../_lib/admin-pin.js';

export function passwordProblem(password, email = '') {
  if (password.length < 12) return 'Le mot de passe doit contenir au moins 12 caractères.';
  if (password.length > 128) return 'Le mot de passe est trop long (128 caractères maximum).';
  if (!/[a-zA-ZÀ-ÿ]/.test(password) || !/\d/.test(password)) return 'Le mot de passe doit contenir des lettres et au moins un chiffre.';
  const local = String(email).split('@')[0].toLowerCase();
  if (local.length >= 4 && password.toLowerCase().includes(local)) return 'Le mot de passe ne doit pas contenir votre courriel.';
  if (/^(.)\1+$/.test(password) || /password|motdepasse|123456|azerty|qwerty|santkarl/i.test(password)) return 'Ce mot de passe est trop facile à deviner.';
  return null;
}

export default async function handler(req, res) {
  if (!methodGuard(req, res, 'POST')) return;
  if (!await enforceDurableRateLimit(req, res, { key: 'admin-password', limit: 6 })) return;

  try {
    const { user, profile } = await requireStaff(req, { requirePin: false, allowPasswordChange: true });
    const body = getBody(req);
    const next = String(body.new_password || '');
    const temporary = Boolean(profile.must_change_password);

    // Hors mot de passe temporaire : PIN valide et mot de passe actuel exigés.
    if (!temporary) {
      if (!hasValidPinCookie(req, user.id)) return json(res, 401, { error: 'Code PIN requis ou expiré.', code: 'pin_required' });
      const current = String(body.current_password || '');
      if (!current) return json(res, 422, { error: 'Saisissez votre mot de passe actuel.' });
      const { data: check, error: checkError } = await getAnonClient().auth.signInWithPassword({ email: profile.email, password: current });
      if (checkError) return json(res, 401, { error: 'Mot de passe actuel incorrect.' });
      // Cette vérification ouvre une session de plus : on la referme aussitôt.
      if (check?.session?.access_token) await getServiceClient().auth.admin.signOut(check.session.access_token, 'local').catch(() => {});
      if (current === next) return json(res, 422, { error: 'Le nouveau mot de passe doit être différent de l’actuel.' });
    }

    const problem = passwordProblem(next, profile.email);
    if (problem) return json(res, 422, { error: problem });
    if (String(body.confirm || '') !== next) return json(res, 422, { error: 'Les deux mots de passe ne correspondent pas.' });

    const supabase = getServiceClient();
    const { error } = await supabase.auth.admin.updateUserById(user.id, { password: next });
    if (error) throw error;
    await supabase.from('profiles').update({ must_change_password: false }).eq('id', user.id);
    await logActivity(supabase, {
      categorie: 'securite', niveau: 'attention',
      message: temporary ? 'a remplacé son mot de passe temporaire.' : 'a modifié son mot de passe.',
      acteur: profile.full_name || profile.email, acteurId: user.id,
    });
    return json(res, 200, { ok: true, message: 'Mot de passe enregistré.' });
  } catch (error) {
    return handleError(res, error, 'Changement de mot de passe impossible.');
  }
}
