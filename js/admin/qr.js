/* BDE Admin — QR codes dynamiques (partagé par admin.html et admin-v2.html)
   Chaque code vit dans la table qr_codes (migration 081) : bdecreadien.fr/qr/<slug> redirige vers `destination`,
   modifiable sans réimprimer. L'ancien /qr (déjà imprimé) est le code « principal ». */

const QR_BASE = 'https://bdecreadien.fr';
let _qrCodes = [];

const qrEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const qrUrl = c => QR_BASE + (c.slug === 'principal' ? '/qr' : '/qr/' + c.slug);
const qrToast = (m, t) => (typeof showToast === 'function' ? showToast(m, t) : alert(m));

async function initQrPage() {
  if (typeof adminRenderHero === 'function') {
    adminRenderHero('step-qr', {
      icon: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="5" y="5" width="3" height="3" fill="currentColor" stroke="none"/><rect x="16" y="5" width="3" height="3" fill="currentColor" stroke="none"/><rect x="5" y="16" width="3" height="3" fill="currentColor" stroke="none"/><path d="M14 14h3v3h-3zM17 17h3v3h-3zM14 20h3"/></svg>',
      title: 'QR codes dynamiques',
      sub: 'Plusieurs QR codes, destination modifiable sans réimpression'
    });
  }
  qrInjecterCss();
  await qrCharger();
}

function qrInjecterCss() {
  if (document.getElementById('qr-css')) return;
  document.head.insertAdjacentHTML('beforeend', `<style id="qr-css">
    #step-qr{max-width:860px!important}
    .qr-new{display:grid;grid-template-columns:1fr 2fr auto;gap:10px;align-items:end}
    .qr-new label,.qr-champ label{display:block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#6b7280;margin-bottom:4px}
    .qr-zone-in{width:100%;padding:9px 12px;border:1.5px solid #e2e8f0;border-radius:10px;font:inherit;font-size:14px;background:#fff;box-sizing:border-box}
    .qr-card{display:flex;gap:18px;align-items:flex-start}
    .qr-card.off{opacity:.6}
    .qr-img{flex:0 0 150px;text-align:center}
    .qr-img canvas{width:150px;height:150px;border-radius:10px;box-shadow:0 2px 10px rgba(0,0,0,.12)}
    .qr-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px}
    .qr-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
    .qr-top input{flex:1;min-width:160px;font-weight:800;font-size:15px}
    .qr-stat{font-size:12px;color:#6b7280;white-space:nowrap}
    .qr-url{display:flex;align-items:center;gap:8px;font-size:13px;background:#f5f0ff;border-radius:8px;padding:6px 10px}
    .qr-url b{color:#460186;overflow-wrap:anywhere}
    .qr-btn{border:1.5px solid #d9cff0;background:#fff;color:#460186;border-radius:9px;padding:6px 12px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap}
    .qr-btn.plein{background:linear-gradient(90deg,#460186,#fb6d4e);color:#fff;border:0}
    .qr-btn.danger{color:#dc2626;border-color:#fecaca}
    .qr-actions{display:flex;gap:8px;flex-wrap:wrap}
    .qr-vide{text-align:center;color:#999;padding:24px}
    @media(max-width:640px){.qr-new{grid-template-columns:1fr}.qr-card{flex-direction:column;align-items:center}.qr-body{width:100%}}
  </style>`);
}

async function qrCharger() {
  const zone = document.getElementById('qr-zone');
  const { data, error } = await Auth.sb.from('qr_codes').select('*').order('created_at', { ascending: true });
  if (error) { zone.innerHTML = `<div class="params-card"><p style="color:#dc2626">Erreur : ${qrEsc(error.message)}</p></div>`; return; }
  _qrCodes = data || [];
  qrRendre();
}

function qrRendre() {
  const zone = document.getElementById('qr-zone');
  const cartes = _qrCodes.map(c => `
    <div class="params-card qr-card${c.actif ? '' : ' off'}" data-id="${c.id}">
      <div class="qr-img"><canvas id="qr-cv-${c.id}"></canvas></div>
      <div class="qr-body">
        <div class="qr-top">
          <input class="qr-zone-in" value="${qrEsc(c.nom)}" id="qr-nom-${c.id}" aria-label="Nom">
          <span class="qr-stat">${c.scans} scan${c.scans > 1 ? 's' : ''}${c.dernier_scan ? ' · dernier ' + new Date(c.dernier_scan).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}</span>
        </div>
        <div class="qr-url">QR imprimé : <b>${qrEsc(qrUrl(c).replace('https://', ''))}</b> <button class="qr-btn" onclick="qrCopier('${c.id}')">Copier</button></div>
        <div class="qr-champ"><label>Destination (modifiable à tout moment)</label>
          <input class="qr-zone-in" type="url" id="qr-dest-${c.id}" value="${qrEsc(c.destination)}" placeholder="https://..."></div>
        <div class="qr-actions">
          <button class="qr-btn plein" onclick="qrSauver('${c.id}')">Enregistrer</button>
          <button class="qr-btn" onclick="qrTelecharger('${c.id}')">Télécharger PNG</button>
          <button class="qr-btn" onclick="qrActif('${c.id}', ${!c.actif})">${c.actif ? 'Désactiver' : 'Réactiver'}</button>
          ${c.slug === 'principal' ? '' : `<button class="qr-btn danger" onclick="qrSupprimer('${c.id}')">Supprimer</button>`}
        </div>
      </div>
    </div>`).join('');
  zone.innerHTML = `
    <div class="params-card">
      <h3>Nouveau QR code</h3>
      <div class="qr-new">
        <div><label>Nom</label><input class="qr-zone-in" id="qr-new-nom" placeholder="Affiche Gala, flyer rentrée…"></div>
        <div><label>Destination</label><input class="qr-zone-in" type="url" id="qr-new-dest" placeholder="https://..."></div>
        <button class="qr-btn plein" style="padding:10px 18px" onclick="qrCreer()">Créer</button>
      </div>
    </div>
    ${cartes || '<div class="qr-vide">Aucun QR code</div>'}`;
  _qrCodes.forEach(c => qrDessiner(document.getElementById('qr-cv-' + c.id), qrUrl(c)));
}

