// Résolution d'un QR code dynamique : la fonction SQL qr_resoudre compte le scan et renvoie la destination
const SUPABASE_URL  = 'https://zgscyfpqwbmwemzqtvpx.supabase.co';
const SUPABASE_ANON = 'sb_publishable_m0ifDrZ8vL6MSMHPp00trQ_dkG3KzBm';

// Type d'appareil d'après le navigateur (les aperçus de liens et robots sont classés « Autre »)
const appareilDe = ua => /bot|crawl|preview|facebookexternalhit|whatsapp/i.test(ua) ? 'Autre'
  : /iPhone|iPad|iPod/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android'
  : /Windows|Macintosh|Linux/.test(ua) ? 'Ordinateur' : 'Autre';

export async function redirigerQr(slug, request) {
  // Identifiant aléatoire gardé sur le téléphone : distingue un nouveau scan d'un re-scan, sans adresse IP
  const connu = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)qrv=([\w-]{36})/)?.[1];
  const visiteur = connu || crypto.randomUUID();
  let dest = null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/qr_resoudre`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${SUPABASE_ANON}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_slug: slug,
        p_visiteur: visiteur,
        p_appareil: appareilDe(request.headers.get('User-Agent') || ''),
        p_ville: request.cf?.city || null,
        p_pays: request.cf?.country || null,
      }),
    });
    const r = await res.json();
    if (typeof r === 'string' && /^https?:\/\//i.test(r)) dest = r;
  } catch (_) {}
  return new Response(null, {
    status: 302,
    headers: {
      Location: dest || 'https://bdecreadien.fr',
      'Cache-Control': 'no-store, no-cache',
      'Set-Cookie': `qrv=${visiteur}; Path=/qr; Max-Age=34000000; HttpOnly; Secure; SameSite=Lax`,
    },
  });
}
