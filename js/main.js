// ===================================
// BDE CREAD — Script principal
// ===================================

// Escape HTML pour bloquer XSS sur données Supabase (annonces, profils, événements)
function escapeHTML(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
// Autorise seulement les URLs https sûres et sur domaines de confiance
// Bloque javascript:, data:, blob:, http:// (mixed content), et domaines externes non listés
const SAFE_HOSTS = /^https:\/\/([\w-]+\.supabase\.co|raw\.githubusercontent\.com|instagram\.com|www\.instagram\.com|bdecreadien\.fr|www\.bdecreadien\.fr)\//i;
function safeURL(u) {
  if (!u) return '';
  const s = String(u).trim();
  if (SAFE_HOSTS.test(s)) return escapeHTML(s);
  return '';
}
window.escapeHTML = escapeHTML;
window.safeURL = safeURL;

const labelLien = { shotgun: 'Billetterie', helloasso: 'Billetterie' };
const couleurLien = { shotgun: 'var(--orange)', helloasso: '#00A078' };

// Transitions entre pages — overlay dégradé BDE (exclu sur admin)
(function () {
  if (window.location.pathname.includes('admin')) return;
  const overlay = document.createElement('div');
  overlay.id = 'page-transition-overlay';
  overlay.innerHTML = `<img src="assets/Logo.png?v=5" alt="BDE CREAD" width="72" height="72" style="border-radius:50%;object-fit:cover;box-shadow:0 4px 24px rgba(0,0,0,0.25);">`;
  overlay.style.cssText = `
    position:fixed;inset:0;z-index:99999;
    background:linear-gradient(135deg,#460186 0%,#6A0F9E 18%,#9B1889 38%,#D2396D 58%,#F04A34 80%,#FF741F 100%);
    display:flex;align-items:center;justify-content:center;
    opacity:1;transition:opacity 0.18s ease;pointer-events:all;
  `;
  document.documentElement.appendChild(overlay);

  // Fade out au chargement + retire complètement du DOM après l'animation
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      overlay.style.opacity = '0';
      setTimeout(() => {
        overlay.style.pointerEvents = 'none';
        overlay.style.display = 'none';
      }, 220);
    });
  });

  // Fade in au clic sur un lien interne (ignore modificateurs / clic droit / cible _blank)
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('a[href]').forEach(a => {
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('http') || a.target === '_blank') return;
      a.addEventListener('click', e => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        overlay.style.display = 'flex';
        overlay.style.pointerEvents = 'all';
        overlay.style.opacity = '1';
        setTimeout(() => { window.location.href = href; }, 180);
      });
    });
  });
})();

// Navigation scroll
const nav = document.querySelector('nav');
if (nav) {
  const handleScroll = () => {
    if (window.scrollY > 40) {
      nav.classList.add('scrolled');
    } else if (!nav.dataset.light) {
      nav.classList.remove('scrolled');
    }
  };
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();
}

// Révélation au scroll
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
// Fail-safe : après 3s, tout .reveal encore invisible est révélé (bug observer, ancre profonde, etc.)
setTimeout(() => {
  document.querySelectorAll('.reveal:not(.visible)').forEach(el => el.classList.add('visible'));
}, 3000);

// ===================================
// ACCUEIL — Événements dynamiques
// ===================================

function renderActu(data) {
  const featured = document.getElementById('actu-featured');
  const list = document.getElementById('actu-list');
  if (!featured || !list) return;

  // Auto-archive : n'affiche que les événements à venir (date >= aujourd'hui)
  const today = new Date(); today.setHours(0,0,0,0);
  data = (data || []).filter(e => !e.date || new Date(e.date) >= today);

  if (!data.length) {
    featured.innerHTML = '<span class="actu-featured-tag">Événement phare</span><h3 class="actu-featured-title">Aucun événement</h3>';
    return;
  }

  const phareIdx = data.findIndex(e => e.phare);
  const first = phareIdx >= 0 ? data[phareIdx] : data[0];
  const rest = data.filter((_, i) => i !== (phareIdx >= 0 ? phareIdx : 0));

  // Compte à rebours
  let countdownHtml = '';
  if (first.date) {
    const eventDate = new Date(first.date);
    const now = new Date();
    const diff = eventDate - now;
    if (diff > 0) {
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      if (days === 0) countdownHtml = `<span class="actu-countdown">Aujourd'hui !</span>`;
      else if (days === 1) countdownHtml = `<span class="actu-countdown">Demain</span>`;
      else countdownHtml = `<span class="actu-countdown">Dans ${days} jour${days > 1 ? 's' : ''}</span>`;
    } else if (diff > -86400000) {
      countdownHtml = `<span class="actu-countdown" style="background:rgba(255,116,31,0.15);color:var(--orange);">C'est aujourd'hui !</span>`;
    }
  }

  // Photo de couverture
  const imgUrl = typeof first.imageUrl === 'object' ? first.imageUrl?.url : first.imageUrl;
  if (imgUrl) {
    const coverUrl = imgUrl.startsWith('/') ? imgUrl : imgUrl;
    featured.style.setProperty('--cover-url', `url('${coverUrl}')`);
    featured.classList.add('has-cover');
  } else {
    featured.style.removeProperty('--cover-url');
    featured.classList.remove('has-cover');
  }

  featured.innerHTML = `
    <div style="position:relative;z-index:3;display:flex;flex-direction:column;height:100%;">
      <span class="actu-featured-tag">Événement phare</span>
      ${countdownHtml}
      <h3 class="actu-featured-title">${first.titre}</h3>
      <p class="actu-featured-desc">${first.lieu}${first.horaire ? ' · ' + first.horaire : ''}${first.prix ? ' · ' + first.prix : ''}</p>
      <div style="display:flex;gap:0.75rem;margin-top:1rem;flex-wrap:wrap;align-items:center;">
        ${first.lien ? `<a href="${first.lien}" target="_blank" rel="noopener noreferrer" class="btn" style="width:auto;display:inline-block;">${labelLien[first.typeLien] || 'Billetterie'}</a>` : ''}
        <button class="btn-share btn-share-featured" aria-label="Partager cet événement">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          Partager
        </button>
      </div>
    </div>
  `;
  featured.querySelector('.btn-share-featured')?.addEventListener('click', (e) => { e.stopPropagation(); partagerEvenement(first.titre, first.date || ''); });
  featured.querySelector('.btn')?.addEventListener('click', (e) => e.stopPropagation());
  featured.style.cursor = 'pointer';
  featured.addEventListener('click', () => openEvModal(first));

  const delays = ['reveal-delay-2', 'reveal-delay-3', 'reveal-delay-4'];
  list.innerHTML = rest.slice(0, 3).map((ev, i) => {
    const d = new Date(ev.date);
    const day = d.getDate().toString().padStart(2, '0');
    const month = d.toLocaleString('fr-FR', { month: 'short' });
    return `<div class="actu-item reveal ${delays[i] || ''}" style="cursor:pointer;" data-idx="${i}">
      <div class="actu-item-date"><span class="day">${day}</span><span class="month">${month}</span></div>
      <div class="actu-item-content"><h3>${ev.titre}</h3><p>${ev.lieu}${ev.horaire ? ' · ' + ev.horaire : ''}</p></div>
      ${ev.lien ? `<a href="${ev.lien}" target="_blank" rel="noopener noreferrer" class="actu-item-link" style="flex-shrink:0; font-size:11px; font-weight:700; color:var(--violet); text-decoration:none; white-space:nowrap;" onclick="event.stopPropagation()">Billetterie</a>` : ''}
    </div>`;
  }).join('');

  list.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
  list.querySelectorAll('.actu-item[data-idx]').forEach((el, i) => {
    el.addEventListener('click', () => openEvModal(rest[i]));
  });
}

