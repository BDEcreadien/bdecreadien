// Commande de photos de classe : crée la commande (prix calculé en base) puis le paiement HelloAsso.
// Body : { items: [{ id: uuid, qte: 1 à 10 }, ...] } ; Authorization : jeton Supabase de l'étudiant connecté.

const SITE = 'https://bdecreadien.fr';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: 'Configuration manquante' }, 500);
  const SB = env.SUPABASE_URL;
  const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
  const service = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

  const jwt = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!jwt) return json({ error: 'Connecte-toi pour commander' }, 401);
  const userRes = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${jwt}` } });
  if (!userRes.ok) return json({ error: 'Session expirée, reconnecte-toi' }, 401);

  const body = await request.json().catch(() => ({}));
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const items = Array.isArray(body.items) ? body.items.map(i => ({ id: String(i?.id), qte: Number(i?.qte) })) : [];
  if (!items.length || items.length > 30 || !items.every(i => UUID.test(i.id) && Number.isInteger(i.qte) && i.qte >= 1 && i.qte <= 10)) {
    return json({ error: 'Sélection invalide' }, 400);
  }

  // Création de la commande avec les droits de l'étudiant : le prix est calculé par la base
  const rpc = await fetch(`${SB}/rest/v1/rpc/photos_commander`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_items: items }),
  });
  const commande = await rpc.json().catch(() => null);
  if (!rpc.ok || !commande?.id) {
    console.error('[photos] commande refusée', rpc.status, commande?.code, commande?.message);
    // Seuls les messages écrits pour l'étudiant (erreurs levées par la fonction, code P0001) sont affichés
    return json({ error: commande?.code === 'P0001' && commande?.message ? commande.message : 'Commande impossible pour le moment, réessaie dans un instant' }, commande?.code === 'P0001' ? 400 : 502);
  }

  const annuler = () => fetch(`${SB}/rest/v1/photos_commandes?id=eq.${commande.id}`, {
    method: 'PATCH', headers: service, body: JSON.stringify({ statut: 'annulee' }),
  }).catch(() => {});

  if (commande.total_centimes < 100) { await annuler(); return json({ error: 'Montant invalide' }, 400); }

  const ha = await fetch(`${SB}/functions/v1/helloasso-checkout`, {
    method: 'POST',
    headers: service,
    body: JSON.stringify({
      totalAmountCents: commande.total_centimes,
      itemName: `Photos de classe (${commande.nb})`,
      backUrl: `${SITE}/photos?annule=1`,
      errorUrl: `${SITE}/photos?erreur=1`,
      returnUrl: `${SITE}/photos?commande=${commande.id}&confirme=1`,
      payer: { firstName: commande.prenom, lastName: commande.nom, email: commande.email },
      metadata: { photos_commande_id: commande.id },
    }),
  }).then(r => r.json()).catch(() => null);

  if (!ha?.redirectUrl || !ha?.id) { await annuler(); return json({ error: 'Le paiement est momentanément indisponible, réessaie' }, 502); }

  // L'identifiant du paiement relie ensuite la notification HelloAsso à cette commande
  const maj = await fetch(`${SB}/rest/v1/photos_commandes?id=eq.${commande.id}`, {
    method: 'PATCH', headers: service, body: JSON.stringify({ checkout_intent_id: String(ha.id) }),
  }).catch(() => null);
  if (!maj?.ok) console.error('[photos] checkout_intent_id non enregistré', commande.id);

  return json({ redirectUrl: ha.redirectUrl, commande_id: commande.id, total_centimes: commande.total_centimes });
}
