-- Détail des scans de QR codes (date, appareil, ville approximative, identifiant anonyme du téléphone ; aucune adresse IP).
-- Les QR codes et leurs scans sont réservés au bureau et aux admins (est_bureau), plus à tous les rôles « membre ».

create table if not exists public.qr_scans (
  id        bigint generated always as identity primary key,
  qr_id     uuid not null references public.qr_codes(id) on delete cascade,
  scanne_le timestamptz not null default now(),
  visiteur  text,
  appareil  text,
  ville     text,
  pays      text
);
create index if not exists qr_scans_qr_date on public.qr_scans (qr_id, scanne_le desc);

alter table public.qr_scans enable row level security;
drop policy if exists qr_scans_bureau on public.qr_scans;
create policy qr_scans_bureau on public.qr_scans for select using (est_bureau());

drop policy if exists qr_codes_bureau on public.qr_codes;
create policy qr_codes_bureau on public.qr_codes for all using (est_bureau()) with check (est_bureau());

-- Les paramètres ont une valeur par défaut : un appel avec le seul p_slug reste valable.
drop function if exists public.qr_resoudre(text);
create or replace function public.qr_resoudre(
  p_slug text, p_visiteur text default null, p_appareil text default null,
  p_ville text default null, p_pays text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare d text; v_id uuid;
begin
  update public.qr_codes
     set scans = scans + 1, dernier_scan = now()
   where slug = lower(p_slug) and actif
   returning id, destination into v_id, d;
  if v_id is not null then
    insert into public.qr_scans (qr_id, visiteur, appareil, ville, pays)
    values (v_id, left(p_visiteur, 40), left(p_appareil, 20), left(p_ville, 80), left(p_pays, 2));
  end if;
  return d;
end;
$$;

revoke all on function public.qr_resoudre(text, text, text, text, text) from public;
grant execute on function public.qr_resoudre(text, text, text, text, text) to anon, authenticated;
