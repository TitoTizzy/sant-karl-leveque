// Pilotage du back office : tableau de bord, paramètres du site et bilan de santé.
// Chargé à la demande par admin.js, qui fournit ses outils dans `ctx`.
// Tout le texte venant de l'API passe par textContent (jamais de HTML).

const NIVEAUX = {
  ok: { label: 'En ordre', badge: 'green' },
  info: { label: 'À savoir', badge: '' },
  attention: { label: 'À surveiller', badge: 'amber' },
  erreur: { label: 'À corriger', badge: 'red' },
};

const CATEGORIES = {
  contenus: 'Contenus', publications: 'Publications', newsletter: 'Newsletter', dons: 'Dons',
  equipe: 'Équipe', securite: 'Sécurité', systeme: 'Système',
};

const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

// ----------------------------------------------------------------------------
// Tableau de bord
// ----------------------------------------------------------------------------
function stat(h, value, label) {
  return h('div', { class: 'stat' }, h('strong', { text: String(value) }), h('span', { text: label }));
}

function dashCard(h, { title, href, stats, foot }) {
  return h('section', { class: 'card dash-card' },
    h('div', { class: 'dash-card-head' },
      h('h2', { text: title }),
      href ? h('a', { class: 'link', href, text: 'Ouvrir' }) : null),
    h('div', { class: 'stats' }, stats),
    foot ? h('p', { class: 'fine dash-foot' }, foot) : null);
}

export async function viewDashboard(container, ctx) {
  const { h, api, pageHead, state, formatDate } = ctx;
  const first = (state.me.user.full_name || '').split(/\s+/)[0];
  container.append(pageHead('Tableau de bord', first ? `Bonjour, ${first}` : 'Bonjour', 'La vue d’ensemble du site et de l’activité récente du back office.'));
  const loading = h('p', { class: 'muted', role: 'status', text: 'Chargement du tableau de bord…' });
  container.append(loading);

  let data;
  try { data = await api('/api/admin/dashboard'); } catch (error) {
    loading.replaceWith(h('p', { class: 'notice red', role: 'alert', text: error.message }));
    return;
  }
  loading.remove();

  if (data.alertes.length) {
    container.append(h('section', { class: 'dash-alerts', 'aria-label': 'Points d’attention' },
      data.alertes.map((a) => h('p', { class: `notice${a.niveau === 'attention' ? ' amber' : ''}` },
        a.texte, a.lien ? h('span', {}, ' ', h('a', { class: 'link', href: `#${a.lien}`, text: 'Voir' })) : null))));
  }

  const { cartes } = data;
  const cards = [];
  if (cartes.actualites) {
    const c = cartes.actualites;
    cards.push(dashCard(h, {
      title: 'Actualités', href: '#actualites',
      stats: [stat(h, c.published, 'publiées'), stat(h, c.draft, c.draft > 1 ? 'brouillons' : 'brouillon')],
      foot: c.dernier ? [`Dernière modification : `, h('strong', { text: c.dernier.titre || '(sans titre)' }), ` · ${formatDate(c.dernier.modifie_le)}`] : 'Aucune actualité pour le moment.',
    }));
  }
  if (cartes.evenements) {
    const c = cartes.evenements;
    cards.push(dashCard(h, {
      title: 'Événements', href: '#evenements',
      stats: [stat(h, c.upcoming, 'à venir'), stat(h, c.draft, c.draft > 1 ? 'brouillons' : 'brouillon')],
      foot: c.prochain ? ['Prochain : ', h('strong', { text: c.prochain.titre || '(sans titre)' }), ` · ${formatDate(c.prochain.date)}${c.prochain.lieu ? ` · ${c.prochain.lieu}` : ''}`] : 'Aucun événement publié à venir.',
    }));
  }
  if (cartes.publications) {
    const c = cartes.publications;
    cards.push(dashCard(h, {
      title: 'Publications', href: '#publications',
      stats: [stat(h, c.published, 'en ligne'), stat(h, c.draft, c.draft > 1 ? 'brouillons' : 'brouillon')],
      foot: c.dernier ? ['Dernière modification : ', h('strong', { text: c.dernier.titre || '(sans titre)' }), ` · ${formatDate(c.dernier.modifie_le)}`] : null,
    }));
  }
  if (cartes.galerie) {
    cards.push(dashCard(h, {
      title: 'Galerie et médias', href: '#galerie',
      stats: [stat(h, cartes.galerie.in_gallery, 'dans la galerie'), stat(h, cartes.galerie.total, 'fichiers au total')],
    }));
  }
  if (cartes.equipe) {
    cards.push(dashCard(h, {
      title: 'Équipe', href: '#equipe',
      stats: [stat(h, cartes.equipe.published, 'fiches en ligne'), stat(h, cartes.equipe.positions, 'postes à l’organigramme')],
      foot: cartes.equipe.total > cartes.equipe.published ? `${plural(cartes.equipe.total - cartes.equipe.published, 'fiche')} non publiée${cartes.equipe.total - cartes.equipe.published > 1 ? 's' : ''}.` : null,
    }));
  }
  const layout = h('div', { class: 'dash-layout' });
  if (cards.length) layout.append(h('div', { class: 'dash-grid' }, cards));
  else layout.append(h('p', { class: 'notice', text: 'Aucun module de contenu ne vous est encore attribué. Un administrateur peut vous en accorder.' }));
  container.append(layout);

  const activity = h('section', { class: 'card' }, h('h2', { text: 'Activité récente' }));
  if (!data.activite.length) activity.append(h('p', { class: 'muted', text: 'Aucune activité enregistrée pour le moment.' }));
  else {
    activity.append(h('ol', { class: 'activity-list' }, data.activite.map((entry) => h('li', { class: `activity-${entry.niveau}` },
      h('div', { class: 'activity-meta' },
        h('time', { datetime: entry.created_at, text: formatDate(entry.created_at) }),
        h('span', { class: 'badge', text: CATEGORIES[entry.categorie] || entry.categorie }),
        entry.niveau !== 'info' ? h('span', { class: `badge ${entry.niveau === 'erreur' ? 'red' : 'amber'}`, text: entry.niveau === 'erreur' ? 'Erreur' : 'Attention' }) : null),
      h('p', { text: entry.message }),
      entry.acteur ? h('p', { class: 'fine', text: `Par ${entry.acteur}` }) : null))));
  }
  layout.append(activity);
}