function qrSlugAleatoire() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), n => a[n % a.length]).join('');
}
const qrUrlValide = u => /^https?:\/\/\S+$/i.test(u);

async function qrCreer() {
  const nom = document.getElementById('qr-new-nom').value.trim();
  const dest = document.getElementById('qr-new-dest').value.trim();
  if (!nom) return qrToast('Donne un nom au QR code', 'error');
  if (!qrUrlValide(dest)) return qrToast('La destination doit commencer par https://', 'error');
  const { error } = await Auth.sb.from('qr_codes').insert({ slug: qrSlugAleatoire(), nom, destination: dest });
  if (error) return qrToast('Erreur : ' + error.message, 'error');
  qrToast('QR code créé', 'success');
  qrCharger();
}

async function qrSauver(id) {
  const nom = document.getElementById('qr-nom-' + id).value.trim();
  const dest = document.getElementById('qr-dest-' + id).value.trim();
  if (!nom) return qrToast('Le nom ne peut pas être vide', 'error');
  if (!qrUrlValide(dest)) return qrToast('La destination doit commencer par https://', 'error');
  const { error } = await Auth.sb.from('qr_codes').update({ nom, destination: dest }).eq('id', id);
  if (error) return qrToast('Erreur : ' + error.message, 'error');
  const c = _qrCodes.find(x => x.id === id); if (c) { c.nom = nom; c.destination = dest; }
  qrToast('Enregistré, le QR imprimé suit la nouvelle destination', 'success');
}

async function qrActif(id, actif) {
  const { error } = await Auth.sb.from('qr_codes').update({ actif }).eq('id', id);
  if (error) return qrToast('Erreur : ' + error.message, 'error');
  qrCharger();
}

async function qrSupprimer(id) {
  const c = _qrCodes.find(x => x.id === id);
  if (!c || !confirm(`Supprimer « ${c.nom} » ?\nLe QR imprimé renverra alors vers l'accueil du site. Action définitive.`)) return;
  const { error } = await Auth.sb.from('qr_codes').delete().eq('id', id);
  if (error) return qrToast('Erreur : ' + error.message, 'error');
  qrCharger();
}

function qrCopier(id) {
  const c = _qrCodes.find(x => x.id === id);
  if (c && navigator.clipboard) navigator.clipboard.writeText(qrUrl(c)).then(() => qrToast('Lien copié', 'success'));
}

// ── Génération du QR (avec logo au centre) ───────────────────────────────
function qrChargerLib() {
  if (typeof QRCode !== 'undefined') return Promise.resolve();
  return new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
    s.onload = ok; s.onerror = () => ko(new Error('Bibliothèque QR indisponible'));
    document.head.appendChild(s);
  });
}
function qrLogo() {
  return new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = '/assets/Logo.png'; });
}

async function qrDessiner(canvas, url, taille = 800) {
  if (!canvas) return;
  try { await qrChargerLib(); } catch (e) { return; }
  canvas.width = canvas.height = taille;
  const tmp = document.createElement('div');
  tmp.style.cssText = 'position:fixed;left:-9999px;top:-9999px';
  document.body.appendChild(tmp);
  new QRCode(tmp, { text: url, width: taille, height: taille, colorDark: '#1a1a2e', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.H });
  const src = tmp.querySelector('canvas') || tmp.querySelector('img');
  if (src && src.tagName === 'IMG' && !src.complete) await new Promise(r => { src.onload = r; });
  const ctx = canvas.getContext('2d');
  if (src) ctx.drawImage(src, 0, 0, taille, taille);
  tmp.remove();
  const logo = await qrLogo();
  if (!logo) return;
  const ls = Math.round(taille * 0.22), x = (taille - ls) / 2, pad = Math.round(taille * 0.018), r = ls / 4;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, x, ls, ls, r); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
  ctx.drawImage(logo, x + pad, x + pad, ls - pad * 2, ls - pad * 2);
}

async function qrTelecharger(id) {
  const c = _qrCodes.find(x => x.id === id);
  if (!c) return;
  const cv = document.createElement('canvas');
  await qrDessiner(cv, qrUrl(c), 1200);
  const a = document.createElement('a');
  a.download = `qr-${c.slug}.png`;
  a.href = cv.toDataURL('image/png');
  a.click();
}
