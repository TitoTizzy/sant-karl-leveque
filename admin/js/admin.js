// =========================================================================
// SANT KARL LÉVÊQUE — Back office (JavaScript vanilla, aucune dépendance)
// Session : jeton d'accès en mémoire + cookie HttpOnly de renouvellement (côté serveur).
// PIN : cookie HttpOnly de 15 minutes, prolongé par l'activité.
// =========================================================================

const IDLE_LIMIT_MS = 15 * 60 * 1000;   // PIN redemandé après 15 minutes sans activité
const TOUCH_EVERY_MS = 4 * 60 * 1000;   // prolongation du PIN pendant l'activité
const TIME_ZONE = 'America/Port-au-Prince';

const state = {
  token: null,
  expiresAt: 0,
  refreshTimer: null,
  me: null,
  lastActivity: Date.now(),
  lastTouch: Date.now(),
  locked: false,
  view: null,
  dirty: false,
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/** Construit un élément sans jamais interpréter de HTML venant des données. */
function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: TIME_ZONE }).format(date);
};

// ----------------------------------------------------------------------------
// Appels à l'API
// ----------------------------------------------------------------------------
class ApiError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && state.token) headers.Authorization = `Bearer ${state.token}`;
  let response;
  try {
    response = await fetch(path, {
      method, headers, credentials: 'same-origin', cache: 'no-store',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Connexion impossible. Vérifiez votre accès à Internet.', 0, 'network');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(payload.error || 'Une erreur est survenue.', response.status, payload.code);
  return payload;
}

/** Appel authentifié : renouvelle la session si besoin et réagit au PIN expiré. */
async function api(path, options = {}) {
  if (!state.token || Date.now() / 1000 > state.expiresAt - 30) await refreshSession();
  try {
    return await request(path, options);
  } catch (error) {
    if (error.status === 401 && error.code === 'pin_required') { lock(); }
    else if (error.status === 401) { await signedOut('Votre session a expiré. Reconnectez-vous.'); }
    else if (error.code === 'password_change_required') { showScreen('password'); }
    throw error;
  }
}

function applySession(session) {
  state.token = session.access_token;
  state.expiresAt = Number(session.expires_at) || Math.floor(Date.now() / 1000) + 3600;
  clearTimeout(state.refreshTimer);
  const delay = Math.max(30, state.expiresAt - Math.floor(Date.now() / 1000) - 120) * 1000;
  state.refreshTimer = setTimeout(() => refreshSession().catch(() => {}), delay);
}

async function refreshSession() {
  const payload = await request('/api/auth/refresh', { method: 'POST', auth: false });
  applySession(payload.session);
}

// ----------------------------------------------------------------------------
// Écrans d'accès
// ----------------------------------------------------------------------------
function showScreen(name) {
  $('[data-screen="boot"]').hidden = true;
  const gate = $('[data-gate]');
  const app = $('[data-app]');
  if (name === 'app') {
    gate.hidden = true;
    app.hidden = false;
    return;
  }
  app.hidden = true; // le contenu reste en mémoire : rien n'est perdu pendant le verrouillage
  gate.hidden = false;
  for (const screen of $$('[data-screen]', gate)) screen.hidden = screen.dataset.screen !== name;
  const first = $(`[data-screen="${name}"] input`, gate);
  if (first) setTimeout(() => first.focus(), 30);
}

function formError(form, message) {
  const box = $('[data-error]', form);
  if (box) box.textContent = message || '';
}

async function withBusy(form, task) {
  const controls = $$('input, button, textarea, select', form);
  const previous = controls.map((c) => c.disabled);
  controls.forEach((c) => { c.disabled = true; });
  formError(form, '');
  try { return await task(); } catch (error) { formError(form, error.message); return undefined; } finally {
    controls.forEach((c, i) => { c.disabled = previous[i]; });
  }
}

function setupPinScreen(mode) {
  const create = mode === 'create';
  $('[data-pin-title]').textContent = create ? 'Créez votre code PIN' : 'Code PIN';
  $('[data-pin-text]').textContent = create
    ? 'Ce code à 4 à 8 chiffres protège le back office. Il vous sera demandé à chaque ouverture et après 15 minutes d’inactivité.'
    : (state.locked ? 'Le back office a été verrouillé après 15 minutes d’inactivité. Saisissez votre code PIN pour reprendre.' : 'Saisissez votre code PIN pour ouvrir le back office.');
  $('[data-pin-label]').textContent = create ? 'Nouveau code PIN' : 'Code PIN';
  $('[data-pin-confirm]').hidden = !create;
  $('#pin-confirm').required = create;
  $('[data-pin-submit]').textContent = create ? 'Créer mon code PIN' : 'Déverrouiller';
  const form = $('[data-form="pin"]');
  form.dataset.mode = mode;
  form.reset();
  formError(form, '');
  showScreen('pin');
}

async function route() {
  let me;
  try {
    me = await api('/api/auth/me');
  } catch (error) {
    if (error.status === 401 || error.status === 403) {
      if (error.code !== 'pin_required') await signedOut(error.status === 403 ? error.message : '');
      return;
    }
    showScreen('login');
    formError($('[data-form="login"]'), error.message);
    return;
  }
  state.me = me;
  if (me.step === 'password') return showScreen('password');
  if (me.step === 'create_pin') return setupPinScreen('create');
  if (me.step === 'pin') return setupPinScreen('verify');
  state.locked = false;
  state.lastActivity = Date.now();
  state.lastTouch = Date.now();
  startApp();
}

async function signedOut(message = '') {
  state.token = null;
  state.me = null;
  state.locked = false;
  clearTimeout(state.refreshTimer);
  $('[data-app]').hidden = true;
  const form = $('[data-form="login"]');
  form.reset();
  showScreen('login');
  formError(form, message);
}

async function logout() {
  if (state.dirty && !await ask('Des modifications ne sont pas enregistrées. Se déconnecter quand même ?', 'Se déconnecter')) return;
  state.dirty = false;
  try { await request('/api/auth/logout', { method: 'POST' }); } catch { /* déjà déconnecté */ }
  await signedOut('Vous êtes déconnecté.');
}

function lock() {
  if (state.locked || !state.me) return;
  state.locked = true;
  setupPinScreen('verify');
}

function bindGateForms() {
  $('[data-form="login"]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const identifier = form.identifier.value.trim();
    const password = form.password.value;
    if (!identifier || !password) return formError(form, 'Saisissez votre courriel et votre mot de passe.');
    withBusy(form, async () => {
      const payload = await request('/api/auth/login', { method: 'POST', auth: false, body: { identifier, password } });
      applySession(payload.session);
      form.password.value = '';
      await route();
    });
  });

  $('[data-form="first-password"]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    withBusy(form, async () => {
      await api('/api/auth/password', { method: 'POST', body: { new_password: form.new_password.value, confirm: form.confirm.value } });
      form.reset();
      await route();
    });
  });

  $('[data-form="pin"]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const pin = form.pin.value.trim();
    if (!/^\d{4,8}$/.test(pin)) return formError(form, 'Le PIN doit contenir entre 4 et 8 chiffres.');
    withBusy(form, async () => {
      if (form.dataset.mode === 'create') {
        await request('/api/auth/pin', { method: 'POST', body: { action: 'create', pin, confirm: form.confirm.value.trim() } });
      } else {
        await request('/api/auth/pin', { method: 'POST', body: { action: 'verify', pin } });
      }
      form.reset();
      const wasLocked = state.locked;
      state.locked = false;
      state.lastActivity = Date.now();
      state.lastTouch = Date.now();
      if (wasLocked && state.view) { showScreen('app'); toast('Back office déverrouillé.'); }
      else await route();
    });
  });

  $('[data-toggle-password]').addEventListener('click', (event) => {
    const input = $('#login-password');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    event.currentTarget.textContent = show ? 'Masquer' : 'Afficher';
    event.currentTarget.setAttribute('aria-pressed', String(show));
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="logout"]')) logout();
  });
}