// ----------------------------------------------------------------------------
// Paramètres et maintenance
// ----------------------------------------------------------------------------
const LANGS = [['fr', 'Français'], ['ht', 'Kreyòl'], ['en', 'English']];

function maintenanceCard(ctx, settings, onSaved) {
  const { h, api, toast, ask, switchInput, state, formatDate } = ctx;
  const m = settings.maintenance;
  const draft = { enabled: m.enabled, message: { ...m.message } };
  const markDirty = () => { state.dirty = true; status.textContent = 'Modifications non enregistrées.'; };

  const toggle = switchInput({
    name: 'maintenance', checked: draft.enabled, label: 'Afficher le bandeau de maintenance sur le site public',
    onChange: (event) => { draft.enabled = event.target.checked; markDirty(); },
  });
  const fields = LANGS.map(([code, label]) => {
    const id = `maintenance-${code}`;
    const counter = h('span', { class: 'fine', 'aria-live': 'polite' });
    const area = h('textarea', { id, rows: 2, maxlength: m.max_length, 'aria-describedby': `${id}-count` });
    area.value = draft.message[code] || '';
    const update = () => { counter.textContent = `${area.value.length} / ${m.max_length}`; };
    update();
    counter.id = `${id}-count`;
    area.addEventListener('input', () => { draft.message[code] = area.value; update(); markDirty(); });
    return h('div', { class: 'field' }, h('label', { for: id, text: `Message (${label})${code === 'fr' ? '' : ' — facultatif'}` }), area, counter);
  });
  const status = h('p', { class: 'fine', role: 'status' },
    m.updated_at ? `Dernière modification : ${formatDate(m.updated_at)}${m.updated_by ? ` par ${m.updated_by}` : ''}.` : 'Jamais modifié.');
  const save = h('button', { class: 'primary', type: 'button', text: 'Enregistrer' });
  save.addEventListener('click', async () => {
    if (draft.enabled && !m.enabled && !await ask('Le bandeau de maintenance va s’afficher en haut de toutes les pages du site public. Continuer ?', 'Afficher le bandeau')) return;
    save.disabled = true;
    try {
      const next = await api('/api/admin/settings', { method: 'POST', body: { action: 'maintenance', enabled: draft.enabled, message: draft.message, version: m.version } });
      state.dirty = false;
      toast(next.maintenance.enabled ? 'Bandeau de maintenance affiché. Il apparaît sur le site d’ici une minute.' : 'Paramètres enregistrés. Le site public n’affiche pas de bandeau.');
      onSaved(next);
    } catch (error) {
      toast(error.message, 'error');
      save.disabled = false;
    }
  });

  return h('section', { class: 'card', 'aria-labelledby': 'maintenance-title' },
    h('h2', { id: 'maintenance-title', text: 'Mode maintenance' }),
    h('p', { class: 'hint', text: 'Affiche un bandeau en haut de toutes les pages du site public, par exemple pendant une mise à jour. Le site reste consultable. Si une langue est laissée vide, le message français s’affiche.' }),
    h('div', { class: 'active-row' }, h('span', { class: 'check' }, toggle, h('span', { text: 'Afficher le bandeau sur le site public' }))),
    h('div', { class: 'maintenance-fields' }, fields),
    h('div', { class: 'button-row' }, save),
    status);
}

