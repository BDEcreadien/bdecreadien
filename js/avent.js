// Calendrier de l'Avent : dessin de la boule, dates et visuel de story (pages calendrier et calendrier-bureau)
(() => {
  // Contour du zigzag, relevé sur assets/Logo.png
  const LOGO = [[163,80.7],[164.2,81.1],[164.7,82.8],[165.9,116.8],[194.1,81.5],[196.6,81.5],[197.9,117.3],[224.8,83.2],[227.7,81.1],[228.6,81.9],[229.4,129.9],[250,130.7],[250,142.9],[217.2,142.9],[216.4,142.1],[215.5,116.4],[186.5,151.3],[185.3,150.5],[184,115.2],[157.1,148.8],[154.1,150.9],[152.9,147.1],[151.6,114.7],[129.3,142.9],[110.4,142.9],[110,130.7],[123.5,130.3]];
  const logoSvg = `<polygon points="${LOGO.join(' ')}" fill="#fff"/>`;
  const DEGRADE = [[0,'#3b1578'],[.4,'#c0009c'],[.62,'#ff2d62'],[1,'#ff6a00']];
  const NEIGE = [[30,40,2],[325,28,3],[340,130,2],[24,160,3],[26,495,2],[336,505,3],[70,118,2],[318,586,2],[40,590,3]];

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const enDate = jour => new Date(jour + 'T12:00:00');
  const aujourdhui = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const dateLongue = jour => enDate(jour).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
    .replace(/(^|\s)1(\s)/, '$11er$2').replace(/^./, c => c.toUpperCase());

  // Une rangée de cases par semaine
  function semaines(cases) {
    const rangees = new Map();
    for (const c of cases) {
      const d = enDate(c.jour);
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      const cle = d.toDateString();
      if (!rangees.has(cle)) rangees.set(cle, []);
      rangees.get(cle).push(c);
    }
    return [...rangees.values()];
  }

  const NOEUD = 'c-3-7-11-6-10-1c1 4 6 2 10 1c4 1 9 3 10-1c1-5-7-6-10 1z';

  function boule(cases) {
    const auj = aujourdhui();
    let n = 0;
    const rects = semaines(cases).map((rangee, r) => {
      const x0 = 180 - (rangee.length * 48 - 6) / 2, y = 176 + r * 52;
      return rangee.map((c, i) => {
        const x = x0 + i * 48;
        const etat = c.gagnant ? 'ouverte' : c.jour === auj ? 'jour' : c.jour < auj ? 'attente' : 'fermee';
        const num = enDate(c.jour).getDate();
        const label = dateLongue(c.jour) + (c.gagnant ? ', case ouverte' : etat === 'jour' ? ', tirage du jour' : '');
        return `<g class="case case-${etat}" style="--i:${n++}" data-jour="${esc(c.jour)}" role="button" tabindex="0" aria-label="${esc(label)}">
          <rect x="${x}" y="${y}" width="42" height="44" rx="10"/>
          <path class="noeud" d="M${x + 21} ${y + 1}${NOEUD}"/>
          <text x="${x + 21}" y="${y + (c.gagnant ? 25 : 30)}">${num}</text>
          ${c.gagnant ? `<path class="coche" d="M${x + 15} ${y + 35}l4 4 8-8"/>` : ''}
        </g>`;
      }).join('');
    }).join('');
    return `<svg class="boule" viewBox="0 -34 360 416" aria-label="Calendrier de l'Avent">
      <defs>
        <linearGradient id="avent-degrade" x1="0" y1="1" x2="1" y2="0">${DEGRADE.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>
        <radialGradient id="avent-volume" cx=".36" cy=".3" r=".75"><stop offset=".45" stop-color="#14002e" stop-opacity="0"/><stop offset="1" stop-color="#14002e" stop-opacity=".45"/></radialGradient>
      </defs>
      <g class="pendule">
        <line x1="180" y1="-34" x2="180" y2="4" stroke="#f5c869" stroke-width="2"/>
        <circle cx="180" cy="13" r="10" fill="none" stroke="#f5c869" stroke-width="4"/>
        <rect x="155" y="22" width="50" height="24" rx="6" fill="#f5c869"/>
        <path d="M167 27v13M180 27v13M193 27v13" stroke="#b98a2f" stroke-width="2" stroke-linecap="round"/>
        <circle class="globe" cx="180" cy="208" r="168" fill="url(#avent-degrade)"/>
        <circle cx="180" cy="208" r="168" fill="url(#avent-volume)"/>
        <ellipse cx="96" cy="128" rx="20" ry="52" transform="rotate(40 96 128)" fill="#fff" opacity=".18"/>
        <circle cx="132" cy="74" r="7" fill="#fff" opacity=".35"/>
        <path d="M112 70Q180 40 248 70M78 336Q180 384 282 336" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="4" stroke-linecap="round" stroke-dasharray="0.1 13"/>
        ${logoSvg}
        ${rects}
      </g>
    </svg>`;
  }

  // Découpe un texte en lignes tenant dans la largeur donnée
  function lignes(ctx, texte, largeur) {
    const out = [''];
    for (const mot of texte.split(/\s+/)) {
      const essai = (out[out.length - 1] + ' ' + mot).trim();
      if (ctx.measureText(essai).width <= largeur || !out[out.length - 1]) out[out.length - 1] = essai;
      else out.push(mot);
    }
    return out;
  }

  const POLICE_TITRE = '"Barlow Condensed", sans-serif';
  const POLICE_TEXTE = 'Inter, sans-serif';
  const chargerPolices = () => Promise.all([`900 40px ${POLICE_TITRE}`, `500 16px ${POLICE_TEXTE}`, `700 16px ${POLICE_TEXTE}`]
    .map(f => document.fonts.load(f))).catch(() => {});

  // Visuel 9:16 (1080 x 1920) à publier en story
  async function story(jour, lot, nom) {
    await chargerPolices();
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    ctx.scale(3, 3); // dessin sur une base 360 x 640
    ctx.fillStyle = '#140a2e'; ctx.fillRect(0, 0, 360, 640);
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    for (const [x, y, r] of NEIGE) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }

    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = `700 13px ${POLICE_TEXTE}`; ctx.fillText("CALENDRIER DE L'AVENT", 180, 66);
    ctx.font = `900 36px ${POLICE_TITRE}`; ctx.fillText(dateLongue(jour), 180, 108);

    ctx.strokeStyle = '#f5c869'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(180, 147, 10, 0, 7); ctx.stroke();
    ctx.fillStyle = '#f5c869'; ctx.fillRect(158, 156, 44, 22);
    const g = ctx.createLinearGradient(12, 510, 348, 174);
    DEGRADE.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(180, 342, 168, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); LOGO.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y + 134)); ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.font = `500 15px ${POLICE_TEXTE}`; ctx.fillText('Bravo à', 180, 322);
    let taille = 46, nomLignes;
    do { taille -= 2; ctx.font = `900 ${taille}px ${POLICE_TITRE}`; nomLignes = lignes(ctx, nom, 280); }
    while (taille > 18 && (nomLignes.length > 2 || nomLignes.some(l => ctx.measureText(l).width > 290)));
    let y = 324 + taille;
    for (const l of nomLignes) { ctx.fillText(l, 180, y); y += taille; }
    ctx.font = `500 16px ${POLICE_TEXTE}`;
    y += 8;
    for (const l of lignes(ctx, lot, 250)) { ctx.fillText(l, 180, y); y += 22; }

    ctx.font = `700 15px ${POLICE_TEXTE}`; ctx.fillText('BDE CREAD Lyon', 180, 558);
    ctx.font = `500 13px ${POLICE_TEXTE}`; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText('bdecreadien.fr', 180, 582);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }

  chargerPolices();
  window.Avent = { esc, aujourdhui, dateLongue, boule, story, logoSvg };
})();
