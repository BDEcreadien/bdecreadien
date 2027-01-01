/* Trésorerie : analyses, contrôle, liaison des événements et bilans PDF.
   Chargé après le script de finances-v2.html, dont il partage la portée globale. */

const ORG_NOM = 'BDE CREAD Lyon';
const MOYENS_LIQUIDE = ['especes', 'sumup_cash'];

const somme = list => Math.round(list.reduce((s, t) => s + Number(t.montant), 0) * 100) / 100;
const recettesDe = list => somme(list.filter(t => Number(t.montant) > 0));
const depensesDe = list => -somme(list.filter(t => Number(t.montant) < 0));
const catLabel = k => CATEGORIES[k]?.label || k || 'Autre';
const soldeAu = date => _soldeInitial + somme(_all.filter(t => t.date >= getSchoolYearBounds().start && t.date <= date));

// ── Événements liés ───────────────────────────────────────────────
async function trouverOuCreerEvenement(titre, date, categorie) {
  const existant = _allEvenements.find(e => evKey(e.titre) === evKey(titre));
  if (existant) return existant.id;
  // Un événement d'une autre année scolaire n'est pas chargé : on le cherche en base avant de créer
  const { data: ailleurs } = await _sb.from('finance_evenements').select('id').ilike('titre', titre.replace(/[%_\\]/g, '\\$&')).limit(1);
  if (ailleurs?.length) return ailleurs[0].id;
  const { data: { user } } = await _sb.auth.getUser();
  const { data, error } = await _sb.from('finance_evenements')
    .insert({ titre, date, categorie_budget: EV_CATS[categorie] ? categorie : 'autre', created_by: user?.id })
    .select('*').single();
  if (error) { toast('Événement non créé : ' + error.message, 'error'); return null; }
  _allEvenements.push(data);
  toast(`Événement « ${esc(titre)} » créé`, 'success');
  return data.id;
}

function indiceEvenement() {
  const nom = document.getElementById('f-evenement').value.trim();
  const nouveau = nom && !_allEvenements.some(e => evKey(e.titre) === evKey(nom));
  document.getElementById('f-evenement-hint').textContent = nouveau ? 'Nouveau : il sera créé dans Événements.' : '';
}

// ── Analyses ──────────────────────────────────────────────────────
function nomTiers(t) {
  if (t.fournisseur) return t.fournisseur.trim().toUpperCase();
  return String(t.libelle || '').toUpperCase()
    .replace(/^(?:(?:CB|CARTE|VIR|VIREMENT|SEPA|INST|PRLV|RETRAIT|DAB)\b\s*)+/, '')
    .replace(/\b\d{2}\/\d{2}(\/\d{2,4})?\b/g, '')
    .replace(/\s+/g, ' ').trim() || 'SANS NOM';
}

function grouper(list, cle) {
  const groupes = new Map();
  for (const t of list) {
    const k = cle(t);
    if (k == null) continue;
    if (!groupes.has(k)) groupes.set(k, []);
    groupes.get(k).push(t);
  }
  return groupes;
}