function partagerEvenement(titre, date) {
  const url = window.location.origin + '/agenda.html';
  const text = `🗓 ${titre}${date ? ' — ' + new Date(date).toLocaleDateString('fr-FR', {day:'numeric',month:'long'}) : ''} · BDE CREAD Lyon`;
  if (navigator.share) {
    navigator.share({ title: titre, text, url }).catch(() => {});
  } else {
    navigator.clipboard.writeText(`${text}\n${url}`).then(() => {
      const btn = document.querySelector('.btn-share');
      if (btn) { btn.textContent = '✓ Copié !'; setTimeout(() => { btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg> Partager'; }, 2000); }
    });
  }
}

// Charge les événements depuis Google Calendar (source de vérité) + JSON (enrichissement) + Supabase (planning bureau)
async function loadEvenementsMerged() {
  const keyFn = e => `${(e.titre||'').toLowerCase().trim()}|${e.date||''}`;

  const [gcalEvents, jsonData, sbEvents] = await Promise.all([
    fetch('/api/gcal-events').then(r => r.json()).catch(() => []),
    fetch('/_data/evenements.json?nc=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).catch(() => ({ evenements: [] })),
    loadEvenementsSb()
  ]);

  const gcal = Array.isArray(gcalEvents) ? gcalEvents : [];
  const jsonEvents = (Array.isArray(jsonData) ? jsonData : (jsonData.evenements || []));

  // Index JSON et Supabase par clé titre|date pour enrichissement
  const jsonByKey = new Map(jsonEvents.map(e => [keyFn(e), e]));
  const sbByKey = new Map(sbEvents.map(e => [keyFn(e), e]));

  // GCal = source de vérité pour l'existence des events
  // JSON et Supabase enrichissent (photo, prix, lien, billetterie…)
  const gcalKeys = new Set(gcal.map(keyFn));
  const merged = gcal.map(g => {
    const j = jsonByKey.get(keyFn(g));
    const sb = sbByKey.get(keyFn(g));
    const jImg = j && (typeof j.imageUrl === 'object' ? j.imageUrl?.url : j.imageUrl);
    return {
      ...g,
      ...(j || {}),
      ...(sb ? {
        id: sb.id,
        imageUrl: sb.imageUrl || jImg || null,
        lien: sb.lien || (j && j.lien) || null,
        typeLien: sb.typeLien || (j && j.typeLien) || null,
        prix: sb.prix || (j && j.prix) || null,
        categorie: sb.categorie || (j && j.categorie) || null,
        phare: sb.phare || (j && j.phare === true),
        adresse: sb.adresse || (j && j.adresse) || null,
        dateAffichage: sb.dateAffichage || (j && j.dateAffichage) || null,
        inscrits: sb.inscrits || (j && j.inscrits) || null,
      } : {}),
      titre: g.titre, date: g.date, lieu: g.lieu || (j && j.lieu) || (sb && sb.lieu) || '',
    };
  });

  // Events JSON/Supabase non présents dans GCal (ajoutés manuellement)
  const jsonUnique = jsonEvents.filter(e => !gcalKeys.has(keyFn(e)));
  const sbUnique = sbEvents.filter(e => !gcalKeys.has(keyFn(e)) && !jsonByKey.has(keyFn(e)));

  return [...merged, ...jsonUnique, ...sbUnique].sort((a, b) => (a.date||'').localeCompare(b.date||''));
}

async function loadEvenementsSb() {
  if (!window.SUPABASE_URL || !window.SUPABASE_ANON) return [];
  try {
    const { createClient } = window.supabase || {};
    if (!createClient) return [];
    const client = window._readSb || (window._readSb = createClient(SUPABASE_URL, SUPABASE_ANON, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    }));
    const { data, error } = await client.from('evenements').select('*').or('bureau_only.is.null,bureau_only.eq.false').order('date', { ascending: true });
    if (error || !data) return [];
    // Mappe snake_case → camelCase pour compat avec le code existant
    return data.map(e => ({
      id: e.id,
      titre: e.titre,
      date: e.date,
      dateAffichage: e.date_affichage,
      horaire: e.horaire,
      horaireDebut: e.horaire_debut,
      horaireFin: e.horaire_fin,
      lieu: e.lieu,
      adresse: e.adresse,
      description: e.description,
      prix: e.prix,
      categorie: e.categorie,
      imageUrl: e.image_url,
      lien: e.lien,
      typeLien: e.type_lien,
      phare: e.phare,
      inscrits: e.inscrits,
    }));
  } catch (_) { return []; }
}

if (document.getElementById('actu-featured')) {
  loadEvenementsMerged().then(events => renderActu(events)).catch(() => {});
}

// ===================================
// VIDÉOS — Chargement & Rendu
// ===================================

function getEmbedUrl(url) {
  if (!url) return null;
  // YouTube
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&?/]+)/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  // Vimeo
  const vi = url.match(/vimeo\.com\/(\d+)/);
  if (vi) return `https://player.vimeo.com/video/${vi[1]}`;
  return url;
}

function renderVideos(data) {
  const grid = document.getElementById('videos-grid');
  if (!grid) return;
  if (!data.length) return;

  grid.innerHTML = data.map(v => {
    let media;
    if (v.type === 'photo') {
      media = `<div class="video-wrapper"><img src="${v.url}" alt="${v.titre || 'Photo BDE'}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" loading="lazy"></div>`;
    } else if (v.type === 'video') {
      media = `<div class="video-wrapper video-wrapper--native"><video src="${v.url}" muted loop playsinline controls style="width:100%;height:100%;display:block;border-radius:14px;" preload="auto"></video></div>`;
    } else {
      media = `<div class="video-wrapper"><iframe src="${getEmbedUrl(v.url)}" title="${v.titre || 'Vidéo BDE'}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
    }
    return `<div class="video-item reveal">${media}${v.titre ? `<p class="video-titre">${v.titre}</p>` : ''}</div>`;
  }).join('');

  grid.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

  const videoObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const vid = entry.target;
      if (entry.isIntersecting) { vid.play().catch(() => {}); }
      else { vid.pause(); }
    });
  }, { threshold: 0.3 });

  grid.querySelectorAll('video').forEach(vid => videoObserver.observe(vid));
}

if (document.getElementById('videos-grid')) {
  fetch('/_data/videos.json')
    .then(r => r.json())
    .then(data => renderVideos(Array.isArray(data) ? data : (data.videos || [])))
    .catch(() => {});
}

// ===================================
// MENU HAMBURGER MOBILE
// ===================================

const burger = document.getElementById('nav-burger');
const navLinks = document.querySelector('.nav-links');

if (burger && navLinks) {
  function closeMobileMenu() {
    burger.classList.remove('open');
    navLinks.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
  }

  burger.addEventListener('click', () => {
    const isOpen = burger.classList.toggle('open');
    navLinks.classList.toggle('open', isOpen);
    burger.setAttribute('aria-expanded', String(isOpen));
  });

  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeMobileMenu);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMobileMenu();
  });
}

// ===================================
// MODAL EXPORT CALENDRIER
// ===================================

const ICAL_URL = 'https://calendar.google.com/calendar/ical/4ecec32ec639d124f22369adfff74b9d7d91ef12bb10ef4751686bb166a9d49b%40group.calendar.google.com/public/basic.ics';

function openModal(id) {
  const overlay = document.getElementById(id);
  if (overlay) {
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(id) {
  const overlay = document.getElementById(id);
  if (overlay) {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }
}

document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal(overlay.id);
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(m => {
      closeModal(m.id);
    });
  }
});

// Tabs modal
document.querySelectorAll('.modal-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const group = tab.closest('.modal-tabs').dataset.group;
    document.querySelectorAll(`.modal-tab[data-group="${group}"]`).forEach(t => t.classList.remove('active'));
    document.querySelectorAll(`.modal-tab-content[data-group="${group}"]`).forEach(c => c.classList.remove('active'));
    tab.classList.add('active');
    const target = document.getElementById(tab.dataset.target);
    if (target) target.classList.add('active');
  });
});

// Copier lien iCal
function copyIcal() {
  navigator.clipboard.writeText(ICAL_URL).then(() => {
    const btn = document.getElementById('copy-ical-btn');
    if (btn) {
      btn.textContent = 'Copié !';
      setTimeout(() => { btn.textContent = 'Copier le lien'; }, 2000);
    }
  });
}

// ===================================
// ÉVÉNEMENTS — Chargement & Rendu
// ===================================
let _eventsCache = [];

const CAT_LABELS = { soiree: 'Soirée', sortie: 'Sortie', atelier: 'Atelier', autre: 'Autre' };

function renderEvenements(allData) {
  // Auto-archive : n'affiche que les événements à venir (date >= aujourd'hui)
  const today = new Date(); today.setHours(0,0,0,0);
  allData = (allData || []).filter(e => !e.date || new Date(e.date) >= today);

  _eventsCache = allData;
  const container = document.getElementById('evenements-list');
  if (!container) return;

  if (!allData.length) { container.innerHTML = '<p style="color:var(--gris-texte);font-size:13px;text-align:center;padding:1rem;">Aucun événement à venir.</p>'; return; }

  // Injecter barre de recherche + filtres au-dessus de la liste
  const controlsId = 'agenda-search-controls';
  if (!document.getElementById(controlsId)) {
    const ctrl = document.createElement('div');
    ctrl.id = controlsId;
    ctrl.style.cssText = 'margin-bottom:1rem;';
    container.parentNode.insertBefore(ctrl, container);
  }

  const cats = ['tous', ...new Set(allData.map(e => e.categorie).filter(Boolean))];
  document.getElementById(controlsId).innerHTML = `
    <input id="agenda-search" type="search" placeholder="Rechercher un événement…"
      style="width:100%;padding:9px 12px;border:1.5px solid var(--gris-border);border-radius:10px;font-size:13px;margin-bottom:0.6rem;outline:none;">
    <div style="display:flex;flex-wrap:wrap;gap:6px;">
      ${cats.map(c => `<button class="agenda-filter-btn ${c==='tous'?'active':''}" data-cat="${c}"
        style="padding:5px 12px;border-radius:20px;border:1.5px solid ${c==='tous'?'var(--violet)':'var(--gris-border)'};background:${c==='tous'?'var(--violet)':'white'};color:${c==='tous'?'white':'var(--gris-texte)'};font-size:12px;font-weight:600;cursor:pointer;">
        ${c==='tous'?'Tout voir':CAT_LABELS[c]||c}
      </button>`).join('')}
    </div>`;

  let currentCat = 'tous';
  let currentSearch = '';

  function applyFilter() {
    const filtered = allData.filter(ev => {
      const matchCat = currentCat === 'tous' || ev.categorie === currentCat;
      const matchSearch = !currentSearch || ev.titre.toLowerCase().includes(currentSearch) || (ev.lieu||'').toLowerCase().includes(currentSearch);
      return matchCat && matchSearch;
    });
    drawList(filtered);
  }

  document.getElementById('agenda-search').addEventListener('input', e => { currentSearch = e.target.value.toLowerCase().trim(); applyFilter(); });
  document.getElementById(controlsId).querySelectorAll('.agenda-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentCat = btn.dataset.cat;
      document.getElementById(controlsId).querySelectorAll('.agenda-filter-btn').forEach(b => {
        const on = b.dataset.cat === currentCat;
        b.style.background = on ? 'var(--violet)' : 'white';
        b.style.borderColor = on ? 'var(--violet)' : 'var(--gris-border)';
        b.style.color = on ? 'white' : 'var(--gris-texte)';
      });
      applyFilter();
    });
  });

  function drawList(data) {
  container.innerHTML = data.length ? data.map(ev => {
    const d = new Date(ev.date);
    const day = d.getDate().toString().padStart(2,'0');
    const month = d.toLocaleString('fr-FR', { month: 'short' });
    const slug = eventSlug(ev);
    const jeViens = _mesInscriptions.has(slug);
    const jvBg = jeViens ? 'linear-gradient(90deg,#460186 0%,#D2396D 50%,#FF741F 100%)' : 'white';
    const jvColor = jeViens ? 'white' : 'var(--violet)';
    const jvBorder = jeViens ? 'transparent' : 'var(--violet)';
    const jvLabel = jeViens
      ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px;margin-right:3px;"><polyline points="20 6 9 17 4 12"/></svg>J\'y vais'
      : 'Je viens';
    return `<div class="actu-item reveal" style="padding:1rem; border-radius:12px; border:1px solid var(--gris-border); background:white; gap:1rem; cursor:pointer;" data-evid="${allData.indexOf(ev)}">
      <div class="actu-item-date" style="min-width:46px;">
        <span class="day">${day}</span>
        <span class="month">${month}</span>
      </div>
      <div style="flex:1; min-width:0;">
        <h4 style="font-family:'Barlow Condensed',sans-serif; font-size:15px; font-weight:700; color:var(--noir); line-height:1.2;">${ev.titre}</h4>
        <p style="font-size:12px; color:var(--gris-texte); margin-top:3px;">${ev.lieu}</p>
        ${ev.horaire ? `<p style="font-size:12px; color:var(--gris-texte); margin-top:1px;">${ev.horaire}</p>` : ''}
        <div style="display:flex; align-items:center; justify-content:space-between; margin-top:6px; flex-wrap:wrap; gap:6px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-family:'Bebas Neue',sans-serif; font-size:16px; background:var(--gradient); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text;">${ev.prix}</span>
            ${ev.inscrits ? `<span class="ev-inscrits"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>${ev.inscrits} inscrits</span>` : ''}
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button class="btn-je-viens" data-slug="${slug}" data-titre="${ev.titre.replace(/"/g,'&quot;')}" data-date="${ev.date||''}" style="font-family:'Barlow Condensed',sans-serif;font-size:11px;font-weight:600;letter-spacing:0.5px;text-transform:uppercase;padding:6px 12px;border-radius:20px;border:1.5px solid ${jvBorder};background:${jvBg};color:${jvColor};cursor:pointer;display:inline-flex;align-items:center;">${jvLabel}</button>
            ${ev.lien ? `<a href="${ev.lien}" target="_blank" rel="noopener noreferrer" class="btn" style="background:linear-gradient(90deg,#460186 0%,#D2396D 50%,#FF741F 100%); color:white; width:auto; font-size:11px; padding:6px 14px; box-shadow:none;">${labelLien[ev.typeLien] || 'Billetterie'}</a>` : ''}
            <button class="btn-ics" data-titre="${ev.titre.replace(/"/g,'&quot;')}" data-date="${ev.date||''}" data-horaire="${(ev.horaire||'').replace(/"/g,'&quot;')}" data-lieu="${(ev.lieu||'').replace(/"/g,'&quot;')}" data-desc="${(ev.description||'').replace(/"/g,'&quot;')}" aria-label="Ajouter au calendrier">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
            </button>
            <button class="btn-share" data-titre="${ev.titre.replace(/"/g,'&quot;')}" data-date="${ev.date || ''}" style="font-size:11px;padding:5px 10px;" aria-label="Partager">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
            </button>
          </div>
        </div>
      </div>
    </div>`;
  }).join('') : '<p style="color:var(--gris-texte);font-size:13px;text-align:center;padding:1rem;">Aucun résultat.</p>';
  container.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
  container.querySelectorAll('.btn-share[data-titre]').forEach(btn => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); partagerEvenement(btn.dataset.titre, btn.dataset.date); });
  });
  container.querySelectorAll('.btn-je-viens').forEach(btn => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); toggleJeViens(btn); });
  });
  container.querySelectorAll('.actu-item[data-evid]').forEach(el => {
    const ev = _eventsCache[+el.dataset.evid];
    if (ev) el.addEventListener('click', (e) => { if (!e.target.closest('a,button')) openEvModal(ev); });
  });
  }  // end drawList

  applyFilter();
}

let _mesInscriptions = new Set();

function eventSlug(ev) {
  const t = String(ev.titre || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return t + (ev.date ? '-' + ev.date : '');
}

async function loadMesInscriptions() {
  const ok = await waitForSupabase();
  if (!ok) return;
  const { data: { user } } = await window._sb.auth.getUser();
  if (!user) return;
  const { data } = await window._sb.from('inscriptions_evenements')
    .select('evenement_slug').eq('user_id', user.id);
  (data || []).forEach(r => _mesInscriptions.add(r.evenement_slug));
}

function setJeViensStyle(btn, on) {
  btn.innerHTML = on
    ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px;margin-right:3px;"><polyline points="20 6 9 17 4 12"/></svg>J\'y vais'
    : 'Je viens';
  btn.style.background   = on ? 'linear-gradient(90deg,#460186 0%,#D2396D 50%,#FF741F 100%)' : 'white';
  btn.style.color        = on ? 'white' : 'var(--violet)';
  btn.style.borderColor  = on ? 'transparent' : 'var(--violet)';
}

async function toggleJeViens(btn) {
  const slug  = btn.dataset.slug;
  const titre = btn.dataset.titre;
  const date  = btn.dataset.date || null;

  const ok = await waitForSupabase();
  if (!ok) { window.location.href = '/connexion.html?next=/agenda.html'; return; }
  const { data: { user } } = await window._sb.auth.getUser();
  if (!user) { window.location.href = '/connexion.html?next=/agenda.html'; return; }

  btn.disabled = true;
  if (_mesInscriptions.has(slug)) {
    const { error } = await window._sb.from('inscriptions_evenements')
      .delete().eq('user_id', user.id).eq('evenement_slug', slug);
    btn.disabled = false;
    if (error) { alert(error.message); return; }
    _mesInscriptions.delete(slug);
    setJeViensStyle(btn, false);
  } else {
    const { error } = await window._sb.from('inscriptions_evenements').insert({
      user_id: user.id, evenement_slug: slug, evenement_titre: titre, evenement_date: date
    });
    btn.disabled = false;
    if (error) { alert(error.message); return; }
    _mesInscriptions.add(slug);
    setJeViensStyle(btn, true);
  }
}

if (document.getElementById('evenements-list')) {
  Promise.all([
    loadEvenementsMerged(),
    loadMesInscriptions()
  ]).then(([events]) => {
    renderEvenements(events);
  });
}

// Sidebar compacte — agenda.html uniquement
if (document.getElementById('sidebar-events')) {
  Promise.all([
    loadEvenementsMerged(),
    loadMesInscriptions()
  ]).then(([events]) => {
    const allData = events;
    const now = new Date();
    const upcoming = allData.filter(ev => !ev.date || new Date(ev.date) >= now);
    const container = document.getElementById('sidebar-events');
    if (!container) return;
    if (!upcoming.length) {
      container.innerHTML = '<p style="font-size:13px;color:var(--gris-texte);">Aucun événement à venir.</p>';
      return;
    }
    container.innerHTML = upcoming.map(ev => {
      const d = new Date(ev.date);
      const day = isNaN(d) ? '' : d.getDate().toString().padStart(2, '0');
      const month = isNaN(d) ? '' : d.toLocaleString('fr-FR', { month: 'short' });
      const lienLabel = ev.typeLien === 'inscription' ? 'S\'inscrire' : 'Billetterie';
      const lienBtn = ev.lien ? `<a href="${ev.lien}" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="font-size:10px;font-weight:700;font-family:'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:0.5px;padding:5px 10px;border-radius:16px;border:1.5px solid var(--violet);background:white;color:var(--violet);cursor:pointer;flex-shrink:0;text-decoration:none;white-space:nowrap;">${lienLabel}</a>` : '';
      return `<div class="sidebar-ev-row" data-idx="${upcoming.indexOf(ev)}" style="display:flex;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--gris-clair);cursor:pointer;transition:background 0.2s;">
        <div style="min-width:38px;text-align:center;background:var(--gradient);border-radius:8px;padding:5px 6px;color:white;font-family:'Bebas Neue',sans-serif;flex-shrink:0;">
          <div style="font-size:20px;line-height:1;">${day}</div>
          <div style="font-size:9px;letter-spacing:1px;text-transform:uppercase;">${month}</div>
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:13px;font-weight:700;color:var(--noir);line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${ev.titre}</div>
          <div style="font-size:11px;color:var(--gris-texte);margin-top:2px;">${ev.horaire ? ev.horaire + (ev.lieu ? ' · ' + ev.lieu : '') : (ev.lieu || '')}</div>
        </div>
        ${lienBtn}
      </div>`;
    }).join('');
    // Clic sur la ligne → ouvre le modal détails (sauf sur le bouton "Je viens")
    container.querySelectorAll('.sidebar-ev-row').forEach(row => {
      row.addEventListener('click', e => {
        if (e.target.closest('button')) return;
        const idx = parseInt(row.dataset.idx);
        if (!isNaN(idx) && upcoming[idx] && window.openEvModal) window.openEvModal(upcoming[idx]);
      });
      row.addEventListener('mouseenter', () => row.style.background = 'rgba(70,1,134,0.04)');
      row.addEventListener('mouseleave', () => row.style.background = '');
    });
  });
}

// ===================================
// ARCHIVES — Chargement & Rendu
// ===================================

function renderArchives(data) {
  const grid = document.getElementById('archives-grid');
  if (!grid) return;
  if (!data.length) { grid.innerHTML = '<p style="color:var(--gris-texte);text-align:center;padding:2rem;">Aucun événement passé pour le moment.</p>'; return; }
  const delays = ['reveal-delay-1','reveal-delay-2','reveal-delay-3','reveal-delay-4','','reveal-delay-1'];
  grid.innerHTML = data.map((a, i) => `
    <div class="archive-card reveal ${delays[i % delays.length]}">
      <div class="archive-card-date">
        <span class="day">${a.day}</span>
        <span class="month">${a.month}</span>
      </div>
      <div class="archive-card-content">
        <h3>${a.titre}</h3>
        <p>${a.lieu}</p>
        <span class="archive-tag">${a.tag}</span>
      </div>
    </div>
  `).join('');
  grid.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
}

if (document.getElementById('archives-grid')) {
  // Auto-archive : tout event dont date < aujourd'hui (Supabase OU _data/evenements.json)
  // apparaît automatiquement ici. Fusionné avec l'ancien archives.json statique.
  const today = new Date(); today.setHours(0,0,0,0);
  const toArchive = e => {
    const d = new Date(e.date);
    return {
      titre: e.titre || '',
      lieu: e.lieu || '',
      tag: e.categorie || 'Événement',
      day: String(d.getDate()).padStart(2, '0'),
      month: d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''),
      _isoDate: e.date
    };
  };
  Promise.all([
    loadEvenementsMerged().then(evs => evs.filter(e => e.date && new Date(e.date) < today).map(toArchive)).catch(() => []),
    fetch('/_data/archives.json').then(r => r.json()).catch(() => [])
  ]).then(([evsPast, staticArchives]) => {
    // Trie les events auto (date iso récente en premier) + append les archives statiques
    evsPast.sort((a, b) => (b._isoDate || '').localeCompare(a._isoDate || ''));
    const merged = [...evsPast, ...(Array.isArray(staticArchives) ? staticArchives : [])];
    // Trie par date récente en premier (pas parfait car staticArchives n'ont pas de date iso mais OK)
    renderArchives(merged);
  });
}

// ===================================
// CONFIG — Chiffres clés & Contact
// ===================================

const CANAL_ICONS = {
  instagram: `<svg width="28" height="28" viewBox="0 0 24 24" fill="var(--violet)"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>`,
  email: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--violet)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  whatsapp: `<svg width="28" height="28" viewBox="0 0 24 24" fill="var(--violet)"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>`,
  discord: `<svg width="28" height="28" viewBox="0 0 24 24" fill="var(--violet)"><path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>`,
  facebook: `<svg width="28" height="28" viewBox="0 0 24 24" fill="var(--violet)"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>`,
  linkedin: `<svg width="28" height="28" viewBox="0 0 24 24" fill="var(--violet)"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`,
  tiktok: `<svg width="28" height="28" viewBox="0 0 24 24" fill="var(--violet)"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>`,
  youtube: `<svg width="28" height="28" viewBox="0 0 24 24" fill="var(--violet)"><path d="M23.495 6.205a3.007 3.007 0 00-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 00.527 6.205a31.247 31.247 0 00-.522 5.805 31.247 31.247 0 00.522 5.783 3.007 3.007 0 002.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 002.088-2.088 31.247 31.247 0 00.5-5.783 31.247 31.247 0 00-.5-5.805zM9.609 15.601V8.408l6.264 3.602z"/></svg>`,
  telephone: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--violet)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.67A2 2 0 012 .84h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.09 8.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/></svg>`,
  site: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--violet)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>`,
  teams: `<svg width="28" height="28" viewBox="0 0 24 24" fill="var(--gris-moyen)"><path d="M19.5 3.5L18 2l-1.5 1.5L15 2l-1.5 1.5L12 2l-1.5 1.5L9 2 7.5 3.5 6 2 4.5 3.5 3 2v20l1.5-1.5L6 22l1.5-1.5L9 22l1.5-1.5L12 22l1.5-1.5L15 22l1.5-1.5L18 22l1.5-1.5L21 22V2l-1.5 1.5zm-1.5 15H6V5.5h12V18.5zM8 13h8v1.5H8zm0-3h8v1.5H8zm0-3h8v1.5H8z"/></svg>`,
  autre: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--violet)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>`
};

