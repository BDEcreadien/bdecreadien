// Résolution d'un QR code dynamique : la fonction SQL qr_resoudre compte le scan et renvoie la destination
const SUPABASE_URL  = 'https://zgscyfpqwbmwemzqtvpx.supabase.co';
const SUPABASE_ANON = 'sb_publishable_m0ifDrZ8vL6MSMHPp00trQ_dkG3KzBm';

export async function redirigerQr(slug) {
  let dest = null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/qr_resoudre`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${SUPABASE_ANON}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_slug: slug }),
    });
    const r = await res.json();
    if (typeof r === 'string' && /^https?:\/\//i.test(r)) dest = r;
  } catch (_) {}
  return new Response(null, {
    status: 302,
    headers: { Location: dest || 'https://bdecreadien.fr', 'Cache-Control': 'no-store, no-cache' },
  });
}