function tableau(titre, entetes, lignes, vide) {
  const th = entetes.map((e, i) => `<th style="${i ? 'text-align:right' : ''}">${e}</th>`).join('');
  const corps = lignes.length
    ? lignes.map(l => `<tr>${l.map((c, i) => `<td style="${i ? 'text-align:right;white-space:nowrap' : ''}">${c}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="${entetes.length}" style="color:var(--text2)">${vide}</td></tr>`;
  return `<div class="card" style="margin-bottom:16px"><div class="card-header"><div class="card-title">${titre}</div></div>
    <div style="overflow-x:auto"><table class="tx-table"><thead><tr>${th}</tr></thead><tbody>${corps}</tbody></table></div></div>`;
}

const part = (v, total) => total ? `<div class="budget-bar-wrap" style="width:110px;display:inline-block;vertical-align:middle;margin-right:8px"><div class="budget-bar" style="width:${v / total * 100}%;background:var(--accent)"></div></div>${Math.round(v / total * 100)} %` : '—';
const signe = v => `<span style="color:${v < 0 ? 'var(--dep)' : 'var(--gain)'};font-weight:700">${evSigned(v)}</span>`;

function renderAnalyses() {
  const el = document.getElementById('analyses-container');
  if (!el) return;
  const depenses = _period.filter(t => Number(t.montant) < 0);
  const recettes = _period.filter(t => Number(t.montant) > 0);
  const totDep = depensesDe(_period), totRec = recettesDe(_period);

  const parCategorie = (list, total) => [...grouper(list, t => t.categorie || 'autre')]
    .map(([k, l]) => ({ k, n: l.length, v: Math.abs(somme(l)) }))
    .sort((a, b) => b.v - a.v)
    .map(g => [`${CATEGORIES[g.k]?.icon || '📎'} ${esc(catLabel(g.k))}`, g.n, formatEur(g.v), formatEur(g.v / g.n), part(g.v, total)]);

  const tiers = [...grouper(depenses, nomTiers)]
    .map(([k, l]) => ({ k, n: l.length, v: -somme(l) }))
    .sort((a, b) => b.v - a.v).slice(0, 15)
    .map(g => [esc(g.k), g.n, formatEur(g.v), formatEur(g.v / g.n), part(g.v, totDep)]);

  const evs = _allEvenements
    .filter(e => e.date >= evYmd(_dateStart) && e.date <= evYmd(_dateEnd))
    .map(e => ({ e, r: evReal(e), p: evForecastNet(e) }))
    .sort((a, b) => (b.r?.net ?? -Infinity) - (a.r?.net ?? -Infinity))
    .map(({ e, r, p }) => [
      esc(e.titre), r ? formatEur(r.rec) : '—', r ? formatEur(r.dep) : '—',
      r ? signe(r.net) : '—', r && p != null ? signe(r.net - p) : '—',
      r && r.dep ? Math.round(r.net / r.dep * 100) + ' %' : '—',
    ]);

  const sansEv = depenses.filter(t => !evOwnerId(t) && !_allEvenements.some(e => e.tx_montants_partiels?.[t.id] != null));

  el.innerHTML = `
    <div class="ev-stats">
      <div class="ev-stat"><div class="ev-stat-label">Dépense moyenne</div><div class="ev-stat-value ev-neg">${formatEur(depenses.length ? totDep / depenses.length : 0)}</div></div>
      <div class="ev-stat"><div class="ev-stat-label">Recette moyenne</div><div class="ev-stat-value ev-pos">${formatEur(recettes.length ? totRec / recettes.length : 0)}</div></div>
      <div class="ev-stat"><div class="ev-stat-label">Dépenses hors événement</div><div class="ev-stat-value ev-neg">${formatEur(depensesDe(sansEv))}</div></div>
    </div>
    ${tableau('Rentabilité par événement', ['Événement', 'Recettes', 'Dépenses', 'Résultat', 'Écart / prévu', 'Marge sur dépenses'], evs, 'Aucun événement sur la période.')}
    ${tableau('Dépenses par type', ['Catégorie', 'Nombre', 'Total', 'Moyenne', 'Part'], parCategorie(depenses, totDep), 'Aucune dépense sur la période.')}
    ${tableau('Recettes par type', ['Catégorie', 'Nombre', 'Total', 'Moyenne', 'Part'], parCategorie(recettes, totRec), 'Aucune recette sur la période.')}
    ${tableau('Où part l\'argent (15 premiers)', ['Commerçant / bénéficiaire', 'Achats', 'Total', 'Panier moyen', 'Part'], tiers, 'Aucune dépense sur la période.')}`;
}

// ── Contrôle ──────────────────────────────────────────────────────
let _banque = null;   // lignes du relevé, gardées en mémoire seulement

function lireCSV(texte) {
  const premiere = texte.split('\n').slice(0, 15).join('\n');
  const sep = [';', '\t', ','].sort((a, b) => premiere.split(b).length - premiere.split(a).length)[0];
  const lignes = [[]];
  let champ = '', guillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (c === '"') {
      if (guillemets && texte[i + 1] === '"') { champ += '"'; i++; } else guillemets = !guillemets;
    } else if (c === sep && !guillemets) { lignes.at(-1).push(champ); champ = ''; }
    else if (c === '\n' && !guillemets) { lignes.at(-1).push(champ); champ = ''; lignes.push([]); }
    else if (c !== '\r') champ += c;
  }
  lignes.at(-1).push(champ);
  return lignes;
}

function lireMontant(s) {
  let v = String(s || '').replace(/[^\d,.+\-−]/g, '').replace('−', '-');
  if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
  return v === '' ? null : Number(v);
}

function lireDate(s) {
  let m = String(s || '').trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = String(s || '').trim().match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : null;
}

function lireReleve(texte) {
  const lignes = lireCSV(texte.replace(/^﻿/, ''));
  const norme = s => String(s).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const iTete = lignes.findIndex(l => l.some(c => norme(c).startsWith('date')) && l.some(c => /montant|debit|credit/.test(norme(c))));
  if (iTete < 0) return null;
  const tete = lignes[iTete].map(norme);
  const col = re => tete.findIndex(c => re.test(c));
  const iDate = col(/^date/), iLib = col(/libelle|description|intitule|nature|detail/);
  const iMontant = col(/montant/), iDebit = col(/debit/), iCredit = col(/credit/);
  const out = [];
  for (const l of lignes.slice(iTete + 1)) {
    const date = lireDate(l[iDate]);
    let montant = iMontant >= 0 ? lireMontant(l[iMontant]) : null;
    if (montant == null) {
      const d = lireMontant(l[iDebit]), c = lireMontant(l[iCredit]);
      if (d != null || c != null) montant = (c || 0) - Math.abs(d || 0);
    }
    if (date && Number.isFinite(montant) && montant !== 0) out.push({ date, montant, libelle: (l[iLib] || '').trim() });
  }
  return out.length ? out : null;
}

async function importerReleve(input) {
  const fichier = input.files[0];
  input.value = '';
  if (!fichier) return;
  const octets = await fichier.arrayBuffer();
  let texte = new TextDecoder('utf-8').decode(octets);
  if (texte.includes('�')) texte = new TextDecoder('windows-1252').decode(octets);
  const lu = lireReleve(texte);
  if (!lu) { toast('Colonnes non reconnues : il faut une date et un montant (ou débit / crédit)', 'error'); return; }
  _banque = lu;
  renderControle();
}

const jours = (a, b) => Math.abs(new Date(a) - new Date(b)) / 86400000;

function rapprocher(banque) {
  const dates = banque.map(b => b.date).sort();
  const du = dates[0], au = dates.at(-1);
  const libres = _all.filter(t => !MOYENS_LIQUIDE.includes(t.moyen_paiement));
  const pris = new Set(), paires = [], restantes = [];
  // Les dates identiques d'abord, puis les plus proches (5 jours au maximum)
  let aTraiter = banque.map((b, i) => ({ ...b, i }));
  for (const ecartMax of [0, 2, 5]) {
    aTraiter = aTraiter.filter(b => {
      const t = libres
        .filter(x => !pris.has(x.id) && Math.round(x.montant * 100) === Math.round(b.montant * 100) && jours(x.date, b.date) <= ecartMax)
        .sort((x, y) => jours(x.date, b.date) - jours(y.date, b.date))[0];
      if (!t) return true;
      pris.add(t.id);
      paires.push({ b, t });
      return false;
    });
  }
  restantes.push(...aTraiter);
  return { du, au, paires, absentesDuSite: restantes, absentesDeLaBanque: libres.filter(t => !pris.has(t.id) && t.date >= du && t.date <= au) };
}

function anomalies() {
  const out = [];
  const vues = new Set();
  for (const a of _all) for (const b of _all) {
    if (a.id >= b.id || vues.has(b.id)) continue;
    if (Number(a.montant) === Number(b.montant) && jours(a.date, b.date) <= 1 && nomTiers(a) === nomTiers(b)) {
      vues.add(b.id);
      out.push({ titre: 'Doublon possible', texte: `${fmtDate(a.date)} et ${fmtDate(b.date)} · ${esc(a.libelle)} · ${evSigned(Number(a.montant))}`, action: `<button class="btn btn-secondary btn-sm" onclick="editTx('${b.id}')">Voir</button>` });
    }
  }
  for (const [nom, l] of grouper(_all.filter(t => t.evenement && !evOwnerId(t)), t => t.evenement.trim())) {
    out.push({ titre: 'Événement inexistant', texte: `« ${esc(nom)} » est saisi sur ${l.length} transaction(s)`, action: `<button class="btn btn-secondary btn-sm" data-nom="${esc(nom)}" onclick="creerDepuisControle(this.dataset.nom)">Créer</button>` });
  }
  const debutAnnee = getSchoolYearBounds().start;
  const depots = _all.filter(t => t.date >= debutAnnee && t.categorie === 'dépot_espèce' && Number(t.montant) > 0);
  const ventesLiquide = _all.filter(t => t.date >= debutAnnee && MOYENS_LIQUIDE.includes(t.moyen_paiement) && Number(t.montant) > 0);
  if (depots.length && ventesLiquide.length) {
    out.push({ titre: 'Espèces peut-être comptées deux fois', texte: `${ventesLiquide.length} recette(s) en espèces (${formatEur(somme(ventesLiquide))}) et ${depots.length} dépôt(s) d'espèces (${formatEur(somme(depots))}) sont tous comptés en recette.`, action: '' });
  }
  for (const r of _recur) {
    out.push({ titre: 'Récurrent non compté dans le solde', texte: `${esc(r.libelle)} · ${evSigned(Number(r.montant))} par mois. Seules les transactions comptent : vérifie que chaque mois est saisi.`, action: '' });
  }
  for (const t of _all) {
    if (t.date < debutAnnee) continue;
    if (_soldeInitial && Math.abs(Math.abs(Number(t.montant)) - _soldeInitial) < 0.005) out.push({ titre: 'Solde initial peut-être compté deux fois', texte: `${fmtDate(t.date)} · ${esc(t.libelle)} a le même montant que le solde initial`, action: `<button class="btn btn-secondary btn-sm" onclick="editTx('${t.id}')">Voir</button>` });
    if (!CATEGORIES[t.categorie]) out.push({ titre: 'Catégorie inconnue', texte: `${fmtDate(t.date)} · ${esc(t.libelle)} (${esc(t.categorie)})`, action: `<button class="btn btn-secondary btn-sm" onclick="editTx('${t.id}')">Corriger</button>` });
  }
  return out;
}