// ----------------------------------------------------------------------------
// Inactivité : verrouillage par PIN
// ----------------------------------------------------------------------------
function watchActivity() {
  const mark = () => { state.lastActivity = Date.now(); };
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach((type) => document.addEventListener(type, mark, { passive: true }));
  setInterval(async () => {
    if (!state.me || state.locked || $('[data-app]').hidden) return;
    const now = Date.now();
    if (now - state.lastActivity > IDLE_LIMIT_MS) { lock(); return; }
    if (now - state.lastTouch > TOUCH_EVERY_MS && state.lastActivity > state.lastTouch) {
      state.lastTouch = now;
      try { await api('/api/auth/pin', { method: 'POST', body: { action: 'touch' } }); } catch { /* lock() déjà géré */ }
    }
  }, 30 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.me && !state.locked && Date.now() - state.lastActivity > IDLE_LIMIT_MS) lock();
  });
}

// ----------------------------------------------------------------------------
// Navigation
// ----------------------------------------------------------------------------
const MODULES = [
  { group: 'Pilotage' },
  { id: 'accueil', label: 'Tableau de bord', ready: true },
  { id: 'statistiques', label: 'Statistiques', ready: true, permission: 'voir_statistiques' },
  { group: 'Contenus' },
  { id: 'actualites', label: 'Actualités', ready: true, permission: 'gerer_actualites', content: true },
  { id: 'evenements', label: 'Événements', ready: true, permission: 'gerer_evenements', content: true },
  { id: 'publications', label: 'Publications', ready: true, permission: 'gerer_publications', content: true },
  { id: 'galerie', label: 'Galerie et médias', ready: true, permission: 'gerer_galerie', content: true },
  { id: 'equipe', label: 'Équipe', ready: true, permission: 'gerer_equipe', content: true },
  { id: 'organigramme', label: 'Organigramme', ready: true, permission: 'gerer_equipe', content: true },
  { group: 'Relations' },
  { id: 'newsletter', label: 'Newsletter', phase: 5, permission: 'gerer_newsletter' },
  { id: 'dons', label: 'Dons', phase: 6, permission: 'voir_dons' },
  { group: 'Administration' },
  { id: 'utilisateurs', label: 'Utilisateurs et permissions', ready: true, permission: 'gerer_utilisateurs' },
  { id: 'parametres', label: 'Paramètres et maintenance', ready: true, permission: 'gerer_parametres' },
  { id: 'compte', label: 'Mon compte', ready: true },
];

