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
          <button class="qr-btn" onclick="qrDetails('${c.id}')">Détails</button>
          <button class="qr-btn" onclick="qrExporter('${c.id}')">Exporter</button>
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

// Détail des scans (table qr_scans, migration 085)
async function qrDetails(id) {
  const c = _qrCodes.find(x => x.id === id);
  if (!c) return;
  const { data, error, count } = await Auth.sb.from('qr_scans').select('scanne_le,visiteur,appareil,ville,pays', { count: 'exact' })
    .eq('qr_id', id).order('scanne_le', { ascending: false }).limit(1000);
  if (error) return qrToast('Erreur : ' + error.message, 'error');

  // Du plus ancien au plus récent, pour savoir si un téléphone avait déjà scanné
  const vus = new Set();
  const scans = data.slice().reverse().map(s => {
    const retour = vus.has(s.visiteur);
    vus.add(s.visiteur);
    return { ...s, date: new Date(s.scanne_le), retour };
  }).reverse();

  const compter = cle => Object.entries(scans.reduce((t, s) => { const k = cle(s); t[k] = (t[k] || 0) + 1; return t; }, {})).sort((a, b) => b[1] - a[1]);
  const jours = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 13 + i);
    return { d, n: scans.filter(s => s.date.toDateString() === d.toDateString()).length };
  });
  const max = Math.max(1, ...jours.map(j => j.n));
  const avant = c.scans - count;
  const repartition = (titre, lignes) => `<div><label>${titre}</label>${lignes.map(([k, n]) => `<div class="qr-d-ligne"><span>${qrEsc(k)}</span><b>${n}</b></div>`).join('')}</div>`;

  if (!document.getElementById('qr-css-det')) document.head.insertAdjacentHTML('beforeend', `<style id="qr-css-det">
    .qr-d label{display:block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#6b7280;margin:0 0 6px}
    .qr-d-chiffres,.qr-d-deux{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px}
    .qr-d-chiffres div{background:#f5f0ff;border-radius:12px;padding:12px;font-size:12px;color:#6b7280}
    .qr-d-chiffres b{display:block;font-size:26px;color:#460186}
    .qr-d-barres{display:grid;grid-template-columns:repeat(14,1fr);gap:4px;align-items:end;height:100px;margin-bottom:16px}
    .qr-d-barres div{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;font-size:10px;color:#6b7280}
    .qr-d-barres i{display:block;width:100%;background:#460186;border-radius:4px 4px 0 0}
    .qr-d-ligne{display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:3px 0;border-bottom:1px solid #f1f5f9}
    .qr-d table{width:100%;border-collapse:collapse;font-size:12px}
    .qr-d td{padding:6px 4px;border-bottom:1px solid #f1f5f9}
  </style>`);

  document.getElementById('qr-modal')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="qr-modal" style="position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:3000;display:flex;align-items:center;justify-content:center;padding:16px">
      <div class="qr-d" style="background:#fff;border-radius:16px;padding:22px;width:520px;max-width:100%;max-height:92vh;overflow:auto;font-family:inherit;color:#111">
        <h3 style="margin:0 0 14px;font-size:17px">Scans de « ${qrEsc(c.nom)} »</h3>
        ${count ? `
        <div class="qr-d-chiffres"><div><b>${count}</b>scans détaillés</div><div><b>${vus.size}</b>téléphones différents</div></div>
        <label>14 derniers jours</label>
        <div class="qr-d-barres">${jours.map(j => `<div title="${j.d.toLocaleDateString('fr-FR')} : ${j.n}">${j.n || ''}<i style="height:${j.n / max * 64}px"></i>${j.d.getDate()}</div>`).join('')}</div>
        <div class="qr-d-deux">${repartition('Appareil', compter(s => s.appareil || 'Inconnu'))}${repartition('Ville (approximative)', compter(s => s.ville || 'Inconnue').slice(0, 6))}</div>
        <label>Derniers scans</label>
        <table>${scans.slice(0, 50).map(s => `<tr><td>${s.date.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>${qrEsc(s.appareil || '')}</td><td>${qrEsc(s.ville || '')}${s.pays && s.pays !== 'FR' ? ' (' + qrEsc(s.pays) + ')' : ''}</td><td style="color:#6b7280">${s.retour ? 'déjà venu' : 'nouveau'}</td></tr>`).join('')}</table>`
        : '<p style="color:#6b7280;font-size:14px">Aucun scan détaillé pour le moment. Le détail s\'affiche à partir du prochain scan.</p>'}
        ${avant > 0 ? `<p style="color:#6b7280;font-size:12px;margin:12px 0 0">${avant} scan${avant > 1 ? 's' : ''} fait${avant > 1 ? 's' : ''} avant le suivi détaillé : seul le total les compte.</p>` : ''}
        <div style="text-align:right;margin-top:16px"><button class="qr-btn plein" style="padding:8px 18px" onclick="document.getElementById('qr-modal').remove()">Fermer</button></div>
      </div>
    </div>`);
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

// ── Matrice du QR ────────────────────────────────────────────────────────
// QR léger : peu de carrés (correction d'erreur minimale, Q seulement quand un logo est posé dessus).
// Chaque rendu (canvas, SVG, PDF) dessine module par module : net à toute taille, avec la marge blanche obligatoire.
const QR_MARGE = 4;
async function qrMatrice(url, avecLogo) {
  await qrChargerLib();
  const tmp = document.createElement('div');
  const q = new QRCode(tmp, { text: url, width: 64, height: 64, correctLevel: avecLogo ? QRCode.CorrectLevel.Q : QRCode.CorrectLevel.L });
  const o = q._oQRCode, n = o.getModuleCount();
  tmp.remove();
  let m = 0;
  if (avecLogo) { m = Math.round(n * 0.2); if (m % 2 === 0) m++; }
  const z0 = (n - m) / 2;
  const dark = (r, c) => o.isDark(r, c) && !(m && r >= z0 && r < z0 + m && c >= z0 && c < z0 + m);
  const logo = avecLogo ? await qrLogo() : null;
  return { n, m, z0, dark, logo: logo && m ? logo : null };
}
const QR_COULEURS = { noir: '#1a1a2e', blanc: '#ffffff', violet: '#460186' };
const qrOpt = o => ({ couleur: (o && o.couleur) || QR_COULEURS.noir, fond: o && o.fond === 'transparent' ? null : '#ffffff' });

async function qrDessiner(canvas, url, avecLogo = true, cible = 800, opts) {
  if (!canvas) return;
  let M; try { M = await qrMatrice(url, avecLogo); } catch (e) { return; }
  const { couleur, fond } = qrOpt(opts);
  const cell = Math.max(1, Math.floor(cible / (M.n + QR_MARGE * 2))), taille = cell * (M.n + QR_MARGE * 2);
  canvas.width = canvas.height = taille;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, taille, taille);
  if (fond) { ctx.fillStyle = fond; ctx.fillRect(0, 0, taille, taille); }
  ctx.fillStyle = couleur;
  for (let r = 0; r < M.n; r++) for (let c = 0; c < M.n; c++) if (M.dark(r, c)) ctx.fillRect((c + QR_MARGE) * cell, (r + QR_MARGE) * cell, cell, cell);
  if (M.logo) {
    const ls = M.m * cell, x = (M.z0 + QR_MARGE) * cell, pad = Math.max(1, Math.round(cell * 0.6));
    ctx.drawImage(M.logo, x + pad, x + pad, ls - pad * 2, ls - pad * 2);
  }
}

function qrSvg(M, opts) {
  const { couleur, fond } = qrOpt(opts), t = M.n + QR_MARGE * 2;
  let d = '';
  for (let r = 0; r < M.n; r++) {
    let c = 0;
    while (c < M.n) {
      if (!M.dark(r, c)) { c++; continue; }
      let e = c; while (e < M.n && M.dark(r, e)) e++;
      d += `M${c + QR_MARGE} ${r + QR_MARGE}h${e - c}v1h-${e - c}z`;
      c = e;
    }
  }
  let img = '';
  if (M.logo) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    cv.getContext('2d').drawImage(M.logo, 0, 0, 256, 256);
    const pad = 0.6, x = M.z0 + QR_MARGE + pad, w = M.m - pad * 2;
    img = `<image x="${x}" y="${x}" width="${w}" height="${w}" href="${cv.toDataURL('image/png')}"/>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" width="${t * 10}" height="${t * 10}" shape-rendering="crispEdges">${fond ? `<rect width="${t}" height="${t}" fill="${fond}"/>` : ''}<path d="${d}" fill="${couleur}"/>${img}</svg>`;
}

