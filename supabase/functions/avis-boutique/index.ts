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
  const etoiles = [1, 2, 3, 4, 5].map(n =>
    `<a href="${lien}&n=${n}" style="display:inline-block;padding:0 5px;font-size:38px;line-height:1;color:#FF741F;text-decoration:none">&#9733;<span style="display:block;font-size:12px;color:#999">${n}</span></a>`).join('')
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:16px;background:white;font-family:sans-serif">
<div style="max-width:560px;margin:0 auto;border:1px solid #ebe6f5;border-radius:16px;overflow:hidden;color:#1a0030">
  <div style="background:linear-gradient(135deg,#460186,#D2396D,#FF741F);padding:20px 24px;text-align:center;color:white">
    <p style="margin:0;font-size:10px;letter-spacing:4px;text-transform:uppercase">BDE CREAD Lyon</p>
    <h1 style="margin:6px 0 0;font-size:22px">Commande remise</h1>
  </div>
  <div style="padding:24px;text-align:center">
    <p style="margin:0 0 6px">Salut <strong>${esc((c.nom_acheteur || '').split(' ')[0])}</strong>, ta commande <strong>${esc(c.numero)}</strong> t'a été remise.</p>
    <p style="margin:0 0 16px;font-size:17px;font-weight:700">Tu es satisfait·e ?</p>
    <div>${etoiles}</div>
    <p style="margin:22px 0 0"><a href="${lien}" style="display:inline-block;padding:11px 22px;border-radius:24px;background:#460186;color:white;text-decoration:none;font-weight:700;font-size:14px">Laisser un commentaire</a></p>
  </div>
</div>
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