fetch(`/_data/config.json?t=${Date.now()}`)
  .then(r => r.json())
  .then(cfg => {
    // Chiffres
    const grid = document.getElementById('chiffres-grid');
    if (grid && cfg.chiffres?.length) {
      const delays = ['', 'reveal-delay-1', 'reveal-delay-2', 'reveal-delay-3'];
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      grid.innerHTML = cfg.chiffres.map((c, i) => {
        const raw = String(c.number);
        const target = parseInt(raw.replace(/\D/g, ''), 10);
        const suffix = raw.replace(/[\d]/g, '');
        // Valeur initiale = 0 (animation) ou finale (reduced-motion)
        const initial = prefersReduced || isNaN(target) ? raw : ('0' + suffix);
        return `
        <div class="chiffre-item reveal ${delays[i] || ''}">
          <p class="chiffre-number" data-target="${escapeHTML(raw)}">${escapeHTML(initial)}</p>
          <p class="chiffre-label">${escapeHTML(c.label)}</p>
        </div>`;
      }).join('');

      const counterObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const el = entry.target.querySelector('.chiffre-number');
          if (!el || el.dataset.animated) return;
          el.dataset.animated = '1';
          const raw = el.dataset.target;
          const suffix = raw.replace(/[\d]/g, '');
          const target = parseInt(raw.replace(/\D/g, ''), 10);
          if (isNaN(target)) return;
          if (prefersReduced) { el.textContent = raw; return; }
          const duration = 1200;
          const start = performance.now();
          const update = (now) => {
            const p = Math.min((now - start) / duration, 1);
            const ease = 1 - Math.pow(1 - p, 3);
            el.textContent = Math.round(target * ease) + suffix;
            if (p < 1) requestAnimationFrame(update);
          };
          requestAnimationFrame(update);
          counterObserver.unobserve(entry.target);
        });
      }, { threshold: 0.5 });

      grid.querySelectorAll('.chiffre-item').forEach(el => {
        revealObserver.observe(el);
        counterObserver.observe(el);
      });
    }
    // Canaux de communication
    const canauxGrid = document.getElementById('canaux-grid');
    if (canauxGrid && cfg.canaux?.length) {
      canauxGrid.innerHTML = cfg.canaux.map(c => {
        const gris = c.bientot ? 'color:var(--gris-moyen);' : '';
        const icon = (CANAL_ICONS[c.picto || c.type] || CANAL_ICONS.autre).replace(
          /var\(--violet\)/g, c.bientot ? 'var(--gris-moyen)' : 'var(--violet)'
        );
        const inner = `
          ${c.bientot ? '<span class="badge-bientot">Bientôt</span>' : ''}
          <div class="comm-card-icon" aria-hidden="true">${icon}</div>
          <div>
            <p class="comm-card-title" style="${gris}">${c.nom}</p>
            <p class="comm-card-desc" style="${gris}">${c.description}</p>
          </div>
          <p class="comm-card-link" style="${gris}" aria-hidden="true">${c.lienLabel}</p>`;
        if (c.bientot || !c.lien) {
          return `<div class="comm-card">${inner}</div>`;
        }
        const isEmail = c.lien.startsWith('mailto:');
        return `<a href="${c.lien}" ${isEmail ? '' : 'target="_blank" rel="noopener noreferrer"'} class="comm-card">${inner}</a>`;
      }).join('');
    }
  })
  .catch(() => {});

