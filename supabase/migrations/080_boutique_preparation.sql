-- Migration 080 — Préparation des commandes boutique
-- Qui a emballé quel article, et quand. Les changements sont diffusés en direct aux membres du bureau
-- (le tableau « Préparation » de l'admin se met à jour sans recharger).

alter table public.boutique_items
  add column if not exists emballe_at  timestamptz,
  add column if not exists emballe_par text;

do $$ begin
  alter publication supabase_realtime add table public.boutique_items;
exception when duplicate_object then null;
end $$;
