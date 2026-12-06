-- Sauvegarde hebdomadaire : échouait chaque dimanche (dernière réussie le 27/08/2026).
-- 1) table dispos_bureau supprimée mais toujours lue ; 2) une table vide (feedbacks, demandes) donnait NULL
--    dans la colonne "contenu" (NOT NULL). Ajout des tables des photos de classe.
CREATE OR REPLACE FUNCTION public.faire_backup_hebdo()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_now_ts timestamptz := now();
begin
  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'profils', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.profils t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'annonces', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.annonces t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'cartes_fidelite', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.cartes_fidelite t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'newsletter_subscribers', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.newsletter_subscribers t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'demandes_membre_bde', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.demandes_membre_bde t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'feedbacks', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.feedbacks t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'transactions', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.transactions t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'evenements', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.evenements t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'liens', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.liens t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'photos_classes', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.photos_classes t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'photos_commandes', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.photos_commandes t;

  insert into public.backups_hebdo (date_snap, table_name, contenu, nb_lignes)
  select v_now_ts, 'photos_commande_items', coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb), count(*) from public.photos_commande_items t;

  delete from public.backups_hebdo where date_snap < v_now_ts - interval '3 months';

  return 'Backup effectué le ' || to_char(v_now_ts, 'YYYY-MM-DD HH24:MI');
end;
$function$;