function paymentsCard(h, settings) {
  return h('section', { class: 'card', 'aria-labelledby': 'payments-title' },
    h('h2', { id: 'payments-title', text: 'Moyens de paiement' }),
    h('p', { class: 'hint', text: 'Les dons affichent « Bientôt disponible » tant que les comptes de SKL ne sont pas ouverts. Chaque moyen s’activera ici une fois ses clés en place.' }),
    h('ul', { class: 'settings-list' }, settings.payments.map((p) => h('li', {},
      h('strong', { text: p.label }),
      h('span', { class: `badge${p.status === 'actif' ? ' green' : ' amber'}`, text: p.status === 'actif' ? 'Actif' : 'Bientôt disponible' })))));
}

function healthCard(ctx) {
  const { h, api, toast } = ctx;
  const body = h('div', { 'aria-live': 'polite' });
  const rerun = h('button', { class: 'secondary', type: 'button', text: 'Relancer le bilan' });
  const card = h('section', { class: 'card', 'aria-labelledby': 'health-title' },
    h('div', { class: 'dash-card-head' }, h('h2', { id: 'health-title', text: 'Bilan de santé' }), rerun),
    h('p', { class: 'hint', text: 'Chaque service du site, avec son état expliqué en clair.' }),
    body);

  async function load() {
    rerun.disabled = true;
    body.replaceChildren(h('p', { class: 'muted', role: 'status', text: 'Contrôle des services…' }));
    try {
      const report = await api('/api/admin/maintenance');
      const level = NIVEAUX[report.etat] || NIVEAUX.info;
      body.replaceChildren(
        h('p', { class: `notice${report.etat === 'erreur' ? ' red' : report.etat === 'attention' ? ' amber' : ''}` },
          report.etat === 'ok' ? 'Tout est en ordre.' : report.etat === 'info' ? 'Tout fonctionne. Certains services restent à brancher.' : `Bilan : ${level.label.toLowerCase()}.`),
        h('ul', { class: 'health-list' }, report.controles.map((c) => {
          const n = NIVEAUX[c.etat] || NIVEAUX.info;
          const repair = c.reparation === 'debloquer_compteurs'
            ? h('button', { class: 'secondary', type: 'button', text: 'Débloquer les compteurs', onclick: async (event) => {
              const button = event.currentTarget;
              button.disabled = true;
              try {
                const result = await api('/api/admin/maintenance', { method: 'POST', body: { action: 'debloquer_compteurs' } });
                toast(result.message);
                load();
              } catch (error) { toast(error.message, 'error'); button.disabled = false; }
            } })
            : null;
          return h('li', {},
            h('div', { class: 'health-head' }, h('strong', { text: c.titre }), h('span', { class: `badge ${n.badge}`, text: n.label })),
            h('p', { text: c.explication }),
            repair);
        })));
    } catch (error) {
      body.replaceChildren(h('p', { class: 'notice red', role: 'alert', text: error.message }));
    } finally {
      rerun.disabled = false;
    }
  }
  rerun.addEventListener('click', load);
  load();
  return card;
}

