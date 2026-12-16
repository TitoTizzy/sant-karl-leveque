// =========================================================================
// Back office SKL — modules de contenu (phase 3)
// Actualités, Publications, Événements, Équipe, Organigramme, Galerie.
// Chargé à la demande par admin.js, qui fournit ses outils (ctx).
// =========================================================================

const LOCALES = [
  ['fr', 'Français'],
  ['ht', 'Kreyòl'],
  ['en', 'English'],
];
const STATUS = { draft: 'Brouillon', published: 'Publié', archived: 'Archivé' };
const NEWS_CATEGORIES = { field: 'Terrain', advocacy: 'Plaidoyer', network: 'Réseaux' };
const PUBLICATION_CATEGORIES = {
  institutional: 'Institutionnel', analysis: 'Analyse', advocacy: 'Plaidoyer',
  report: 'Rapport', press: 'Communiqué', correspondence: 'Correspondance',
};
const TIERS = { direction: 'Direction', secretariat: 'Secrétariat', office: 'Bureau', regional: 'Coordination régionale' };

/** Description des écrans : mêmes noms que l'API (api/_lib/content-config.js). */
const SCREENS = {
  actualites: {
    type: 'news', title: 'Actualités', single: 'actualité', eyebrow: 'Contenus',
    intro: 'Les actualités apparaissent sur l’accueil et dans la page Actions. Rédigez en français, puis proposez la traduction en kreyòl et en anglais.',
    fields: [
      { name: 'category', label: 'Catégorie', type: 'select', options: NEWS_CATEGORIES },
      { name: 'sort_date', label: 'Date (pour l’ordre d’affichage)', type: 'date' },
      { name: 'featured', label: 'Mise en avant sur l’accueil', type: 'switch' },
      { name: 'cover_media_id', label: 'Image de couverture', type: 'media', kind: 'image' },
    ],
    text: [
      { name: 'title', label: 'Titre', max: 220, required: true },
      { name: 'date_label', label: 'Libellé de date ou de lieu affiché', max: 80, hint: 'Exemples : « 2025 », « Tabarre », « Justice ».' },
      { name: 'summary', label: 'Résumé', max: 600, area: true },
      { name: 'body_html', label: 'Texte de l’article', rich: true },
      { name: 'seo_title', label: 'Titre pour les moteurs de recherche', max: 70, advanced: true },
      { name: 'seo_description', label: 'Description pour les moteurs de recherche', max: 180, area: true, advanced: true },
    ],
    meta: (item) => [NEWS_CATEGORIES[item.category], label(item, 'date_label')].filter(Boolean).join(' · '),
  },
  publications: {
    type: 'publications', title: 'Publications', single: 'publication', eyebrow: 'Centre de documentation',
    intro: 'Les publications PDF s’ouvrent dans le lecteur du centre de documentation. Chaque publication a un fichier PDF et des textes en trois langues.',
    fields: [
      { name: 'category', label: 'Type de document', type: 'select', options: PUBLICATION_CATEGORIES },
      { name: 'sort_date', label: 'Date (pour l’ordre d’affichage)', type: 'date' },
      { name: 'featured', label: 'Mise en avant', type: 'switch' },
    ],
    document: [
      { name: 'media_id', label: 'Fichier PDF', type: 'media', kind: 'document', required: true },
      { name: 'document_date', label: 'Date du document', type: 'date' },
      { name: 'page_count', label: 'Nombre de pages', type: 'number', min: 1 },
      { name: 'language', label: 'Langue du PDF', type: 'select', options: { '': '—', fr: 'Français', ht: 'Kreyòl', en: 'English' } },
      { name: 'author', label: 'Auteur', type: 'text', max: 160 },
    ],
    text: [
      { name: 'title', label: 'Titre', max: 220, required: true },
      { name: 'date_label', label: 'Date affichée', max: 80, hint: 'Exemple : « Novembre 2025 ».' },
      { name: 'summary', label: 'Présentation', max: 600, area: true },
    ],
    meta: (item) => [PUBLICATION_CATEGORIES[item.category], label(item, 'date_label'), item.document?.page_count ? `${item.document.page_count} p.` : ''].filter(Boolean).join(' · '),
  },
  evenements: {
    type: 'events', title: 'Événements', single: 'événement', eyebrow: 'Contenus',
    intro: 'Conférences, formations, ateliers, commémorations… Indiquez la date, le lieu et, s’il y a lieu, le lien de participation en ligne.',
    fields: [
      { name: 'starts_at', label: 'Début', type: 'datetime', required: true },
      { name: 'ends_at', label: 'Fin', type: 'datetime' },
      { name: 'location', label: 'Lieu', type: 'text', max: 200 },
      { name: 'online_url', label: 'Lien en ligne (https://…)', type: 'text', max: 500 },
      { name: 'cover_media_id', label: 'Image', type: 'media', kind: 'image' },
    ],
    text: [
      { name: 'title', label: 'Titre', max: 220, required: true },
      { name: 'summary', label: 'Résumé', max: 600, area: true },
      { name: 'body_html', label: 'Programme et détails', rich: true },
    ],
    meta: (item) => [formatEventDate(item.starts_at), item.location].filter(Boolean).join(' · '),
  },
  equipe: {
    type: 'team', title: 'Équipe', single: 'membre', eyebrow: 'Équipe et organigramme', noStatus: true,
    intro: 'Les fiches de l’équipe apparaissent dans la page Équipe. L’ordre d’affichage suit le numéro d’ordre.',
    fields: [
      { name: 'full_name', label: 'Nom complet', type: 'text', max: 160, required: true },
      { name: 'initials', label: 'Initiales (si pas de photo)', type: 'text', max: 4 },
      { name: 'photo_id', label: 'Photo', type: 'media', kind: 'image' },
      { name: 'display_order', label: 'Ordre d’affichage', type: 'number' },
      { name: 'is_published', label: 'Visible sur le site', type: 'switch', default: true },
    ],
    text: [
      { name: 'role_title', label: 'Fonction', max: 160, required: true },
      { name: 'biography', label: 'Biographie', max: 4000, area: true, rows: 8 },
    ],
    titleOf: (item) => item.full_name,
    meta: (item) => [label(item, 'role_title'), item.is_published ? '' : 'Masqué'].filter(Boolean).join(' · '),
  },
  organigramme: {
    type: 'org', title: 'Organigramme', single: 'poste', eyebrow: 'Équipe et organigramme', noStatus: true,
    intro: 'Chaque poste a un niveau (direction, secrétariat, bureau, coordination régionale), un poste parent et, s’il est pourvu, un titulaire choisi dans l’équipe.',
    fields: [
      { name: 'code', label: 'Code (ex. BAJ)', type: 'text', max: 16, required: true },
      { name: 'tier', label: 'Niveau', type: 'select', options: TIERS },
      { name: 'parent_id', label: 'Rattaché à', type: 'ref', source: 'org' },
      { name: 'holder_id', label: 'Titulaire', type: 'ref', source: 'team' },
      { name: 'display_order', label: 'Ordre d’affichage', type: 'number' },
      { name: 'is_published', label: 'Visible sur le site', type: 'switch', default: true },
    ],
    text: [
      { name: 'title', label: 'Intitulé du poste', max: 160, required: true },
    ],
    titleOf: (item) => `${item.code} · ${label(item, 'title')}`,
    meta: (item) => TIERS[item.tier],
  },
};

