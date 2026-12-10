-- ============================================================================
-- SANT KARL LÉVÊQUE — Schéma de la plateforme (modèle En Avant)
-- Remplace le socle d'octobre 2026, qui n'avait jamais été déployé.
--
-- Principe : le navigateur ne lit ni n'écrit jamais directement dans la base.
-- Toutes les opérations passent par l'API Vercel (/api/*) avec la clé
-- service_role, qui applique les permissions du back office.
-- Les tables ont la RLS activée et aucun droit pour anon / authenticated.
-- ============================================================================
begin;

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Utilitaires
-- ---------------------------------------------------------------------------
create or replace function public.skl_set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Comptes du back office
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 320),
  username text check (username is null or username ~ '^[A-Za-z0-9._-]{3,40}$'),
  full_name text not null default '' check (char_length(full_name) <= 160),
  -- superadmin : tous les droits ; staff : permissions accordées au cas par cas.
  role text not null default 'staff' check (role in ('superadmin', 'staff')),
  -- null = permissions par défaut du rôle ; sinon liste explicite (écran des accès).
  permissions text[],
  is_active boolean not null default false,
  pin_hash text,
  activated_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_email_unique on public.profiles (lower(email));
create unique index profiles_username_unique on public.profiles (lower(username)) where username is not null;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.skl_set_updated_at();

-- Chaque compte Auth reçoit un profil inactif, sans permission.
-- Le super admin l'active ensuite depuis l'écran des accès.
create or replace function public.skl_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.skl_handle_new_user();

