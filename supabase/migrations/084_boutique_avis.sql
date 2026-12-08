-- Avis après remise : mail envoyé ~1 h après la remise, note de 1 à 5 et commentaire
alter table public.boutique_commandes
  add column if not exists remise_at        timestamptz,
  add column if not exists avis_token       uuid not null default gen_random_uuid(),
  add column if not exists avis_envoye_at   timestamptz,
  add column if not exists avis_note        smallint check (avis_note between 1 and 5),
  add column if not exists avis_commentaire text,
  add column if not exists avis_at          timestamptz;

create unique index if not exists boutique_commandes_avis_token on public.boutique_commandes (avis_token);

create or replace function public.boutique_horodater_remise() returns trigger language plpgsql as $$
begin
  if new.statut = 'remise' then
    if tg_op = 'INSERT' or old.statut is distinct from 'remise' then new.remise_at := now(); end if;
  else
    new.remise_at := null;
  end if;
  return new;
end $$;

drop trigger if exists trg_boutique_remise_at on public.boutique_commandes;
create trigger trg_boutique_remise_at before insert or update of statut on public.boutique_commandes
  for each row execute function public.boutique_horodater_remise();

-- Commandes déjà remises avant cette migration : l'avis leur est dû tout de suite
update public.boutique_commandes set remise_at = now() - interval '1 hour' where statut = 'remise' and remise_at is null;

-- La page /avis est publique : le jeton du mail est la seule clé
create or replace function public.boutique_avis_lire(p_token uuid)
returns table (numero text, prenom text, note smallint, commentaire text)
language sql security definer set search_path = public as $$
  select c.numero, split_part(coalesce(c.nom_acheteur, ''), ' ', 1), c.avis_note, c.avis_commentaire
  from boutique_commandes c where c.avis_token = p_token;
$$;

create or replace function public.boutique_avis_deposer(p_token uuid, p_note int, p_commentaire text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_note is null or p_note not between 1 and 5 then return false; end if;
  update boutique_commandes
     set avis_note = p_note, avis_commentaire = nullif(left(trim(coalesce(p_commentaire, '')), 1000), ''), avis_at = now()
   where avis_token = p_token;
  return found;
end $$;

grant execute on function public.boutique_avis_lire(uuid) to anon, authenticated;
grant execute on function public.boutique_avis_deposer(uuid, int, text) to anon, authenticated;

-- Toutes les 10 minutes, la base appelle la fonction d'envoi (sans secret : elle n'envoie que les mails dus, une seule fois)
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('avis-boutique') where exists (select 1 from cron.job where jobname = 'avis-boutique');
select cron.schedule('avis-boutique', '*/10 * * * *',
  $$ select net.http_post(url := 'https://zgscyfpqwbmwemzqtvpx.supabase.co/functions/v1/avis-boutique', timeout_milliseconds := 120000) $$);
