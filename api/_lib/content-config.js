// Description des contenus gérés par le back office.
// Le moteur générique (api/_admin/content.js) lit cette configuration pour lister, valider,
// enregistrer et supprimer chaque type de contenu, avec ses traductions FR / HT / EN.
export const LOCALES = ['fr', 'ht', 'en'];

const STATUS = ['draft', 'published', 'archived'];

export const RESOURCES = {
  news: {
    label: 'actualité',
    permission: 'gerer_actualites',
    table: 'content_items',
    scope: { kind: 'news' },
    translations: { table: 'content_translations', key: 'content_id' },
    order: [['sort_date', false], ['display_order', true], ['created_at', false]],
    fields: {
      slug: { type: 'slug', from: 'title' },
      status: { type: 'enum', values: STATUS, default: 'draft' },
      category: { type: 'enum', values: ['field', 'advocacy', 'network'], default: 'field' },
      sort_date: { type: 'date' },
      featured: { type: 'bool', default: false },
      display_order: { type: 'int', default: 0 },
      cover_media_id: { type: 'uuid' },
    },
    text: {
      title: { max: 220, required: true },
      date_label: { max: 80 },
      summary: { max: 600 },
      body_html: { max: 60000, html: true },
      seo_title: { max: 70 },
      seo_description: { max: 180 },
    },
    publishedAt: true,
  },

  publications: {
    label: 'publication',
    permission: 'gerer_publications',
    table: 'content_items',
    scope: { kind: 'publication' },
    translations: { table: 'content_translations', key: 'content_id' },
    order: [['sort_date', false], ['display_order', true], ['created_at', false]],
    fields: {
      slug: { type: 'slug', from: 'title' },
      status: { type: 'enum', values: STATUS, default: 'draft' },
      category: { type: 'enum', values: ['institutional', 'analysis', 'advocacy', 'report', 'press', 'correspondence'], default: 'analysis' },
      sort_date: { type: 'date' },
      featured: { type: 'bool', default: false },
      display_order: { type: 'int', default: 0 },
      cover_media_id: { type: 'uuid' },
    },
    text: {
      title: { max: 220, required: true },
      date_label: { max: 80 },
      summary: { max: 600 },
    },
    // Fiche du fichier PDF (table documents, une ligne par publication)
    document: {
      media_id: { type: 'uuid', required: true },
      document_date: { type: 'date' },
      language: { type: 'enum', values: ['fr', 'ht', 'en'], nullable: true },
      page_count: { type: 'int', min: 1, nullable: true },
      author: { type: 'text', max: 160, default: 'Sant Karl Lévêque' },
    },
    publishedAt: true,
  },

  events: {
    label: 'événement',
    permission: 'gerer_evenements',
    table: 'events',
    translations: { table: 'event_translations', key: 'event_id' },
    order: [['starts_at', false]],
    fields: {
      slug: { type: 'slug', from: 'title' },
      status: { type: 'enum', values: STATUS, default: 'draft' },
      starts_at: { type: 'datetime', required: true },
      ends_at: { type: 'datetime' },
      location: { type: 'text', max: 200, default: '' },
      online_url: { type: 'url' },
      cover_media_id: { type: 'uuid' },
    },
    text: {
      title: { max: 220, required: true },
      summary: { max: 600 },
      body_html: { max: 60000, html: true },
    },
  },

  team: {
    label: 'membre de l’équipe',
    permission: 'gerer_equipe',
    table: 'team_members',
    translations: { table: 'team_member_translations', key: 'member_id' },
    order: [['display_order', true], ['full_name', true]],
    fields: {
      slug: { type: 'slug', from: 'full_name' },
      full_name: { type: 'text', max: 160, required: true },
      initials: { type: 'text', max: 4, default: '' },
      photo_id: { type: 'uuid' },
      display_order: { type: 'int', default: 0 },
      is_published: { type: 'bool', default: true },
    },
    text: {
      role_title: { max: 160, required: true },
      biography: { max: 4000 },
    },
  },

  org: {
    label: 'poste de l’organigramme',
    permission: 'gerer_equipe',
    table: 'organization_positions',
    translations: { table: 'organization_position_translations', key: 'position_id' },
    order: [['display_order', true]],
    fields: {
      code: { type: 'code', required: true },
      tier: { type: 'enum', values: ['direction', 'secretariat', 'office', 'regional'], default: 'office' },
      parent_id: { type: 'uuid' },
      holder_id: { type: 'uuid' },
      display_order: { type: 'int', default: 0 },
      is_published: { type: 'bool', default: true },
    },
    text: {
      title: { max: 160, required: true },
    },
  },
};

/** Permissions qui autorisent le téléversement de fichiers (couvertures, photos, PDF). */
export const UPLOAD_PERMISSIONS = ['gerer_galerie', 'gerer_actualites', 'gerer_evenements', 'gerer_publications', 'gerer_equipe'];

/** Adresse publique d'un fichier, qu'il vienne du dépôt du site ou de Supabase Storage. */
export function publicUrl(asset) {
  if (!asset) return null;
  if (asset.bucket_id === 'site') return `/${asset.object_path.replace(/^\/+/, '')}`;
  const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  return `${base}/storage/v1/object/public/${asset.bucket_id}/${asset.object_path.split('/').map(encodeURIComponent).join('/')}`;
}

export function slugify(value) {
  return String(value || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 80).replace(/-+$/g, '');
}