-- Historique des changements d'accès (motif obligatoire, modèle ComptaGuide).
create table public.access_changes (
  id bigint generated always as identity primary key,
  target_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  reason text not null check (char_length(btrim(reason)) between 10 and 1000),
  before jsonb not null default '{}'::jsonb,
  after jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index access_changes_target_idx on public.access_changes (target_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 2. Code PIN du back office (haché avec bcrypt, jamais lisible)
-- ---------------------------------------------------------------------------
create or replace function public.skl_verify_pin(target_user_id uuid, candidate_pin text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(exists (
    select 1 from public.profiles
    where id = target_user_id and is_active
      and pin_hash is not null
      and pin_hash = extensions.crypt(candidate_pin, pin_hash)
  ), false);
$$;

-- Premier PIN : uniquement si le compte n'en a pas encore.
create or replace function public.skl_set_first_pin(target_user_id uuid, new_pin text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if new_pin !~ '^[0-9]{4,8}$' then return false; end if;
  update public.profiles
     set pin_hash = extensions.crypt(new_pin, extensions.gen_salt('bf', 12))
   where id = target_user_id and is_active and pin_hash is null;
  return found;
end;
$$;

create or replace function public.skl_change_pin(target_user_id uuid, current_pin text, new_pin text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if new_pin !~ '^[0-9]{4,8}$' then return false; end if;
  update public.profiles
     set pin_hash = extensions.crypt(new_pin, extensions.gen_salt('bf', 12))
   where id = target_user_id and is_active
     and pin_hash is not null
     and pin_hash = extensions.crypt(current_pin, pin_hash);
  return found;
end;
$$;

-- Réinitialisation par le super admin : la personne choisira un nouveau PIN à sa prochaine connexion.
create or replace function public.skl_reset_pin(target_user_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set pin_hash = null where id = target_user_id;
  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Journal d'activité et limites anti-abus
-- ---------------------------------------------------------------------------
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  categorie text not null check (categorie in ('contenus', 'publications', 'newsletter', 'dons', 'equipe', 'securite', 'systeme')),
  niveau text not null default 'info' check (niveau in ('info', 'attention', 'erreur')),
  message text not null check (char_length(message) between 3 and 500),
  acteur text,
  acteur_id uuid,
  details jsonb,
  ref text unique
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_categorie_idx on public.activity_logs (categorie, created_at desc);

create table public.api_rate_limits (
  key text primary key,
  hits integer not null,
  reset_at timestamptz not null
);

create or replace function public.skl_take_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if p_limit < 1 or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid quota';
  end if;
  delete from public.api_rate_limits where reset_at < now() - interval '1 day';
  insert into public.api_rate_limits as r (key, hits, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update set
    hits = case when r.reset_at <= now() then 1 else least(r.hits + 1, p_limit + 1) end,
    reset_at = case when r.reset_at <= now() then excluded.reset_at else r.reset_at end
  returning hits into n;
  return n <= p_limit;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Contenus trilingues (FR / HT / EN)
-- ---------------------------------------------------------------------------
create type public.locale_code as enum ('fr', 'ht', 'en');
create type public.content_status as enum ('draft', 'scheduled', 'published', 'archived');

-- Médias (galerie, couvertures, photos de l'équipe, fichiers PDF)
create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('image', 'video', 'document')),
  bucket_id text not null default 'public-media',
  object_path text not null,
  mime_type text not null,
  file_size bigint not null default 0 check (file_size >= 0),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  album text,
  in_gallery boolean not null default false,
  display_order integer not null default 0,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket_id, object_path)
);
create index media_gallery_idx on public.media_assets (in_gallery, album, display_order);
create trigger media_assets_updated_at before update on public.media_assets
  for each row execute function public.skl_set_updated_at();

create table public.media_translations (
  media_id uuid not null references public.media_assets(id) on delete cascade,
  locale public.locale_code not null,
  alt_text text not null default '',
  caption text not null default '',
  credit text not null default '',
  primary key (media_id, locale)
);

-- Actualités et publications partagent la même table (type = kind).
create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in (
    'news', 'press_release', 'advocacy', 'analysis', 'report', 'open_letter', 'position_paper'
  )),
  status public.content_status not null default 'draft',
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  cover_media_id uuid references public.media_assets(id) on delete set null,
  published_at timestamptz,
  scheduled_for timestamptz,
  featured boolean not null default false,
  display_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scheduled_content_has_date check (status <> 'scheduled' or scheduled_for is not null)
);
create unique index content_items_slug_unique on public.content_items (slug);
create index content_items_publication_idx on public.content_items (status, published_at desc);
create trigger content_items_updated_at before update on public.content_items
  for each row execute function public.skl_set_updated_at();

create table public.content_translations (
  content_id uuid not null references public.content_items(id) on delete cascade,
  locale public.locale_code not null,
  title text not null check (char_length(title) between 1 and 220),
  summary text not null default '',
  body_html text not null default '',
  seo_title text not null default '' check (char_length(seo_title) <= 70),
  seo_description text not null default '' check (char_length(seo_description) <= 180),
  -- machine = rempli par Google Traduction, pas encore relu.
  origin text not null default 'manual' check (origin in ('manual', 'machine', 'reviewed')),
  updated_at timestamptz not null default now(),
  primary key (content_id, locale)
);

-- Publications PDF du centre de documentation (lecteur animé)
create table public.documents (
  content_id uuid primary key references public.content_items(id) on delete cascade,
  media_id uuid not null references public.media_assets(id) on delete restrict,
  document_date date,
  language public.locale_code,
  page_count integer check (page_count is null or page_count > 0),
  author text not null default 'Sant Karl Lévêque',
  keywords text[] not null default '{}'
);

-- Événements
create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  status public.content_status not null default 'draft',
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text not null default '',
  online_url text,
  cover_media_id uuid references public.media_assets(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_dates check (ends_at is null or ends_at >= starts_at)
);
create index events_upcoming_idx on public.events (status, starts_at);
create trigger events_updated_at before update on public.events
  for each row execute function public.skl_set_updated_at();

create table public.event_translations (
  event_id uuid not null references public.events(id) on delete cascade,
  locale public.locale_code not null,
  title text not null check (char_length(title) between 1 and 220),
  summary text not null default '',
  body_html text not null default '',
  origin text not null default 'manual' check (origin in ('manual', 'machine', 'reviewed')),
  primary key (event_id, locale)
);

-- Équipe et organigramme
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  full_name text not null,
  initials text not null default '',
  photo_id uuid references public.media_assets(id) on delete set null,
  display_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger team_members_updated_at before update on public.team_members
  for each row execute function public.skl_set_updated_at();

create table public.team_member_translations (
  member_id uuid not null references public.team_members(id) on delete cascade,
  locale public.locale_code not null,
  role_title text not null,
  biography text not null default '',
  origin text not null default 'manual' check (origin in ('manual', 'machine', 'reviewed')),
  primary key (member_id, locale)
);

create table public.organization_positions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  parent_id uuid references public.organization_positions(id) on delete set null,
  holder_id uuid references public.team_members(id) on delete set null,
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger organization_positions_updated_at before update on public.organization_positions
  for each row execute function public.skl_set_updated_at();

create table public.organization_position_translations (
  position_id uuid not null references public.organization_positions(id) on delete cascade,
  locale public.locale_code not null,
  title text not null,
  primary key (position_id, locale)
);

-- Versions des contenus (retour en arrière)
create table public.content_versions (
  id bigint generated always as identity primary key,
  entity_table text not null,
  entity_id uuid not null,
  snapshot jsonb not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index content_versions_entity_idx on public.content_versions (entity_table, entity_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 5. Paramètres du site
-- ---------------------------------------------------------------------------
create table public.site_settings (
  setting_key text primary key,
  value jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (setting_key, value, is_public) values
  ('maintenance', '{"enabled": false, "message": {"fr": "", "ht": "", "en": ""}}', true),
  -- Moyens de paiement : « bientot » tant que les comptes ne sont pas ouverts.
  ('payments', '{"stripe": "bientot", "moncash": "bientot", "natcash": "bientot"}', true)
on conflict (setting_key) do nothing;

-- ---------------------------------------------------------------------------
-- 6. Stockage des fichiers : lecture publique, écriture par l'API seulement
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'public-media', 'public-media', true, 52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'application/pdf', 'video/mp4']
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 7. Verrouillage : RLS partout, aucun droit pour anon / authenticated
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'access_changes', 'activity_logs', 'api_rate_limits',
    'media_assets', 'media_translations', 'content_items', 'content_translations',
    'documents', 'events', 'event_translations', 'team_members', 'team_member_translations',
    'organization_positions', 'organization_position_translations', 'content_versions', 'site_settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end;
$$;

revoke all on function public.skl_verify_pin(uuid, text), public.skl_set_first_pin(uuid, text),
  public.skl_change_pin(uuid, text, text), public.skl_reset_pin(uuid),
  public.skl_take_rate_limit(text, integer, integer), public.skl_handle_new_user()
  from public, anon, authenticated;
grant execute on function public.skl_verify_pin(uuid, text), public.skl_set_first_pin(uuid, text),
  public.skl_change_pin(uuid, text, text), public.skl_reset_pin(uuid),
  public.skl_take_rate_limit(text, integer, integer)
  to service_role;

commit;

-- ============================================================================
-- APRÈS EXÉCUTION — créer le premier super admin (une seule fois)
--   1) Authentication > Users > Add user (courriel + mot de passe).
--   2) SQL Editor, en remplaçant les valeurs :
--      update public.profiles
--         set role = 'superadmin', is_active = true,
--             username = 'identifiant', full_name = 'Nom complet'
--       where id = '<uuid-du-compte>';
--   Le PIN est choisi par la personne à sa première connexion au back office.
-- ============================================================================