// ===================================
// ÉQUIPE — Chargement & Rendu
// ===================================

function renderEquipe(data, configPoles) {
  const container = document.getElementById('equipe-container');
  if (!container) return;
  if (!data.length) { container.innerHTML = '<p style="color:var(--gris-texte);text-align:center;padding:2rem;">Aucun membre pour le moment.</p>'; return; }

  // Pôles connus (config.json) + fallback + tout pôle utilisé dans equipe.json qui n'est pas dans la config
  const knownPoles = Array.isArray(configPoles) && configPoles.length
    ? configPoles
    : [
        { key: 'bureau', label: 'Bureau exécutif' },
        { key: 'evenements', label: 'Pôle Événements' },
        { key: 'communication', label: 'Pôle Communication' },
        { key: 'partenariat', label: 'Pôle Partenariat' }
      ];
  const usedKeys = new Set(data.map(m => m.pole).filter(Boolean));
  const knownKeys = new Set(knownPoles.map(p => p.key));
  const extraPoles = [...usedKeys].filter(k => !knownKeys.has(k)).map(k => ({ key: k, label: 'Pôle ' + k.charAt(0).toUpperCase() + k.slice(1) }));
  const poles = [...knownPoles, ...extraPoles];
  const delays = ['reveal-delay-1','reveal-delay-2','reveal-delay-3','reveal-delay-4'];

  container.innerHTML = poles.map(pole => {
    const membres = data.filter(m => m.pole === pole.key);
    if (!membres.length) return '';
    return `<div class="pole-section reveal">
      <p class="pole-label">${pole.label}</p>
      <ul class="equipe-grid" role="list">
        ${membres.map((m, i) => {
          const photoUrl = m.photo?.startsWith('/') ? m.photo : (m.photo || '');
          return `<li class="equipe-card reveal ${delays[i] || ''}">
            <div class="equipe-avatar">
              ${photoUrl ? `<img src="${photoUrl}" alt="Photo de ${m.nom}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` : ''}
              <span class="equipe-avatar-fallback" aria-hidden="true" style="${photoUrl ? '' : 'display:flex'}">${m.initiales || ''}</span>
            </div>
            <h3>${m.nom}</h3>
            <p class="role">${m.role}</p>
          </li>`;
        }).join('')}
      </ul>
    </div>`;
  }).join('');

  container.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
}