const can = (permission) => !permission || state.me?.user.is_superadmin || state.me?.permissions.includes(permission);

function renderNav() {
  const list = $('[data-nav]');
  list.replaceChildren();
  let pendingGroup = null;
  for (const item of MODULES) {
    if (item.group) { pendingGroup = item.group; continue; }
    if (!can(item.permission)) continue;
    if (pendingGroup) { list.append(h('li', { class: 'nav-group', 'aria-hidden': 'true', text: pendingGroup })); pendingGroup = null; }
    const link = item.ready
      ? h('a', { class: 'nav-link', href: `#${item.id}`, dataset: { view: item.id } }, item.label)
      : h('span', { class: 'nav-link disabled', 'aria-disabled': 'true' }, item.label, h('span', { class: 'soon', text: `Phase ${item.phase}` }));
    list.append(h('li', {}, link));
  }
  const name = state.me.user.full_name || state.me.user.email;
  $('[data-user-name]').textContent = name;
  $('[data-sidebar-user]').textContent = `${name} · ${state.me.user.is_superadmin ? 'Super admin' : 'Équipe'}`;
}

function setMenu(open) {
  $('#sidebar').classList.toggle('open', open);
  $('[data-scrim]').hidden = !open;
  $('[data-menu-toggle]').setAttribute('aria-expanded', String(open));
}

function startApp() {
  showScreen('app');
  renderNav();
  const wanted = location.hash.slice(1);
  renderView(routeAllowed(wanted) ? wanted : 'accueil');
}

/** « actualites » ou « actualites/<id> » : le module doit exister, être prêt et autorisé. */
function routeAllowed(route) {
  const [moduleId] = String(route || '').split('/');
  return MODULES.some((m) => m.id === moduleId && m.ready && can(m.permission));
}

let contentModule = null;
const loadContent = () => (contentModule ||= import('./contenus.js?v=10'));
let pilotageModule = null;
const loadPilotage = () => (pilotageModule ||= import('./pilotage.js?v=10'));

/** Outils partagés avec les modules chargés à la demande. */
const ctx = {
  h, api, toast, ask: (...args) => ask(...args), pageHead, state, formatDate, can: (...args) => can(...args),
  switchInput: (...args) => switchInput(...args), openDialog: (...args) => openDialog(...args), closeDialog: () => closeDialog(),
};

