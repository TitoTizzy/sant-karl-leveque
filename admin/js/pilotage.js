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
  if (cards.length) container.append(h('div', { class: 'dash-grid' }, cards));
  else container.append(h('p', { class: 'notice', text: 'Aucun module de contenu ne vous est encore attribué. Un administrateur peut vous en accorder.' }));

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
  container.append(activity);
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
  container.append(slot, paymentsCard(h, settings), healthCard(ctx));
}
