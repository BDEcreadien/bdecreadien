/* Préparation des commandes (module Boutique, partagé par admin.html et admin-v2.html)
   - Tableau de validation : une ligne par article, cochée par l'équipe, synchronisée en direct (Supabase Realtime)
   - Fiches de préparation PDF : compactes, pour imprimer
   S'appuie sur _btqaCommandes, btqaWhoEsc et btqaStatutLabel (définis par le module Boutique).
   Colonnes boutique_items.emballe_at / emballe_par : migration 080. */

const PREPA_STATUTS = ['payee', 'production', 'livraison', 'confirmee'];
const PREPA_SEUIL_CENTIMES = 5300; // au-delà, les lignes de la commande sont grisées
const PREPA_FILTRE = { q: '', statut: '', etat: 'afaire' };
let _prepaCanal = null, _prepaNom = '', _prepaVu = false;

// Les écocups sont remis à part : ils ne figurent ni sur les fiches ni dans le tableau
const prepaItems = c => (c.boutique_items || []).filter(it => !/ecocup/i.test(it.produit_nom || ''));
const prepaFait = it => !!it.emballe_at;
const prepaPret = c => { const l = prepaItems(c); return l.length > 0 && l.every(prepaFait); };
const prepaCmds = () => _btqaCommandes
  .filter(c => PREPA_STATUTS.includes(c.statut) && prepaItems(c).length)
  .sort((a, b) => String(a.numero || '').localeCompare(String(b.numero || ''), 'fr', { numeric: true }));
function prepaTrouver(id) {
  for (const c of _btqaCommandes) { const it = (c.boutique_items || []).find(i => i.id === id); if (it) return it; }
  return null;
}

// ── Tableau de validation ────────────────────────────────────────────────
const PREPA_CSS = `<style id="prepa-css">
  #btqr-prepa-body{--pa:var(--accent,#460186)}
  .prepa-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:12px}
  .prepa-tools input,.prepa-tools select{padding:8px 12px;border:1.5px solid #e2e8f0;border-radius:10px;font:inherit;font-size:13px;background:#fff}
  .prepa-tools input{flex:1;min-width:160px}
  .prepa-prog{display:flex;align-items:center;gap:10px;margin-bottom:12px;font-size:13px;font-weight:700}
  .prepa-prog i{flex:1;height:8px;border-radius:8px;background:#ece7f6;overflow:hidden;display:block}
  .prepa-prog i b{display:block;height:100%;background:#16a34a;border-radius:8px;transition:width .3s}
  .prepa-live{font-size:12px;font-weight:700;color:#16a34a;white-space:nowrap}
  .prepa-live.off{color:#d97706}
  .prepa-wrap{overflow:auto;max-height:70vh;border:1px solid #d9d4e6;border-radius:10px;background:#fff}
  .prepa-res{display:grid;grid-template-columns:auto auto;justify-content:start;border:1px solid #d9d4e6;border-radius:10px;overflow:hidden;margin-bottom:12px;font-size:13px;background:#fff}
  .prepa-res b,.prepa-res span{padding:7px 14px;border-bottom:1px solid #eee9f6}
  .prepa-res b{background:#f5f0ff;border-right:1px solid #eee9f6}
  .prepa-res b:nth-last-child(2),.prepa-res span:last-child{border-bottom:0}
  .prepa-t{width:100%;border-collapse:collapse;font-size:13px}
  .prepa-t th{position:sticky;top:0;background:#f5f0ff;text-align:left;padding:8px 10px;font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#6b5b8f;z-index:1;white-space:nowrap;border-bottom:1px solid #d9d4e6;border-right:1px solid #eee9f6}
  .prepa-t td{padding:5px 10px;border-bottom:1px solid #eee9f6;border-right:1px solid #f3f0f9;vertical-align:middle}
  .prepa-t tr.debut td{border-top:2px solid #d9cff0}
  .prepa-t tr:hover td{background:#faf8ff}
  .prepa-t td.prepa-n{width:38px;text-align:right;color:#a79fbd;font-size:11px;background:#faf8ff}
  .prepa-t tr.ok .prepa-art{color:#6b7c70}
  .prepa-st{appearance:none;-webkit-appearance:none;border:0;border-radius:7px;padding:4px 22px 4px 10px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;background:#ece9f3 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23777' stroke-width='1.5'/%3E%3C/svg%3E") no-repeat right 7px center;color:#555}
  .prepa-st.ok{background-color:#dcfce7;color:#15803d}
  .prepa-num{font-weight:800;color:var(--pa);white-space:nowrap}
  .prepa-tout{margin-left:8px;font-size:11px;font-weight:700;border:1px solid #d9cff0;background:#fff;color:var(--pa);border-radius:8px;padding:2px 8px;cursor:pointer}
  .prepa-qte{font-weight:800;text-align:right}
  .prepa-qui{font-size:11px;color:#8a8a8a;white-space:nowrap}
  .prepa-t tbody tr.gros td{background:#dfe1e6}
  .prepa-carte{text-align:center;width:60px}
  .prepa-carte input{width:18px;height:18px;accent-color:#16a34a;cursor:pointer;vertical-align:middle}
  .prepa-vide{padding:30px;text-align:center;color:#999}
</style>`;