async function renderView(id, { keepDirty = false } = {}) {
  if (!keepDirty && state.dirty && state.view !== id && !await ask('Des modifications ne sont pas enregistrées. Quitter cette page ?', 'Quitter sans enregistrer')) {
    history.replaceState(null, '', `#${state.view}`);
    return;
  }
  if ($('[data-dialog]').open) closeDialog();
  if (!keepDirty) state.dirty = false;
  state.view = id;
  if (location.hash.slice(1) !== id) history.replaceState(null, '', `#${id}`);
  const [moduleId, recordId] = id.split('/');
  $$('[data-view]', $('[data-nav]')).forEach((a) => {
    if (a.dataset.view === moduleId) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  setMenu(false);
  const container = $('main [data-view]');
  container.replaceChildren();
  const module = MODULES.find((m) => m.id === moduleId);
  if (module?.content) {
    container.append(h('p', { class: 'muted', role: 'status', text: 'Chargement…' }));
    try {
      const content = await loadContent();
      container.replaceChildren();
      if (moduleId === 'galerie') await content.viewGallery(container, ctx);
      else if (recordId) await content.viewEditor(container, ctx, moduleId, recordId);
      else await content.viewList(container, ctx, moduleId);
    } catch (error) {
      container.replaceChildren(h('p', { class: 'notice red', role: 'alert', text: error.message || 'Module indisponible.' }));
    }
  } else if ((moduleId === 'accueil' && can('acces_dashboard')) || moduleId === 'parametres' || moduleId === 'statistiques') {
    container.append(h('p', { class: 'muted', role: 'status', text: 'Chargement…' }));
    try {
      const pilotage = await loadPilotage();
      container.replaceChildren();
      if (moduleId === 'parametres') await pilotage.viewSettings(container, ctx);
      else if (moduleId === 'statistiques') await pilotage.viewStats(container, ctx);
      else await pilotage.viewDashboard(container, ctx);
    } catch (error) {
      container.replaceChildren(h('p', { class: 'notice red', role: 'alert', text: error.message || 'Module indisponible.' }));
    }
  } else {
    const views = { accueil: viewHome, utilisateurs: viewUsers, compte: viewAccount };
    (views[moduleId] || viewHome)(container);
  }
  $('#main').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function toast(message, type = 'ok') {
  const box = $('[data-toast]');
  box.textContent = message;
  box.className = `toast${type === 'error' ? ' error' : ''}`;
  box.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { box.hidden = true; }, 4200);
}

function pageHead(eyebrow, title, text) {
  return h('header', { class: 'page-head' }, h('span', { class: 'eyebrow', text: eyebrow }), h('h1', { text: title }), text ? h('p', { text }) : null);
}

// ----------------------------------------------------------------------------
// Accueil
// ----------------------------------------------------------------------------
function viewHome(container) {
  const { user } = state.me;
  const first = (user.full_name || '').split(/\s+/)[0];
  container.append(
    pageHead('Back office', first ? `Bonjour, ${first}` : 'Bonjour', 'Voici les modules du back office. Ceux qui portent un numéro de phase arrivent au fil des livraisons.'),
    h('section', { class: 'card' },
      h('h2', { text: 'Modules' }),
      h('div', { class: 'module-grid' },
        MODULES.filter((m) => !m.group && m.id !== 'accueil' && can(m.permission)).map((m) => h('div', { class: `module-tile${m.ready ? ' ready' : ''}` },
          h('strong', {}, m.ready ? h('a', { href: `#${m.id}`, text: m.label }) : m.label),
          h('span', { text: m.ready ? 'Disponible' : `Prévu en phase ${m.phase}` }))))),
    h('section', { class: 'card' },
      h('h2', { text: 'Vos permissions' }),
      user.is_superadmin
        ? h('p', { text: 'Super admin : vous avez toutes les permissions.' })
        : (state.me.permissions.length
          ? h('ul', {}, state.me.definitions.filter((d) => state.me.permissions.includes(d.key)).map((d) => h('li', {}, h('strong', { text: d.title }), ' — ', d.description)))
          : h('p', { class: 'muted', text: 'Aucune permission pour le moment. Un administrateur peut vous en accorder.' }))),
  );
}

// ----------------------------------------------------------------------------
// Utilisateurs et permissions (écran des accès, modèle ComptaGuide)
// ----------------------------------------------------------------------------
function switchInput({ name, checked, disabled, label, onChange }) {
  const input = h('input', { type: 'checkbox', role: 'switch', name, 'aria-label': label });
  input.checked = Boolean(checked);
  input.disabled = Boolean(disabled);
  if (onChange) input.addEventListener('change', onChange);
  return h('span', { class: 'switch' }, input, h('span', { class: 'switch-track', 'aria-hidden': 'true' }));
}

function summarizeChange(entry, definitions) {
  const title = (key) => definitions.find((d) => d.key === key)?.title || key;
  const before = entry.before || {};
  const after = entry.after || {};
  const parts = [];
  if (before.created) parts.push(`Compte créé avec ${(after.permissions || []).length} permission(s)`);
  if (typeof before.is_active === 'boolean' && before.is_active !== after.is_active) parts.push(after.is_active ? 'Compte réactivé' : 'Compte suspendu');
  if (Array.isArray(before.permissions) && Array.isArray(after.permissions)) {
    const added = after.permissions.filter((k) => !before.permissions.includes(k)).map(title);
    const removed = before.permissions.filter((k) => !after.permissions.includes(k)).map(title);
    if (added.length) parts.push(`Accordé : ${added.join(', ')}`);
    if (removed.length) parts.push(`Retiré : ${removed.join(', ')}`);
  }
  if (after.pin) parts.push('PIN réinitialisé');
  if (after.mot_de_passe) parts.push('Mot de passe temporaire attribué');
  return parts.join(' · ') || 'Modification enregistrée';
}

async function viewUsers(container) {
  container.append(pageHead('Administration des accès', 'Utilisateurs et permissions',
    'Choisissez une personne pour voir et régler ses accès. Chaque changement exige un motif et reste dans l’historique.'));
  const loading = h('p', { class: 'muted', role: 'status', text: 'Chargement des comptes…' });
  container.append(loading);

  let data;
  try { data = await api('/api/admin/users'); } catch (error) {
    loading.replaceWith(h('p', { class: 'notice red', role: 'alert', text: error.message }));
    return;
  }
  loading.remove();

  const layout = h('div', { class: 'access' });
  const listCard = h('section', { class: 'card', 'aria-labelledby': 'people-title' });
  const detail = h('section', { class: 'card', 'aria-live': 'polite' });
  layout.append(listCard, detail);
  container.append(layout);

  let selectedId = new URLSearchParams(location.search).get('personne') || null;
  const isNarrow = () => window.matchMedia('(max-width: 979px)').matches;

  function renderList() {
    const createButton = h('button', { type: 'button', class: 'primary small', onclick: () => openCreateDialog(data, reload) }, '+ Nouveau compte');
    const items = data.people.map((p) => {
      const badges = [];
      if (p.role === 'superadmin') badges.push(h('span', { class: 'badge', text: 'Super admin' }));
      if (!p.is_active) badges.push(h('span', { class: 'badge red', text: 'Suspendu' }));
      else if (p.must_change_password) badges.push(h('span', { class: 'badge amber', text: 'Mot de passe temporaire' }));
      else if (!p.has_pin) badges.push(h('span', { class: 'badge amber', text: 'PIN à créer' }));
      if (p.id === data.me) badges.push(h('span', { class: 'badge green', text: 'Vous' }));
      return h('li', {}, h('button', {
        type: 'button', class: 'person', 'aria-current': p.id === selectedId ? 'true' : 'false',
        onclick: () => select(p.id),
      },
      h('span', { class: 'person-name' }, p.full_name || p.email, badges),
      h('span', { class: 'person-meta', text: `${p.email} · ${p.role === 'superadmin' ? 'toutes les permissions' : `${p.permissions.length} permission(s)`}` })));
    });
    listCard.replaceChildren(
      h('div', { class: 'access-toolbar' }, h('h2', { id: 'people-title', text: `Équipe · ${data.people.length}` }), createButton),
      h('ul', { class: 'people' }, items),
    );
    listCard.hidden = isNarrow() && Boolean(selectedId);
  }

  async function reload(keepId = selectedId) {
    data = await api('/api/admin/users');
    selectedId = keepId;
    renderList();
    if (selectedId) await renderDetail(selectedId); else renderEmpty();
  }

  function renderEmpty() {
    detail.hidden = isNarrow();
    detail.replaceChildren(h('p', { class: 'muted', text: 'Choisissez une personne dans la liste pour afficher ses accès.' }));
  }

  async function select(id) {
    if (state.dirty && id !== selectedId && !await ask('Des modifications ne sont pas enregistrées. Changer de personne ?', 'Changer sans enregistrer')) return;
    state.dirty = false;
    selectedId = id;
    renderList();
    await renderDetail(id);
    if (isNarrow()) detail.scrollIntoView({ block: 'start' });
  }

  async function renderDetail(id) {
    detail.hidden = false;
    detail.replaceChildren(h('p', { class: 'muted', role: 'status', text: 'Chargement de la fiche…' }));
    let sheet;
    try { sheet = await api(`/api/admin/users?id=${encodeURIComponent(id)}`); } catch (error) {
      detail.replaceChildren(h('p', { class: 'notice red', role: 'alert', text: error.message }));
      return;
    }
    const person = sheet.person;
    const self = person.id === data.me;
    const targetIsSuper = person.role === 'superadmin';
    const readOnly = self || targetIsSuper;
    const mine = data.my_permissions;

    const back = h('button', {
      type: 'button', class: 'ghost small back-to-list',
      onclick: async () => {
        if (state.dirty && !await ask('Des modifications ne sont pas enregistrées. Revenir à la liste ?', 'Revenir sans enregistrer')) return;
        state.dirty = false; selectedId = null; renderList(); renderEmpty();
      },
    }, '← Toute l’équipe');

    const notices = [];
    if (self) notices.push(h('p', { class: 'notice', text: 'C’est votre propre compte : vos accès ne peuvent être modifiés que par un autre administrateur.' }));
    if (targetIsSuper && !self) notices.push(h('p', { class: 'notice', text: 'Super admin : toutes les permissions, non modifiables depuis cet écran.' }));
    if (!person.is_active) notices.push(h('p', { class: 'notice amber', text: 'Compte suspendu : la personne ne peut plus se connecter. Les permissions ci-dessous sont conservées et reprendront effet à la réactivation.' }));
    if (person.must_change_password) notices.push(h('p', { class: 'notice amber', text: 'Mot de passe temporaire : la personne doit encore choisir son mot de passe personnel.' }));

    const form = h('form', { novalidate: true });
    const initial = new Set(person.permissions);
    const rows = sheet && data.definitions.map((d) => {
      const locked = readOnly || (!data.is_superadmin && !mine.includes(d.key));
      const row = h('div', { class: `perm${locked && !readOnly ? ' locked' : ''}` });
      const sw = switchInput({
        name: 'perm', checked: initial.has(d.key), disabled: locked, label: d.title,
        onChange: (event) => { row.classList.toggle('changed', event.target.checked !== initial.has(d.key)); markDirty(); },
      });
      sw.querySelector('input').value = d.key;
      row.append(h('div', {}, h('strong', { text: d.title }), h('p', { text: d.description })), sw);
      return row;
    });

    const activeRow = h('div', { class: 'active-row' });
    const activeSwitch = switchInput({
      name: 'is_active', checked: person.is_active, disabled: readOnly, label: 'Compte actif',
      onChange: (event) => { activeRow.classList.toggle('changed', event.target.checked !== person.is_active); markDirty(); },
    });
    activeRow.append(h('div', {}, h('strong', { text: 'Compte actif' }), h('p', { class: 'fine', style: 'margin:0', text: 'Désactivé, le compte ne peut plus se connecter.' })), activeSwitch);

    const reason = h('textarea', { id: 'access-reason', name: 'reason', minlength: '10', maxlength: '1000', required: true, 'aria-describedby': 'reason-hint', disabled: readOnly });
    const error = h('p', { class: 'form-error', role: 'alert' });
    const save = h('button', { type: 'submit', class: 'primary', disabled: readOnly }, 'Enregistrer les accès');
    const cancel = h('button', { type: 'button', class: 'ghost', disabled: readOnly, onclick: () => { state.dirty = false; renderDetail(id); } }, 'Annuler les modifications');

    function markDirty() {
      const changed = $$('input[name="perm"]', form).some((i) => i.checked !== initial.has(i.value))
        || $('input[name="is_active"]', form).checked !== person.is_active;
      state.dirty = changed;
    }

    form.append(
      h('h3', { text: 'Permissions' }),
      h('div', { class: 'perm-list' }, rows),
      activeRow,
      h('label', { for: 'access-reason' }, 'Motif du changement'),
      reason,
      h('p', { class: 'hint', id: 'reason-hint', text: 'Obligatoire, 10 caractères minimum. Exemple : « Prend en charge les publications à partir de janvier ».' }),
      error,
      h('div', { class: 'button-row' }, save, cancel),
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (readOnly) return;
      const motive = reason.value.trim();
      if (motive.length < 10) { error.textContent = 'Indiquez le motif du changement (10 caractères minimum).'; reason.focus(); return; }
      const permissions = $$('input[name="perm"]', form).filter((i) => i.checked).map((i) => i.value);
      const isActive = $('input[name="is_active"]', form).checked;
      if (!isActive && person.is_active && !await ask(`Suspendre le compte de ${person.full_name || person.email} ? La personne ne pourra plus se connecter.`, 'Suspendre le compte', true)) return;
      await withBusy(form, async () => {
        try {
          await api('/api/admin/users', { method: 'POST', body: { action: 'access', id: person.id, version: person.version, permissions, is_active: isActive, reason: motive } });
        } catch (err) {
          error.textContent = err.code === 'stale' ? `${err.message}` : err.message;
          throw err;
        }
        state.dirty = false;
        toast('Accès enregistrés.');
        await reload(person.id);
      }).catch(() => {});
    });

    // Actions sensibles : PIN et mot de passe, avec le même motif obligatoire.
    const actions = readOnly ? null : h('div', { class: 'danger-zone' },
      h('h3', { text: 'Connexion de la personne' }),
      h('p', { class: 'fine', text: 'Ces actions utilisent le motif saisi ci-dessus.' }),
      h('div', { class: 'button-row' },
        h('button', {
          type: 'button', class: 'secondary small',
          onclick: () => sensitive('reset_pin', `Réinitialiser le PIN de ${person.full_name || person.email} ? La personne en choisira un nouveau à sa prochaine connexion.`),
        }, 'Réinitialiser le PIN'),
        h('button', {
          type: 'button', class: 'danger small',
          onclick: () => sensitive('reset_password', `Attribuer un mot de passe temporaire à ${person.full_name || person.email} ? Son mot de passe actuel cessera de fonctionner.`),
        }, 'Mot de passe temporaire')));

    async function sensitive(action, question) {
      const motive = reason.value.trim();
      if (motive.length < 10) { error.textContent = 'Indiquez d’abord le motif (10 caractères minimum).'; reason.focus(); return; }
      if (state.dirty) { error.textContent = 'Enregistrez ou annulez d’abord les changements de permissions.'; return; }
      if (!await ask(question, 'Confirmer', true)) return;
      error.textContent = '';
      try {
        const result = await api('/api/admin/users', { method: 'POST', body: { action, id: person.id, reason: motive } });
        if (result.temporary_password) showTemporaryPassword(person, result.temporary_password);
        else toast('PIN réinitialisé.');
        await reload(person.id);
      } catch (err) { error.textContent = err.message; }
    }

    const history = h('details', { class: 'history', open: sheet.history.length > 0 && sheet.history.length <= 3 },
      h('summary', { text: `Derniers changements d’accès · ${sheet.history.length}` }),
      sheet.history.length
        ? h('ol', {}, sheet.history.map((entry) => h('li', {},
          h('time', { datetime: entry.created_at, text: formatDate(entry.created_at) }), ' · ', entry.actor,
          h('p', { class: 'reason', text: entry.reason }),
          h('p', { class: 'diff', text: summarizeChange(entry, data.definitions) }))))
        : h('p', { class: 'muted', text: 'Aucun changement enregistré pour cette personne.' }),
      sheet.history.length >= 25 ? h('p', { class: 'fine', text: 'Les 25 derniers changements sont affichés.' }) : null);

    detail.replaceChildren(
      back,
      h('h2', { style: 'margin-top:0.5rem', text: person.full_name || person.email }),
      h('dl', { class: 'facts' },
        h('dt', { text: 'Courriel' }), h('dd', { text: person.email }),
        h('dt', { text: 'Rôle' }), h('dd', { text: targetIsSuper ? 'Super admin' : 'Équipe' }),
        h('dt', { text: 'Code PIN' }), h('dd', { text: person.has_pin ? 'Créé' : 'Pas encore créé' }),
        h('dt', { text: 'Dernière visite' }), h('dd', { text: formatDate(person.last_seen_at) })),
      ...notices,
      form,
      actions,
      history,
    );
  }

  window.removeEventListener('resize', viewUsers.onResize || (() => {}));
  viewUsers.onResize = () => { if (!listCard.isConnected) return; listCard.hidden = isNarrow() && Boolean(selectedId); if (!selectedId) renderEmpty(); };
  window.addEventListener('resize', viewUsers.onResize);
  // Sur grand écran, le panneau de droite n'est jamais vide : on ouvre d'abord son propre compte.
  if (!selectedId && !isNarrow() && data.people.some((p) => p.id === data.me)) selectedId = data.me;
  renderList();
  if (selectedId) await renderDetail(selectedId); else renderEmpty();
}

function openDialog(...content) {
  const dialog = $('[data-dialog]');
  $('[data-dialog-body]', dialog).replaceChildren(h('div', { class: 'dialog-inner' }, ...content));
  if (!dialog.open) dialog.showModal();
  return dialog;
}
const closeDialog = () => $('[data-dialog]').close();

/** Confirmation dans la page (pas de fenêtre native du navigateur). Résout true ou false. */
function ask(question, confirmLabel = 'Confirmer', danger = false) {
  return new Promise((resolve) => {
    const dialog = $('[data-dialog]');
    const wasOpen = dialog.open;
    const previous = $('[data-dialog-body]', dialog).firstChild;
    let answered = false;
    const done = (value) => {
      if (answered) return;
      answered = true;
      dialog.removeEventListener('close', onClose);
      if (wasOpen && previous) { $('[data-dialog-body]', dialog).replaceChildren(previous); } else { dialog.close(); }
      resolve(value);
    };
    const onClose = () => done(false);
    const yes = h('button', { type: 'button', class: danger ? 'danger' : 'primary', onclick: () => done(true) }, confirmLabel);
    const no = h('button', { type: 'button', class: 'ghost', onclick: () => done(false) }, 'Annuler');
    $('[data-dialog-body]', dialog).replaceChildren(h('div', { class: 'dialog-inner' },
      h('h2', { id: 'dialog-title', text: 'Confirmation' }), h('p', { text: question }), h('div', { class: 'button-row' }, yes, no)));
    dialog.addEventListener('close', onClose);
    if (!dialog.open) dialog.showModal();
    setTimeout(() => no.focus(), 30);
  });
}

function showTemporaryPassword(person, password) {
  const code = h('code', { text: password });
  const copy = h('button', {
    type: 'button', class: 'secondary small',
    onclick: async (event) => {
      try { await navigator.clipboard.writeText(password); event.currentTarget.textContent = 'Copié'; } catch { event.currentTarget.textContent = 'Copiez à la main'; }
    },
  }, 'Copier');
  openDialog(
    h('h2', { id: 'dialog-title', text: 'Mot de passe temporaire' }),
    h('p', {}, 'Transmettez ce mot de passe à ', h('strong', { text: person.full_name || person.email }), ' par un canal sûr (en main propre, par téléphone). Il ne sera plus jamais affiché.'),
    h('div', { class: 'secret-box' }, code, copy),
    h('p', { class: 'fine', text: `À la première connexion avec ${person.email}, la personne choisira son mot de passe personnel, puis son code PIN.` }),
    h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'primary', onclick: closeDialog }, 'J’ai transmis le mot de passe')),
  );
}

