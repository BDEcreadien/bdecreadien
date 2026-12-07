-- Option « logo au centre » par QR code
alter table public.qr_codes add column if not exists logo boolean not null default true;
