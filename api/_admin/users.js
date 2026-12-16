// /api/admin/users — comptes du back office et écran des accès (modèle ComptaGuide).
//   GET                        liste des comptes + définitions des permissions
//   GET  ?id=…                 fiche d'une personne + 25 derniers changements d'accès
//   POST { action:'create' }   nouveau compte (mot de passe temporaire affiché une seule fois)
//   POST { action:'access' }   permissions + compte actif, motif obligatoire, contrôle de version
//   POST { action:'reset_pin' }        la personne choisira un nouveau PIN
//   POST { action:'reset_password' }   nouveau mot de passe temporaire
// Règles : personne ne modifie ses propres accès ; seul le super admin touche un super admin ;
// un compte non super admin ne peut accorder que des permissions qu'il possède lui-même.
import { randomInt } from 'node:crypto';
import { getServiceClient, requirePermission, httpError } from '../_lib/supabase.js';
import { PERMISSIONS, PERMISSION_DEFINITIONS, effectivePermissions } from '../_lib/permissions.js';
import { json, getBody, handleError, clean, isEmail } from '../_lib/http.js';
import { logActivity } from '../_lib/activity.js';
import { enforceDurableRateLimit } from '../_lib/rate-limit.js';

const HISTORY_LIMIT = 25;
const PROFILE_FIELDS = 'id, email, username, full_name, role, permissions, is_active, pin_hash, must_change_password, last_seen_at, created_at, updated_at';

function publicProfile(row) {
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    full_name: row.full_name,
    role: row.role,
    is_active: row.is_active,
    has_pin: Boolean(row.pin_hash),
    must_change_password: row.must_change_password,
    permissions: row.role === 'superadmin' ? PERMISSIONS : effectivePermissions(row),
    last_seen_at: row.last_seen_at,
    created_at: row.created_at,
    version: row.updated_at,
  };
}

function reasonOf(body) {
  const reason = clean(body.reason);
  if (reason.length < 10) throw httpError(422, 'Le motif du changement est obligatoire (10 caractères minimum).');
  if (reason.length > 1000) throw httpError(422, 'Le motif est trop long (1000 caractères maximum).');
  return reason;
}

/** Mot de passe temporaire lisible : 4 groupes séparés par des tirets, sans caractères ambigus. */
function temporaryPassword() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const group = () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join('');
  return `${group()}-${group()}-${group()}-${randomInt(10, 99)}`;
}

async function loadTarget(supabase, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) throw httpError(422, 'Personne introuvable.');
  const { data, error } = await supabase.from('profiles').select(PROFILE_FIELDS).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw httpError(404, 'Personne introuvable.');
  return data;
}

function assertCanManage(identity, target) {
  if (target.id === identity.user.id) throw httpError(403, 'Vous ne pouvez pas modifier vos propres accès. Demandez à un autre administrateur.');
  if (target.role === 'superadmin' && !identity.isSuperAdmin) throw httpError(403, 'Seul un super admin peut modifier un super admin.');
  if (target.role === 'superadmin') throw httpError(403, 'Les accès d’un super admin ne se modifient pas depuis cet écran.');
}

/** Un compte non super admin ne peut ni accorder ni retirer une permission qu'il n'a pas. */
function assertGrantable(identity, before, after) {
  if (identity.isSuperAdmin) return;
  const changed = PERMISSIONS.filter((key) => before.includes(key) !== after.includes(key));
  const outside = changed.filter((key) => !identity.permissions.includes(key));
  if (outside.length) {
    const titles = PERMISSION_DEFINITIONS.filter(([key]) => outside.includes(key)).map(([, title]) => title);
    throw httpError(403, `Vous ne pouvez pas accorder ou retirer une permission que vous n’avez pas : ${titles.join(', ')}.`);
  }
}

function normalizePermissions(list) {
  if (!Array.isArray(list)) throw httpError(422, 'Liste de permissions invalide.');
  const unique = [...new Set(list.map(String))];
  const unknown = unique.filter((key) => !PERMISSIONS.includes(key));
  if (unknown.length) throw httpError(422, 'Permission inconnue.');
  return PERMISSIONS.filter((key) => unique.includes(key)); // ordre canonique
}

