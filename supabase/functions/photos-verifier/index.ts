// Edge Function : photos-verifier
// Vérifie auprès de HelloAsso les commandes de photos en attente et passe en "payee" celles qui sont réglées.
// Appelée par les pages du site (jeton de l'utilisateur : le bureau vérifie tout, un étudiant ses commandes).
// Déployée avec --no-verify-jwt : l'authentification est faite ici.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { verifierPhotos } from '../_shared/photos.ts'

const ORIGINES = ['https://bdecreadien.fr', 'https://www.bdecreadien.fr']

Deno.serve(async (req) => {
  const origine = req.headers.get('origin') || ''
  const cors = {
    'Access-Control-Allow-Origin': ORIGINES.includes(origine) ? origine : ORIGINES[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  }
  const repondre = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: cors })
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return repondre({ error: 'Method not allowed' }, 405)

  const supa = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const jeton = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim()
  if (!jeton) return repondre({ error: 'Non autorisé' }, 401)
  const { data: u, error } = await supa.auth.getUser(jeton)
  if (error || !u?.user) return repondre({ error: 'Non autorisé' }, 401)
  const { data: profil } = await supa.from('profils').select('role, bureau').eq('id', u.user.id).maybeSingle()
  const bureau = !!profil?.bureau || profil?.role === 'admin'

  const corps = await req.json().catch(() => ({}))
  const commandeId = /^[0-9a-f-]{36}$/i.test(String(corps?.commande_id || '')) ? String(corps.commande_id) : undefined
  try {
    return repondre(await verifierPhotos(supa, { userId: bureau ? undefined : u.user.id, commandeId }, { audit: bureau }))
  } catch (e) {
    console.error('[photos-verifier]', e)
    return repondre({ error: 'Vérification impossible pour le moment' }, 502)
  }
})