function openCreateDialog(data, reload) {
  const form = h('form', { novalidate: true });
  const definitions = data.definitions.filter((d) => data.is_superadmin || data.my_permissions.includes(d.key));
  const error = h('p', { class: 'form-error', role: 'alert' });
  form.append(
    h('label', { for: 'new-name' }, 'Nom complet'),
    h('input', { id: 'new-name', name: 'full_name', type: 'text', autocomplete: 'off', required: true, maxlength: '160' }),
    h('label', { for: 'new-email' }, 'Courriel'),
    h('input', { id: 'new-email', name: 'email', type: 'email', autocomplete: 'off', required: true }),
    h('h3', { style: 'margin-top:1rem', text: 'Permissions de départ' }),
    h('div', { class: 'perm-list' }, definitions.map((d) => {
      const sw = switchInput({ name: 'perm', checked: d.key === 'acces_dashboard', label: d.title });
      sw.querySelector('input').value = d.key;
      return h('div', { class: 'perm' }, h('div', {}, h('strong', { text: d.title }), h('p', { text: d.description })), sw);
    })),
    h('label', { for: 'new-reason' }, 'Motif de la création'),
    h('textarea', { id: 'new-reason', name: 'reason', required: true, minlength: '10', maxlength: '1000' }),
    error,
    h('div', { class: 'button-row' },
      h('button', { type: 'submit', class: 'primary' }, 'Créer le compte'),
      h('button', { type: 'button', class: 'ghost', onclick: closeDialog }, 'Annuler')),
  );
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const body = {
      action: 'create',
      full_name: form.full_name.value.trim(),
      email: form.email.value.trim(),
      reason: form.reason.value.trim(),
      permissions: $$('input[name="perm"]', form).filter((i) => i.checked).map((i) => i.value),
    };
    if (body.full_name.length < 2) { error.textContent = 'Indiquez le nom complet.'; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) { error.textContent = 'Courriel invalide.'; return; }
    if (body.reason.length < 10) { error.textContent = 'Indiquez le motif (10 caractères minimum).'; return; }
    await withBusy(form, async () => {
      const result = await api('/api/admin/users', { method: 'POST', body });
      try { await reload(result.id); } catch { /* la liste se rechargera */ }
      showTemporaryPassword({ full_name: body.full_name, email: body.email }, result.temporary_password);
    });
  });
  openDialog(
    h('h2', { id: 'dialog-title', text: 'Nouveau compte' }),
    h('p', { class: 'muted', text: 'Un mot de passe temporaire sera généré. Vous le transmettrez vous-même à la personne.' }),
    form,
  );
  setTimeout(() => form.full_name.focus(), 30);
}

