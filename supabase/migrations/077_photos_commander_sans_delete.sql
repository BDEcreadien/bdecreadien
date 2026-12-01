-- Correctif : photos_commander() utilisait un DELETE sans WHERE, refusé par la protection de l'API Supabase
-- (pg_safeupdate : "DELETE requires a WHERE clause"). Plus de table temporaire : tout se fait en mémoire.

create or replace function public.photos_commander(p_items jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_lignes jsonb;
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

  -- Une ligne par photo, les quantités d'une même photo sont additionnées
  select coalesce(jsonb_agg(jsonb_build_object('photo_id', m.id, 'qte', m.qte)), '[]'::jsonb)
    into v_lignes
    from (select x.id, sum(x.qte)::integer as qte
            from jsonb_to_recordset(p_items) as x(id uuid, qte integer)
           group by x.id) m;

  select coalesce(sum(y.qte), 0), count(*) into v_nb, v_distinctes
    from jsonb_to_recordset(v_lignes) as y(photo_id uuid, qte integer);
  if v_nb = 0 then raise exception 'Choisis au moins une photo'; end if;
  if exists (select 1 from jsonb_to_recordset(v_lignes) as y(photo_id uuid, qte integer) where y.qte < 1 or y.qte > 10) then
    raise exception 'Maximum 10 exemplaires d''une même photo';
  end if;
  if v_nb > 30 then raise exception 'Maximum 30 photos par commande'; end if;
  if (select count(*) from photos_classes c
        join jsonb_to_recordset(v_lignes) as y(photo_id uuid, qte integer) on y.photo_id = c.id) <> v_distinctes then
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
    select v_id, y.photo_id, y.qte from jsonb_to_recordset(v_lignes) as y(photo_id uuid, qte integer);
  return jsonb_build_object('id', v_id, 'total_centimes', v_total, 'prenom', v_prenom, 'nom', v_nom, 'email', v_email, 'nb', v_nb);
end;
$$;