async function creerDepuisControle(nom) {
  const txs = _all.filter(t => t.evenement && t.evenement.trim() === nom && !evOwnerId(t));
  if (!txs.length) return;
  const premiere = [...txs].sort((a, b) => a.date.localeCompare(b.date))[0];
  const id = await trouverOuCreerEvenement(nom, premiere.date, premiere.categorie);
  if (!id) return;
  const { error } = await _sb.from('transactions').update({ finance_evenement_id: id }).in('id', txs.map(t => t.id));
  if (error) { toast('Erreur : ' + error.message, 'error'); return; }
  await loadAll();
  renderAll();
}

function ajouterDepuisReleve(i) {
  const b = _banque?.[i];
  if (!b) return;
  openDrawer();
  setTxType(b.montant > 0 ? 'gain' : 'dep');
  document.getElementById('f-libelle').value = b.libelle;
  document.getElementById('f-montant').value = Math.abs(b.montant);
  document.getElementById('f-date').value = b.date;
  document.getElementById('f-categorie').value = 'autre';
  document.getElementById('f-moyen').value = /^(vir|prlv)/i.test(b.libelle) ? 'virement' : 'cb';
}

function comparerSolde() {
  const el = document.getElementById('ctl-ecart');
  const reel = lireMontant(document.getElementById('ctl-solde').value);
  const date = document.getElementById('ctl-date').value;
  if (reel == null || !date) { el.innerHTML = ''; return; }
  const debut = getSchoolYearBounds().start;
  const liquide = somme(_all.filter(t => MOYENS_LIQUIDE.includes(t.moyen_paiement) && t.date >= debut && t.date <= date));
  const site = soldeAu(date);
  const ecart = Math.round((site - reel) * 100) / 100;
  const inexplique = Math.round((ecart - liquide) * 100) / 100;
  el.innerHTML = `<div class="ev-stats" style="margin:14px 0 0">
      <div class="ev-stat"><div class="ev-stat-label">Solde du site au ${fmtDate(date)}</div><div class="ev-stat-value">${evSigned(site)}</div></div>
      <div class="ev-stat"><div class="ev-stat-label">Écart avec le compte</div><div class="ev-stat-value ${ecart ? 'ev-neg' : 'ev-pos'}">${evSigned(ecart)}</div></div>
      <div class="ev-stat"><div class="ev-stat-label">Écart hors espèces</div><div class="ev-stat-value ${inexplique ? 'ev-neg' : 'ev-pos'}">${evSigned(inexplique)}</div></div>
    </div>
    <div style="font-size:12px;color:var(--text2);margin-top:8px">Les opérations saisies en espèces représentent ${evSigned(liquide)} : elles ne sont pas sur le compte tant qu'elles n'y sont pas déposées.</div>`;
}

