import { sendEmail } from '../_lib/mail.js'
// Mail au gagnant d'une case du calendrier de l'Avent, déclenché au clic depuis calendrier-bureau
// Body : { jour: 'AAAA-MM-JJ' } ; réservé au bureau (JWT Supabase) ; un seul envoi par case

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.BREVO_API_KEY) return json({ error: 'Configuration manquante' }, 500);
  const SB = env.SUPABASE_URL;
  const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

  const jwt = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!jwt) return json({ error: 'Non autorisé' }, 401);
  const userRes = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${jwt}` } });
  if (!userRes.ok) return json({ error: 'Non autorisé' }, 401);
  const user = await userRes.json();
  const [prof] = await fetch(`${SB}/rest/v1/profils?id=eq.${encodeURIComponent(user.id)}&select=role,bureau`, { headers }).then(r => r.json());
  if (!prof?.bureau && prof?.role !== 'admin') return json({ error: 'Réservé au bureau' }, 403);

  const body = await request.json().catch(() => ({}));
  const jour = String(body.jour || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) return json({ error: 'Paramètres invalides' }, 400);

  const [c] = await fetch(`${SB}/rest/v1/avent_cases?jour=eq.${jour}&select=lot,gagnant_id,avent_inscriptions(nom_complet,email)`, { headers }).then(r => r.json());
  const g = c?.avent_inscriptions;
  if (!g) return json({ error: 'Pas encore de gagnant pour cette case' }, 404);
  if (!g.email) return json({ error: "Pas d'e-mail pour ce gagnant" }, 400);

  // Réservation avant envoi : deux clics ne peuvent pas envoyer deux fois
  const reserve = await fetch(`${SB}/rest/v1/avent_cases?jour=eq.${jour}&mail_envoye_le=is.null`, {
    method: 'PATCH',
    headers: { ...headers, Prefer: 'return=representation' },
    body: JSON.stringify({ mail_envoye_le: new Date().toISOString() }),
  }).then(r => r.json()).catch(() => null);
  if (!Array.isArray(reserve)) return json({ error: 'Mail non envoyé, réessaie' }, 502);
  if (!reserve.length) return json({ error: 'Mail déjà envoyé' }, 409);

  const date = new Date(jour + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
    .replace(/(^|\s)1(\s)/, '$11er$2');
  const html = `<!DOCTYPE html><html><head><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>
<body style="margin:0;padding:16px;background:white;font-family:Arial,Helvetica,sans-serif;color-scheme:light">
<div style="max-width:480px;margin:0 auto;border:1px solid #f0e8ff;border-radius:18px;overflow:hidden">
  <div style="background:#460186;background:linear-gradient(135deg,#460186,#9B1889 40%,#D2396D 65%,#FF741F);padding:28px 24px;text-align:center">
    <p style="margin:0 0 6px;font-size:11px;letter-spacing:4px;color:#ffffff">BDE CREAD LYON</p>
    <h1 style="margin:0;font-size:26px;color:#ffffff">Calendrier de l'Avent</h1>
  </div>
  <div style="padding:24px;color:#1A1A2E;font-size:15px;line-height:1.6">
    <p>Bravo <strong>${esc(g.nom_complet)}</strong> !</p>
    <p>Tu as été tiré au sort pour la case du ${esc(date)} et tu remportes :</p>
    <p style="font-size:20px;font-weight:700;color:#460186;text-align:center">${esc(c.lot)}</p>
    <p>Rapproche-toi d'un membre du bureau du BDE pour récupérer ton lot.</p>
    <p style="margin-top:20px;font-size:12px;color:#999;text-align:center"><a href="https://bdecreadien.fr/calendrier" style="color:#D2396D">bdecreadien.fr/calendrier</a></p>
  </div>
</div>
</body></html>`;

  const res = await sendEmail(env.BREVO_API_KEY, {
    from: 'BDE CREAD Lyon <noreply@bdecreadien.fr>',
    to: [g.email],
    subject: "Tu as gagné au calendrier de l'Avent !",
    html,
  }).catch(() => null);

  if (!res?.ok) {
    await fetch(`${SB}/rest/v1/avent_cases?jour=eq.${jour}`, { method: 'PATCH', headers, body: JSON.stringify({ mail_envoye_le: null }) }).catch(() => {});
    return json({ error: 'Envoi du mail échoué' }, 502);
  }
  return json({ ok: true });
}