function label(item, name, locale = 'fr') {
  return item.translations?.[locale]?.[name] || item.translations?.fr?.[name] || '';
}
function formatEventDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Port-au-Prince' }).format(new Date(value));
}
/** Date ISO → valeur d'un champ datetime-local, à l'heure d'Haïti. */
function toLocalInput(value) {
  if (!value) return '';
  const parts = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Port-au-Prince', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value));
  return parts.replace(' ', 'T');
}
/** Valeur datetime-local saisie à l'heure d'Haïti → ISO (UTC−5, pas d'heure d'été appliquée par défaut). */
function fromLocalInput(value) {
  if (!value) return null;
  const probe = new Date(`${value}:00Z`);
  const offset = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Port-au-Prince', timeZoneName: 'shortOffset' }).formatToParts(probe).find((p) => p.type === 'timeZoneName')?.value || 'GMT-5';
  const hours = Number((offset.match(/GMT([+-]\d+)/) || [0, '-5'])[1]);
  return new Date(probe.getTime() - hours * 3600000).toISOString();
}
const sizeText = (bytes) => (bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`);

// ----------------------------------------------------------------------------
// Téléversement direct vers Supabase Storage (adresse signée fournie par l'API)
// ----------------------------------------------------------------------------
async function readImageSize(file) {
  if (!file.type.startsWith('image/')) return {};
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close?.();
    return size;
  } catch { return {}; }
}

export async function uploadFile(ctx, file, onProgress = () => {}) {
  const accepted = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!accepted.includes(file.type)) throw new Error('Format non accepté. Utilisez JPG, PNG, WebP ou PDF.');
  onProgress('Préparation…');
  const signed = await ctx.api('/api/admin/media', { method: 'POST', body: { action: 'sign', filename: file.name, mime: file.type, size: file.size } });
  onProgress('Envoi du fichier…');
  const form = new FormData();
  form.append('cacheControl', '31536000');
  form.append('', file);
  let response;
  try {
    response = await fetch(signed.signed_url, { method: 'PUT', body: form, headers: { 'x-upsert': 'false' } });
  } catch {
    throw new Error('Envoi interrompu. Vérifiez votre connexion et réessayez.');
  }
  if (!response.ok) throw new Error('Le stockage a refusé le fichier. Réessayez dans un instant.');
  onProgress('Enregistrement…');
  const dims = await readImageSize(file);
  const result = await ctx.api('/api/admin/media', { method: 'POST', body: { action: 'register', path: signed.path, mime: file.type, size: file.size, ...dims } });
  return result.item;
}

// ----------------------------------------------------------------------------
// Sélecteur de fichier (médiathèque + téléversement)
// ----------------------------------------------------------------------------
function mediaPicker(ctx, { kind, current, onPick }) {
  const { h } = ctx;
  const grid = h('div', { class: 'media-grid', role: 'list' });
  const status = h('p', { class: 'muted', role: 'status', text: 'Chargement de la médiathèque…' });
  const input = h('input', { type: 'file', accept: kind === 'document' ? 'application/pdf' : 'image/jpeg,image/png,image/webp', hidden: true });
  const upload = h('button', { type: 'button', class: 'primary small', onclick: () => input.click() }, kind === 'document' ? 'Téléverser un PDF' : 'Téléverser une image');
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    upload.disabled = true;
    try {
      const item = await uploadFile(ctx, file, (text) => { status.textContent = text; });
      ctx.closeDialog();
      onPick(item);
      ctx.toast('Fichier ajouté.');
    } catch (error) {
      status.textContent = error.message;
    } finally {
      upload.disabled = false;
      input.value = '';
    }
  });
  ctx.openDialog(
    h('h2', { id: 'dialog-title', text: kind === 'document' ? 'Choisir un PDF' : 'Choisir une image' }),
    h('div', { class: 'button-row', style: 'margin-top:0' }, upload, current ? h('button', { type: 'button', class: 'ghost small', onclick: () => { ctx.closeDialog(); onPick(null); } }, 'Retirer le fichier') : null),
    input, status, grid,
    h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'ghost', onclick: ctx.closeDialog }, 'Fermer')),
  );
  ctx.api(`/api/admin/media?kind=${kind}`).then(({ items }) => {
    status.textContent = items.length ? `${items.length} fichier(s). Cliquez pour choisir.` : 'Aucun fichier pour le moment. Téléversez-en un.';
    grid.replaceChildren(...items.map((item) => h('button', {
      type: 'button', role: 'listitem', class: `media-tile${item.id === current ? ' selected' : ''}`,
      onclick: () => { ctx.closeDialog(); onPick(item); },
    },
    kind === 'document'
      ? h('span', { class: 'pdf-badge', 'aria-hidden': 'true', text: 'PDF' })
      : h('img', { src: item.url, alt: '', loading: 'lazy' }),
    h('span', { class: 'media-name', text: item.translations?.fr?.title || item.object_path.split('/').pop() }),
    h('span', { class: 'media-size', text: sizeText(item.file_size) }))));
  }).catch((error) => { status.textContent = error.message; });
}

function mediaField(ctx, field, value, file, onChange) {
  const { h } = ctx;
  const preview = h('div', { class: 'media-preview' });
  let currentId = value || null;
  const render = (item) => {
    preview.replaceChildren(item
      ? (field.kind === 'document'
        ? h('a', { href: item.url, target: '_blank', rel: 'noopener', class: 'pdf-link' }, h('span', { class: 'pdf-badge', text: 'PDF' }), item.object_path.split('/').pop(), item.file_size ? ` · ${sizeText(item.file_size)}` : '')
        : h('img', { src: item.url, alt: '' }))
      : h('span', { class: 'muted', text: field.kind === 'document' ? 'Aucun PDF choisi.' : 'Aucune image.' }));
  };
  render(file);
  const button = h('button', {
    type: 'button', class: 'secondary small',
    onclick: () => mediaPicker(ctx, { kind: field.kind, current: currentId, onPick: (item) => { currentId = item?.id || null; render(item); onChange(currentId); } }),
  }, file ? 'Changer' : 'Choisir');
  return h('div', { class: 'media-field' }, preview, button);
}

// ----------------------------------------------------------------------------
// Éditeur de texte mis en forme (le serveur nettoie toujours le HTML)
// ----------------------------------------------------------------------------
function richEditor(ctx, { id, value, onInput, labelledBy }) {
  const { h } = ctx;
  const area = h('div', {
    id, class: 'rich-area', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-labelledby': labelledBy, spellcheck: 'true',
  });
  area.innerHTML = value || ''; // valeur déjà nettoyée par le serveur
  const exec = (command, arg = null) => { area.focus(); document.execCommand(command, false, arg); onInput(area.innerHTML); };
  const tool = (text, title, action) => h('button', { type: 'button', class: 'tool', title, 'aria-label': title, onmousedown: (e) => e.preventDefault(), onclick: action }, text);
  const toolbar = h('div', { class: 'rich-toolbar', role: 'toolbar', 'aria-label': 'Mise en forme' },
    tool('Titre', 'Intertitre', () => exec('formatBlock', 'h2')),
    tool('¶', 'Paragraphe', () => exec('formatBlock', 'p')),
    tool('G', 'Gras', () => exec('bold')),
    tool('I', 'Italique', () => exec('italic')),
    tool('• Liste', 'Liste à puces', () => exec('insertUnorderedList')),
    tool('1. Liste', 'Liste numérotée', () => exec('insertOrderedList')),
    tool('« »', 'Citation', () => exec('formatBlock', 'blockquote')),
    tool('Lien', 'Insérer un lien', () => {
      const url = prompt('Adresse du lien (https://…)');
      if (url && /^(https?:\/\/|mailto:)/i.test(url.trim())) exec('createLink', url.trim());
    }),
    tool('Effacer', 'Retirer la mise en forme', () => exec('removeFormat')));
  area.addEventListener('input', () => onInput(area.innerHTML));
  // Coller : texte seul, pour éviter les styles venus de Word ou d'un site web.
  area.addEventListener('paste', (event) => {
    event.preventDefault();
    const text = event.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
  });
  return h('div', { class: 'rich' }, toolbar, area);
}

// ----------------------------------------------------------------------------
// Liste
// ----------------------------------------------------------------------------
export async function viewList(container, ctx, screenId) {
  const screen = SCREENS[screenId];
  const { h } = ctx;
  container.append(ctx.pageHead(screen.eyebrow, screen.title, screen.intro));
  const status = h('p', { class: 'muted', role: 'status', text: 'Chargement…' });
  container.append(status);
  let items;
  try { ({ items } = await ctx.api(`/api/admin/content?type=${screen.type}`)); } catch (error) {
    status.replaceWith(h('p', { class: 'notice red', role: 'alert', text: error.message }));
    return;
  }
  status.remove();

  const search = h('input', { type: 'search', placeholder: 'Rechercher…', 'aria-label': `Rechercher dans ${screen.title.toLowerCase()}` });
  const filter = screen.noStatus ? null : h('select', { 'aria-label': 'Filtrer par état' },
    h('option', { value: '', text: 'Tous les états' }), Object.entries(STATUS).map(([v, t]) => h('option', { value: v, text: t })));
  const listBox = h('ul', { class: 'content-list' });
  const count = h('p', { class: 'fine', role: 'status' });

  const languages = (item) => h('span', { class: 'langs' }, LOCALES.map(([code]) => {
    const t = item.translations?.[code];
    const state = !t ? 'missing' : t.origin === 'machine' ? 'machine' : 'ok';
    return h('span', { class: `lang ${state}`, title: state === 'missing' ? 'Pas de traduction (le français s’affiche)' : state === 'machine' ? 'Traduction automatique à relire' : 'Texte présent', text: code.toUpperCase() });
  }));

  function render() {
    const term = search.value.trim().toLowerCase();
    const wanted = filter?.value || '';
    const shown = items.filter((item) => {
      const title = (screen.titleOf ? screen.titleOf(item) : label(item, 'title')).toLowerCase();
      return (!term || title.includes(term)) && (!wanted || item.status === wanted);
    });
    count.textContent = `${shown.length} sur ${items.length}`;
    listBox.replaceChildren(...shown.map((item) => {
      const title = screen.titleOf ? screen.titleOf(item) : label(item, 'title');
      const thumb = item.cover?.url || item.photo?.url;
      return h('li', {}, h('a', { class: 'content-row', href: `#${screenId}/${item.id}` },
        thumb ? h('img', { class: 'thumb', src: thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'thumb empty', 'aria-hidden': 'true', text: (title || '?').slice(0, 1) }),
        h('span', { class: 'content-main' },
          h('strong', { text: title || '(sans titre)' }),
          h('span', { class: 'fine', text: screen.meta(item) || '' })),
        h('span', { class: 'content-side' },
          screen.noStatus ? null : h('span', { class: `badge ${item.status === 'published' ? 'green' : item.status === 'archived' ? 'red' : 'amber'}`, text: STATUS[item.status] }),
          languages(item))));
    }));
    if (!shown.length) listBox.append(h('li', { class: 'muted', text: items.length ? 'Aucun résultat.' : `Aucun contenu pour le moment.` }));
  }
  search.addEventListener('input', render);
  filter?.addEventListener('change', render);

  container.append(h('section', { class: 'card' },
    h('div', { class: 'access-toolbar' },
      h('div', { class: 'list-filters' }, search, filter),
      h('a', { class: 'primary small', href: `#${screenId}/nouveau` }, `+ Nouveau (${screen.single})`)),
    count, listBox));
  render();
}

