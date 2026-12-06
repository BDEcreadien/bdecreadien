// Photos de classe : validation d'un paiement (mail compris) et vérification directe auprès de HelloAsso.
// Utilisé par helloasso-webhook (notification), photos-verifier (pages du site) et helloasso-sync (toutes les heures).
import { sendEmail } from './mail.ts'

const HA_BASE = 'https://api.helloasso.com'
const FROM = 'BDE CREAD Lyon <noreply@bdecreadien.fr>'
const SITE = 'https://bdecreadien.fr'

function escapeHtml(s: string) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Passe la commande de "en_attente" à "payee" et envoie le mail. Retourne false si elle ne l'était plus
// (déjà validée : la même commande peut être signalée par plusieurs chemins).
export async function validerCommandePhotos(supa: any, commandeId: string): Promise<boolean> {
  const { data: maj, error } = await supa.from('photos_commandes')
    .update({ statut: 'payee', paye_le: new Date().toISOString() })
    .eq('id', commandeId).eq('statut', 'en_attente')
    .select('id, prenom, email, total_centimes')
  if (error) { console.error('[photos] validation failed', commandeId, error); return false }
  const cmd = maj?.[0]
  if (!cmd) return false

  const cle = Deno.env.get('BREVO_API_KEY') || ''
  if (!cle || !cmd.email) return true
  const { data: items } = await supa.from('photos_commande_items')
    .select('quantite, photos_classes(periode, annee, classe, position)').eq('commande_id', cmd.id)
  const lignes = (items ?? []).filter((i: any) => i.photos_classes)
    .sort((a: any, b: any) => (a.photos_classes.classe + a.photos_classes.position).localeCompare(b.photos_classes.classe + b.photos_classes.position, 'fr', { numeric: true }))
    .map((i: any) => `<li style="margin:4px 0">Classe ${escapeHtml(i.photos_classes.classe)}, photo ${i.photos_classes.position}${i.quantite > 1 ? ` <b>× ${i.quantite}</b>` : ''} <span style="color:#999">(${escapeHtml(i.photos_classes.periode)})</span></li>`).join('')
  const montant = (cmd.total_centimes / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
  const html = `<!DOCTYPE html><html><head><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>
<body style="margin:0;padding:16px;background:white;font-family:sans-serif;color-scheme:light">
<div style="max-width:560px;margin:0 auto;border:1px solid #ebe6f5;border-radius:16px;overflow:hidden;color:#1a0030">
  <div style="background:linear-gradient(135deg,#460186 0%,#D2396D 50%,#FF741F 100%);padding:14px 24px;text-align:center">
    <p style="margin:0 0 2px;color:rgba(255,255,255,.6);font-size:9px;letter-spacing:4px;text-transform:uppercase">BDE CREAD LYON</p>
    <p style="margin:0;color:white;font-size:30px;font-weight:900;letter-spacing:2px;font-family:Impact,'Arial Narrow',Arial,sans-serif">PHOTOS DE CLASSE</p>
  </div>
  <div style="background:white;padding:24px 28px">
    <p style="margin:0 0 8px;font-size:15px">Salut <strong>${escapeHtml(cmd.prenom)}</strong>,</p>
    <p style="margin:0 0 16px;font-size:17px;font-weight:700;color:#16a34a">Ta commande est confirmée !</p>
    <p style="margin:0 0 8px;font-size:14px;color:#444">Ton paiement a bien été reçu. Tu as commandé :</p>
    <ul style="margin:0 0 16px;padding-left:20px;font-size:14px;color:#1a0030">${lignes}</ul>
    <div style="background:#f9f5ff;border-radius:12px;padding:14px 20px;margin-bottom:16px">
      <p style="margin:0 0 4px;font-size:12px;color:#999;text-transform:uppercase;letter-spacing:0.5px">Montant payé</p>
      <p style="margin:0;font-size:24px;font-weight:800;color:#460186">${montant}</p>
    </div>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#444">Tes photos seront remises en tirage papier : on te prévient dès qu'elles sont prêtes.</p>
    <p style="margin:20px 0 0;font-size:12px;color:#bbb;border-top:1px solid #f0e8ff;padding-top:14px">
      Une question ? <a href="mailto:bdecreadien@gmail.com" style="color:#D2396D;text-decoration:none">bdecreadien@gmail.com</a>
      &nbsp;·&nbsp;<a href="${SITE}" style="color:#D2396D;text-decoration:none">bdecreadien.fr</a>
    </p>
  </div>
</div>
</body></html>`
  const res = await sendEmail(cle, { from: FROM, to: [cmd.email], subject: 'Photos de classe : ta commande est confirmée', html }).catch(() => null)
  if (!res?.ok) console.error('[photos] confirmation email failed', cmd.id, res?.status)
  return true
}

async function jetonHelloAsso(): Promise<string> {
  const res = await fetch(`${HA_BASE}/oauth2/token`, {
    method: 'POST',
    headers: { 'User-Agent': 'BDECreadien/1.0', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: Deno.env.get('HELLOASSO_CLIENT_ID') || '',
      client_secret: Deno.env.get('HELLOASSO_CLIENT_SECRET') || '',
    }),
  })
  if (!res.ok) throw new Error(`HelloAsso OAuth: ${res.status}`)
  return (await res.json()).access_token
}

