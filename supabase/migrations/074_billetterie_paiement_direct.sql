-- Billetterie payée directement sur la page HelloAsso (montant classé dans la campagne)
alter table public.billetteries add column if not exists paiement_direct boolean not null default false;
update public.billetteries set paiement_direct = true where slug = 'photo-de-classe';