// ----------------------------------------------------------------------------
// Mon compte
// ----------------------------------------------------------------------------
function viewAccount(container) {
  const { user } = state.me;
  const passwordForm = h('form', { novalidate: true },
    h('h2', { text: 'Mot de passe' }),
    h('label', { for: 'acc-current' }, 'Mot de passe actuel'),
    h('input', { id: 'acc-current', name: 'current_password', type: 'password', autocomplete: 'current-password', required: true }),
    h('label', { for: 'acc-new' }, 'Nouveau mot de passe'),
    h('input', { id: 'acc-new', name: 'new_password', type: 'password', autocomplete: 'new-password', minlength: '12', required: true }),
    h('p', { class: 'hint', text: 'Au moins 12 caractères, avec des lettres et au moins un chiffre.' }),
    h('label', { for: 'acc-confirm' }, 'Confirmer'),
    h('input', { id: 'acc-confirm', name: 'confirm', type: 'password', autocomplete: 'new-password', required: true }),
    h('p', { class: 'form-error', role: 'alert', dataset: { error: '' } }),
    h('button', { type: 'submit', class: 'primary' }, 'Changer le mot de passe'));
  passwordForm.addEventListener('submit', (event) => {
    event.preventDefault();
    withBusy(passwordForm, async () => {
      await api('/api/auth/password', { method: 'POST', body: { current_password: passwordForm.current_password.value, new_password: passwordForm.new_password.value, confirm: passwordForm.confirm.value } });
      passwordForm.reset();
      toast('Mot de passe modifié.');
    });
  });

  const pinForm = h('form', { novalidate: true },
    h('h2', { text: 'Code PIN' }),
    h('label', { for: 'acc-pin-current' }, 'PIN actuel'),
    h('input', { id: 'acc-pin-current', name: 'current_pin', type: 'password', inputmode: 'numeric', autocomplete: 'off', class: 'pin-input', maxlength: '8', required: true }),
    h('label', { for: 'acc-pin-new' }, 'Nouveau PIN'),
    h('input', { id: 'acc-pin-new', name: 'new_pin', type: 'password', inputmode: 'numeric', autocomplete: 'off', class: 'pin-input', maxlength: '8', required: true }),
    h('p', { class: 'hint', text: '4 à 8 chiffres, pas une suite évidente.' }),
    h('p', { class: 'form-error', role: 'alert', dataset: { error: '' } }),
    h('button', { type: 'submit', class: 'primary' }, 'Changer le PIN'));
  pinForm.addEventListener('submit', (event) => {
    event.preventDefault();
    withBusy(pinForm, async () => {
      await api('/api/auth/pin', { method: 'POST', body: { action: 'change', current_pin: pinForm.current_pin.value.trim(), new_pin: pinForm.new_pin.value.trim() } });
      pinForm.reset();
      toast('Code PIN modifié.');
    });
  });

  container.append(
    pageHead('Mon compte', user.full_name || user.email, 'Vos informations de connexion. Le mot de passe et le PIN sont personnels : ne les communiquez à personne.'),
    h('section', { class: 'card' }, h('dl', { class: 'facts' },
      h('dt', { text: 'Courriel' }), h('dd', { text: user.email }),
      h('dt', { text: 'Rôle' }), h('dd', { text: user.is_superadmin ? 'Super admin' : 'Équipe' }))),
    h('div', { class: 'grid-2' }, h('section', { class: 'card' }, passwordForm), h('section', { class: 'card' }, pinForm)),
  );
  const slot = h('div');
  container.append(slot);
  loadPilotage().then((pilotage) => { if (slot.isConnected) slot.replaceWith(pilotage.notificationsCard(ctx)); }).catch(() => {});
}

// ----------------------------------------------------------------------------
// Démarrage
// ----------------------------------------------------------------------------
function bindShell() {
  $('[data-menu-toggle]').addEventListener('click', () => setMenu(!$('#sidebar').classList.contains('open')));
  $('[data-scrim]').addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setMenu(false); });
  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (routeAllowed(id) && state.me && !state.locked && id !== state.view) renderView(id);
  });
  window.addEventListener('beforeunload', (event) => { if (state.dirty) { event.preventDefault(); event.returnValue = ''; } });
}

async function boot() {
  bindGateForms();
  bindShell();
  watchActivity();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
  try {
    await refreshSession();
    await route();
  } catch {
    showScreen('login');
  }
}

boot();
