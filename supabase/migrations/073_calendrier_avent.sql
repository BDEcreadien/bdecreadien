-- Calendrier de l'Avent : inscriptions, cases et tirage au sort.
-- Les lots à venir restent secrets : le public passe uniquement par avent_public().

create table if not exists public.avent_inscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid unique references auth.users(id) on delete set null,
  nom_complet text not null check (length(btrim(nom_complet)) between 2 and 120),
  email       text,
  source      text not null default 'en_ligne' check (source in ('en_ligne', 'physique')),
  created_at  timestamptz not null default now()
);
create unique index if not exists avent_inscriptions_email_unique
  on public.avent_inscriptions (lower(email)) where email is not null;

create table if not exists public.avent_cases (
  jour           date primary key,
  lot            text not null,
  gagnant_id     uuid unique references public.avent_inscriptions(id) on delete restrict, -- un gain par personne
  tire_le        timestamptz,
  tire_par       uuid,
  mail_envoye_le timestamptz
);

alter table public.avent_inscriptions enable row level security;
alter table public.avent_cases        enable row level security;

-- Écritures par les fonctions ci-dessous ; seul le texte du lot est modifiable directement
revoke all on public.avent_inscriptions, public.avent_cases from anon, authenticated;
grant select, delete on public.avent_inscriptions to authenticated;
grant select on public.avent_cases to authenticated;
grant update (lot) on public.avent_cases to authenticated;

create policy avent_insc_select on public.avent_inscriptions for select to authenticated
  using (user_id = auth.uid() or public.est_bureau());
create policy avent_insc_delete on public.avent_inscriptions for delete to authenticated
  using (public.est_bureau());
create policy avent_cases_select on public.avent_cases for select to authenticated
  using (public.est_bureau());
create policy avent_cases_update on public.avent_cases for update to authenticated
  using (public.est_bureau()) with check (public.est_bureau());

-- Vue publique : le lot et le gagnant n'apparaissent qu'après le tirage
create or replace function public.avent_public()
returns table (jour date, lot text, gagnant text)
language sql stable security definer set search_path = public as $$
  select c.jour, case when c.gagnant_id is not null then c.lot end, i.nom_complet
  from avent_cases c
  left join avent_inscriptions i on i.id = c.gagnant_id
  order by c.jour;
$$;

-- Inscription en ligne : nom et e-mail viennent du compte, une fois pour tout le calendrier
create or replace function public.avent_inscrire()
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_nom text;
  v_email text;
begin
  if auth.uid() is null then raise exception 'Connecte-toi pour t''inscrire'; end if;
  if exists (select 1 from avent_inscriptions where user_id = auth.uid()) then return; end if;
  select btrim(coalesce(p.prenom, '') || ' ' || coalesce(p.nom, '')), nullif(lower(btrim(u.email)), '')
    into v_nom, v_email
    from auth.users u left join profils p on p.id = u.id
    where u.id = auth.uid();
  if coalesce(length(v_nom), 0) < 2 then raise exception 'Complète ton prénom et ton nom dans ton profil'; end if;
  -- Déjà ajouté en physique par le bureau : on rattache la même inscription
  update avent_inscriptions set user_id = auth.uid(), email = coalesce(email, v_email)
    where id = (select id from avent_inscriptions
                where user_id is null and (lower(email) = v_email or (email is null and lower(nom_complet) = lower(v_nom)))
                order by created_at limit 1);
  if found then return; end if;
  insert into avent_inscriptions (user_id, nom_complet, email) values (auth.uid(), v_nom, v_email);
end;
$$;

-- Inscription physique, saisie par le bureau
create or replace function public.avent_ajouter(p_nom text, p_email text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_nom text := btrim(regexp_replace(coalesce(p_nom, ''), '\s+', ' ', 'g'));
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
begin
  if not est_bureau() then raise exception 'Réservé au bureau'; end if;
  if exists (select 1 from avent_inscriptions where lower(nom_complet) = lower(v_nom) or lower(email) = v_email) then
    raise exception 'Cette personne est déjà inscrite';
  end if;
  insert into avent_inscriptions (nom_complet, email, source) values (v_nom, v_email, 'physique');
end;
$$;

-- Tirage au sort : définitif, parmi les inscrits qui n'ont pas encore gagné
create or replace function public.avent_tirer(p_jour date)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_case avent_cases%rowtype;
  v_id uuid;
  v_nom text;
begin
  if not est_bureau() then raise exception 'Réservé au bureau'; end if;
  perform pg_advisory_xact_lock(hashtext('avent_tirer')); -- deux tirages simultanés passent l'un après l'autre
  select * into v_case from avent_cases where jour = p_jour;
  if not found then raise exception 'Case inconnue'; end if;
  if v_case.gagnant_id is not null then raise exception 'Cette case a déjà son gagnant'; end if;
  if p_jour > (now() at time zone 'Europe/Paris')::date then raise exception 'Cette case n''est pas encore ouverte'; end if;
  select i.id, i.nom_complet into v_id, v_nom
    from avent_inscriptions i
    where not exists (select 1 from avent_cases c where c.gagnant_id = i.id)
    order by gen_random_uuid() limit 1;
  if v_id is null then raise exception 'Aucun inscrit à tirer au sort'; end if;
  update avent_cases set gagnant_id = v_id, tire_le = now(), tire_par = auth.uid() where jour = p_jour;
  return v_nom;
end;
$$;

revoke execute on function public.avent_public(), public.avent_inscrire(), public.avent_ajouter(text, text), public.avent_tirer(date) from public, anon;
grant execute on function public.avent_public() to anon, authenticated;
grant execute on function public.avent_inscrire(), public.avent_ajouter(text, text), public.avent_tirer(date) to authenticated;

insert into public.avent_cases (jour, lot) values
  ('2026-12-01', 'Calendrier de l''Avent en chocolat'),
  ('2026-12-02', 'Écocup'),
  ('2026-12-03', 'Lot de chocolats'),
  ('2026-12-04', 'Une bouteille de vin Vinsolite'),
  ('2026-12-07', 'Petit déj servi à CREAD'),
  ('2026-12-08', 'Écocup'),
  ('2026-12-09', 'Bon pour la boulangerie'),
  ('2026-12-10', 'Livre d''architecture'),
  ('2026-12-11', 'Canard collector + canard WC'),
  ('2026-12-14', 'Kutch en chocolat'),
  ('2026-12-15', 'Écocup'),
  ('2026-12-16', 'Livre d''architecture'),
  ('2026-12-17', 'Pack Sephora 20 €'),
  ('2026-12-18', 'Place pour le Gala')
on conflict (jour) do nothing;
