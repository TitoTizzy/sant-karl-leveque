// Journal d'activité : ce qui se passe sur la plateforme, en français clair.
// N'interrompt jamais l'action principale : une erreur d'écriture est seulement signalée en console.
import { getServiceClient } from './supabase.js';

export const CATEGORIES = {
  contenus: 'Contenus',
  publications: 'Publications',
  newsletter: 'Newsletter',
  dons: 'Dons',
  equipe: 'Équipe du back office',
  securite: 'Sécurité',
  systeme: 'Système',
};

const clip = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** @param {object} entry { categorie, message, niveau?, acteur?, acteurId?, details?, ref?, notify? }
 *  notify : notification push aux administrateurs concernés (voir _lib/push.js). */
export async function logActivity(supabase, entry) {
  try {
    const categorie = Object.hasOwn(CATEGORIES, entry?.categorie) ? entry.categorie : 'systeme';
    const message = clip(entry?.message, 500);
    if (message.length < 3) return;
    const row = {
      categorie,
      niveau: ['info', 'attention', 'erreur'].includes(entry.niveau) ? entry.niveau : 'info',
      message,
      acteur: entry.acteur ? clip(entry.acteur, 120) : null,
      acteur_id: entry.acteurId || null,
      details: entry.details || null,
      ref: entry.ref ? clip(entry.ref, 200) : null,
    };
    const client = supabase || getServiceClient();
    const { error } = await client.from('activity_logs').insert(row);
    if (error && error.code !== '23505') console.error('[journal]', error.message);
  } catch (error) {
    console.error('[journal]', error?.message || error);
  }
  if (entry?.notify) {
    try {
      const { notifyStaff } = await import('./push.js');
      await notifyStaff({ body: entry.notify.body || (entry.acteur ? `${entry.acteur} ${entry.message}` : entry.message), ...entry.notify }, supabase ? { supabase } : undefined);
    } catch (error) {
      console.error('[push]', error?.message || error);
    }
  }
}

/** Nom lisible de la personne connectée (profil, sinon courriel). */
export async function actorName(supabase, user) {
  if (!user?.id) return null;
  try {
    const { data } = await supabase.from('profiles').select('full_name, username').eq('id', user.id).maybeSingle();
    return data?.full_name || data?.username || user.email || null;
  } catch {
    return user.email || null;
  }
}

export async function logStaffAction(supabase, user, entry) {
  return logActivity(supabase, {
    categorie: 'equipe', ...entry, acteur: await actorName(supabase, user), acteurId: user?.id || null,
  });
}
