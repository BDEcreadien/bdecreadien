-- Photos de classe : aperçus filigranés (dossiers année > classe), commandes et paiement.
-- Les aperçus sont dans un espace privé, lisible uniquement par les étudiants connectés.
-- Les originaux restent chez le bureau (livraison en tirage papier).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos-classes', 'photos-classes', false, 3145728, array['image/jpeg'])
on conflict (id) do nothing;

create policy photos_classes_lecture on storage.objects for select to authenticated
  using (bucket_id = 'photos-classes');
create policy photos_classes_ajout on storage.objects for insert to authenticated
  with check (bucket_id = 'photos-classes' and public.est_bureau());
create policy photos_classes_maj on storage.objects for update to authenticated
  using (bucket_id = 'photos-classes' and public.est_bureau());
create policy photos_classes_suppression on storage.objects for delete to authenticated
  using (bucket_id = 'photos-classes' and public.est_bureau());

create table public.photos_classes (
  id         uuid primary key default gen_random_uuid(),
  periode    text not null check (length(btrim(periode)) between 1 and 20),  -- année scolaire, ex. 2026-2027
  annee      text not null check (length(btrim(annee)) between 1 and 30),    -- dossier d'année, ex. 1A, 2A, EXTRA
  classe     text not null check (length(btrim(classe)) between 1 and 30),   -- ex. 1B
  position   smallint not null default 1 check (position between 1 and 9),
  chemin     text not null unique,
  created_at timestamptz not null default now(),
  unique (periode, annee, classe, position)
);

create table public.photos_commandes (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid references auth.users(id) on delete set null,
  prenom             text not null,
  nom                text not null,
  email              text not null,
  statut             text not null default 'en_attente' check (statut in ('en_attente', 'payee', 'remise', 'annulee')),
  total_centimes     integer not null check (total_centimes >= 0),
  checkout_intent_id text,
  created_at         timestamptz not null default now(),
  paye_le            timestamptz,
  remis_le           timestamptz
);
create index photos_commandes_intent_idx on public.photos_commandes (checkout_intent_id) where checkout_intent_id is not null;

create table public.photos_commande_items (
  commande_id uuid not null references public.photos_commandes(id) on delete cascade,
  photo_id    uuid not null references public.photos_classes(id) on delete restrict,
  primary key (commande_id, photo_id)
);

alter table public.photos_classes        enable row level security;
alter table public.photos_commandes      enable row level security;
alter table public.photos_commande_items enable row level security;

-- Les écritures sur les commandes passent par les fonctions ci-dessous
revoke all on public.photos_classes, public.photos_commandes, public.photos_commande_items from anon, authenticated;
grant select, insert, update, delete on public.photos_classes to authenticated;
grant select on public.photos_commandes, public.photos_commande_items to authenticated;

create policy photos_classes_select on public.photos_classes for select to authenticated using (true);
create policy photos_classes_insert on public.photos_classes for insert to authenticated with check (public.est_bureau());
create policy photos_classes_update on public.photos_classes for update to authenticated using (public.est_bureau()) with check (public.est_bureau());
create policy photos_classes_delete on public.photos_classes for delete to authenticated using (public.est_bureau());

create policy photos_commandes_select on public.photos_commandes for select to authenticated
  using (user_id = auth.uid() or public.est_bureau());
create policy photos_items_select on public.photos_commande_items for select to authenticated
  using (public.est_bureau() or exists (select 1 from public.photos_commandes c where c.id = commande_id and c.user_id = auth.uid()));

-- 1 photo = 3 €, 2 photos = 5 €, puis 1,50 € par photo supplémentaire à partir de la 3e
create or replace function public.photos_prix(n integer)
returns integer language sql immutable as $$
  select case when n <= 0 then 0 when n = 1 then 300 else 500 + (n - 2) * 150 end;
$$;

-- Crée une commande pour l'étudiant connecté ; le prix est calculé ici, jamais par le navigateur
create or replace function public.photos_commander(p_ids uuid[])
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_ids uuid[];
  v_n integer;
  v_prenom text;
  v_nom text;
  v_email text;
  v_id uuid;
  v_total integer;
begin
  if auth.uid() is null then raise exception 'Connecte-toi pour commander'; end if;
  select array_agg(distinct x) into v_ids from unnest(coalesce(p_ids, '{}')) x;
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n = 0 then raise exception 'Choisis au moins une photo'; end if;
  if v_n > 20 then raise exception 'Maximum 20 photos par commande'; end if;
  if (select count(*) from photos_classes where id = any (v_ids)) <> v_n then
    raise exception 'Une photo choisie n''existe plus';
  end if;
  select coalesce(nullif(btrim(p.prenom), ''), 'Étudiant'), coalesce(nullif(btrim(p.nom), ''), 'BDE'),
         lower(btrim(coalesce(nullif(p.email, ''), u.email)))
    into v_prenom, v_nom, v_email
    from auth.users u left join profils p on p.id = u.id
    where u.id = auth.uid();
  v_total := photos_prix(v_n);
  insert into photos_commandes (user_id, prenom, nom, email, total_centimes)
    values (auth.uid(), v_prenom, v_nom, v_email, v_total) returning id into v_id;
  insert into photos_commande_items (commande_id, photo_id) select v_id, unnest(v_ids);
  return jsonb_build_object('id', v_id, 'total_centimes', v_total, 'prenom', v_prenom, 'nom', v_nom, 'email', v_email, 'nb', v_n);
end;
$$;

-- Suivi par le bureau : paiement vérifié à la main, remise, annulation
create or replace function public.photos_statut(p_id uuid, p_statut text)
returns void
language plpgsql security definer set search_path = public as $$
declare v_actuel text;
begin
  if not est_bureau() then raise exception 'Réservé au bureau'; end if;
  select statut into v_actuel from photos_commandes where id = p_id for update;
  if not found then raise exception 'Commande introuvable'; end if;
  if not ((v_actuel, p_statut) in (('en_attente', 'payee'), ('payee', 'remise'), ('remise', 'payee'), ('en_attente', 'annulee'), ('payee', 'annulee'))) then
    raise exception 'Changement de statut impossible';
  end if;
  update photos_commandes set
    statut = p_statut,
    paye_le = case when p_statut = 'payee' and paye_le is null then now() else paye_le end,
    remis_le = case when p_statut = 'remise' then now() when p_statut = 'payee' then null else remis_le end
  where id = p_id;
end;
$$;

revoke execute on function public.photos_commander(uuid[]), public.photos_statut(uuid, text) from public, anon;
grant execute on function public.photos_commander(uuid[]), public.photos_statut(uuid, text) to authenticated;