if (document.getElementById('equipe-container')) {
  Promise.all([
    fetch('/_data/equipe.json').then(r => r.json()).catch(() => []),
    fetch('/_data/config.json').then(r => r.json()).catch(() => ({}))
  ]).then(([equipe, cfg]) => {
    renderEquipe(Array.isArray(equipe) ? equipe : [], cfg?.poles || null);
  });
}

// ===================================
// ANNONCES — Chargement & Filtres
// ===================================

let badgeLabels = {
  materiel: 'Matériel',
  place: 'Places',
  logement: 'Logement',
  autre: 'Autre'
};

const BADGE_PALETTE = [
  { bg: 'rgba(70,1,134,0.1)',  color: '#460186' },
  { bg: 'rgba(255,116,31,0.1)',   color: '#FF741F' },
  { bg: 'rgba(0,160,120,0.1)', color: '#00A078' },
  { bg: 'rgba(100,100,100,0.1)', color: '#555'  },
  { bg: 'rgba(220,50,90,0.12)', color: '#C0284A' },
  { bg: 'rgba(30,130,200,0.12)', color: '#1A6FAA' },
  { bg: 'rgba(150,80,0,0.12)',  color: '#8C4C00' },
  { bg: 'rgba(0,130,80,0.12)', color: '#007A4A'  },
];
let badgeColors = {};

function getBadgeLabel(cat) {
  return badgeLabels[cat] || cat.replace(/-/g,' ');
}

function getBadgeStyle(cat) {
  const known = { materiel: 0, place: 1, logement: 2, autre: 3 };
  const idx = cat in known ? known[cat] : (badgeColors[cat] ?? 4);
  const p = BADGE_PALETTE[idx % BADGE_PALETTE.length];
  return `background:${p.bg};color:${p.color};`;
}

fetch('/_data/annonces-categories.json')
  .then(r => r.ok ? r.json() : null)
  .then(cats => {
    if (Array.isArray(cats)) {
      cats.forEach((c, i) => {
        badgeLabels[c.key] = c.label;
        badgeColors[c.key] = i;
      });
    }
  }).catch(() => {});

function contactHref(c) {
  const s = String(c || '').trim();
  if (!s) return '#';
  if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(s)) return 'mailto:' + s;
  if (s.startsWith('@')) return 'https://instagram.com/' + s.slice(1);
  if (/^[+\d\s().-]{6,}$/.test(s)) return 'tel:' + s.replace(/\s/g, '');
  return 'mailto:' + s;
}

// Icônes SVG contact
const CONTACT_ICONS = {
  email: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>',
  tel:   '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2h-3l-4 4v-4h-3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
  insta: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.5" y2="6.5"/></svg>'
};

// Parse le champ contact : JSON multi-canal ({email,tel,insta}) ou texte legacy
function parseContactMethods(c) {
  if (!c) return [];
  try {
    const p = typeof c === 'string' ? JSON.parse(c) : c;
    if (p && typeof p === 'object' && !Array.isArray(p)) {
      const out = [];
      if (p.email) out.push({ kind: 'email', label: 'Mail',      href: 'mailto:' + p.email });
      if (p.tel)   out.push({ kind: 'tel',   label: 'Message',   href: 'sms:' + String(p.tel).replace(/\s/g, '') });
      if (p.insta) out.push({ kind: 'insta', label: 'Instagram', href: 'https://instagram.com/' + String(p.insta).replace(/^@/, '') });
      return out;
    }
  } catch (_) {}
  // Legacy texte libre — devine si mail / tel / autre
  const s = String(c).trim();
  if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(s)) return [{ kind: 'email', label: 'Mail', href: 'mailto:' + s }];
  if (/^[+\d\s().-]{6,}$/.test(s)) return [{ kind: 'tel', label: 'Message', href: 'sms:' + s.replace(/\s/g, '') }];
  if (s.startsWith('@')) return [{ kind: 'insta', label: 'Instagram', href: 'https://instagram.com/' + s.slice(1) }];
  return [{ kind: 'email', label: 'Contacter', href: contactHref(c) }];
}

function formatPrix(prix) {
  if (!prix) return '';
  const p = escapeHTML(String(prix));
  const slash = p.indexOf('/');
  if (slash === -1) return `<span class="annonce-prix">${p}</span>`;
  const montant = p.slice(0, slash).trim();
  const unite = p.slice(slash).trim();
  if (!montant) return `<span class="annonce-prix">${unite}</span>`;
  return `<span class="annonce-prix"><span style="white-space:nowrap">${montant}</span><small class="annonce-prix-unit">${unite}</small></span>`;
}

let annoncesData = [];

let _annoncesCurrentFilter = 'tous';
let _annoncesCurrentSearch = '';

