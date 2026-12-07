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
    .qr-new{display:grid;grid-template-columns:1fr 1fr 1.5fr auto;gap:10px;align-items:end}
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
    .qr-logo{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;cursor:pointer;width:fit-content}
    .qr-logo input{width:16px;height:16px;accent-color:#460186}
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
        <div class="qr-champ"><label>Lien du QR (ne le change pas une fois imprimé)</label>
          <div class="qr-url"><span>bdecreadien.fr/qr/</span><input class="qr-zone-in" id="qr-slug-${c.id}" value="${qrEsc(c.slug)}" style="flex:1;min-width:0;padding:5px 8px;font-weight:700;color:#460186"> <button class="qr-btn" onclick="qrCopier('${c.id}')">Copier</button></div></div>
        <div class="qr-champ"><label>Destination (modifiable à tout moment)</label>
          <input class="qr-zone-in" type="url" id="qr-dest-${c.id}" value="${qrEsc(c.destination)}" placeholder="https://..."></div>
        <label class="qr-logo"><input type="checkbox" ${c.logo ? 'checked' : ''} onchange="qrLogoChange('${c.id}', this.checked)"> Logo au centre</label>
        <div class="qr-actions">
          <button class="qr-btn plein" onclick="qrSauver('${c.id}')">Enregistrer</button>
          <button class="qr-btn" onclick="qrTelecharger('${c.id}')">Télécharger PNG</button>
          <button class="qr-btn" onclick="qrActif('${c.id}', ${!c.actif})">${c.actif ? 'Désactiver' : 'Réactiver'}</button>
          <button class="qr-btn danger" onclick="qrSupprimer('${c.id}')">Supprimer</button>
        </div>
      </div>
    </div>`).join('');
  zone.innerHTML = `
    <div class="params-card">
      <h3>Nouveau QR code</h3>
      <div class="qr-new">
        <div><label>Nom</label><input class="qr-zone-in" id="qr-new-nom" placeholder="Affiche Gala, flyer rentrée…"></div>
        <div><label>Lien : bdecreadien.fr/qr/…</label><input class="qr-zone-in" id="qr-new-slug" placeholder="gala (vide = automatique)"></div>
        <div><label>Destination</label><input class="qr-zone-in" type="url" id="qr-new-dest" placeholder="https://..."></div>
        <button class="qr-btn plein" style="padding:10px 18px" onclick="qrCreer()">Créer</button>
      </div>
      <label class="qr-logo" style="margin-top:10px"><input type="checkbox" id="qr-new-logo" checked> Logo au centre</label>
    </div>
    ${cartes || '<div class="qr-vide">Aucun QR code</div>'}`;
  _qrCodes.forEach(c => qrDessiner(document.getElementById('qr-cv-' + c.id), qrUrl(c), c.logo));
}

function qrSlugAleatoire() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), n => a[n % a.length]).join('');
}
const qrSlugNet = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const qrErr = e => /duplicate|unique/i.test(e.message) ? 'Ce lien est déjà utilisé par un autre QR code' : 'Erreur : ' + e.message;
const qrUrlValide = u => /^https?:\/\/\S+$/i.test(u);

async function qrCreer() {
  const nom = document.getElementById('qr-new-nom').value.trim();
  const dest = document.getElementById('qr-new-dest').value.trim();
  if (!nom) return qrToast('Donne un nom au QR code', 'error');
  if (!qrUrlValide(dest)) return qrToast('La destination doit commencer par https://', 'error');
  const slug = qrSlugNet(document.getElementById('qr-new-slug').value) || qrSlugAleatoire();
  if (slug.length < 2) return qrToast('Le lien doit faire au moins 2 caractères', 'error');
  const { error } = await Auth.sb.from('qr_codes').insert({ slug, nom, destination: dest, logo: document.getElementById('qr-new-logo').checked });
  if (error) return qrToast(qrErr(error), 'error');
  qrToast('QR code créé', 'success');
  qrCharger();
}

async function qrSauver(id) {
  const nom = document.getElementById('qr-nom-' + id).value.trim();
  const dest = document.getElementById('qr-dest-' + id).value.trim();
  if (!nom) return qrToast('Le nom ne peut pas être vide', 'error');
  if (!qrUrlValide(dest)) return qrToast('La destination doit commencer par https://', 'error');
  const c = _qrCodes.find(x => x.id === id);
  const slug = qrSlugNet(document.getElementById('qr-slug-' + id).value);
  if (slug.length < 2) return qrToast('Le lien doit faire au moins 2 caractères', 'error');
  if (c && slug !== c.slug && !confirm(`Changer le lien en /qr/${slug} ?\nUn QR déjà imprimé avec l'ancien lien ne fonctionnera plus.`)) return;
  const { error } = await Auth.sb.from('qr_codes').update({ nom, destination: dest, slug }).eq('id', id);
  if (error) return qrToast(qrErr(error), 'error');
  if (c) { c.nom = nom; c.destination = dest; c.slug = slug; }
  qrToast('Enregistré', 'success');
  qrRendre();
}

