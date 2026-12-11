// GET /api/auth/me — qui est connecté, ses permissions et l'étape suivante :
// mot de passe à choisir, PIN à créer, PIN à saisir, ou accès ouvert.
import { getServiceClient, requireStaff } from '../_lib/supabase.js';
import { hasValidPinCookie } from '../_lib/admin-pin.js';
import { PERMISSION_DEFINITIONS } from '../_lib/permissions.js';
import { json, methodGuard, handleError } from '../_lib/http.js';

export default async function handler(req, res) {
  if (!methodGuard(req, res, 'GET')) return;
  try {
    const identity = await requireStaff(req, { requirePin: false, allowPasswordChange: true });
    const { profile } = identity;

    let step = 'ready';
    if (profile.must_change_password) step = 'password';
    else if (!profile.has_pin) step = 'create_pin';
    else if (!hasValidPinCookie(req, profile.id)) step = 'pin';

    await getServiceClient().from('profiles')
      .update({ last_seen_at: new Date().toISOString() }).eq('id', profile.id);

    return json(res, 200, {
      step,
      user: {
        id: profile.id,
        email: profile.email,
        username: profile.username,
        full_name: profile.full_name,
        role: profile.role,
        is_superadmin: identity.isSuperAdmin,
      },
      permissions: identity.isSuperAdmin ? PERMISSION_DEFINITIONS.map(([key]) => key) : identity.permissions,
      definitions: PERMISSION_DEFINITIONS.map(([key, title, description]) => ({ key, title, description })),
    });
  } catch (error) {
    return handleError(res, error, 'Lecture du compte impossible.');
  }
}
