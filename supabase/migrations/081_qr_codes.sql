-- QR codes dynamiques multiples : /qr/<slug> redirige vers une destination modifiable.
-- L'ancien /qr (déjà imprimé) devient le code 'principal'.
-- La redirection publique passe par la fonction qr_resoudre (le visiteur n'est pas connecté, la table reste privée).

create table if not exists public.qr_codes (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  nom          text not null,
  destination  text not null check (destination ~* '^https?://'),
  actif        boolean not null default true,
  scans        integer not null default 0,
  dernier_scan timestamptz,
  created_at   timestamptz not null default now()
);

alter table public.qr_codes enable row level security;

drop policy if exists qr_codes_bureau on public.qr_codes;
create policy qr_codes_bureau on public.qr_codes for all
  using (mon_role() in ('membre','admin'))
  with check (mon_role() in ('membre','admin'));

create or replace function public.qr_resoudre(p_slug text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare d text;
begin
  update public.qr_codes
     set scans = scans + 1, dernier_scan = now()
   where slug = lower(p_slug) and actif
   returning destination into d;
  return d;
end;
$$;

revoke all on function public.qr_resoudre(text) from public;
grant execute on function public.qr_resoudre(text) to anon, authenticated;

insert into public.qr_codes (slug, nom, destination)
select 'principal', 'QR principal (déjà imprimé)', value
  from public.bde_config
 where id = 'qr_destination' and value ~* '^https?://'
on conflict (slug) do nothing;