// PDF vectoriel écrit à la main : modules en rectangles, logo en JPEG (page carrée de 150 mm)
function qrPdf(M, opts) {
  const { couleur, fond } = qrOpt(opts), W = 425.2, t = M.n + QR_MARGE * 2, k = W / t;
  const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
  const f = v => v.toFixed(2);
  let cs = '';
  if (fond) cs += `${rgb(fond)} rg 0 0 ${f(W)} ${f(W)} re f\n`;
  cs += `${rgb(couleur)} rg\n`;
  for (let r = 0; r < M.n; r++) {
    let c = 0;
    while (c < M.n) {
      if (!M.dark(r, c)) { c++; continue; }
      let e = c; while (e < M.n && M.dark(r, e)) e++;
      cs += `${f((c + QR_MARGE) * k)} ${f(W - (r + QR_MARGE + 1) * k)} ${f((e - c) * k)} ${f(k)} re\n`;
      c = e;
    }
  }
  cs += 'f\n';
  let jpg = null;
  if (M.logo) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 300;
    const g = cv.getContext('2d'); g.fillStyle = fond || '#ffffff'; g.fillRect(0, 0, 300, 300); g.drawImage(M.logo, 0, 0, 300, 300);
    jpg = Uint8Array.from(atob(cv.toDataURL('image/jpeg', 0.92).split(',')[1]), ch => ch.charCodeAt(0));
    const x = (M.z0 + QR_MARGE + 0.6) * k, w = (M.m - 1.2) * k;
    cs += `q ${f(w)} 0 0 ${f(w)} ${f(x)} ${f(W - x - w)} cm /Im1 Do Q\n`;
  }
  const enc = new TextEncoder(), parts = [], off = [];
  let len = 0;
  const push = b => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); len += u.length; };
  push('%PDF-1.4\n');
  const obj = (i, body, bin) => { off[i] = len; push(`${i} 0 obj\n${body}`); if (bin) { push(bin); push('\nendstream'); } push('\nendobj\n'); };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(W)} ${f(W)}] /Contents 4 0 R /Resources << ${jpg ? '/XObject << /Im1 5 0 R >>' : ''} >> >>`);
  obj(4, `<< /Length ${enc.encode(cs).length} >>\nstream\n${cs}endstream`);
  if (jpg) obj(5, `<< /Type /XObject /Subtype /Image /Width 300 /Height 300 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg);
  const nb = jpg ? 5 : 4, xref = len;
  push(`xref\n0 ${nb + 1}\n0000000000 65535 f \n` + Array.from({ length: nb }, (_, i) => String(off[i + 1]).padStart(10, '0') + ' 00000 n \n').join(''));
  push(`trailer\n<< /Size ${nb + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  const out = new Uint8Array(len); let p = 0; parts.forEach(u => { out.set(u, p); p += u.length; });
  return new Blob([out], { type: 'application/pdf' });
}

// ── Fenêtre d'export ─────────────────────────────────────────────────────
let _qrExp = null;
function qrExporter(id) {
  const c = _qrCodes.find(x => x.id === id);
  if (!c) return;
  _qrExp = { c, format: 'png', preset: 'noir', couleur: QR_COULEURS.noir, transparent: false };
  document.getElementById('qr-modal')?.remove();
  const sw = (k, label, col) => `<button type="button" class="qr-sw" data-k="${k}" onclick="qrExpCouleur('${k}')" title="${label}" style="background:${col}"></button>`;
  document.body.insertAdjacentHTML('beforeend', `
    <div id="qr-modal" style="position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:3000;display:flex;align-items:center;justify-content:center;padding:16px">
      <div style="background:#fff;border-radius:16px;padding:22px;width:420px;max-width:100%;max-height:92vh;overflow:auto;font-family:inherit">
        <h3 style="margin:0 0 14px;font-size:17px">Exporter « ${qrEsc(c.nom)} »</h3>
        <div id="qr-prev-bg" style="display:flex;justify-content:center;padding:14px;border-radius:12px;background:#f3f4f6;margin-bottom:14px"><canvas id="qr-prev" style="width:200px;height:200px"></canvas></div>
        <div class="qr-champ"><label>Format</label>
          <div class="qr-seg" id="qr-seg-f">${['png', 'svg', 'pdf'].map(f => `<button type="button" data-f="${f}" onclick="qrExpFormat('${f}')">${f.toUpperCase()}</button>`).join('')}</div></div>
        <div class="qr-champ" style="margin-top:12px"><label>Couleur</label>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            ${sw('noir', 'Noir', QR_COULEURS.noir)}${sw('blanc', 'Blanc', '#fff')}${sw('violet', 'Violet BDE', QR_COULEURS.violet)}
            <label class="qr-sw" data-k="perso" title="Autre couleur" style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red);position:relative;cursor:pointer"><input type="color" value="#e11d48" oninput="qrExpPerso(this.value)" style="opacity:0;position:absolute;inset:0;width:100%;height:100%;cursor:pointer"></label>
          </div></div>
        <label class="qr-logo" style="margin-top:12px"><input type="checkbox" id="qr-exp-transp" onchange="qrExpTransp(this.checked)"> Fond transparent</label>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:18px">
          <button class="qr-btn" onclick="document.getElementById('qr-modal').remove()">Annuler</button>
          <button class="qr-btn plein" style="padding:8px 18px" onclick="qrExpTelecharger()">Télécharger</button>
        </div>
      </div>
    </div>`);
  if (!document.getElementById('qr-css-exp')) document.head.insertAdjacentHTML('beforeend', `<style id="qr-css-exp">
    .qr-seg{display:inline-flex;border:1.5px solid #d9cff0;border-radius:10px;overflow:hidden}
    .qr-seg button{border:0;background:#fff;padding:7px 18px;font:inherit;font-size:13px;font-weight:700;color:#460186;cursor:pointer}
    .qr-seg button.on{background:#460186;color:#fff}
    .qr-sw{width:32px;height:32px;border-radius:50%;border:2px solid #d1d5db;cursor:pointer;padding:0;display:inline-block;box-sizing:border-box}
    .qr-sw.on{outline:3px solid #460186;outline-offset:2px}
  </style>`);
  qrExpMaj();
}
function qrExpFormat(f) { _qrExp.format = f; qrExpMaj(); }
function qrExpCouleur(k) {
  _qrExp.preset = k; _qrExp.couleur = QR_COULEURS[k];
  if (k === 'blanc') _qrExp.transparent = true;
  qrExpMaj();
}
function qrExpPerso(v) { _qrExp.preset = 'perso'; _qrExp.couleur = v; qrExpMaj(); }
function qrExpTransp(v) { _qrExp.transparent = v; qrExpMaj(); }
function qrExpMaj() {
  const e = _qrExp;
  document.querySelectorAll('#qr-seg-f button').forEach(b => b.classList.toggle('on', b.dataset.f === e.format));
  document.querySelectorAll('#qr-modal .qr-sw').forEach(b => b.classList.toggle('on', b.dataset.k === e.preset));
  const t = document.getElementById('qr-exp-transp');
  t.checked = e.transparent;
  t.disabled = e.preset === 'blanc';
  // un QR blanc ne se voit que sur fond sombre : l'aperçu le simule
  document.getElementById('qr-prev-bg').style.background = e.transparent ? (e.preset === 'blanc' ? '#1a1a2e' : 'repeating-conic-gradient(#e5e7eb 0 25%,#fff 0 50%) 0 0/16px 16px') : '#f3f4f6';
  qrDessiner(document.getElementById('qr-prev'), qrUrl(e.c), e.c.logo, 400, { couleur: e.couleur, fond: e.transparent ? 'transparent' : null });
}
async function qrExpTelecharger() {
  const e = _qrExp, c = e.c, opts = { couleur: e.couleur, fond: e.transparent ? 'transparent' : null };
  let blob;
  try {
    if (e.format === 'png') {
      const cv = document.createElement('canvas');
      await qrDessiner(cv, qrUrl(c), c.logo, 1600, opts);
      blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    } else {
      const M = await qrMatrice(qrUrl(c), c.logo);
      blob = e.format === 'svg' ? new Blob([qrSvg(M, opts)], { type: 'image/svg+xml' }) : qrPdf(M, opts);
    }
  } catch (err) { return qrToast('Export impossible : ' + err.message, 'error'); }
  const a = document.createElement('a');
  a.download = `qr-${c.slug}.${e.format}`;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  document.getElementById('qr-modal')?.remove();
}