async function names(supabase, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};
  const { data } = await supabase.from('profiles').select('id, full_name, email').in('id', unique);
  return Object.fromEntries((data || []).map((p) => [p.id, p.full_name || p.email]));
}

export default async function handler(req, res) {
  try {
    const identity = await requirePermission(req, 'gerer_utilisateurs');
    const supabase = getServiceClient();
    const actorName = identity.profile.full_name || identity.profile.email;

    // ----- Lecture -----
    if (req.method === 'GET') {
      const id = req.query?.id;
      if (!id) {
        const { data, error } = await supabase.from('profiles').select(PROFILE_FIELDS)
          .in('role', ['superadmin', 'staff']).order('created_at', { ascending: true });
        if (error) throw error;
        return json(res, 200, {
          me: identity.user.id,
          is_superadmin: identity.isSuperAdmin,
          my_permissions: identity.isSuperAdmin ? PERMISSIONS : identity.permissions,
          people: (data || []).map(publicProfile),
          definitions: PERMISSION_DEFINITIONS.map(([key, title, description]) => ({ key, title, description })),
        });
      }
      const target = await loadTarget(supabase, id);
      const { data: history, error } = await supabase.from('access_changes')
        .select('id, actor_id, reason, before, after, created_at')
        .eq('target_id', target.id).order('created_at', { ascending: false }).limit(HISTORY_LIMIT);
      if (error) throw error;
      const actors = await names(supabase, (history || []).map((h) => h.actor_id));
      return json(res, 200, {
        person: publicProfile(target),
        history: (history || []).map((h) => ({ ...h, actor: actors[h.actor_id] || 'Compte supprimé' })),
      });
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return json(res, 405, { error: 'Méthode non autorisée.' });
    }

    const body = getBody(req);
    const action = clean(body.action);

    // ----- Création d'un compte -----
    if (action === 'create') {
      if (!await enforceDurableRateLimit(req, res, { key: 'admin-create-user', limit: 10, windowMs: 3600000 })) return;
      const email = clean(body.email).toLowerCase();
      const fullName = clean(body.full_name);
      if (!isEmail(email)) return json(res, 422, { error: 'Courriel invalide.' });
      if (fullName.length < 2 || fullName.length > 160) return json(res, 422, { error: 'Nom complet requis (2 à 160 caractères).' });
      const permissions = normalizePermissions(body.permissions || []);
      assertGrantable(identity, [], permissions);
      const reason = reasonOf(body);

      const { data: existing } = await supabase.from('profiles').select('id').ilike('email', email).maybeSingle();
      if (existing) return json(res, 409, { error: 'Un compte existe déjà avec ce courriel.' });

      const password = temporaryPassword();
      const { data: created, error: createError } = await supabase.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { full_name: fullName },
      });
      if (createError) {
        if (/already|registered|exists/i.test(createError.message || '')) return json(res, 409, { error: 'Un compte existe déjà avec ce courriel.' });
        throw createError;
      }
      const newId = created.user.id;
      const after = { is_active: true, permissions };
      const { error: updateError } = await supabase.from('profiles').update({
        full_name: fullName, role: 'staff', is_active: true, permissions,
        must_change_password: true, activated_at: new Date().toISOString(),
      }).eq('id', newId);
      if (updateError) {
        await supabase.auth.admin.deleteUser(newId).catch(() => {});
        throw updateError;
      }
      await supabase.from('access_changes').insert({
        target_id: newId, actor_id: identity.user.id, reason,
        before: { created: true }, after,
      });
      await logActivity(supabase, {
        categorie: 'equipe', niveau: 'attention',
        message: `a créé le compte de ${fullName} (${email}) avec ${permissions.length} permission(s).`,
        acteur: actorName, acteurId: identity.user.id,
        notify: { topic: 'securite', title: 'Accès au back office', link: 'utilisateurs', excludeUserId: identity.user.id },
      });
      return json(res, 201, { ok: true, id: newId, temporary_password: password });
    }

    // ----- Actions sur une personne existante -----
    const target = await loadTarget(supabase, body.id);
    assertCanManage(identity, target);
    const reason = reasonOf(body);
    const targetName = target.full_name || target.email;

    if (action === 'access') {
      // Contrôle de version : la fiche n'a pas changé depuis son affichage.
      if (!body.version || String(body.version) !== String(target.updated_at)) {
        return json(res, 409, { error: 'Cette fiche a été modifiée entre-temps. Rechargez-la avant d’enregistrer.', code: 'stale' });
      }
      const before = { is_active: target.is_active, permissions: effectivePermissions(target) };
      const after = {
        is_active: typeof body.is_active === 'boolean' ? body.is_active : target.is_active,
        permissions: normalizePermissions(body.permissions),
      };
      assertGrantable(identity, before.permissions, after.permissions);
      const unchanged = before.is_active === after.is_active
        && before.permissions.join() === after.permissions.join();
      if (unchanged) return json(res, 422, { error: 'Aucun changement à enregistrer.' });

      const { data: saved, error } = await supabase.from('profiles')
        .update({ is_active: after.is_active, permissions: after.permissions })
        .eq('id', target.id).eq('updated_at', target.updated_at)
        .select('updated_at').maybeSingle();
      if (error) throw error;
      if (!saved) return json(res, 409, { error: 'Cette fiche a été modifiée entre-temps. Rechargez-la avant d’enregistrer.', code: 'stale' });

      await supabase.from('access_changes').insert({ target_id: target.id, actor_id: identity.user.id, reason, before, after });
      const added = after.permissions.filter((k) => !before.permissions.includes(k)).length;
      const removed = before.permissions.filter((k) => !after.permissions.includes(k)).length;
      const parts = [];
      if (before.is_active !== after.is_active) parts.push(after.is_active ? 'réactivé le compte' : 'suspendu le compte');
      if (added) parts.push(`accordé ${added} permission(s)`);
      if (removed) parts.push(`retiré ${removed} permission(s)`);
      await logActivity(supabase, {
        categorie: 'equipe', niveau: 'attention',
        message: `a modifié les accès de ${targetName} : ${parts.join(', ')}.`,
        acteur: actorName, acteurId: identity.user.id,
        notify: { topic: 'securite', title: 'Accès au back office', link: 'utilisateurs', excludeUserId: identity.user.id },
      });
      return json(res, 200, { ok: true, saved: true });
    }

    if (action === 'reset_pin') {
      const { error } = await supabase.rpc('skl_reset_pin', { target_user_id: target.id });
      if (error) throw error;
      await supabase.from('access_changes').insert({
        target_id: target.id, actor_id: identity.user.id, reason,
        before: { pin: 'défini' }, after: { pin: 'réinitialisé' },
      });
      await logActivity(supabase, {
        categorie: 'securite', niveau: 'attention', message: `a réinitialisé le PIN de ${targetName}.`,
        acteur: actorName, acteurId: identity.user.id,
        notify: { topic: 'securite', title: 'Accès au back office', link: 'utilisateurs', excludeUserId: identity.user.id },
      });
      return json(res, 200, { ok: true });
    }

    if (action === 'reset_password') {
      if (!await enforceDurableRateLimit(req, res, { key: 'admin-reset-password', limit: 10, windowMs: 3600000 })) return;
      const password = temporaryPassword();
      const { error } = await supabase.auth.admin.updateUserById(target.id, { password });
      if (error) throw error;
      await supabase.from('profiles').update({ must_change_password: true }).eq('id', target.id);
      await supabase.from('access_changes').insert({
        target_id: target.id, actor_id: identity.user.id, reason,
        before: { mot_de_passe: 'personnel' }, after: { mot_de_passe: 'temporaire' },
      });
      await logActivity(supabase, {
        categorie: 'securite', niveau: 'attention', message: `a attribué un mot de passe temporaire à ${targetName}.`,
        acteur: actorName, acteurId: identity.user.id,
        notify: { topic: 'securite', title: 'Accès au back office', link: 'utilisateurs', excludeUserId: identity.user.id },
      });
      return json(res, 200, { ok: true, temporary_password: password });
    }

    return json(res, 400, { error: 'Action inconnue.' });
  } catch (error) {
    return handleError(res, error, 'Gestion des comptes impossible.');
  }
}