// ----------------------------------------------------------------------------
// Éditeur
// ----------------------------------------------------------------------------
export async function viewEditor(container, ctx, screenId, id) {
  const screen = SCREENS[screenId];
  const { h } = ctx;
  const isNew = id === 'nouveau';
  let item = null;
  let refs = {};
  try {
    if (!isNew) ({ item } = await ctx.api(`/api/admin/content?type=${screen.type}&id=${encodeURIComponent(id)}`));
    for (const field of screen.fields.filter((f) => f.type === 'ref')) {
      refs[field.source] = (await ctx.api(`/api/admin/content?type=${field.source}`)).items;
    }
  } catch (error) {
    container.append(h('p', { class: 'notice red', role: 'alert', text: error.message }));
    return;
  }

  // État du formulaire
  const data = {};
  for (const field of screen.fields) data[field.name] = item ? item[field.name] : (field.default ?? null);
  if (!screen.noStatus) data.status = item?.status || 'draft';
  data.slug = item?.slug || '';
  const doc = {};
  for (const field of screen.document || []) doc[field.name] = item?.document?.[field.name] ?? (field.name === 'author' ? 'Sant Karl Lévêque' : null);
  const texts = {};
  for (const [code] of LOCALES) {
    texts[code] = {};
    for (const field of screen.text) texts[code][field.name] = item?.translations?.[code]?.[field.name] || '';
    texts[code].origin = item?.translations?.[code]?.origin || (code === 'fr' ? 'manual' : 'manual');
  }
  const dirty = () => { ctx.state.dirty = true; };
  const titleNow = () => (screen.titleOf ? screen.titleOf({ ...data, translations: { fr: texts.fr } }) : texts.fr.title);

  const heading = h('h1', { text: isNew ? `Nouveau (${screen.single})` : titleNow() || '(sans titre)' });
  const error = h('p', { class: 'form-error', role: 'alert' });

  // ----- Champs généraux -----
  const fieldNode = (field, store) => {
    const inputId = `f-${field.name}`;
    const value = store[field.name];
    let control;
    if (field.type === 'select') {
      control = h('select', { id: inputId }, Object.entries(field.options).map(([v, t]) => h('option', { value: v, text: t, selected: String(value ?? '') === v })));
      control.addEventListener('change', () => { store[field.name] = control.value || null; dirty(); });
      if (value === null || value === undefined) store[field.name] = control.value || null;
    } else if (field.type === 'switch') {
      control = ctx.switchInput({ name: field.name, checked: value ?? field.default ?? false, label: field.label, onChange: (e) => { store[field.name] = e.target.checked; dirty(); } });
      store[field.name] = value ?? field.default ?? false;
      return h('div', { class: 'active-row' }, h('strong', { text: field.label }), control);
    } else if (field.type === 'media') {
      const file = screen.document && store === doc ? item?.document?.file : (field.name === 'photo_id' ? item?.photo : item?.cover);
      control = mediaField(ctx, field, value, file, (newId) => { store[field.name] = newId; dirty(); });
    } else if (field.type === 'ref') {
      const options = (refs[field.source] || []).filter((r) => r.id !== item?.id);
      control = h('select', { id: inputId }, h('option', { value: '', text: '—' }), options.map((r) => h('option', {
        value: r.id, selected: r.id === value,
        text: field.source === 'team' ? r.full_name : `${r.code} · ${label(r, 'title')}`,
      })));
      control.addEventListener('change', () => { store[field.name] = control.value || null; dirty(); });
    } else {
      const type = { date: 'date', datetime: 'datetime-local', number: 'number' }[field.type] || 'text';
      const shown = field.type === 'datetime' ? toLocalInput(value) : (value ?? '');
      control = h('input', { id: inputId, type, value: shown, maxlength: field.max, min: field.min, required: field.required });
      control.addEventListener('input', () => {
        const raw = control.value;
        store[field.name] = field.type === 'datetime' ? fromLocalInput(raw) : field.type === 'number' ? (raw === '' ? null : Number(raw)) : (raw || null);
        dirty();
        if (field.name === 'full_name' || field.name === 'code') heading.textContent = titleNow() || '(sans titre)';
      });
    }
    return h('div', { class: 'field' }, h('label', { for: inputId }, field.label, field.required ? ' *' : ''), control, field.hint ? h('p', { class: 'hint', text: field.hint }) : null);
  };

  const general = h('section', { class: 'card' }, h('h2', { text: 'Réglages' }),
    h('div', { class: 'field-grid' }, screen.fields.map((f) => fieldNode(f, data))));
  if (!screen.noStatus) {
    general.querySelector('.field-grid').prepend(fieldNode({ name: 'status', label: 'État', type: 'select', options: STATUS }, data));
  }
  const documentCard = screen.document ? h('section', { class: 'card' }, h('h2', { text: 'Fichier PDF' }),
    h('div', { class: 'field-grid' }, screen.document.map((f) => fieldNode(f, doc)))) : null;

  // ----- Textes par langue -----
  const tabs = h('div', { class: 'lang-tabs', role: 'tablist', 'aria-label': 'Langue du texte' });
  const panels = h('div');
  const tabButtons = {};
  const panelNodes = {};
  const reviewBoxes = {};

  function buildPanel(code) {
    const panel = h('div', { role: 'tabpanel', id: `panel-${code}`, 'aria-labelledby': `tab-${code}`, hidden: code !== 'fr' });
    const machineNotice = h('p', { class: 'notice amber', hidden: texts[code].origin !== 'machine' },
      'Traduction automatique : relisez-la, puis cochez « Traduction relue ».');
    if (code !== 'fr') {
      const box = h('input', { type: 'checkbox', id: `reviewed-${code}`, checked: texts[code].origin === 'reviewed' });
      box.addEventListener('change', () => {
        texts[code].origin = box.checked ? 'reviewed' : (texts[code].origin === 'reviewed' ? 'manual' : texts[code].origin);
        machineNotice.hidden = texts[code].origin !== 'machine';
        dirty();
      });
      reviewBoxes[code] = { box, machineNotice };
      panel.append(machineNotice, h('label', { class: 'check' }, box, ' Traduction relue'),
        h('p', { class: 'hint', text: 'Laissée vide, cette langue affiche le texte français.' }));
    }
    const advanced = [];
    for (const field of screen.text) {
      const inputId = `t-${code}-${field.name}`;
      let control;
      if (field.rich) {
        control = richEditor(ctx, { id: inputId, value: texts[code][field.name], labelledBy: `${inputId}-label`, onInput: (html) => { texts[code][field.name] = html; dirty(); } });
      } else {
        control = h(field.area ? 'textarea' : 'input', { id: inputId, maxlength: field.max, rows: field.rows || (field.area ? 3 : undefined), required: field.required && code === 'fr', type: field.area ? undefined : 'text' });
        control.value = texts[code][field.name];
        control.addEventListener('input', () => {
          texts[code][field.name] = control.value;
          dirty();
          if (code === 'fr' && field.name === 'title') heading.textContent = titleNow() || '(sans titre)';
        });
      }
      const node = h('div', { class: 'field' },
        h('label', { for: field.rich ? undefined : inputId, id: `${inputId}-label` }, field.label, field.required && code === 'fr' ? ' *' : ''),
        control, field.hint ? h('p', { class: 'hint', text: field.hint }) : null);
      if (field.advanced) advanced.push(node); else panel.append(node);
    }
    if (advanced.length) panel.append(h('details', { class: 'advanced' }, h('summary', { text: 'Référencement (facultatif)' }), advanced));
    return panel;
  }

  for (const [code, name] of LOCALES) {
    const button = h('button', { type: 'button', role: 'tab', id: `tab-${code}`, 'aria-controls': `panel-${code}`, 'aria-selected': code === 'fr' ? 'true' : 'false', tabindex: code === 'fr' ? '0' : '-1', text: name });
    button.addEventListener('click', () => selectTab(code));
    button.addEventListener('keydown', (event) => {
      const order = LOCALES.map(([c]) => c);
      const index = order.indexOf(code);
      if (event.key === 'ArrowRight') { selectTab(order[(index + 1) % 3]); tabButtons[order[(index + 1) % 3]].focus(); }
      if (event.key === 'ArrowLeft') { selectTab(order[(index + 2) % 3]); tabButtons[order[(index + 2) % 3]].focus(); }
    });
    tabButtons[code] = button;
    tabs.append(button);
    panelNodes[code] = buildPanel(code);
    panels.append(panelNodes[code]);
  }
  function selectTab(code) {
    for (const [c] of LOCALES) {
      tabButtons[c].setAttribute('aria-selected', String(c === code));
      tabButtons[c].tabIndex = c === code ? 0 : -1;
      panelNodes[c].hidden = c !== code;
    }
  }

  const translateButton = h('button', { type: 'button', class: 'secondary small' }, 'Traduire depuis le français (Google)');
  translateButton.addEventListener('click', async () => {
    const fields = {};
    const html = [];
    for (const field of screen.text) {
      if (texts.fr[field.name]) fields[field.name] = texts.fr[field.name];
      if (field.rich) html.push(field.name);
    }
    if (!Object.keys(fields).length) { error.textContent = 'Écrivez d’abord le texte en français.'; return; }
    const filled = ['ht', 'en'].some((c) => screen.text.some((f) => texts[c][f.name]));
    if (filled && !await ctx.ask('Remplacer les textes kreyòl et anglais actuels par une nouvelle traduction automatique ?', 'Remplacer')) return;
    translateButton.disabled = true;
    translateButton.textContent = 'Traduction en cours…';
    error.textContent = '';
    try {
      const { translations } = await ctx.api('/api/admin/translate', { method: 'POST', body: { fields, html } });
      for (const code of ['ht', 'en']) {
        for (const field of screen.text) texts[code][field.name] = translations[code]?.[field.name] ?? '';
        texts[code].origin = 'machine';
        const fresh = buildPanel(code);
        fresh.hidden = panelNodes[code].hidden;
        panelNodes[code].replaceWith(fresh);
        panelNodes[code] = fresh;
      }
      dirty();
      selectTab('ht');
      ctx.toast('Traduction proposée : relisez le kreyòl et l’anglais.');
    } catch (err) {
      error.textContent = err.code === 'translation_unconfigured'
        ? 'La traduction automatique n’est pas encore activée (clé Google à configurer). Vous pouvez saisir les traductions à la main.'
        : err.message;
    } finally {
      translateButton.disabled = false;
      translateButton.textContent = 'Traduire depuis le français (Google)';
    }
  });

  const textCard = h('section', { class: 'card' },
    h('div', { class: 'access-toolbar' }, h('h2', { text: 'Textes' }), translateButton),
    tabs, panels);

  // ----- Actions -----
  const save = h('button', { type: 'button', class: 'primary' }, 'Enregistrer');
  const remove = isNew ? null : h('button', { type: 'button', class: 'danger' }, 'Supprimer');
  const back = h('a', { class: 'ghost small', href: `#${screenId}` }, `← ${screen.title}`);
  const slugField = screen.fields.some((f) => f.name === 'code') ? null : h('details', { class: 'advanced card' },
    h('summary', { text: 'Adresse de la page (facultatif)' }),
    h('label', { for: 'f-slug' }, 'Adresse'),
    (() => { const input = h('input', { id: 'f-slug', type: 'text', value: data.slug, maxlength: '80' }); input.addEventListener('input', () => { data.slug = input.value; dirty(); }); return input; })(),
    h('p', { class: 'hint', text: 'Laissée vide, elle est créée à partir du titre. Changer l’adresse d’un contenu publié casse les liens déjà partagés.' }));

  save.addEventListener('click', async () => {
    error.textContent = '';
    const required = screen.text.filter((f) => f.required);
    if (required.some((f) => !String(texts.fr[f.name] || '').trim())) { selectTab('fr'); error.textContent = 'Le texte en français est obligatoire.'; return; }
    for (const field of [...screen.fields, ...(screen.document || [])]) {
      const store = (screen.document || []).includes(field) ? doc : data;
      if (field.required && (store[field.name] === null || store[field.name] === undefined || store[field.name] === '')) { error.textContent = `« ${field.label} » est obligatoire.`; return; }
    }
    const translations = {};
    for (const [code] of LOCALES) {
      const values = Object.fromEntries(screen.text.map((f) => [f.name, texts[code][f.name] || '']));
      if (Object.values(values).some((v) => String(v).replace(/<[^>]*>/g, '').trim())) translations[code] = { ...values, origin: texts[code].origin };
    }
    save.disabled = true;
    save.textContent = 'Enregistrement…';
    try {
      const body = { action: 'save', data: { ...data }, translations };
      if (screen.document) body.document = { ...doc, language: doc.language || null };
      if (!isNew) { body.id = item.id; body.version = item.version; }
      const result = await ctx.api(`/api/admin/content?type=${screen.type}`, { method: 'POST', body });
      ctx.state.dirty = false;
      ctx.toast('Enregistré.');
      if (isNew) location.hash = `#${screenId}/${result.item.id}`;
      else { container.replaceChildren(); viewEditor(container, ctx, screenId, result.item.id); }
    } catch (err) {
      error.textContent = err.message;
    } finally {
      save.disabled = false;
      save.textContent = 'Enregistrer';
    }
  });

  remove?.addEventListener('click', async () => {
    if (!await ctx.ask(`Supprimer définitivement « ${titleNow() || 'ce contenu'} » ? Une copie reste dans l’historique des versions, mais le contenu disparaît du site.`, 'Supprimer', true)) return;
    try {
      await ctx.api(`/api/admin/content?type=${screen.type}`, { method: 'POST', body: { action: 'delete', id: item.id } });
      ctx.state.dirty = false;
      ctx.toast('Supprimé.');
      location.hash = `#${screenId}`;
    } catch (err) { error.textContent = err.message; }
  });

  const stamp = item ? h('p', { class: 'fine', text: `Dernière modification : ${ctx.formatDate(item.updated_at)}${item.status === 'published' && item.published_at ? ` · publié le ${ctx.formatDate(item.published_at)}` : ''}` }) : null;

  container.append(...[
    h('div', { class: 'editor-head' }, back),
    h('header', { class: 'page-head' }, h('span', { class: 'eyebrow', text: screen.title }), heading, stamp),
    h('div', { class: 'editor-layout' },
      h('div', { class: 'editor-main' }, textCard),
      h('div', { class: 'editor-side' }, [documentCard, general, slugField].filter(Boolean))),
    h('div', { class: 'sticky-actions' }, error, h('div', { class: 'button-row', style: 'margin:0' }, save, remove)),
  ].filter(Boolean));
}