async function btqaPrepaOuvrir() {
  if (!document.getElementById('prepa-css')) document.head.insertAdjacentHTML('beforeend', PREPA_CSS);
  const box = document.getElementById('btqr-prepa-body');
  if (!box) return;
  if (!box.dataset.init) {
    box.dataset.init = '1';
    const statuts = PREPA_STATUTS.map(s => `<option value="${s}">${btqaStatutLabel(s)}</option>`).join('');
    box.innerHTML = `
      <div class="prepa-res"><b>Articles validés</b><span id="prepa-art">0 / 0</span><b>Commandes prêtes</b><span id="prepa-cmd">0 / 0</span></div>
      <div class="prepa-prog"><span id="prepa-compte"></span><i><b id="prepa-barre" style="width:0"></b></i><span class="prepa-live off" id="prepa-live">○ Connexion…</span></div>
      <div class="prepa-tools">
        <input id="prepa-q" type="search" placeholder="Rechercher un numéro, un nom…" oninput="PREPA_FILTRE.q=this.value;btqaPrepaTableau()">
        <select onchange="PREPA_FILTRE.statut=this.value;btqaPrepaTableau()"><option value="">Tous les statuts</option>${statuts}</select>
        <select onchange="PREPA_FILTRE.etat=this.value;btqaPrepaTableau()">
          <option value="afaire">À préparer</option><option value="pret">Prêtes</option><option value="tout">Toutes</option></select>
      </div>
      <div class="prepa-wrap"><div id="prepa-table"></div></div>`;
  }
  try { const p = await Auth.getProfil(); _prepaNom = (p && p.prenom) || 'Membre'; } catch (_) {}
  btqaPrepaTableau();
  prepaAbonner();
  if (!_prepaVu) { _prepaVu = true; document.addEventListener('visibilitychange', () => { if (!document.hidden) prepaSynchro(); }); }
}