// Interroge HelloAsso pour les commandes encore en attente (30 derniers jours) et les passe en payée si le paiement est autorisé.
// HelloAsso ne renvoie la commande d'une intention de paiement que si le paiement est autorisé.
// audit : contrôle aussi les commandes déjà payées ou remises, et signale celles que HelloAsso ne connaît pas comme payées.
export async function verifierPhotos(supa: any, filtre: { userId?: string; commandeId?: string } = {}, options: { audit?: boolean } = {}) {
  const statuts = options.audit ? ['en_attente', 'payee', 'remise'] : ['en_attente']
  let requete = supa.from('photos_commandes').select('id, prenom, nom, statut, total_centimes, checkout_intent_id')
    .in('statut', statuts).not('checkout_intent_id', 'is', null)
    .gte('created_at', new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString())
  if (filtre.userId) requete = requete.eq('user_id', filtre.userId)
  if (filtre.commandeId) requete = requete.eq('id', filtre.commandeId)
  const { data: liste, error } = await requete.order('created_at', { ascending: false }).limit(100)
  if (error) throw error
  const bilan = { verifiees: 0, validees: 0, erreurs: 0, confirmees: 0, anomalies: [] as any[] }
  if (!liste?.length) return bilan

  const jeton = await jetonHelloAsso()
  const org = Deno.env.get('HELLOASSO_ORG_SLUG') || 'bde-creadien'
  const echec = ['Refused', 'Canceled', 'Error', 'Abandoned', 'Refunded']
  for (const c of liste) {
    const res = await fetch(`${HA_BASE}/v5/organizations/${org}/checkout-intents/${encodeURIComponent(c.checkout_intent_id)}`, {
      headers: { 'User-Agent': 'BDECreadien/1.0', Accept: 'application/json', Authorization: `Bearer ${jeton}` },
    }).catch(() => null)
    if (!res?.ok) { bilan.erreurs++; console.error('[photos] checkout intent', c.id, res?.status); continue }
    bilan.verifiees++
    const commande = (await res.json())?.order
    const paiements: any[] = commande?.payments ?? []
    const paye = !!commande && !(paiements.length && paiements.every(p => echec.includes(p.state)))
    if (c.statut === 'en_attente') {
      if (paye && await validerCommandePhotos(supa, c.id)) bilan.validees++
    } else if (paye) {
      bilan.confirmees++
    } else {
      bilan.anomalies.push({ id: c.id, prenom: c.prenom, nom: c.nom, statut: c.statut, total_centimes: c.total_centimes })
    }
  }
  return bilan
}