async function qrLogoChange(id, logo) {
  const c = _qrCodes.find(x => x.id === id);
  if (!c) return;
  const { error } = await Auth.sb.from('qr_codes').update({ logo }).eq('id', id);
  if (error) { qrToast('Erreur : ' + error.message, 'error'); return qrCharger(); }
  c.logo = logo;
  qrDessiner(document.getElementById('qr-cv-' + id), qrUrl(c), logo);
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
    s.src = 'https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js';
    s.onload = ok; s.onerror = () => ko(new Error('Bibliothèque QR indisponible'));
    document.head.appendChild(s);
  });
}
function qrLogo() {
  return new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = '/assets/Logo.png'; });
}

// QR léger : peu de carrés (correction d'erreur minimale, Q seulement quand un logo est posé dessus),
// dessiné module par module à taille entière (net en petit comme en grand) avec la marge blanche obligatoire.
async function qrDessiner(canvas, url, avecLogo = true, cible = 800) {
  if (!canvas) return;
  try { await qrChargerLib(); } catch (e) { return; }
  const tmp = document.createElement('div');
  const q = new QRCode(tmp, { text: url, width: 64, height: 64, correctLevel: avecLogo ? QRCode.CorrectLevel.Q : QRCode.CorrectLevel.L });
  const o = q._oQRCode, n = o.getModuleCount();
  const marge = 4, cell = Math.max(1, Math.floor(cible / (n + marge * 2))), taille = cell * (n + marge * 2);
  canvas.width = canvas.height = taille;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, taille, taille);
  ctx.fillStyle = '#1a1a2e';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (o.isDark(r, c)) ctx.fillRect((c + marge) * cell, (r + marge) * cell, cell, cell);
  tmp.remove();
  if (!avecLogo) return;
  const logo = await qrLogo();
  if (!logo) return;
  // zone logo : nombre impair de modules, ~20 % de la largeur
  let m = Math.round(n * 0.2); if (m % 2 === 0) m++;
  const ls = m * cell, x = ((n - m) / 2 + marge) * cell, pad = Math.max(1, Math.round(cell * 0.6));
  ctx.fillStyle = '#fff'; ctx.fillRect(x, x, ls, ls);
  ctx.drawImage(logo, x + pad, x + pad, ls - pad * 2, ls - pad * 2);
}

async function qrTelecharger(id) {
  const c = _qrCodes.find(x => x.id === id);
  if (!c) return;
  const cv = document.createElement('canvas');
  await qrDessiner(cv, qrUrl(c), c.logo, 1200);
  const a = document.createElement('a');
  a.download = `qr-${c.slug}.png`;
  a.href = cv.toDataURL('image/png');
  a.click();
}