export async function viewSettings(container, ctx) {
  const { h, api, pageHead } = ctx;
  container.append(pageHead('Administration', 'Paramètres et maintenance', 'Le bandeau de maintenance, les moyens de paiement et l’état des services du site.'));
  const loading = h('p', { class: 'muted', role: 'status', text: 'Chargement des paramètres…' });
  container.append(loading);
  let settings;
  try { settings = await api('/api/admin/settings'); } catch (error) {
    loading.replaceWith(h('p', { class: 'notice red', role: 'alert', text: error.message }));
    return;
  }
  loading.remove();
  const slot = h('div');
  const mount = (next) => slot.replaceChildren(maintenanceCard(ctx, next, mount));
  mount(settings);
  container.append(h('div', { class: 'settings-layout' }, slot, paymentsCard(h, settings), healthCard(ctx)));
}

// ----------------------------------------------------------------------------
// Statistiques (Google Analytics 4, lecture seule)
// ----------------------------------------------------------------------------
const PERIODES = [[1, 'Aujourd’hui'], [7, '7 jours'], [30, '30 jours'], [90, '3 mois'], [365, '12 mois']];
const nf = new Intl.NumberFormat('fr-FR');

function formatKpi(value, format) {
  if (format === 'pct') return `${nf.format(value)} %`;
  if (format === 'duree') {
    const m = Math.floor(value / 60); const s = value % 60;
    return m ? `${m} min ${String(s).padStart(2, '0')} s` : `${s} s`;
  }
  return nf.format(value);
}

function variation(h, kpi) {
  if (kpi.previous === null || kpi.previous === undefined) return null;
  if (!kpi.previous) return kpi.value ? h('span', { class: 'kpi-var', text: 'nouveau' }) : null;
  const pct = Math.round(((kpi.value - kpi.previous) / kpi.previous) * 100);
  if (!pct) return h('span', { class: 'kpi-var', text: 'stable' });
  const good = kpi.inverse ? pct < 0 : pct > 0;
  return h('span', { class: `kpi-var ${good ? 'up' : 'down'}`, text: `${pct > 0 ? '+' : ''}${pct} %` });
}

/** Courbe SVG simple (visiteurs + pages vues), accessible par un tableau de résumé. */
function lineChart(h, serie) {
  const W = 720; const H = 220; const P = { l: 36, r: 12, t: 12, b: 26 };
  const n = serie.keys.length;
  const max = Math.max(1, ...serie.vues, ...serie.visiteurs);
  const x = (i) => P.l + (n > 1 ? (i * (W - P.l - P.r)) / (n - 1) : (W - P.l - P.r) / 2);
  const y = (v) => H - P.b - (v / max) * (H - P.t - P.b);
  const path = (vals) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs) => { const e = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ga-chart', role: 'img', 'aria-label': 'Évolution des visiteurs et des pages vues' });
  [0, 0.5, 1].forEach((f) => {
    const v = Math.round(max * f);
    svg.append(el('line', { x1: P.l, x2: W - P.r, y1: y(v), y2: y(v), class: 'grid' }));
    const t = el('text', { x: P.l - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }); t.textContent = nf.format(v); svg.append(t);
  });
  const label = (k) => (serie.horaire ? `${k} h` : `${k.slice(6, 8)}/${k.slice(4, 6)}`);
  const step = Math.max(1, Math.ceil(n / 8));
  serie.keys.forEach((k, i) => {
    if (i !== n - 1 && (i % step || n - 1 - i < step * 0.6)) return;
    const t = el('text', { x: x(i), y: H - 6, 'text-anchor': 'middle', class: 'axis' }); t.textContent = label(k); svg.append(t);
  });
  svg.append(el('path', { d: path(serie.vues), class: 'line views' }));
  svg.append(el('path', { d: path(serie.visiteurs), class: 'line visitors' }));
  return h('figure', { class: 'ga-figure' },
    svg,
    h('figcaption', { class: 'ga-legend' },
      h('span', { class: 'key visitors', text: 'Visiteurs' }), h('span', { class: 'key views', text: 'Pages vues' })));
}