function renderControle() {
  const el = document.getElementById('ctl-resultats');
  if (!el) return;
  const alertes = anomalies().map(a => [`<strong>${a.titre}</strong><div style="font-size:12px;color:var(--text2)">${a.texte}</div>`, a.action]);
  let releve = '';
  if (_banque) {
    const r = rapprocher(_banque);
    const decalees = r.paires.filter(p => p.b.date !== p.t.date);
    releve = `
      <div style="font-size:13px;margin:0 0 12px">Relevé du ${fmtDate(r.du)} au ${fmtDate(r.au)} : <strong>${r.paires.length}</strong> opérations retrouvées sur ${_banque.length}.</div>
      ${tableau(`Sur le compte, absentes du site (${r.absentesDuSite.length}) · ${evSigned(somme(r.absentesDuSite))}`, ['Opération', 'Montant', ''],
        r.absentesDuSite.map(b => [`${fmtDate(b.date)} · ${esc(b.libelle)}`, signe(b.montant), `<button class="btn btn-primary btn-sm" onclick="ajouterDepuisReleve(${b.i})">Ajouter</button>`]), 'Rien ne manque.')}
      ${tableau(`Sur le site, absentes du compte (${r.absentesDeLaBanque.length}) · ${evSigned(somme(r.absentesDeLaBanque))}`, ['Transaction', 'Montant', ''],
        r.absentesDeLaBanque.map(t => [`${fmtDate(t.date)} · ${esc(t.libelle)}`, signe(Number(t.montant)), `<button class="btn btn-secondary btn-sm" onclick="editTx('${t.id}')">Voir</button>`]), 'Rien en trop.')}
      ${decalees.length ? tableau(`Dates différentes (${decalees.length})`, ['Transaction', 'Date sur le compte', ''],
        decalees.map(p => [`${fmtDate(p.t.date)} · ${esc(p.t.libelle)}`, fmtDate(p.b.date), `<button class="btn btn-secondary btn-sm" onclick="editTx('${p.t.id}')">Corriger</button>`]), '') : ''}`;
    const champ = document.getElementById('ctl-date');
    if (!champ.value) champ.value = r.au;
    comparerSolde();
  }
  el.innerHTML = releve + tableau(`Anomalies détectées (${alertes.length})`, ['Point à vérifier', ''], alertes, 'Aucune anomalie.');
}

