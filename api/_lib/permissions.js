// Permissions du back office SKL (modèle En Avant).
// Le super admin possède tout. Les autres comptes reçoivent des permissions au cas par cas,
// affichées dans l'écran des accès sous forme d'interrupteurs (modèle ComptaGuide).
// Chaque entrée : [clé, titre, explication].
export const PERMISSION_DEFINITIONS = [
  ['acces_dashboard', 'Tableau de bord', 'Voir la vue d’ensemble et l’activité récente du site.'],
  ['gerer_actualites', 'Actualités', 'Créer, modifier, publier et retirer les actualités.'],
  ['gerer_evenements', 'Événements', 'Créer, modifier, publier et retirer les événements.'],
  ['gerer_galerie', 'Galerie et médias', 'Ajouter, légender et retirer les photos et vidéos.'],
  ['gerer_publications', 'Publications', 'Ajouter et mettre à jour les PDF du centre de documentation.'],
  ['gerer_equipe', 'Équipe et organigramme', 'Modifier les fiches de l’équipe et la structure de l’organigramme.'],
  ['gerer_newsletter', 'Newsletter', 'Voir les abonnés, rédiger et envoyer la newsletter.'],
  ['voir_dons', 'Dons', 'Consulter les dons reçus et leurs totaux.'],
  ['voir_statistiques', 'Statistiques', 'Consulter l’audience du site (Google Analytics).'],
  ['gerer_parametres', 'Paramètres et maintenance', 'Modifier les réglages du site, les moyens de paiement et le mode maintenance.'],
  ['gerer_utilisateurs', 'Utilisateurs et permissions', 'Créer des comptes, activer ou suspendre un compte et modifier ses permissions.'],
  ['exporter_donnees', 'Export des données', 'Télécharger les listes (abonnés, dons) au format tableur.'],
];

export const PERMISSIONS = PERMISSION_DEFINITIONS.map(([key]) => key);

export const ROLES = ['superadmin', 'staff'];

export const ROLE_DEFAULTS = {
  superadmin: PERMISSIONS,
  staff: ['acces_dashboard'],
};

/** Permissions explicites du profil, sinon celles par défaut de son rôle. */
export const effectivePermissions = (profile) => (Array.isArray(profile?.permissions)
  ? profile.permissions.filter((key) => PERMISSIONS.includes(key))
  : (ROLE_DEFAULTS[profile?.role] || []));

export const can = (identity, permission) => identity.isSuperAdmin
  || identity.permissions.includes(permission);

export function assertPermission(identity, permission) {
  if (!can(identity, permission)) {
    throw Object.assign(new Error('Droits insuffisants pour cette opération.'), { status: 403 });
  }
}