function barList(h, title, items, { limit = 8, format = (v) => nf.format(v) } = {}) {
  const list = items.slice(0, limit);
  const max = Math.max(1, ...list.map((i) => i.value));
  return h('section', { class: 'card ga-list' },
    h('h2', { text: title }),
    list.length
      ? h('ol', {}, list.map((item) => h('li', {},
        h('div', { class: 'ga-row' }, h('span', { class: 'ga-label', text: item.label }), h('strong', { text: format(item.value) })),
        h('span', { class: 'ga-bar', style: `width:${Math.max(2, Math.round((item.value / max) * 100))}%`, 'aria-hidden': 'true' }))))
      : h('p', { class: 'muted', text: 'Pas encore de données pour cette période.' }));
}

export async function viewStats(container, ctx) {
  const { h, api, pageHead, formatDate } = ctx;
  container.append(pageHead('Pilotage', 'Statistiques', 'La fréquentation du site public, d’après Google Analytics. Seuls les visiteurs qui ont accepté la mesure d’audience sont comptés.'));
  const live = h('p', { class: 'ga-live', role: 'status', 'aria-live': 'polite' });
  const tabs = h('div', { class: 'ga-periods', role: 'group', 'aria-label': 'Période' });
  const body = h('div');
  container.append(h('div', { class: 'ga-toolbar' }, tabs, live), body);

  let current = 30;
  let liveTimer = null;
  const stopLive = () => { clearInterval(liveTimer); liveTimer = null; };

  async function refreshLive() {
    if (!container.isConnected) { stopLive(); return; }
    try {
      const d = await api('/api/admin/audience?temps_reel=1');
      if (d.branche === false || d.error) { live.textContent = ''; return; }
      live.replaceChildren(h('span', { class: 'ga-dot', 'aria-hidden': 'true' }),
        `${d.en_ligne} visiteur${d.en_ligne > 1 ? 's' : ''} en ce moment`);
    } catch { live.textContent = ''; }
  }

  async function load(days) {
    current = days;
    tabs.replaceChildren(...PERIODES.map(([d, label]) => h('button', {
      type: 'button', class: `chip${d === current ? ' active' : ''}`, 'aria-pressed': String(d === current), text: label, onclick: () => load(d),
    })));
    body.replaceChildren(h('p', { class: 'muted', role: 'status', text: 'Chargement des statistiques…' }));
    let d;
    try { d = await api(`/api/admin/audience?periode=${days}`); } catch (error) {
      body.replaceChildren(h('p', { class: 'notice red', role: 'alert', text: error.message }));
      return;
    }
    if (d.branche === false) {
      body.replaceChildren(h('section', { class: 'card' },
        h('h2', { text: 'Google Analytics n’est pas encore relié' }),
        h('p', { text: 'Il manque l’identifiant de la propriété (GA_PROPERTY_ID) ou la clé du compte de service (GA_CREDENTIALS) dans les réglages Vercel. Les statistiques apparaîtront ici dès qu’ils seront en place.' })));
      stopLive();
      return;
    }
    if (d.error) {
      body.replaceChildren(h('p', { class: 'notice amber', role: 'alert', text: d.error }));
      return;
    }
    body.replaceChildren(
      h('div', { class: 'kpi-grid' }, d.kpis.map((k) => h('div', { class: 'card kpi' },
        h('span', { class: 'kpi-label', text: k.label }),
        h('strong', { text: formatKpi(k.value, k.format) }),
        h('div', { class: 'kpi-foot' }, variation(h, k), k.hint ? h('span', { class: 'fine', text: k.hint }) : null)))),
      h('div', { class: 'ga-main' },
      h('section', { class: 'card' }, h('h2', { text: `Évolution · ${d.libelle}` }), lineChart(h, d.serie)),
      h('section', { class: 'card ga-pages' },
        h('h2', { text: 'Pages les plus vues' }),
        d.pages.length ? h('div', { class: 'table-wrap' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Page' }), h('th', { scope: 'col', class: 'num', text: 'Vues' }), h('th', { scope: 'col', class: 'num', text: 'Visiteurs' }), h('th', { scope: 'col', class: 'num', text: 'Temps moyen' }))),
          h('tbody', {}, d.pages.slice(0, 15).map((p) => h('tr', {},
            h('td', {}, h('span', { class: 'ga-title', text: p.titre || p.chemin }), h('span', { class: 'fine', text: p.chemin })),
            h('td', { class: 'num', text: nf.format(p.vues) }),
            h('td', { class: 'num', text: nf.format(p.visiteurs) }),
            h('td', { class: 'num', text: formatKpi(p.temps_moyen, 'duree') }))))))
          : h('p', { class: 'muted', text: 'Pas encore de données pour cette période.' }))),
      h('div', { class: 'ga-lists' },
        barList(h, 'D’où viennent les visiteurs', d.canaux),
        barList(h, 'Pays', d.pays),
        barList(h, 'Appareils', d.appareils),
        barList(h, 'Langue du navigateur', d.langues),
        barList(h, 'Pages d’arrivée', d.entrees),
        barList(h, 'Sites et sources', d.sources)),
      h('p', { class: 'fine', text: `Données Google Analytics, mises à jour ${formatDate(d.maj)}. Google peut mettre jusqu’à 24 à 48 heures à consolider les chiffres.` }));
    if (!liveTimer) { refreshLive(); liveTimer = setInterval(refreshLive, 60_000); }
  }
  load(current);
}