// ----------------------------------------------------------------------------
// Galerie
// ----------------------------------------------------------------------------
export async function viewGallery(container, ctx) {
  const { h } = ctx;
  container.append(ctx.pageHead('Contenus', 'Galerie et médias',
    'Les photos marquées « Dans la galerie » apparaissent sur le site. Les autres servent de couvertures ou de photos de l’équipe. Le texte alternatif décrit l’image pour les personnes aveugles : il est important.'));
  const status = h('p', { class: 'muted', role: 'status', text: 'Chargement…' });
  const grid = h('div', { class: 'media-grid large' });
  const input = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, hidden: true });
  const upload = h('button', { type: 'button', class: 'primary small', onclick: () => input.click() }, '+ Ajouter des photos');
  const onlyGallery = h('input', { type: 'checkbox', id: 'only-gallery', checked: true });
  container.append(h('section', { class: 'card' },
    h('div', { class: 'access-toolbar' }, h('label', { class: 'check', for: 'only-gallery' }, onlyGallery, ' Seulement la galerie du site'), upload),
    input, status, grid));

  let items = [];
  async function load() {
    try {
      ({ items } = await ctx.api('/api/admin/media?kind=image'));
      render();
    } catch (error) { status.textContent = error.message; }
  }
  function render() {
    const shown = onlyGallery.checked ? items.filter((i) => i.in_gallery) : items;
    status.textContent = `${shown.length} image(s)${onlyGallery.checked ? ' dans la galerie' : ''}.`;
    grid.replaceChildren(...shown.map((item) => h('button', { type: 'button', class: 'media-tile', onclick: () => editMedia(item) },
      h('img', { src: item.url, alt: '', loading: 'lazy' }),
      h('span', { class: 'media-name', text: item.translations?.fr?.title || item.translations?.fr?.alt_text || item.object_path.split('/').pop() }),
      h('span', { class: 'media-size' }, item.in_gallery ? h('span', { class: 'badge green', text: 'Galerie' }) : null, item.translations?.fr?.alt_text ? null : h('span', { class: 'badge amber', text: 'Texte alternatif manquant' })))));
  }
  onlyGallery.addEventListener('change', render);
  input.addEventListener('change', async () => {
    const files = [...input.files];
    upload.disabled = true;
    for (const [index, file] of files.entries()) {
      try {
        const item = await uploadFile(ctx, file, (text) => { status.textContent = `${index + 1}/${files.length} · ${file.name} : ${text}`; });
        await ctx.api('/api/admin/media', { method: 'POST', body: { action: 'save', id: item.id, in_gallery: true, translations: {} } });
      } catch (error) {
        ctx.toast(`${file.name} : ${error.message}`, 'error');
      }
    }
    upload.disabled = false;
    input.value = '';
    await load();
  });

  function editMedia(item) {
    const t = Object.fromEntries(LOCALES.map(([c]) => [c, { ...(item.translations?.[c] || {}) }]));
    const inGallery = ctx.switchInput({ name: 'in_gallery', checked: item.in_gallery, label: 'Dans la galerie du site' });
    const order = h('input', { type: 'number', id: 'm-order', value: item.display_order ?? 0 });
    const album = h('input', { type: 'text', id: 'm-album', value: item.album || '', maxlength: '80' });
    const fields = [['title', 'Titre', 160], ['label', 'Étiquette (ex. Terrain)', 60], ['alt_text', 'Texte alternatif (description de l’image)', 300], ['caption', 'Légende', 600], ['credit', 'Crédit photo', 160]];
    const sections = LOCALES.map(([code, name]) => h('details', { open: code === 'fr' }, h('summary', { text: name }),
      fields.map(([key, text, max]) => {
        const id = `m-${code}-${key}`;
        const input = h(key === 'caption' ? 'textarea' : 'input', { id, maxlength: String(max), rows: key === 'caption' ? 2 : undefined, type: key === 'caption' ? undefined : 'text' });
        input.value = t[code][key] || '';
        input.addEventListener('input', () => { t[code][key] = input.value; });
        return h('div', { class: 'field' }, h('label', { for: id }, text), input);
      })));
    const error = h('p', { class: 'form-error', role: 'alert' });
    const save = h('button', { type: 'button', class: 'primary' }, 'Enregistrer');
    const del = h('button', { type: 'button', class: 'danger' }, 'Supprimer');
    save.addEventListener('click', async () => {
      save.disabled = true;
      try {
        await ctx.api('/api/admin/media', { method: 'POST', body: { action: 'save', id: item.id, in_gallery: inGallery.querySelector('input').checked, album: album.value, display_order: Number(order.value) || 0, translations: t } });
        ctx.closeDialog();
        ctx.toast('Image enregistrée.');
        await load();
      } catch (err) { error.textContent = err.message; save.disabled = false; }
    });
    del.addEventListener('click', async () => {
      if (!await ctx.ask('Supprimer cette image ? Elle disparaîtra aussi des contenus qui l’utilisent comme couverture.', 'Supprimer', true)) return;
      try {
        await ctx.api('/api/admin/media', { method: 'POST', body: { action: 'delete', id: item.id } });
        ctx.closeDialog();
        ctx.toast('Image supprimée.');
        await load();
      } catch (err) { error.textContent = err.message; }
    });
    ctx.openDialog(
      h('h2', { id: 'dialog-title', text: 'Image' }),
      h('img', { class: 'dialog-image', src: item.url, alt: '' }),
      h('p', { class: 'fine', text: `${item.width && item.height ? `${item.width} × ${item.height} px · ` : ''}${sizeText(item.file_size)}${item.bucket_id === 'site' ? ' · fichier du site' : ''}` }),
      h('div', { class: 'active-row' }, h('strong', { text: 'Dans la galerie du site' }), inGallery),
      h('div', { class: 'field-grid' },
        h('div', { class: 'field' }, h('label', { for: 'm-order' }, 'Ordre'), order),
        h('div', { class: 'field' }, h('label', { for: 'm-album' }, 'Album (facultatif)'), album)),
      ...sections,
      error,
      h('div', { class: 'button-row' }, save, del, h('button', { type: 'button', class: 'ghost', onclick: ctx.closeDialog }, 'Annuler')),
    );
  }

  await load();
}

export const CONTENT_SCREENS = Object.keys(SCREENS);
