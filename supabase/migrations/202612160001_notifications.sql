-- Phase 7b : notifications push aux administrateurs du back office.
-- Clés VAPID créées par le serveur au premier usage (aucune clé à saisir), appareils abonnés
-- par personne, avec le choix des catégories reçues. Accès : service_role uniquement (RLS, aucun droit public).

create table if not exists public.push_config (
  id smallint primary key check (id = 1),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth text not null check (char_length(auth) between 8 and 100),
  device_label text not null default '' check (char_length(device_label) <= 120),
  categories text[] not null default array['securite','incidents','contenus','maintenance']::text[]
    check (categories <@ array['securite','incidents','contenus','maintenance','newsletter','dons']::text[]),
  created_at timestamptz not null default now(),
  last_sent_at timestamptz
);
create index if not exists push_subscriptions_profile on public.push_subscriptions (profile_id);

alter table public.push_config enable row level security;
alter table public.push_subscriptions enable row level security;
revoke all on public.push_config from anon, authenticated;
revoke all on public.push_subscriptions from anon, authenticated;
