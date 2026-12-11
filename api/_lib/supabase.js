// Clients Supabase côté serveur et contrôle d'accès du back office.
// La clé service_role contourne la Row Level Security : elle ne quitte JAMAIS le serveur.
import { createClient } from '@supabase/supabase-js';
import { effectivePermissions } from './permissions.js';
import { hasValidPinCookie } from './admin-pin.js';

let cached = null;

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export function getServiceClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY manquantes dans les variables d’environnement.');
  }
  if (!cached) {
    cached = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return cached;
}

export function getAnonClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_ANON_KEY manquantes.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Identité de la personne connectée au back office.
 * - session Supabase valide (en-tête Authorization: Bearer …) ;
 * - compte actif et rôle du back office ;
 * - mot de passe temporaire déjà remplacé (sauf allowPasswordChange: true) ;
 * - PIN saisi depuis moins de 15 minutes (sauf requirePin: false, pour l'écran du PIN lui-même).
 * Retourne { user, profile, role, permissions, isSuperAdmin }.
 */
export async function requireStaff(req, { requirePin = true, allowPasswordChange = false } = {}) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw httpError(401, 'Authentification requise.');

  const supabase = getServiceClient();
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData?.user) throw httpError(401, 'Session invalide ou expirée.');

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, email, username, full_name, role, permissions, is_active, pin_hash, must_change_password, updated_at')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (profileError || !profile || !['superadmin', 'staff'].includes(profile.role)) {
    throw httpError(403, 'Ce compte n’a pas accès au back office.');
  }
  if (!profile.is_active) throw httpError(403, 'Ce compte est suspendu.');
  if (profile.must_change_password && !allowPasswordChange) {
    throw Object.assign(httpError(403, 'Choisissez d’abord votre mot de passe personnel.'), { code: 'password_change_required' });
  }
  if (requirePin && !hasValidPinCookie(req, profile.id)) {
    throw Object.assign(httpError(401, 'Code PIN requis ou expiré.'), { code: 'pin_required' });
  }

  const { pin_hash: pinHash, ...safeProfile } = profile;
  return {
    user: userData.user,
    profile: { ...safeProfile, has_pin: Boolean(pinHash) },
    role: profile.role,
    permissions: effectivePermissions(profile),
    isSuperAdmin: profile.role === 'superadmin',
  };
}

/** Comme requireStaff, puis exige une permission (le super admin les a toutes). */
export async function requirePermission(req, permission, options) {
  const identity = await requireStaff(req, options);
  if (!identity.isSuperAdmin && !identity.permissions.includes(permission)) {
    throw httpError(403, 'Droits insuffisants pour cette opération.');
  }
  return identity;
}
