-- Préparation : case « Carte » par commande (qui l'a cochée, quand), synchronisée en direct
alter table public.boutique_commandes
  add column if not exists carte_at  timestamptz,
  add column if not exists carte_par text;

do $$ begin
  alter publication supabase_realtime add table public.boutique_commandes;
exception when duplicate_object then null;
end $$;
