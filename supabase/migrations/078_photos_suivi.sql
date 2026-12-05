-- Vue lisible dans Supabase (Table Editor) : qui a commandé quoi, une ligne par photo commandée.
-- security_invoker : les droits sont ceux de la personne qui lit (étudiant = ses commandes, bureau = tout).

create or replace view public.photos_suivi with (security_invoker = true) as
select (c.created_at at time zone 'Europe/Paris')::timestamp(0) as date_commande,
       c.prenom, c.nom, c.email,
       c.statut,
       p.classe,
       p.position                                 as photo,
       i.quantite                                 as exemplaires,
       (c.total_centimes / 100.0)::numeric(10, 2) as total_commande_euros,
       (c.paye_le  at time zone 'Europe/Paris')::timestamp(0) as paye_le,
       (c.remis_le at time zone 'Europe/Paris')::timestamp(0) as remis_le,
       p.periode                                  as annee_scolaire,
       c.id                                       as commande_id
from public.photos_commandes c
join public.photos_commande_items i on i.commande_id = c.id
join public.photos_classes p on p.id = i.photo_id
order by c.created_at desc, p.classe, p.position;

revoke all on public.photos_suivi from anon, authenticated;
grant select on public.photos_suivi to authenticated;
