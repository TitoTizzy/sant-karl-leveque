// Génère le SQL d'import des contenus actuels du site (js/content-data.js, js/institution-data.js)
// vers les tables gérées par le back office. Idempotent : relancer ne crée aucun doublon
// (identifiants déterministes + « on conflict do nothing »), et ne remplace jamais une fiche
// déjà modifiée dans le back office.
//   node scripts/import-content.mjs > supabase/seeds/import-contenus.sql
import { news, documents, documentMetadata, gallery } from '../js/content-data.js';
import { people, executiveOffices } from '../js/institution-data.js';

const LOCALES = ['fr', 'ht', 'en'];
const q = (value) => (value === null || value === undefined ? 'null' : `'${String(value).replace(/'/g, "''")}'`);
const id = (namespace, key) => `md5(${q(`skl:${namespace}:${key}`)})::uuid`;
const loc = (value, locale) => (value && typeof value === 'object' ? (value[locale] ?? value.fr ?? '') : (value ?? ''));
const slugify = (value) => String(value).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/g, '');
const mime = (path) => (path.endsWith('.pdf') ? 'application/pdf' : path.endsWith('.webp') ? 'image/webp' : 'image/png');

const out = [];
out.push('-- Import des contenus actuels du site (généré par scripts/import-content.mjs). Idempotent.');
out.push('begin;');

function media(key, path, { kind, size = 0, inGallery = false, order = 0 } = {}) {
  out.push(`insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (${id('media', key)}, ${q(kind)}, 'site', ${q(path)}, ${q(mime(path))}, ${Number(size) || 0}, ${inGallery}, ${order})
on conflict (bucket_id, object_path) do nothing;`);
}

// Actualités
news.forEach((item, index) => {
  const slug = slugify(item.title.fr);
  const year = /^\d{4}$/.test(String(item.date)) ? `${item.date}-01-01` : null;
  out.push(`insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (${id('news', slug)}, 'news', ${q(item.category)}, 'published', ${q(slug)}, now(), ${q(year)}, ${index})
on conflict (slug) do nothing;`);
  for (const l of LOCALES) {
    out.push(`insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select ${id('news', slug)}, ${q(l)}, ${q(loc(item.title, l))}, ${q(loc(item.text, l))}, ${q(loc(item.date, l))}, 'reviewed'
where exists (select 1 from public.content_items where id = ${id('news', slug)})
on conflict (content_id, locale) do nothing;`);
  }
});

// Publications (PDF déjà présents dans le dépôt : bucket « site »)
documents.forEach((doc, index) => {
  const slug = slugify(doc.file.split('/').pop().replace(/\.pdf$/, ''));
  const meta = documentMetadata[doc.file] || {};
  media(`doc:${doc.file}`, doc.file, { kind: 'document', size: meta.size });
  out.push(`insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (${id('pub', slug)}, 'publication', ${q(doc.type)}, 'published', ${q(slug)}, now(), ${q(meta.date || null)}, ${index})
on conflict (slug) do nothing;`);
  for (const l of LOCALES) {
    out.push(`insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select ${id('pub', slug)}, ${q(l)}, ${q(loc(doc.title, l))}, ${q(loc(doc.text, l))}, ${q(loc(doc.year, l))}, 'reviewed'
where exists (select 1 from public.content_items where id = ${id('pub', slug)})
on conflict (content_id, locale) do nothing;`);
  }
  out.push(`insert into public.documents (content_id, media_id, document_date, page_count)
select ${id('pub', slug)}, m.id, ${q(meta.date || null)}, ${meta.pages ? Number(meta.pages) : 'null'}
from public.media_assets m where m.bucket_id = 'site' and m.object_path = ${q(doc.file)}
  and exists (select 1 from public.content_items where id = ${id('pub', slug)})
on conflict (content_id) do nothing;`);
});

// Galerie
gallery.forEach((item, index) => {
  media(`gallery:${item.image}`, item.image, { kind: 'image', inGallery: true, order: index });
  for (const l of LOCALES) {
    out.push(`insert into public.media_translations (media_id, locale, alt_text, caption, label, title)
select m.id, ${q(l)}, ${q(loc(item.alt, l))}, ${q(loc(item.text, l))}, ${q(loc(item.label, l))}, ${q(loc(item.title, l))}
from public.media_assets m where m.bucket_id = 'site' and m.object_path = ${q(item.image)}
on conflict (media_id, locale) do nothing;`);
  }
});

// Équipe
people.forEach((person, index) => {
  const slug = slugify(person.name);
  if (person.image) media(`team:${person.image}`, person.image, { kind: 'image' });
  out.push(`insert into public.team_members (id, slug, full_name, initials, photo_id, display_order, is_published)
values (${id('team', slug)}, ${q(slug)}, ${q(person.name)}, ${q(person.initials)},
  ${person.image ? `(select id from public.media_assets where bucket_id = 'site' and object_path = ${q(person.image)})` : 'null'}, ${index}, true)
on conflict (slug) do nothing;`);
  for (const l of LOCALES) {
    out.push(`insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select ${id('team', slug)}, ${q(l)}, ${q(loc(person.role, l))}, ${q(loc(person.bio, l))}, 'reviewed'
where exists (select 1 from public.team_members where id = ${id('team', slug)})
on conflict (member_id, locale) do nothing;`);
  }
});

// Organigramme : direction → secrétariat → bureaux et coordination régionale
const tierOf = (index) => (index === 0 ? 'direction' : index === 1 ? 'secretariat' : index === executiveOffices.length - 1 ? 'regional' : 'office');
executiveOffices.forEach(([code, title, holder], index) => {
  const holderSlug = holder ? slugify(people.find((p) => p.initials === holder.initials)?.name || holder.name) : null;
  out.push(`insert into public.organization_positions (id, code, tier, holder_id, display_order, is_published)
values (${id('org', code)}, ${q(code)}, ${q(tierOf(index))},
  ${holderSlug ? `(select id from public.team_members where slug = ${q(holderSlug)})` : 'null'}, ${index}, true)
on conflict (code) do nothing;`);
  for (const l of LOCALES) {
    out.push(`insert into public.organization_position_translations (position_id, locale, title)
select ${id('org', code)}, ${q(l)}, ${q(loc(title, l))}
where exists (select 1 from public.organization_positions where id = ${id('org', code)})
on conflict (position_id, locale) do nothing;`);
  }
});
const [direction, secretariat] = executiveOffices;
out.push(`update public.organization_positions set parent_id = (select id from public.organization_positions where code = ${q(direction[0])})
where code = ${q(secretariat[0])} and parent_id is null;`);
out.push(`update public.organization_positions set parent_id = (select id from public.organization_positions where code = ${q(secretariat[0])})
where tier in ('office', 'regional') and parent_id is null;`);

out.push('commit;');
console.log(out.join('\n\n'));