function btqaPrepaTableau() {
  const zone = document.getElementById('prepa-table');
  if (!zone) return;
  const f = PREPA_FILTRE, q = f.q.trim().toLowerCase();
  const vues = prepaCmds().filter(c =>
    (!f.statut || c.statut === f.statut) &&
    (f.etat === 'tout' || (f.etat === 'pret') === prepaPret(c)) &&
    (!q || `${c.numero} ${c.nom_acheteur} ${c.email_acheteur}`.toLowerCase().includes(q)));
  if (!vues.length) {
    zone.innerHTML = `<div class="prepa-vide">${f.etat === 'afaire' && !q && !f.statut ? 'Tout est préparé' : 'Aucune commande'}</div>`;
    prepaCompte();
    return;
  }
  const esc = btqaWhoEsc;
  let n = 0;
  const lignes = vues.map(c => prepaItems(c).map((it, k) => `
    <tr class="${k === 0 ? 'debut' : ''}${prepaFait(it) ? ' ok' : ''}${c.total_centimes > PREPA_SEUIL_CENTIMES ? ' gros' : ''}" data-id="${it.id}" data-cmd="${c.id}" >
      <td class="prepa-n">${++n}</td>
      <td>${k === 0 ? `<span class="prepa-num">${esc(c.numero)}</span><button class="prepa-tout" onclick="event.stopPropagation();btqaPrepaTout('${c.id}')" title="Cocher tous les articles de la commande">tout</button>` : ''}</td>
      <td>${k === 0 ? esc(c.nom_acheteur || '—') : ''}</td>
      <td class="prepa-art"><b>${esc(it.produit_nom)}</b></td>
      <td>${esc(it.design_nom || '')}</td>
      <td>${esc(it.couleur || '')}</td>
      <td><b>${esc(it.taille || '')}</b></td>
      <td class="prepa-qte">${it.quantite || 1}</td>
      <td class="prepa-carte">${k === 0 ? `<input type="checkbox" aria-label="Carte" data-carte="${c.id}" ${c.carte_at ? 'checked' : ''} title="${prepaCarteQui(c)}" onchange="btqaPrepaCarte('${c.id}', this.checked)">` : ''}</td>
      <td><select class="prepa-st${prepaFait(it) ? ' ok' : ''}" onchange="btqaPrepaStatut('${it.id}',this.value==='ok')"><option value="">À emballer</option><option value="ok"${prepaFait(it) ? ' selected' : ''}>Validé</option></select></td>
      <td class="prepa-qui">${prepaQui(it)}</td>
    </tr>`).join('')).join('');
  zone.innerHTML = `<table class="prepa-t"><thead><tr><th></th><th>Commande</th><th>Nom</th><th>Article</th><th>Design</th><th>Couleur</th><th>Taille</th><th>Qté</th><th>Carte</th><th>Statut</th><th>Validé par</th></tr></thead><tbody>${lignes}</tbody></table>`;
  prepaCompte();
}

function prepaQui(it) {
  if (!it.emballe_at) return '';
  const d = new Date(it.emballe_at);
  return btqaWhoEsc(it.emballe_par || '') + ' · ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function prepaCompte() {
  const toutes = prepaCmds(), pretes = toutes.filter(prepaPret).length;
  const arts = toutes.flatMap(prepaItems), a = document.getElementById('prepa-art'), cm = document.getElementById('prepa-cmd');
  if (a) a.textContent = `${arts.filter(prepaFait).length} / ${arts.length}`;
  if (cm) cm.textContent = `${pretes} / ${toutes.length}`;
  const t = document.getElementById('prepa-compte'), b = document.getElementById('prepa-barre');
  if (t) t.textContent = `${pretes} / ${toutes.length} commandes prêtes`;
  if (b) b.style.width = (toutes.length ? Math.round(pretes / toutes.length * 100) : 0) + '%';
}

// Met à jour une ligne sans reconstruire le tableau (la liste ne saute pas sous les doigts)
function prepaPatch(it) {
  const tr = document.querySelector(`#prepa-table tr[data-id="${it.id}"]`);
  if (tr) {
    tr.classList.toggle('ok', prepaFait(it));
    const sel = tr.querySelector('.prepa-st');
    sel.value = prepaFait(it) ? 'ok' : '';
    sel.classList.toggle('ok', prepaFait(it));
    tr.querySelector('.prepa-qui').innerHTML = prepaQui(it);
  }
  prepaCompte();
}

