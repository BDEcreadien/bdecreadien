/* Avis reçus après remise (module Boutique, onglet Analytiques ; admin.html et admin-v2.html). Migration 084. */
const _btqaAvisNum = (a, b) => String(a.numero || '').localeCompare(String(b.numero || ''), 'fr', { numeric: true });
// « recent » : l'ordre de la requête
const BTQA_AVIS_TRIS = {
  recent: ['Plus récents', null],
  basses: ['Note : les plus basses', (a, b) => a.avis_note - b.avis_note || _btqaAvisNum(a, b)],
  hautes: ['Note : les plus hautes', (a, b) => b.avis_note - a.avis_note || _btqaAvisNum(a, b)],
  nom:    ['Nom (A à Z)', (a, b) => String(a.nom_acheteur || '').localeCompare(String(b.nom_acheteur || ''), 'fr', { sensitivity: 'base' })],
  numero: ['N° de commande', _btqaAvisNum],
};
let _btqaAvis = [], _btqaAvisTri = 'recent';

function btqaAvisLignes() {
  const esc = btqaWhoEsc, tri = BTQA_AVIS_TRIS[_btqaAvisTri][1];
  return (tri ? [..._btqaAvis].sort(tri) : _btqaAvis).map(c => `
    <div style="padding:10px 0;border-top:1px solid #eee9f6;font-size:13px">
      <span style="color:#FF741F;letter-spacing:1px">${'★'.repeat(c.avis_note)}<span style="color:#ddd8e8">${'★'.repeat(5 - c.avis_note)}</span></span>
      <b style="margin-left:8px">${esc(c.nom_acheteur || '')}</b> <span style="color:#999">${esc(c.numero || '')}</span>
      ${c.avis_commentaire ? `<div style="margin-top:4px;white-space:pre-wrap">${esc(c.avis_commentaire)}</div>` : ''}
    </div>`).join('') || '<div style="font-size:13px;color:#999">Aucun avis pour le moment.</div>';
}

function btqaAvisTrier(tri) {
  _btqaAvisTri = tri;
  document.getElementById('btqa-avis-liste').innerHTML = btqaAvisLignes();
}

async function btqaLoadAvis() {
  const box = document.getElementById('btqa-avis');
  if (!box) return;
  const { data, error } = await window.Auth.sb.from('boutique_commandes')
    .select('numero,nom_acheteur,avis_note,avis_commentaire,avis_envoye_at,avis_at')
    .not('avis_envoye_at', 'is', null).order('avis_at', { ascending: false, nullsFirst: false }).range(0, 4999);
  if (error) { box.textContent = 'Avis indisponibles : ' + error.message; return; }
  const avis = _btqaAvis = data.filter(c => c.avis_note);
  const moyenne = avis.length ? (avis.reduce((t, c) => t + c.avis_note, 0) / avis.length).toFixed(1).replace('.', ',') + ' / 5' : '—';
  const choix = Object.entries(BTQA_AVIS_TRIS).map(([v, [lib]]) => `<option value="${v}"${v === _btqaAvisTri ? ' selected' : ''}>${lib}</option>`).join('');
  box.innerHTML = `
    <div style="background:#fff;border:1px solid #d9d4e6;border-radius:14px;padding:16px 18px;margin-bottom:16px">
      <div style="display:flex;flex-wrap:wrap;gap:6px 18px;align-items:baseline">
        <b style="font-size:15px">Satisfaction</b><span style="font-size:22px;font-weight:800">${moyenne}</span>
        <span style="font-size:13px;color:#888">${avis.length} réponse(s) sur ${data.length} mail(s) envoyé(s)</span>
        <select onchange="btqaAvisTrier(this.value)" aria-label="Trier les avis" style="margin-left:auto;padding:6px 10px;border:1.5px solid #e2e8f0;border-radius:10px;font:inherit;font-size:13px;background:#fff">${choix}</select>
      </div>
      <div id="btqa-avis-liste" style="max-height:360px;overflow:auto;margin-top:10px">${btqaAvisLignes()}</div>
    </div>`;
}