// ── Bilans PDF ────────────────────────────────────────────────────
// Les polices PDF de base ne gèrent ni les emojis ni le signe moins typographique
const pdfTxt = s => String(s ?? '').replace(/−/g, '-').replace(/[’]/g, "'").replace(/[^\x20-\x7E\xA0-\xFF€œŒ–—]/g, '').trim();
const pdfEur = v => (v < -0.004 ? '- ' : '') + formatEur(v).replace(/ /g, ' ');
const pdfSigne = v => (v > 0.004 ? '+ ' : '') + pdfEur(v);

function construireBilan(debut, fin, titre) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const ENCRE = [15, 23, 42], GRIS = [100, 116, 139], BLEU = [37, 99, 235], VERT = [22, 163, 74], ROUGE = [220, 38, 38];
  const txs = _all.filter(t => t.date >= debut && t.date <= fin).sort((a, b) => a.date.localeCompare(b.date));
  const veille = new Date(debut + 'T12:00:00');
  veille.setDate(veille.getDate() - 1);
  const ouverture = soldeAu(evYmd(veille));
  const rec = recettesDe(txs), dep = depensesDe(txs);

  doc.setFillColor(...ENCRE); doc.rect(0, 0, 210, 38, 'F');
  doc.setFillColor(...BLEU); doc.rect(0, 38, 210, 1.5, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text(pdfTxt(titre), 14, 18);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(`${ORG_NOM}  ·  du ${fmtDate(debut)} au ${fmtDate(fin)}`, 14, 28);
  doc.text(`Édité le ${new Date().toLocaleDateString('fr-FR')}`, 196, 28, { align: 'right' });

  [['Solde au début', ouverture, ENCRE], ['Recettes', rec, VERT], ['Dépenses', dep, ROUGE], ['Solde à la fin', ouverture + rec - dep, BLEU]]
    .forEach(([nom, v, couleur], i) => {
      const x = 14 + i * 46.5;
      doc.setDrawColor(226, 232, 240); doc.roundedRect(x, 47, 42.5, 22, 2, 2, 'S');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GRIS); doc.text(nom.toUpperCase(), x + 4, 55);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...couleur); doc.text(pdfEur(v), x + 4, 63.5);
    });

  let y = 80;
  const bloc = (nom, head, body, droite, options = {}) => {
    if (!body.length) return;
    if (y > 255) { doc.addPage(); y = 20; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...ENCRE); doc.text(nom, 14, y);
    doc.autoTable({
      startY: y + 3, head: [head], body, margin: { left: 14, right: 14, bottom: 18 },
      styles: { fontSize: 8.5, cellPadding: 2.6, textColor: ENCRE, lineColor: [226, 232, 240], lineWidth: { bottom: .2 } },
      headStyles: { fillColor: [241, 245, 249], textColor: GRIS, fontStyle: 'bold' },
      didParseCell: d => { if (droite.includes(d.column.index)) d.cell.styles.halign = 'right'; },
      ...options,
    });
    y = doc.lastAutoTable.finalY + 11;
  };

  bloc('Synthèse par catégorie', ['Catégorie', 'Recettes', 'Dépenses', 'Résultat'],
    [...grouper(txs, t => t.categorie || 'autre')]
      .sort((a, b) => Math.abs(somme(b[1])) - Math.abs(somme(a[1])))
      .map(([k, l]) => [pdfTxt(catLabel(k)), pdfEur(recettesDe(l)), pdfEur(depensesDe(l)), pdfSigne(somme(l))]),
    [1, 2, 3], { foot: [['Total', pdfEur(rec), pdfEur(dep), pdfSigne(rec - dep)]], footStyles: { fillColor: [255, 255, 255], textColor: ENCRE, fontStyle: 'bold' }, showFoot: 'lastPage' });

  bloc('Événements', ['Événement', 'Date', 'Prévu', 'Recettes', 'Dépenses', 'Résultat'],
    _allEvenements.filter(e => e.date >= debut && e.date <= fin).sort((a, b) => a.date.localeCompare(b.date)).map(e => {
      const r = evReal(e), p = evForecastNet(e);
      return [pdfTxt(e.titre), fmtDate(e.date), p == null ? '—' : pdfSigne(p), r ? pdfEur(r.rec) : '—', r ? pdfEur(r.dep) : '—', r ? pdfSigne(r.net) : '—'];
    }), [2, 3, 4, 5]);

  const mois = [...grouper(txs, t => t.date.slice(0, 7))].sort((a, b) => a[0].localeCompare(b[0]));
  if (mois.length > 1) {
    let cumul = ouverture;
    bloc('Évolution mensuelle', ['Mois', 'Recettes', 'Dépenses', 'Résultat', 'Solde'],
      mois.map(([ym, l]) => {
        cumul += somme(l);
        const nom = new Date(ym + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
        return [nom.charAt(0).toUpperCase() + nom.slice(1), pdfEur(recettesDe(l)), pdfEur(depensesDe(l)), pdfSigne(somme(l)), pdfEur(cumul)];
      }), [1, 2, 3, 4]);
  }

  let solde = ouverture;
  bloc(`Détail des transactions (${txs.length})`, ['Date', 'Libellé', 'Catégorie', 'Moyen', 'Montant', 'Solde'],
    txs.map(t => {
      solde += Number(t.montant);
      return [fmtDate(t.date), pdfTxt(t.libelle), pdfTxt(catLabel(t.categorie)), pdfTxt(MOYEN_LABELS[t.moyen_paiement] || t.moyen_paiement), pdfSigne(Number(t.montant)), pdfEur(solde)];
    }), [4, 5], {
      columnStyles: { 0: { cellWidth: 20 }, 1: { cellWidth: 62 }, 4: { cellWidth: 25 }, 5: { cellWidth: 25 } },
      didParseCell: d => {
        if (d.column.index >= 4) d.cell.styles.halign = 'right';
        if (d.section === 'body' && d.column.index === 4) d.cell.styles.textColor = String(d.cell.raw).startsWith('-') ? ROUGE : VERT;
      },
    });

  if (y > 250) { doc.addPage(); y = 20; }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...GRIS);
  doc.text('Le trésorier', 14, y + 6); doc.text('Le président', 120, y + 6);
  doc.setDrawColor(203, 213, 225); doc.line(14, y + 24, 84, y + 24); doc.line(120, y + 24, 190, y + 24);

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GRIS);
    doc.text(`${ORG_NOM}  ·  ${pdfTxt(titre)}`, 14, 290);
    doc.text(`Page ${p} / ${pages}`, 196, 290, { align: 'right' });
  }
  return doc;
}

function exportPDF(type) {
  let debut, fin, titre;
  if (type === 'year') {
    ({ start: debut, end: fin } = getSchoolYearBounds());
    titre = `Bilan annuel ${debut.slice(0, 4)}–${fin.slice(0, 4)}`;
  } else if (type === 'month') {
    const d = _dateStart;
    debut = evYmd(new Date(d.getFullYear(), d.getMonth(), 1));
    fin = evYmd(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const nom = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    titre = `Bilan de ${nom}`;
  } else {
    debut = evYmd(_dateStart); fin = evYmd(_dateEnd);
    titre = 'Bilan financier';
  }
  construireBilan(debut, fin, titre).save(`${titre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`);
  toast('PDF généré', 'success');
}