function renderAnnonces(filtre) {
  if (filtre !== undefined) _annoncesCurrentFilter = filtre;
  const grid = document.getElementById('annonces-grid');
  const empty = document.getElementById('annonces-empty');
  if (!grid) return;

  const q = _annoncesCurrentSearch.toLowerCase().trim();
  const filtered = annoncesData.filter(a => {
    if (_annoncesCurrentFilter !== 'tous' && a.categorie !== _annoncesCurrentFilter) return false;
    if (!q) return true;
    const hay = [a.titre, a.description, a.categorie, getBadgeLabel(a.categorie)].filter(Boolean).join(' ').toLowerCase();
    return hay.includes(q);
  });

  if (filtered.length === 0) {
    grid.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  grid.innerHTML = filtered.map((a, i) => {
    const rawPhoto = a.photo ? (a.photo.startsWith('/') ? a.photo : a.photo) : '';
    const photoUrl = safeURL(rawPhoto);
    const titre = escapeHTML(a.titre);
    return `
    <li class="annonce-card reveal" data-an-index="${i}" role="button" tabindex="0" aria-label="Voir l'annonce : ${titre}">
      ${photoUrl ? `<img class="annonce-photo" src="${photoUrl}" alt="${titre}" loading="lazy">` : ''}
      <div class="annonce-header">
        <span class="annonce-badge" style="${getBadgeStyle(a.categorie)}">${escapeHTML(getBadgeLabel(a.categorie))}</span>
        ${formatPrix(a.prix)}
      </div>
      <h3 class="annonce-title">${titre}</h3>
      <p class="annonce-desc">${escapeHTML(a.description)}</p>
      <div class="annonce-footer">
        <div class="annonce-meta">
          <span class="annonce-auteur">${escapeHTML(a.auteur)}</span>
          <span class="annonce-date">${escapeHTML(a.date)}</span>
        </div>
        <span class="annonce-contact">Voir →</span>
      </div>
    </li>
  `;
  }).join('');

  grid.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
  grid.querySelectorAll('.annonce-card').forEach(card => {
    card.addEventListener('click', () => openAnnonceModal(annoncesData[+card.dataset.anIndex]));
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') openAnnonceModal(annoncesData[+card.dataset.anIndex]); });
  });
}

function openAnnonceModal(a) {
  const overlay = document.getElementById('an-modal-overlay');
  if (!overlay) return;
  const photoSrc = a.photo ? (a.photo.startsWith('/') ? a.photo : a.photo) : null;
  const photos = a.photos ? a.photos.map(p => p) : (photoSrc ? [photoSrc] : []);

  const safePhoto = safeURL(photoSrc);
  const safePhotos = photos.map(p => safeURL(p)).filter(Boolean);
  document.getElementById('an-modal-media').innerHTML = safePhoto
    ? `<img class="an-modal-cover" src="${safePhoto}" alt="${escapeHTML(a.titre)}">`
    : `<div class="an-modal-cover-bar"></div>`;
  const coverImg = document.querySelector('#an-modal-media .an-modal-cover');
  if (coverImg && safePhotos.length) coverImg.addEventListener('click', () => {
    const idx = safePhotos.indexOf(coverImg.src) !== -1 ? safePhotos.indexOf(coverImg.src) : 0;
    openAnnonceLightbox(safePhotos, idx);
  });
  const modalBadge = document.getElementById('an-modal-badge');
  modalBadge.className = 'annonce-badge';
  modalBadge.style.cssText = getBadgeStyle(a.categorie);
  modalBadge.textContent = getBadgeLabel(a.categorie);
  document.getElementById('an-modal-prix').textContent = a.prix;
  document.getElementById('an-modal-title').textContent = a.titre;
  document.getElementById('an-modal-desc').textContent = a.description;
  document.getElementById('an-modal-auteur').textContent = a.auteur;
  document.getElementById('an-modal-date').textContent = a.date;
  const photosEl = document.getElementById('an-modal-photos');
  photosEl.innerHTML = photos.length > 1 ? photos.map((p, i) => {
    const safeP = safeURL(p);
    return safeP ? `<img src="${safeP}" alt="${escapeHTML(a.titre)}" loading="lazy" class="${i === 0 ? 'an-thumb-active' : ''}">` : '';
  }).join('') : '';
  photosEl.style.display = photos.length > 1 ? 'grid' : 'none';
  photosEl.querySelectorAll('img').forEach((thumb, i) => {
    thumb.addEventListener('click', () => {
      const cover = document.querySelector('#an-modal-media .an-modal-cover');
      if (cover) cover.src = thumb.src;
      photosEl.querySelectorAll('img').forEach(t => t.classList.remove('an-thumb-active'));
      thumb.classList.add('an-thumb-active');
      if (safePhotos.length) openAnnonceLightbox(safePhotos, i);
    });
  });
  const wrap = document.getElementById('an-modal-cta-wrap');
  if (wrap) {
    const methods = parseContactMethods(a.contact);
    wrap.innerHTML = methods.map(m => {
      const target = m.kind === 'insta' ? ' target="_blank" rel="noopener"' : '';
      // Autoriser seulement mailto:, tel:, sms:, https://instagram.com/
      const rawHref = String(m.href || '');
      const validHref = /^(mailto:[^"'\s<>]+|tel:[+\d]+|sms:[+\d]+|https:\/\/instagram\.com\/[\w._-]+)$/.test(rawHref) ? rawHref : '#';
      return `<a href="${escapeHTML(validHref)}" class="an-modal-cta an-modal-cta--small"${target}>${CONTACT_ICONS[m.kind] || ''}<span>${escapeHTML(m.label)}</span></a>`;
    }).join('') || '<span style="color:var(--gris-texte);font-size:13px;">Aucun contact renseigné</span>';
  } else {
    const legacyCta = document.getElementById('an-modal-cta');
    if (legacyCta) legacyCta.href = contactHref(a.contact);
  }
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

// Lightbox plein écran pour les photos d'annonces
var _anLbPhotos = [], _anLbIdx = 0;
window.openAnnonceLightbox = openAnnonceLightbox;
function openAnnonceLightbox(photos, idx) {
  _anLbPhotos = photos; _anLbIdx = idx || 0;
  let lb = document.getElementById('an-lightbox');
  if (!lb) {
    lb = document.createElement('div');
    lb.id = 'an-lightbox'; lb.className = 'an-lightbox';
    lb.innerHTML = '<button class="an-lb-close" aria-label="Fermer">&times;</button><button class="an-lb-nav an-lb-prev" aria-label="Précédente">&#8249;</button><img alt=""><button class="an-lb-nav an-lb-next" aria-label="Suivante">&#8250;</button><div class="an-lb-count"></div>';
    document.body.appendChild(lb);
    lb.querySelector('.an-lb-close').addEventListener('click', closeAnnonceLightbox);
    lb.querySelector('.an-lb-prev').addEventListener('click', () => anLbGo(-1));
    lb.querySelector('.an-lb-next').addEventListener('click', () => anLbGo(1));
    lb.addEventListener('click', e => { if (e.target === lb) closeAnnonceLightbox(); });
    document.addEventListener('keydown', e => {
      if (!document.getElementById('an-lightbox')?.classList.contains('open')) return;
      if (e.key === 'Escape') closeAnnonceLightbox();
      if (e.key === 'ArrowLeft') anLbGo(-1);
      if (e.key === 'ArrowRight') anLbGo(1);
    });
  }
  anLbUpdate();
  requestAnimationFrame(() => { void lb.offsetHeight; lb.classList.add('open'); });
}
function anLbUpdate() {
  const lb = document.getElementById('an-lightbox'); if (!lb) return;
  lb.querySelector('img').src = _anLbPhotos[_anLbIdx];
  lb.querySelector('.an-lb-count').textContent = _anLbPhotos.length > 1 ? `${_anLbIdx + 1} / ${_anLbPhotos.length}` : '';
  lb.querySelector('.an-lb-prev').style.display = _anLbPhotos.length > 1 ? '' : 'none';
  lb.querySelector('.an-lb-next').style.display = _anLbPhotos.length > 1 ? '' : 'none';
}
function anLbGo(dir) { _anLbIdx = (_anLbIdx + dir + _anLbPhotos.length) % _anLbPhotos.length; anLbUpdate(); }
function closeAnnonceLightbox() {
  const lb = document.getElementById('an-lightbox');
  if (lb) { lb.classList.remove('open'); setTimeout(() => lb.remove(), 200); }
}

function closeAnnonceModal() {
  const overlay = document.getElementById('an-modal-overlay');
  if (!overlay) return;
  overlay.classList.remove('open');
  document.body.style.overflow = '';
}

// Listeners de fermeture (bouton X, clic sur l'overlay, touche Escape)
(function initAnnonceModalClose() {
  const overlay = document.getElementById('an-modal-overlay');
  if (!overlay) return;
  const closeBtn = document.getElementById('an-modal-close');
  if (closeBtn) closeBtn.addEventListener('click', closeAnnonceModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeAnnonceModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('open')) closeAnnonceModal();
  });
})();

function attachFilterListeners() {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      renderAnnonces(btn.dataset.filter);
    });
  });
}

function waitForSupabase(maxWait = 3000) {
  return new Promise(resolve => {
    if (window._sb) return resolve(true);
    const start = Date.now();
    const timer = setInterval(() => {
      if (window._sb) { clearInterval(timer); resolve(true); }
      else if (Date.now() - start > maxWait) { clearInterval(timer); resolve(false); }
    }, 100);
  });
}

async function loadSupabaseAnnonces() {
  const ok = await waitForSupabase();
  if (!ok) return [];
  const { data } = await window._sb
    .from('annonces')
    .select('*, profils!annonces_auteur_id_fkey(prenom, nom)')
    .eq('statut', 'published')
    .order('created_at', { ascending: false });
  return (data || []).map(a => {
    const photosArr = Array.isArray(a.photos) ? a.photos.filter(Boolean) : [];
    const allPhotos = photosArr.length ? photosArr : (a.photo_url ? [a.photo_url] : []);
    return {
      titre: a.titre,
      description: a.description,
      categorie: a.categorie,
      prix: a.prix || 'Gratuit',
      contact: a.contact || '',
      photo: allPhotos[0] || '',
      photos: allPhotos,
      auteur: a.profils ? `${a.profils.prenom} ${a.profils.nom}` : 'Étudiant CREAD',
      date: new Date(a.created_at).toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'})
    };
  });
}

if (document.getElementById('annonces-grid')) {
  Promise.all([
    fetch('/_data/annonces.json').then(r => r.json()).catch(() => []),
    loadSupabaseAnnonces()
  ]).then(([jsonData, dbAnnonces]) => {
      const jsonAnnonces = Array.isArray(jsonData) ? jsonData : (jsonData.annonces || []);
      const data = [...dbAnnonces, ...jsonAnnonces];
      annoncesData = data;

      // Construire les boutons de filtre depuis les catégories réelles
      const filtersEl = document.querySelector('.annonces-filters');
      if (filtersEl) {
        const categories = [...new Set(annoncesData.map(a => a.categorie))];
        categories.forEach(cat => {
          if (!filtersEl.querySelector(`[data-filter="${cat}"]`)) {
            const btn = document.createElement('button');
            btn.className = 'filter-btn';
            btn.dataset.filter = cat;
            btn.setAttribute('aria-pressed', 'false');
            btn.textContent = getBadgeLabel(cat);
            filtersEl.appendChild(btn);
          }
        });
      }

      attachFilterListeners();

      // Recherche dans les annonces (debounced)
      const search = document.getElementById('annonces-search');
      if (search) {
        let searchTimer;
        // Auto-remplit depuis ?q=... (venant du SearchAction schema.org)
        const urlQ = new URLSearchParams(location.search).get('q');
        if (urlQ) { search.value = urlQ; _annoncesCurrentSearch = urlQ; }
        search.addEventListener('input', () => {
          clearTimeout(searchTimer);
          searchTimer = setTimeout(() => {
            _annoncesCurrentSearch = search.value;
            renderAnnonces();
          }, 150);
        });
      }

      // Compteurs sur les filtres
      document.querySelectorAll('.filter-btn').forEach(btn => {
        const f = btn.dataset.filter;
        const count = f === 'tous' ? annoncesData.length : annoncesData.filter(a => a.categorie === f).length;
        const badge = count > 0 ? ` <span style="background:rgba(255,255,255,0.3);border-radius:99px;padding:1px 7px;font-size:11px;">${count}</span>` : '';
        btn.innerHTML = btn.textContent.trim() + badge;
      });
      renderAnnonces();
    })
    .catch(() => { attachFilterListeners(); renderAnnonces(); });
}

