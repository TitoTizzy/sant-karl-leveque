-- ============================================================================
-- SANT KARL LÉVÊQUE — Phase 3 : contenus gérés depuis le back office
-- Ajuste le schéma à la forme réelle des contenus du site :
--   · actualités et publications partagent content_items (kind) avec une catégorie ;
--   · libellé de date libre par langue (« Novembre 2025 », « Tabarre ») ;
--   · fichiers déjà présents dans le dépôt du site (bucket « site ») ou téléversés (« public-media ») ;
--   · galerie : étiquette et titre traduits ;
--   · organigramme : niveau d'affichage.
-- Aucune donnée n'existe encore dans ces tables : les contraintes peuvent être remplacées.
-- ============================================================================
begin;

-- Actualités et publications
alter table public.content_items drop constraint if exists content_items_kind_check;
alter table public.content_items add constraint content_items_kind_check check (kind in ('news', 'publication'));
alter table public.content_items add column if not exists category text not null default 'field';
alter table public.content_items add constraint content_items_category_check check (
  (kind = 'news' and category in ('field', 'advocacy', 'network'))
  or (kind = 'publication' and category in ('institutional', 'analysis', 'advocacy', 'report', 'press', 'correspondence'))
);
-- Ordre chronologique fiable, même quand le libellé affiché est libre.
alter table public.content_items add column if not exists sort_date date;
create index if not exists content_items_kind_idx on public.content_items (kind, status, sort_date desc nulls last, display_order);

alter table public.content_translations add column if not exists date_label text not null default '';

-- Fichiers : « site » = fichier versionné dans le dépôt (chemin relatif à la racine du site).
alter table public.media_assets add constraint media_assets_bucket_check check (bucket_id in ('site', 'public-media'));

-- Galerie
alter table public.media_translations add column if not exists label text not null default '';
alter table public.media_translations add column if not exists title text not null default '';

-- Équipe : la photo est facultative ; les initiales servent d'avatar.
-- Organigramme : niveau d'affichage (direction, secrétariat, bureaux, coordination régionale).
alter table public.organization_positions add column if not exists tier text not null default 'office';
alter table public.organization_positions add constraint organization_positions_tier_check
  check (tier in ('direction', 'secretariat', 'office', 'regional'));

-- Versions : qui a enregistré, et une étiquette lisible.
alter table public.content_versions add column if not exists label text not null default '';

commit;