async function prepaEcrire(items, fait) {
  const maintenant = new Date().toISOString();
  const avant = items.map(it => [it.emballe_at, it.emballe_par]);
  items.forEach(it => { it.emballe_at = fait ? maintenant : null; it.emballe_par = fait ? _prepaNom : null; prepaPatch(it); });
  const { error } = await Auth.sb.from('boutique_items')
    .update({ emballe_at: fait ? maintenant : null, emballe_par: fait ? _prepaNom : null })
    .in('id', items.map(it => it.id));
  if (error) {
    items.forEach((it, i) => { it.emballe_at = avant[i][0]; it.emballe_par = avant[i][1]; prepaPatch(it); });
    if (typeof showToast === 'function') showToast('Enregistrement impossible : ' + error.message, 'error');
  }
}
function btqaPrepaStatut(id, fait) { const it = prepaTrouver(id); if (it && prepaFait(it) !== fait) prepaEcrire([it], fait); }
function btqaPrepaBascule(id) { const it = prepaTrouver(id); if (it) prepaEcrire([it], !prepaFait(it)); }
function btqaPrepaTout(cmdId) {
  const c = _btqaCommandes.find(x => x.id === cmdId);
  if (!c) return;
  const l = prepaItems(c), fait = !l.every(prepaFait);
  prepaEcrire(l.filter(it => prepaFait(it) !== fait), fait);
}