// ===================================
// ICS — Télécharger événement
// ===================================
function downloadICS(titre, date, horaire, lieu, description) {
  if (!date) return;
  // Parse date et heure de début
  const d = new Date(date);
  const [hDebut, hFin] = (horaire || '').split(/\s*[–—-]\s*/);
  function parseHeure(h) {
    if (!h) return null;
    const clean = h.trim().replace('h', ':').replace('H', ':');
    const [hh, mm] = clean.split(':');
    return { h: parseInt(hh) || 0, m: parseInt(mm) || 0 };
  }
  function toICSDate(dateObj, heure) {
    const y = dateObj.getFullYear();
    const mo = String(dateObj.getMonth() + 1).padStart(2, '0');
    const da = String(dateObj.getDate()).padStart(2, '0');
    if (!heure) return `${y}${mo}${da}`;
    const hh = String(heure.h).padStart(2, '0');
    const mm = String(heure.m).padStart(2, '0');
    return `${y}${mo}${da}T${hh}${mm}00`;
  }
  const debut = parseHeure(hDebut);
  const fin = parseHeure(hFin);
  const dtstart = debut ? toICSDate(d, debut) : toICSDate(d, null);
  const nextDay = new Date(d); nextDay.setDate(nextDay.getDate() + 1);
  const dtend = fin ? toICSDate(d, fin) : (debut ? toICSDate(d, { h: debut.h + 2, m: debut.m }) : toICSDate(nextDay, null));
  const allDay = !debut;
  const dtProp = allDay ? `DTSTART;VALUE=DATE:${dtstart}\nDTEND;VALUE=DATE:${dtend}` : `DTSTART:${dtstart}\nDTEND:${dtend}`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BDE CREAD Lyon//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${Date.now()}@bdecreadien.fr`,
    dtProp,
    `SUMMARY:${titre}`,
    lieu ? `LOCATION:${lieu}` : '',
    description ? `DESCRIPTION:${description.replace(/\n/g, '\\n')}` : '',
    'END:VEVENT',
    'END:VCALENDAR'
  ].filter(Boolean).join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${titre.replace(/[^a-zA-Z0-9À-ž ]/g, '').trim().replace(/\s+/g, '_')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Délégation d'événement pour boutons .ics
document.addEventListener('click', e => {
  const btn = e.target.closest('.btn-ics');
  if (!btn) return;
  downloadICS(
    btn.dataset.titre || '',
    btn.dataset.date || '',
    btn.dataset.horaire || '',
    btn.dataset.lieu || '',
    btn.dataset.desc || ''
  );
});

// ===================================
// GALERIE — Lightbox avec swipe
// ===================================
let galeriePhotos = [];
let lightboxIndex = 0;

function openLightbox(index) {
  lightboxIndex = index;
  const overlay = document.getElementById('lightbox-overlay');
  if (!overlay) return;
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
  renderLightbox();
}

function closeLightbox() {
  const overlay = document.getElementById('lightbox-overlay');
  if (!overlay) return;
  overlay.classList.remove('open');
  document.body.style.overflow = '';
}

function lightboxNav(dir) {
  const next = lightboxIndex + dir;
  if (next < 0 || next >= galeriePhotos.length) return;
  lightboxIndex = next;
  renderLightbox();
}

function renderLightbox() {
  const p = galeriePhotos[lightboxIndex];
  if (!p) return;
  const rawUrl = p.url.startsWith('/') ? p.url : p.url;
  document.getElementById('lightbox-img').src = rawUrl;
  document.getElementById('lightbox-caption').textContent = p.titre || '';
  document.getElementById('lightbox-counter').textContent = `${lightboxIndex + 1} / ${galeriePhotos.length}`;
  document.getElementById('lightbox-prev').disabled = lightboxIndex === 0;
  document.getElementById('lightbox-next').disabled = lightboxIndex === galeriePhotos.length - 1;
}

// Injection du DOM lightbox
if (document.getElementById('galerie-grid')) {
  const lb = document.createElement('div');
  lb.id = 'lightbox-overlay';
  lb.className = 'lightbox-overlay';
  lb.innerHTML = `
    <button class="lightbox-close" onclick="closeLightbox()" aria-label="Fermer">✕</button>
    <button class="lightbox-nav lightbox-prev" id="lightbox-prev" onclick="lightboxNav(-1)" aria-label="Précédent">‹</button>
    <button class="lightbox-nav lightbox-next" id="lightbox-next" onclick="lightboxNav(1)" aria-label="Suivant">›</button>
    <div class="lightbox-inner">
      <div class="lightbox-counter" id="lightbox-counter"></div>
      <img class="lightbox-img" id="lightbox-img" alt="Photo BDE CREAD">
      <p class="lightbox-caption" id="lightbox-caption"></p>
    </div>`;
  document.body.appendChild(lb);

  // Fermer en cliquant sur l'overlay
  lb.addEventListener('click', e => { if (e.target === lb) closeLightbox(); });

  // Clavier
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'ArrowLeft') lightboxNav(-1);
    if (e.key === 'ArrowRight') lightboxNav(1);
    if (e.key === 'Escape') closeLightbox();
  });

  // Touch swipe
  let touchStartX = 0;
  lb.addEventListener('touchstart', e => { touchStartX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) lightboxNav(dx < 0 ? 1 : -1);
  });
}

// Patch renderGalerie pour ouvrir la lightbox au clic
const _origGalerieBlock = document.getElementById('galerie-grid');
if (_origGalerieBlock) {
  // On surcharge le fetch galerie pour stocker les photos ET attacher les clics
  fetch(`/_data/galerie.json?t=${Date.now()}`)
    .then(r => r.json())
    .then(items => {
      galeriePhotos = Array.isArray(items) ? items : [];
      const grid = document.getElementById('galerie-grid');
      if (!galeriePhotos.length) { document.getElementById('galerie-section')?.style.setProperty('display','none'); return; }
      grid.innerHTML = galeriePhotos.map((p, i) => {
        const url = p.url.startsWith('/') ? p.url : p.url;
        return `<div class="galerie-item reveal" data-index="${i}" onclick="openLightbox(${i})" role="button" tabindex="0" aria-label="Voir la photo${p.titre ? ' : ' + p.titre : ''}">
          <img src="${url}" alt="${p.titre || 'Photo BDE'}" loading="lazy" onerror="this.parentElement.style.display='none'">
          ${p.titre ? `<span class="galerie-caption">${p.titre}</span>` : ''}
        </div>`;
      }).join('');
      grid.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
      grid.querySelectorAll('.galerie-item').forEach(el => {
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') openLightbox(parseInt(el.dataset.index)); });
      });
    })
    .catch(() => {});
}

