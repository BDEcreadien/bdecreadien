-- Photos de classe : plusieurs exemplaires d'une même photo dans une commande.
-- Chaque exemplaire compte comme une photo pour le prix (1 = 3 €, 2 = 5 €, puis 1,50 € l'unité).

alter table public.photos_commande_items
  add column if not exists quantite smallint not null default 1 check (quantite between 1 and 10);

drop function if exists public.photos_commander(uuid[]);

-- p_items : [{"id": "<uuid de la photo>", "qte": 2}, ...]
create or replace function public.photos_commander(p_items jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_nb integer;
  v_distinctes integer;
  v_prenom text;
  v_nom text;
  v_email text;
  v_id uuid;
  v_total integer;
begin
  if auth.uid() is null then raise exception 'Connecte-toi pour commander'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Choisis au moins une photo'; end if;

  create temporary table if not exists _photos_lignes (photo_id uuid, qte integer) on commit drop;
  delete from _photos_lignes;
  insert into _photos_lignes
    select x.id, sum(x.qte)::integer from jsonb_to_recordset(p_items) as x(id uuid, qte integer) group by x.id;

  select coalesce(sum(qte), 0), count(*) into v_nb, v_distinctes from _photos_lignes;
  if v_nb = 0 then raise exception 'Choisis au moins une photo'; end if;
  if exists (select 1 from _photos_lignes where qte < 1 or qte > 10) then raise exception 'Maximum 10 exemplaires d''une même photo'; end if;
  if v_nb > 30 then raise exception 'Maximum 30 photos par commande'; end if;
  if (select count(*) from photos_classes c join _photos_lignes l on l.photo_id = c.id) <> v_distinctes then
    raise exception 'Une photo choisie n''existe plus';
  end if;

  select coalesce(nullif(btrim(p.prenom), ''), 'Étudiant'), coalesce(nullif(btrim(p.nom), ''), 'BDE'),
         lower(btrim(coalesce(nullif(p.email, ''), u.email)))
    into v_prenom, v_nom, v_email
    from auth.users u left join profils p on p.id = u.id
    where u.id = auth.uid();

  v_total := photos_prix(v_nb);
  insert into photos_commandes (user_id, prenom, nom, email, total_centimes)
    values (auth.uid(), v_prenom, v_nom, v_email, v_total) returning id into v_id;
  insert into photos_commande_items (commande_id, photo_id, quantite)
    select v_id, photo_id, qte from _photos_lignes;
  return jsonb_build_object('id', v_id, 'total_centimes', v_total, 'prenom', v_prenom, 'nom', v_nom, 'email', v_email, 'nb', v_nb);
end;
$$;

revoke execute on function public.photos_commander(jsonb) from public, anon;
grant execute on function public.photos_commander(jsonb) to authenticated;
