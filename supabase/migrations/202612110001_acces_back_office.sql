-- ============================================================================
-- SANT KARL LÉVÊQUE — Phase 2 : accès au back office
-- Les comptes créés par un administrateur reçoivent un mot de passe temporaire,
-- à remplacer obligatoirement à la première connexion.
-- ============================================================================
begin;

alter table public.profiles
  add column if not exists must_change_password boolean not null default false;

-- La date de dernière visite ne doit pas changer la « version » d'une fiche :
-- sinon une simple connexion de la personne invaliderait l'écran des accès ouvert par un administrateur.
create or replace function public.skl_profiles_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  if (to_jsonb(new) - 'last_seen_at' - 'updated_at') is distinct from (to_jsonb(old) - 'last_seen_at' - 'updated_at') then
    new.updated_at = now();
  else
    new.updated_at = old.updated_at;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.skl_profiles_updated_at();

commit;