// ===================================
// PARTENAIRES — Chargement & Rendu
// ===================================
let _partenairesData = [];
function renderPartenaires(items) {
  _partenairesData = items;
  const grid = document.getElementById('partenaires-grid');
  const empty = document.getElementById('partenaires-empty');
  if (!grid) return;
  if (!items.length) {
    grid.style.display = 'none';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';
  grid.innerHTML = items.map((p, i) => {
    const logoHtml = p.logo
      ? `<img class="partenaire-logo" src="${p.logo}" alt="Logo ${p.nom}" loading="lazy">`
      : `<div class="partenaire-logo-placeholder">${(p.nom || '?').slice(0, 2).toUpperCase()}</div>`;
    const codeBadge = p.code_promo
      ? `<span class="partenaire-code-badge" aria-label="Code promo disponible">🎟️ ${p.code_promo}</span>`
      : '';
    // Si description longue OU code promo → modale. Sinon lien direct.
    const hasExtras = (p.description_longue && p.description_longue.trim()) || p.code_promo;
    const lienFinal = p.lien_promo || p.lien;
    const inner = `${codeBadge}${logoHtml}
      <p class="partenaire-nom">${p.nom}</p>
      ${p.description ? `<p class="partenaire-desc">${p.description}</p>` : ''}
      <span class="partenaire-lien">${hasExtras ? "Voir l'offre" : "Voir le site"} →</span>`;
    if (hasExtras) {
      return `<button type="button" class="partenaire-card reveal" data-idx="${i}" onclick="openPartenaireModal(${i})" aria-label="Voir l'offre ${p.nom}">${inner}</button>`;
    }
    if (lienFinal) {
      return `<a href="${lienFinal}" target="_blank" rel="noopener noreferrer" class="partenaire-card reveal" aria-label="Aller sur le site ${p.nom}">${inner}</a>`;
    }
    return `<div class="partenaire-card reveal">${inner}</div>`;
  }).join('');
  grid.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
}

function openPartenaireModal(idx) {
  const p = _partenairesData[idx];
  if (!p) return;
  let modal = document.getElementById('partenaire-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'partenaire-modal';
    modal.className = 'partenaire-modal-overlay';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
      <div class="partenaire-modal" id="partenaire-modal-inner">
        <button class="partenaire-modal-close" type="button" aria-label="Fermer" onclick="closePartenaireModal()">×</button>
        <div class="partenaire-modal-head">
          <div class="partenaire-modal-logo" id="pmm-logo"></div>
          <h3 id="pmm-nom"></h3>
          <p id="pmm-desc"></p>
        </div>
        <div class="partenaire-modal-body">
          <p id="pmm-long" class="pmm-long"></p>
          <div id="pmm-code-box" class="pmm-code-box" style="display:none;">
            <div class="pmm-code-label">Ton code promo</div>
            <div class="pmm-code-row">
              <span id="pmm-code" class="pmm-code"></span>
              <button type="button" class="pmm-code-copy" id="pmm-code-copy" onclick="copyPartenaireCode(this)">📋 Copier</button>
            </div>
          </div>
          <div class="partenaire-modal-actions">
            <a id="pmm-cta" href="#" target="_blank" rel="noopener noreferrer" class="pmm-cta">Profiter de l'offre ↗</a>
          </div>
        </div>
      </div>`;
    modal.addEventListener('click', (e) => { if (e.target === modal) closePartenaireModal(); });
    document.body.appendChild(modal);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open')) closePartenaireModal(); });
  }
  // Remplir
  const logoEl = document.getElementById('pmm-logo');
  logoEl.innerHTML = p.logo
    ? `<img src="${p.logo}" alt="Logo ${p.nom}" loading="lazy">`
    : `<div class="pmm-logo-fallback">${(p.nom || '?').slice(0,2).toUpperCase()}</div>`;
  document.getElementById('pmm-nom').textContent = p.nom || '';
  document.getElementById('pmm-desc').textContent = p.description || '';
  const longEl = document.getElementById('pmm-long');
  const longTxt = (p.description_longue || '').trim();
  longEl.textContent = longTxt || 'Aucune description détaillée pour ce partenaire pour l\'instant.';
  longEl.style.opacity = longTxt ? '1' : '0.6';
  const codeBox = document.getElementById('pmm-code-box');
  if (p.code_promo) {
    codeBox.style.display = '';
    document.getElementById('pmm-code').textContent = p.code_promo;
  } else {
    codeBox.style.display = 'none';
  }
  const cta = document.getElementById('pmm-cta');
  const url = p.lien_promo || p.lien;
  if (url) {
    cta.href = url;
    cta.style.display = '';
    cta.textContent = p.lien_promo ? 'Profiter de l\'offre ↗' : 'Aller sur le site ↗';
  } else {
    cta.style.display = 'none';
  }
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closePartenaireModal() {
  const modal = document.getElementById('partenaire-modal');
  if (!modal) return;
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

function copyPartenaireCode(btn) {
  const code = document.getElementById('pmm-code').textContent;
  if (!code) return;
  navigator.clipboard.writeText(code).then(() => {
    const orig = btn.innerHTML;
    btn.innerHTML = '✓ Copié !';
    btn.classList.add('copied');
    setTimeout(() => { btn.innerHTML = orig; btn.classList.remove('copied'); }, 1500);
  }).catch(() => {});
}
window.openPartenaireModal = openPartenaireModal;
window.closePartenaireModal = closePartenaireModal;
window.copyPartenaireCode = copyPartenaireCode;

function _partenairesActifs(list) {
  // Filtre les partenaires désactivés (actif === false explicite)
  return (Array.isArray(list) ? list : []).filter(p => p.actif !== false);
}
if (document.getElementById('partenaires-grid')) {
  fetch('/_data/partenaires.json?t=' + Date.now())
    .then(r => r.json())
    .then(data => renderPartenaires(_partenairesActifs(data)))
    .catch(() => renderPartenaires([]));
}

// ===================================
// MODALE ÉVÉNEMENT
// ===================================

(function () {
  // Inject modal HTML once
  const tpl = document.createElement('div');
  tpl.innerHTML = `<div class="ev-modal-overlay" id="ev-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="ev-modal-title-el">
    <div class="ev-modal" id="ev-modal">
      <button class="ev-modal-close" id="ev-modal-close" aria-label="Fermer">✕</button>
      <div id="ev-modal-media"></div>
      <div class="ev-modal-body">
        <div id="ev-modal-tag" class="ev-modal-tag" style="display:none;">⭐ Événement phare</div>
        <h2 class="ev-modal-title" id="ev-modal-title-el"></h2>
        <div id="ev-modal-inscrits" class="ev-modal-inscrits" style="display:none;"></div>
        <div class="ev-modal-infos" id="ev-modal-infos"></div>
        <div id="ev-modal-desc" class="ev-modal-desc" style="display:none;"></div>
        <div class="ev-modal-actions" id="ev-modal-actions"></div>
      </div>
    </div>
  </div>`;
  document.body.appendChild(tpl.firstChild);

  const overlay = document.getElementById('ev-modal-overlay');
  document.getElementById('ev-modal-close').addEventListener('click', closeEvModal);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeEvModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeEvModal(); });

  function closeEvModal() {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  window.openEvModal = function (ev) {
    if (!ev) return;
    const imgUrl = typeof ev.imageUrl === 'object' ? ev.imageUrl?.url : (ev.imageUrl || '');
    const rawUrl = imgUrl && imgUrl.startsWith('/') ? imgUrl : imgUrl;

    // Cover
    const media = document.getElementById('ev-modal-media');
    if (rawUrl) {
      media.innerHTML = `<img class="ev-modal-cover" src="${rawUrl}" alt="${ev.titre}" onerror="this.parentNode.innerHTML='<div class=ev-modal-cover-placeholder></div>'">`;
    } else {
      media.innerHTML = `<div class="ev-modal-cover-placeholder"></div>`;
    }

    // Tag phare
    const tag = document.getElementById('ev-modal-tag');
    tag.style.display = ev.phare ? 'block' : 'none';

    // Titre
    document.getElementById('ev-modal-title-el').textContent = ev.titre || '';

    // Inscrits
    const inscEl = document.getElementById('ev-modal-inscrits');
    if (ev.inscrits) {
      inscEl.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg> ${ev.inscrits} inscrits`;
      inscEl.style.display = 'inline-flex';
    } else {
      inscEl.style.display = 'none';
    }

    // Infos
    const iconSvg = (d) => ({ 
      cal: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`,
      clock: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>`,
      pin: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
      tag: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><circle cx="7" cy="7" r="1.5"/></svg>`,
    })[d];

    const rows = [];
    if (ev.dateAffichage || ev.date) {
      const label = ev.dateAffichage || new Date(ev.date).toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long', year:'numeric'});
      rows.push({ icon: 'cal', val: label });
    }
    if (ev.horaire) rows.push({ icon: 'clock', val: ev.horaire });
    if (ev.lieu) rows.push({ icon: 'pin', val: ev.lieu + (ev.adresse ? `<br><span style="font-size:12px;color:var(--gris-texte);">${ev.adresse}</span>` : '') });
    if (ev.prix) rows.push({ icon: 'tag', val: ev.prix });

    document.getElementById('ev-modal-infos').innerHTML = rows.map(r =>
      `<div class="ev-modal-info-row">${iconSvg(r.icon)}<span>${r.val}</span></div>`
    ).join('');

    // Description
    const descEl = document.getElementById('ev-modal-desc');
    if (ev.description) {
      descEl.textContent = ev.description;
      descEl.style.display = 'block';
    } else {
      descEl.style.display = 'none';
    }

    // Actions
    const lblLien = { shotgun: 'Billetterie', helloasso: 'Billetterie' };
    let actions = '';
    // Affiche le bouton uniquement si le lien est une vraie URL (pas vide, pas juste "https://")
    const lienValide = ev.lien && /^https?:\/\/[^\s/][^\s]*\.[^\s]{2,}/i.test(String(ev.lien).trim());
    if (lienValide) {
      actions += `<a href="${escapeHTML(ev.lien)}" target="_blank" rel="noopener noreferrer" class="ev-modal-btn-primary">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
        ${lblLien[ev.typeLien] || 'Billetterie'}
      </a>`;
    }
    actions += `<button class="ev-modal-btn-secondary" id="ev-modal-ics-btn">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
      Calendrier
    </button>
    <button class="ev-modal-btn-secondary" id="ev-modal-share-btn">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
      Partager
    </button>`;
    document.getElementById('ev-modal-actions').innerHTML = actions;

    document.getElementById('ev-modal-ics-btn')?.addEventListener('click', () =>
      downloadICS(ev.titre, ev.date, ev.horaire, ev.lieu, ev.description));
    document.getElementById('ev-modal-share-btn')?.addEventListener('click', () =>
      partagerEvenement(ev.titre, ev.date || ''));

    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  };
})();
