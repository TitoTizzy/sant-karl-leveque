// GET /api/admin/dashboard — Tableau de bord (permission « Tableau de bord »).
// Chaque carte n'apparaît que si la personne a la permission du module correspondant.
// Renvoie des comptes et des titres, jamais de donnée personnelle des visiteurs.
import { getServiceClient, requirePermission } from '../_lib/supabase.js';
import { json, handleError, methodGuard } from '../_lib/http.js';
import { normalizeMaintenance } from '../_lib/site-settings.js';

const can = (identity, permission) => identity.isSuperAdmin || identity.permissions.includes(permission);

async function count(query) {
  const { count: value, error } = await query;
  if (error) throw error;
  return value || 0;
}

function head(supabase, table) {
  return supabase.from(table).select('*', { count: 'exact', head: true });
}

async function contentCard(supabase, kind) {
  const [published, draft, latest] = await Promise.all([
    count(head(supabase, 'content_items').eq('kind', kind).eq('status', 'published')),
    count(head(supabase, 'content_items').eq('kind', kind).eq('status', 'draft')),
    supabase.from('content_items').select('id, published_at, updated_at').eq('kind', kind)
      .order('updated_at', { ascending: false }).limit(1),
  ]);
  if (latest.error) throw latest.error;
  let titre = null;
  if (latest.data[0]) {
    const { data } = await supabase.from('content_translations').select('title').eq('content_id', latest.data[0].id).eq('locale', 'fr').maybeSingle();
    titre = data?.title || null;
  }
  return { published, draft, dernier: latest.data[0] ? { titre, modifie_le: latest.data[0].updated_at } : null };
}

export async function buildDashboard(supabase, identity, now = new Date()) {
  const nowIso = now.toISOString();
  const tasks = {};

  if (can(identity, 'gerer_actualites')) tasks.actualites = contentCard(supabase, 'news');
  if (can(identity, 'gerer_publications')) tasks.publications = contentCard(supabase, 'publication');
  if (can(identity, 'gerer_evenements')) {
    tasks.evenements = (async () => {
      const [upcoming, draft, next] = await Promise.all([
        count(head(supabase, 'events').eq('status', 'published').gte('starts_at', nowIso)),
        count(head(supabase, 'events').eq('status', 'draft')),
        supabase.from('events').select('id, starts_at, location').eq('status', 'published').gte('starts_at', nowIso)
          .order('starts_at', { ascending: true }).limit(1),
      ]);
      if (next.error) throw next.error;
      let prochain = null;
      if (next.data[0]) {
        const { data } = await supabase.from('event_translations').select('title').eq('event_id', next.data[0].id).eq('locale', 'fr').maybeSingle();
        prochain = { titre: data?.title || '', date: next.data[0].starts_at, lieu: next.data[0].location || '' };
      }
      return { upcoming, draft, prochain };
    })();
  }
  if (can(identity, 'gerer_galerie')) {
    tasks.galerie = Promise.all([
      count(head(supabase, 'media_assets').eq('in_gallery', true)),
      count(head(supabase, 'media_assets')),
    ]).then(([inGallery, total]) => ({ in_gallery: inGallery, total }));
  }
  if (can(identity, 'gerer_equipe')) {
    tasks.equipe = Promise.all([
      count(head(supabase, 'team_members').eq('is_published', true)),
      count(head(supabase, 'team_members')),
      count(head(supabase, 'organization_positions').eq('is_published', true)),
    ]).then(([published, total, positions]) => ({ published, total, positions }));
  }

  // Traductions automatiques pas encore relues (seulement pour les modules accessibles).
  const reviewTables = [];
  if (can(identity, 'gerer_actualites') || can(identity, 'gerer_publications')) reviewTables.push(['content_translations', 'contenus']);
  if (can(identity, 'gerer_evenements')) reviewTables.push(['event_translations', 'événements']);
  if (can(identity, 'gerer_equipe')) reviewTables.push(['team_member_translations', 'équipe']);
  tasks.a_relire = Promise.all(reviewTables.map(([table]) => count(head(supabase, table).eq('origin', 'machine'))))
    .then((values) => values.reduce((a, b) => a + b, 0));

  // Activité récente : la sécurité n'est montrée qu'à qui gère les accès.
  const seeSecurity = can(identity, 'gerer_utilisateurs');
  let activity = supabase.from('activity_logs').select('id, created_at, categorie, niveau, message, acteur')
    .order('created_at', { ascending: false }).limit(12);
  if (!seeSecurity) activity = activity.neq('categorie', 'securite');
  tasks.activite = activity.then(({ data, error }) => { if (error) throw error; return data || []; });

  tasks.maintenance = supabase.from('site_settings').select('value').eq('setting_key', 'maintenance').maybeSingle()
    .then(({ data, error }) => { if (error) throw error; return normalizeMaintenance(data?.value).enabled; });

  if (can(identity, 'gerer_parametres')) {
    tasks.incidents = count(head(supabase, 'activity_logs').eq('niveau', 'erreur')
      .gte('created_at', new Date(now.getTime() - 7 * 864e5).toISOString()));
  }

  const keys = Object.keys(tasks);
  const values = await Promise.all(Object.values(tasks));
  const data = Object.fromEntries(keys.map((k, i) => [k, values[i]]));

  const alertes = [];
  if (data.maintenance) alertes.push({ niveau: 'attention', texte: 'Le mode maintenance est actif : le bandeau est affiché sur le site public.', lien: can(identity, 'gerer_parametres') ? 'parametres' : null });
  if (data.a_relire) alertes.push({ niveau: 'info', texte: `${data.a_relire} traduction${data.a_relire > 1 ? 's' : ''} automatique${data.a_relire > 1 ? 's' : ''} à relire avant de les considérer comme définitives.`, lien: null });
  if (data.incidents) alertes.push({ niveau: 'attention', texte: `${data.incidents} incident${data.incidents > 1 ? 's' : ''} technique${data.incidents > 1 ? 's' : ''} cette semaine. Le bilan de santé donne le détail.`, lien: 'parametres' });

  return {
    genere_le: nowIso,
    cartes: {
      actualites: data.actualites, publications: data.publications, evenements: data.evenements,
      galerie: data.galerie, equipe: data.equipe,
    },
    alertes,
    activite: data.activite,
  };
}

export default async function handler(req, res) {
  if (!methodGuard(req, res, 'GET')) return;
  try {
    const identity = await requirePermission(req, 'acces_dashboard');
    return json(res, 200, await buildDashboard(getServiceClient(), identity));
  } catch (error) {
    return handleError(res, error, 'Tableau de bord momentanément indisponible.');
  }
}
