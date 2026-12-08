/* Avis reçus après remise (module Boutique, onglet Analytiques ; admin.html et admin-v2.html). Migration 084. */
async function btqaLoadAvis() {
  const box = document.getElementById('btqa-avis');
  if (!box) return;
  const { data, error } = await window.Auth.sb.from('boutique_commandes')
    .select('numero,nom_acheteur,avis_note,avis_commentaire,avis_envoye_at,avis_at')
    .not('avis_envoye_at', 'is', null).order('avis_at', { ascending: false, nullsFirst: false }).range(0, 4999);
  if (error) { box.textContent = 'Avis indisponibles : ' + error.message; return; }
  const avis = data.filter(c => c.avis_note), esc = btqaWhoEsc;
  const moyenne = avis.length ? (avis.reduce((t, c) => t + c.avis_note, 0) / avis.length).toFixed(1).replace('.', ',') + ' / 5' : '—';
  const lignes = avis.map(c => `
    <div style="padding:10px 0;border-top:1px solid #eee9f6;font-size:13px">
      <span style="color:#FF741F;letter-spacing:1px">${'★'.repeat(c.avis_note)}<span style="color:#ddd8e8">${'★'.repeat(5 - c.avis_note)}</span></span>
      <b style="margin-left:8px">${esc(c.nom_acheteur || '')}</b> <span style="color:#999">${esc(c.numero || '')}</span>
      ${c.avis_commentaire ? `<div style="margin-top:4px;white-space:pre-wrap">${esc(c.avis_commentaire)}</div>` : ''}
    </div>`).join('');
  box.innerHTML = `
    <div style="background:#fff;border:1px solid #d9d4e6;border-radius:14px;padding:16px 18px;margin-bottom:16px">
      <div style="display:flex;flex-wrap:wrap;gap:6px 18px;align-items:baseline">
        <b style="font-size:15px">Satisfaction</b><span style="font-size:22px;font-weight:800">${moyenne}</span>
        <span style="font-size:13px;color:#888">${avis.length} réponse(s) sur ${data.length} mail(s) envoyé(s)</span>
      </div>
      <div style="max-height:360px;overflow:auto;margin-top:10px">${lignes || '<div style="font-size:13px;color:#999">Aucun avis pour le moment.</div>'}</div>
    </div>`;
}
