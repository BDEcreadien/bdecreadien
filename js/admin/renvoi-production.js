// TEMPORAIRE : renvoi du mail "Production lancée" aux commandes passées en production
// le 26/11 par l'ancien bouton, qui n'envoyait rien.
// À supprimer après usage : ce fichier et sa balise <script> dans admin.html et admin-v2.html.
(function () {
  // Vise les commandes en production non modifiées depuis le 26/11 à 23 h 14 (heure de Paris).
  // Après un envoi réussi, la commande est retouchée (la base met updated_at à maintenant)
  // et sort donc de la liste, sur tous les appareils.
  const AVANT = '2026-11-26T22:14:00Z';
  const bar = document.getElementById('btqa-bulk-bar');
  if (!bar) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'btqa-renvoi-production';
  btn.style.cssText = 'display:none;padding:7px 16px;background:white;color:#460186;border:2px solid #460186;border-radius:20px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit';
  bar.appendChild(btn);

  let running = false;
  const aRenvoyer = () => (_btqaCommandes || []).filter(c => c.statut === 'production' && Date.parse(c.updated_at) < Date.parse(AVANT));

  function afficher() {
    if (running) return;
    const n = aRenvoyer().length;
    btn.style.display = n ? '' : 'none';
    btn.textContent = `Renvoyer le mail de production (${n})`;
  }
  const majBarre = window.btqaUpdateBulkBar;
  window.btqaUpdateBulkBar = function () { majBarre(); afficher(); };
  afficher();

  btn.onclick = async () => {
    if (running) return;
    const cibles = aRenvoyer();
    if (!cibles.length) return;
    if (!confirm(`Envoyer le mail "Production lancée" pour ${cibles.length} commande(s) ? Garde cette page ouverte jusqu'à la fin de l'envoi.`)) return;

    running = true;
    const avertir = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', avertir);
    btn.disabled = true;
    const sb = window.Auth.sb;
    let envoyes = 0, ignores = 0, echecs = 0, serie = 0, arret = '';
    try {
      for (const [i, c] of cibles.entries()) {
        btn.textContent = `Envoi ${i + 1} / ${cibles.length}…`;
        // Vérification juste avant l'envoi : déjà traitée depuis un autre onglet ou appareil ?
        const { data, error } = await sb.from('boutique_commandes').select('id').eq('id', c.id).eq('statut', 'production').lt('updated_at', AVANT);
        if (!error && !data.length) { ignores++; continue; }
        const ok = !error && await fetch('/api/boutique-email-etape', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ commande_id: c.id, etape: 'production' }),
        }).then(r => r.ok).catch(() => false);
        if (!ok) {
          echecs++;
          if (++serie === 5) { arret = 'Envoi arrêté après 5 échecs de suite.'; break; }
          continue;
        }
        envoyes++; serie = 0;
        const maintenant = new Date().toISOString();
        const marque = await sb.from('boutique_commandes').update({ updated_at: maintenant }).eq('id', c.id).select('id');
        if (marque.error || !marque.data.length) {
          arret = `Arrêt : mail envoyé pour ${c.numero}, mais impossible de le mémoriser. Ne reclique pas avant vérification.`;
          break;
        }
        c.updated_at = maintenant;
      }
    } finally {
      running = false;
      window.removeEventListener('beforeunload', avertir);
      btn.disabled = false;
      btqaFilterTable();
      afficher();
    }

    const reste = aRenvoyer().length;
    alert([
      `${envoyes} e-mail(s) envoyé(s) sur ${cibles.length}.`,
      echecs ? `${echecs} échec(s).` : '',
      ignores ? `${ignores} commande(s) ignorée(s), déjà traitée(s).` : '',
      arret,
      reste && !arret.startsWith('Arrêt :') ? `${reste} commande(s) restante(s) : reclique sur le bouton pour réessayer.` : '',
    ].filter(Boolean).join('\n'));
  };
})();