// ----------------------------------------------------------------------------
// Notifications push (section de « Mon compte »)
// ----------------------------------------------------------------------------
function keyToBytes(base64url) {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function deviceLabel(ua = navigator.userAgent) {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navigateur';
  const system = /iPhone|iPad/.test(ua) ? 'iPhone / iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return system ? `${browser} · ${system}` : browser;
}

export function notificationsCard(ctx) {
  const { h, api, toast, ask, switchInput, formatDate } = ctx;
  const body = h('div', { 'aria-live': 'polite' });
  const card = h('section', { class: 'card', 'aria-labelledby': 'push-title' },
    h('h2', { id: 'push-title', text: 'Notifications' }),
    h('p', { class: 'hint', text: 'Recevez une alerte sur cet appareil, même quand le back office est fermé. Chaque appareil s’active séparément ; vous ne recevez que ce qui concerne vos modules.' }),
    body);

  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const isIos = /iPhone|iPad/.test(navigator.userAgent);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  async function load() {
    if (!supported) {
      body.replaceChildren(h('p', { class: 'notice amber', text: isIos && !standalone
        ? 'Sur iPhone et iPad, ajoutez d’abord le back office à l’écran d’accueil (bouton Partager, puis « Sur l’écran d’accueil »), ouvrez-le depuis cette icône, puis revenez ici.'
        : 'Ce navigateur ne permet pas les notifications. Utilisez Chrome, Edge, Firefox ou Safari à jour.' }));
      return;
    }
    body.replaceChildren(h('p', { class: 'muted', text: 'Chargement…' }));
    let info; let reg; let sub;
    try {
      [info, reg] = await Promise.all([api('/api/admin/notifications'), navigator.serviceWorker.ready]);
      sub = await reg.pushManager.getSubscription();
    } catch (error) {
      body.replaceChildren(h('p', { class: 'notice red', role: 'alert', text: error.message || 'Notifications indisponibles.' }));
      return;
    }
    const mine = sub && info.devices.find((d) => d.endpoint === sub.endpoint);
    const parts = [];

    if (Notification.permission === 'denied') {
      parts.push(h('p', { class: 'notice amber', text: 'Les notifications sont bloquées pour ce site dans votre navigateur. Autorisez-les dans les réglages du site (icône à gauche de l’adresse), puis rechargez la page.' }));
    } else if (!mine) {
      const activate = h('button', { type: 'button', class: 'primary', text: 'Activer sur cet appareil' });
      activate.addEventListener('click', async () => {
        activate.disabled = true;
        try {
          if (await Notification.requestPermission() !== 'granted') { toast('Notifications non autorisées.', 'error'); load(); return; }
          if (sub) await sub.unsubscribe().catch(() => {});
          sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(info.publicKey) });
          await api('/api/admin/notifications', { method: 'POST', body: { action: 'subscribe', subscription: sub.toJSON(), label: deviceLabel(), categories: info.topics.map((t) => t.key) } });
          await api('/api/admin/notifications', { method: 'POST', body: { action: 'test', endpoint: sub.endpoint } }).catch(() => {});
          toast('Notifications activées. Une notification d’essai vient d’être envoyée.');
          load();
        } catch (error) {
          toast(error.message || 'Activation impossible.', 'error');
          activate.disabled = false;
        }
      });
      parts.push(h('div', { class: 'button-row' }, activate));
    } else {
      const chosen = new Set(mine.categories);
      parts.push(h('p', { class: 'notice' }, 'Activées sur cet appareil (', h('strong', { text: mine.device_label || deviceLabel() }), ').'));
      parts.push(h('ul', { class: 'settings-list push-topics' }, info.topics.map((t) => h('li', {},
        h('span', {}, h('strong', { text: t.label }), h('span', { class: 'fine push-hint', text: t.hint })),
        switchInput({ name: `push-${t.key}`, checked: chosen.has(t.key), label: t.label, onChange: async (event) => {
          if (event.target.checked) chosen.add(t.key); else chosen.delete(t.key);
          try {
            await api('/api/admin/notifications', { method: 'POST', body: { action: 'categories', endpoint: mine.endpoint, categories: [...chosen] } });
            toast('Préférences enregistrées.');
          } catch (error) { toast(error.message, 'error'); load(); }
        } })))));
      const test = h('button', { type: 'button', class: 'secondary', text: 'Envoyer une notification d’essai' });
      test.addEventListener('click', async () => {
        test.disabled = true;
        try { await api('/api/admin/notifications', { method: 'POST', body: { action: 'test', endpoint: mine.endpoint } }); toast('Notification d’essai envoyée.'); }
        catch (error) { toast(error.message, 'error'); load(); }
        finally { test.disabled = false; }
      });
      const off = h('button', { type: 'button', class: 'danger', text: 'Désactiver sur cet appareil' });
      off.addEventListener('click', async () => {
        off.disabled = true;
        try {
          await api('/api/admin/notifications', { method: 'POST', body: { action: 'unsubscribe', endpoint: mine.endpoint } });
          await sub.unsubscribe().catch(() => {});
          toast('Notifications désactivées sur cet appareil.');
          load();
        } catch (error) { toast(error.message, 'error'); off.disabled = false; }
      });
      parts.push(h('div', { class: 'button-row' }, test, off));
    }

    const others = info.devices.filter((d) => !sub || d.endpoint !== sub.endpoint);
    if (others.length) {
      parts.push(h('h3', { class: 'push-subtitle', text: 'Vos autres appareils' }),
        h('ul', { class: 'settings-list' }, others.map((d) => h('li', {},
          h('span', {}, h('strong', { text: d.device_label || 'Appareil' }), h('span', { class: 'fine push-hint', text: `Activé le ${formatDate(d.created_at)}${d.last_sent_at ? ` · dernière notification ${formatDate(d.last_sent_at)}` : ''}` })),
          h('button', { type: 'button', class: 'secondary', text: 'Retirer', onclick: async () => {
            if (!await ask(`Ne plus envoyer de notifications à « ${d.device_label || 'cet appareil'} » ?`, 'Retirer')) return;
            try { await api('/api/admin/notifications', { method: 'POST', body: { action: 'unsubscribe', endpoint: d.endpoint } }); toast('Appareil retiré.'); load(); }
            catch (error) { toast(error.message, 'error'); }
          } })))));
    }
    body.replaceChildren(...parts);
  }
  load();
  return card;
}