// ── Case « Carte » (une par commande) ────────────────────────────────────
function prepaCarteQui(c) {
  if (!c.carte_at) return '';
  return btqaWhoEsc(c.carte_par || '') + ' · ' + new Date(c.carte_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
function prepaCartePatch(c) {
  btqaUpdateBulkBar(); // le bouton « Cartes cochées » suit les cases
  const box = document.querySelector(`#prepa-table input[data-carte="${c.id}"]`);
  if (!box) return;
  box.checked = !!c.carte_at;
  box.title = c.carte_at ? `${c.carte_par || ''} · ${new Date(c.carte_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : '';
}
function prepaCarteRecue(n) {
  const c = _btqaCommandes.find(x => x.id === n.id);
  if (!c || (c.carte_at || null) === (n.carte_at || null)) return;
  c.carte_at = n.carte_at; c.carte_par = n.carte_par; prepaCartePatch(c);
}
async function btqaPrepaCarte(cmdId, coche) {
  const c = _btqaCommandes.find(x => x.id === cmdId);
  if (!c) return;
  const avant = [c.carte_at, c.carte_par];
  c.carte_at = coche ? new Date().toISOString() : null; c.carte_par = coche ? _prepaNom : null; prepaCartePatch(c);
  const { error } = await Auth.sb.from('boutique_commandes').update({ carte_at: c.carte_at, carte_par: c.carte_par }).eq('id', cmdId);
  if (error) {
    [c.carte_at, c.carte_par] = avant; prepaCartePatch(c);
    if (typeof showToast === 'function') showToast('Enregistrement impossible : ' + error.message, 'error');
  }
}

// ── Synchronisation entre membres ────────────────────────────────────────
async function prepaSynchro() {
  if (!document.getElementById('prepa-table')) return;
  Auth.sb.from('boutique_commandes').select('id,carte_at,carte_par').range(0, 4999).then(({ data }) => (data || []).forEach(prepaCarteRecue));
  const { data } = await Auth.sb.from('boutique_items').select('id,emballe_at,emballe_par').range(0, 4999);
  (data || []).forEach(n => {
    const it = prepaTrouver(n.id);
    if (it && (it.emballe_at || null) !== (n.emballe_at || null)) { it.emballe_at = n.emballe_at; it.emballe_par = n.emballe_par; prepaPatch(it); }
  });
}
function prepaAbonner() {
  if (_prepaCanal || !Auth.sb.channel) return;
  _prepaCanal = Auth.sb.channel('btq-prepa')
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'boutique_items' }, p => {
      const n = p.new, it = prepaTrouver(n.id);
      if (!it || (it.emballe_at || null) === (n.emballe_at || null)) return;
      it.emballe_at = n.emballe_at; it.emballe_par = n.emballe_par; prepaPatch(it);
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'boutique_commandes' }, p => prepaCarteRecue(p.new))
    .subscribe(statut => {
      const live = document.getElementById('prepa-live');
      const ok = statut === 'SUBSCRIBED';
      if (live) { live.textContent = ok ? '● En direct' : '○ Reconnexion…'; live.classList.toggle('off', !ok); }
      if (ok) prepaSynchro();
    });
}

// ── Fiches de préparation PDF ────────────────────────────────────────────
// Deux colonnes remplies carte par carte (mesurées), police réduite : le moins de pages possible. Seules les commandes pas encore entièrement validées.
function btqaExportFichesPDF(btn) {
  const cmds = prepaCmds().filter(c => !prepaPret(c));
  if (!cmds.length) { alert('Aucune commande à préparer'); return; }
  const esc = btqaWhoEsc;
  const nom = (window.BDE && BDE.get('nom', '')) || 'BDE';
  const date = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  // d = densité : pv = marge verticale des lignes (px), gap = espace entre cartes (mm), f = échelle du texte
  const carte = (c, d) => {
    const px = v => +(v * d.f).toFixed(2) + 'px';
    const box = `<span style="display:inline-block;width:${px(9)};height:${px(9)};border:1.3px solid #333;border-radius:2px;flex:0 0 auto"></span>`;
    const l = prepaItems(c).map(it => `
      <div style="display:flex;align-items:center;gap:5px;padding:${d.pv}px 5px;border-top:1px solid #e6e0f2;font-size:${px(8.5)};line-height:1.2">
        ${box}<b style="flex:1;min-width:0">${esc(it.produit_nom)}</b>
        <span style="color:#555">${[it.design_nom, it.couleur].filter(Boolean).map(esc).join(' · ')}</span>
        <b style="width:${px(20)};text-align:center;font-size:${px(9.5)}">${esc(it.taille || '')}</b>
        <b style="width:${px(18)};text-align:right;font-size:${px(10)}">×${it.quantite || 1}</b>
      </div>`).join('');
    return `<div style="margin:0 0 ${d.gap}mm;border:1px solid #b9aedb;border-radius:4px;overflow:hidden;background:#fff">
      <div style="display:flex;gap:6px;padding:${d.pv}px 5px;background:#f1ecfb;font-size:${px(9)};line-height:1.2"><b style="color:#460186">${esc(c.numero)}</b><b>${esc(c.nom_acheteur || '—')}</b><span style="margin-left:auto;color:#777">${esc(btqaStatutLabel(c.statut))}</span></div>
      ${l}${c.notes ? `<div style="padding:${d.pv}px 5px;font-size:${px(8)};color:#92400e;background:#fffbeb;border-top:1px solid #fde68a">Note : ${esc(c.notes)}</div>` : ''}
    </div>`;
  };
  // De la plus grande à la normale : on agrandit autant que possible sans dépasser le nombre pair de pages
  const NORMALE = { pv: 2, gap: 2.5, f: 1 };
  const DENSITES = [
    { pv: 4, gap: 3.2, f: 1.24 }, { pv: 3.5, gap: 3, f: 1.2 }, { pv: 3.2, gap: 3, f: 1.16 },
    { pv: 3, gap: 2.8, f: 1.12 }, { pv: 2.8, gap: 2.6, f: 1.08 }, { pv: 2.5, gap: 2.5, f: 1.04 },
  ];

  const texte = btn ? btn.textContent : '';
  if (btn) { btn.textContent = '⏳ Génération…'; btn.disabled = true; }
  const fin = () => { if (btn) { btn.textContent = texte; btn.disabled = false; } };
  function doExport() {
    // Mise en page : mesure chaque carte puis remplit deux colonnes page par page (pas de blanc entre cartes)
    const el = document.createElement('div');
    el.style.cssText = 'width:196mm;margin:0 auto;background:white;font-family:Arial,sans-serif';
    const colW = 'width:96.75mm';
    el.innerHTML = `<div id="_pp" style="height:100mm;width:1px;position:absolute"></div><div id="_pm" style="${colW};position:absolute;visibility:hidden"></div>`;
    document.body.appendChild(el);
    const mm = el.querySelector('#_pp').offsetHeight / 100;
    const maxH = 270 * mm;
    const repartir = d => {
      const cartes = cmds.map(c => carte(c, d)), zone = el.querySelector('#_pm');
      zone.innerHTML = cartes.join('');
      // hauteur réelle de chaque carte, espace du dessous compris (sinon le bas des pages est tronqué)
      const hs = [...zone.children].map(n => n.getBoundingClientRect().height + parseFloat(getComputedStyle(n).marginBottom));
      const pages = [];
      let pg = null;
      const nouvelle = () => { pg = [{ h: 0, c: [] }, { h: 0, c: [] }]; pages.push(pg); };
      nouvelle();
      cartes.forEach((html, i) => {
        let col = pg[0].h <= pg[1].h ? pg[0] : pg[1];
        if (col.h + hs[i] > maxH) col = pg[0] === col ? pg[1] : pg[0];
        if (col.h + hs[i] > maxH) { nouvelle(); col = pg[0]; }
        col.c.push(html); col.h += hs[i];
      });
      return pages;
    };
    let pages = repartir(NORMALE);
    const cible = pages.length + (pages.length % 2); // pair (recto verso), jamais plus serré que la normale
    for (const d of DENSITES) {
      const essai = repartir(d);
      if (essai.length <= cible) { pages = essai; break; }
    }
    el.innerHTML = pages.map(p => `<div style="height:${maxH}px;width:196mm;display:flex;gap:2.5mm;align-items:flex-start;background:#fff;font-family:Arial,sans-serif">${p.map(c => `<div style="${colW}">${c.c.join('')}</div>`).join('')}</div>`).join('');
    const options = {
      margin: [13, 7, 6, 7],
      filename: `fiches-preparation-${new Date().toISOString().slice(0, 10)}.pdf`,
      html2canvas: { scale: 2.5, useCORS: true, logging: false, scrollX: 0, scrollY: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    };
    // Une page = un rendu séparé : aucun découpage automatique, donc aucun encadré à cheval sur deux pages
    const feuilles = [...el.children];
    let travail = html2pdf().set(options).from(feuilles[0]).toPdf();
    feuilles.slice(1).forEach(f => {
      travail = travail.get('pdf').then(pdf => { pdf.addPage(); }).from(f).toContainer().toCanvas().toPdf();
    });
    travail.get('pdf').then(pdf => {
      const total = pdf.internal.getNumberOfPages();
      for (let i = 1; i <= total; i++) {
        pdf.setPage(i);
        pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10); pdf.setTextColor(70, 1, 134);
        pdf.text(`${nom} - Fiches de préparation`, 7, 7);
        pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(150, 150, 150);
        pdf.text(`${date} · ${cmds.length} commande${cmds.length > 1 ? 's' : ''}`, 7, 11);
        pdf.text(`${i} / ${total}`, 203, 7, { align: 'right' });
      }
    }).save().then(() => { document.body.removeChild(el); fin(); }).catch(e => { el.remove(); fin(); alert('Erreur : ' + e.message); });
  }
  if (window.html2pdf) { doExport(); return; }
  const s = document.createElement('script');
  s.src = '/html2pdf.bundle.min.js';
  s.onload = doExport;
  s.onerror = () => { fin(); alert('Impossible de charger le générateur de PDF.'); };
  document.head.appendChild(s);
}
