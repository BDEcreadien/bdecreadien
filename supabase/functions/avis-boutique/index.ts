// Envoie la demande d'avis aux commandes remises depuis au moins 1 h (appelée par pg_cron, migration 084)
// Sans authentification : un appel ne fait qu'envoyer les mails déjà dus, chacun une seule fois
import { sendEmail } from '../_shared/mail.ts'

const SITE = 'https://bdecreadien.fr'
const SB = Deno.env.get('SUPABASE_URL')!
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }

const esc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function mail(c: { numero: string; nom_acheteur: string; avis_token: string }) {
  const lien = `${SITE}/avis?t=${c.avis_token}`
  const prenom = esc((c.nom_acheteur || '').split(' ')[0])
  const mots = ['Bof', 'Moyen', 'Bien', 'Top', 'Génial']
  const etoiles = mots.map((mot, i) => `
    <td align="center" width="20%" style="padding:0 3px">
      <a href="${lien}&n=${i + 1}" style="display:block;padding:12px 0 10px;border-radius:14px;background:#fff6ef;border:1.5px solid #ffe0c7;text-decoration:none">
        <span style="display:block;font-size:30px;line-height:1;color:#FF741F">&#9733;</span>
        <span style="display:block;margin-top:6px;font-size:15px;font-weight:800;color:#1a0030">${i + 1}</span>
        <span style="display:block;font-size:10px;color:#8b7f9c">${mot}</span>
      </a>
    </td>`).join('')
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#f4f1fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a0030">
<div style="display:none;max-height:0;overflow:hidden">Un clic sur une étoile suffit pour nous dire ce que tu en penses.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1fa"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:24px;overflow:hidden">
    <tr><td align="center" bgcolor="#460186" style="background:#460186 linear-gradient(135deg,#460186 0%,#D2396D 55%,#FF741F 100%);padding:34px 24px 30px">
      <img src="${SITE}/assets/Logo.png" width="64" height="64" alt="BDE CREAD Lyon" style="display:block;border-radius:50%;border:3px solid #ffffff">
      <h1 style="margin:18px 0 6px;font-size:28px;line-height:1.2;color:#ffffff">Alors, ça te plaît ?</h1>
      <p style="margin:0;font-size:14px;color:#ffe9f3">Ta commande est entre tes mains</p>
    </td></tr>
    <tr><td align="center" style="padding:28px 22px 8px">
      <p style="margin:0 0 14px;font-size:16px;line-height:1.5">Salut <strong>${prenom}</strong>,<br>on espère que tu es content·e de ton merch !</p>
      <span style="display:inline-block;padding:6px 14px;border-radius:20px;background:#f1eafd;color:#460186;font-size:12px;font-weight:700;letter-spacing:.5px">Commande ${esc(c.numero)}</span>
      <p style="margin:26px 0 14px;font-size:17px;font-weight:800">Ta note en un clic</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${etoiles}</tr></table>
    </td></tr>
    <tr><td align="center" style="padding:20px 22px 30px">
      <a href="${lien}" style="display:inline-block;padding:14px 30px;border-radius:30px;background:#460186;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none">Laisser un commentaire</a>
      <p style="margin:14px 0 0;font-size:12px;color:#8b7f9c">30 secondes, et ça nous aide pour la prochaine collection.</p>
    </td></tr>
    <tr><td align="center" style="padding:18px 22px;background:#faf8fe;border-top:1px solid #efeaf8;font-size:12px;color:#8b7f9c">
      Merci pour ton soutien,<br><strong style="color:#460186">l'équipe du BDE CREAD Lyon</strong><br>
      <a href="mailto:bdecreadien@gmail.com" style="color:#D2396D;text-decoration:none">bdecreadien@gmail.com</a>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`
}

Deno.serve(async () => {
  const apiKey = Deno.env.get('BREVO_API_KEY')
  if (!apiKey) return new Response('BREVO_API_KEY manquante', { status: 500 })

  const limite = new Date(Date.now() - 3600_000).toISOString()
  const res = await fetch(`${SB}/rest/v1/boutique_commandes?statut=eq.remise&avis_envoye_at=is.null&remise_at=lte.${limite}&email_acheteur=not.is.null&select=id,numero,nom_acheteur,email_acheteur,avis_token&order=remise_at&limit=80`, { headers })
  if (!res.ok) return new Response(await res.text(), { status: 500 })

  let envoyes = 0, echecs = 0
  for (const c of await res.json()) {
    // Réservé avant l'envoi : deux appels simultanés ne peuvent pas envoyer deux fois
    const pris = await fetch(`${SB}/rest/v1/boutique_commandes?id=eq.${c.id}&avis_envoye_at=is.null&statut=eq.remise`, {
      method: 'PATCH', headers, body: JSON.stringify({ avis_envoye_at: new Date().toISOString() }),
    })
    if (!pris.ok || !(await pris.json()).length) continue

    const r = await sendEmail(apiKey, {
      from: 'BDE CREAD Lyon <noreply@bdecreadien.fr>', to: [c.email_acheteur],
      subject: `Commande ${c.numero} remise : ton avis ?`, html: mail(c),
    }).catch(() => null)
    if (r?.ok) { envoyes++; continue }

    // Échec : libérée pour le prochain passage
    await fetch(`${SB}/rest/v1/boutique_commandes?id=eq.${c.id}`, { method: 'PATCH', headers, body: JSON.stringify({ avis_envoye_at: null }) })
    if (++echecs === 5) break
  }
  return Response.json({ envoyes, echecs })
})
