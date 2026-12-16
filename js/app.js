import * as pdfjsEngine from "../assets/vendor/pdfjs/pdf.min.mjs?v=20261216-contenus-v23";
import { PageFlip } from "../assets/vendor/page-flip/page-flip.module.js?v=20261216-contenus-v23";
import { initConsent, renderConsentTexts } from "./analytics.js?v=20261216-contenus-v23";

const appUrl = new URL(import.meta.url);
const assetVersion = appUrl.searchParams.get("v") || "dev";
const moduleQuery = assetVersion === "dev" ? "" : `?v=${encodeURIComponent(assetVersion)}`;
const [{ translations }, contentData, institutionData] = await Promise.all([
  import(`./translations.js${moduleQuery}`),
  import(`./content-data.js${moduleQuery}`),
  import(`./institution-data.js${moduleQuery}`)
]);
const { areas, areaSlugs, areaDetails, areaIcons, defaultNewsCover } = contentData;
const { organization, territories, methodology, partners, achievements } = institutionData;
// Contenus gérés depuis le back office : valeurs intégrées par défaut, remplacées par Supabase quand l'API répond.
let { news, documents, documentMetadata, gallery } = contentData;
let { people, executiveOffices } = institutionData;
let events = [];
let remoteContent = false;
let maintenance = null;

/** Charge les contenus publiés (Vercel). Sur GitHub Pages ou hors connexion, les contenus intégrés restent. */
async function loadRemoteContent() {
  if (!/^https?:$/.test(window.location.protocol) || window.location.hostname.endsWith("github.io")) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch("/api/public/content", { signal: controller.signal, headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const data = await response.json();
    if (!data?.ok) return;
    if (Array.isArray(data.news) && data.news.length) news = data.news;
    if (Array.isArray(data.documents) && data.documents.length) { documents = data.documents; documentMetadata = data.documentMetadata || {}; }
    if (Array.isArray(data.gallery) && data.gallery.length) gallery = data.gallery;
    if (Array.isArray(data.people) && data.people.length) people = data.people;
    if (Array.isArray(data.organization) && data.organization.length) {
      executiveOffices = data.organization.map((position) => [position.code, position.title, position.holder, position.tier]);
    }
    if (Array.isArray(data.events)) events = data.events;
    if (data.maintenance?.enabled) maintenance = data.maintenance;
    remoteContent = true;
  } catch {
    // contenus intégrés conservés
  } finally {
    clearTimeout(timer);
  }
}
await loadRemoteContent();

/** Fichier du dépôt (chemin relatif, préfixé par la base de la page) ou adresse complète (fichier téléversé). */
function assetUrl(path) {
  if (!path) return "";
  if (/^(https?:)?\/\//.test(path) || path.startsWith("/")) return path;
  return `${document.body.dataset.base || ""}${path}`;
}

const state = {
  lang: "fr",
  newsFilter: "all",
  docFilter: "all",
  docSearch: "",
  docSort: "date-desc"
};

const documentReaderState = {
  pdf: null,
  loadingTask: null,
  pageFlip: null,
  mode: "scroll",
  page: 1,
  zoom: 1,
  renderToken: 0,
  returnFocus: null,
  scrollFrame: 0,
  resizeTimer: 0,
  layoutSignature: ""
};
const supportedLanguages = ["fr", "ht", "en"];
const publicHomeUrl = "https://titotizzy.github.io/sant-karl-leveque/";

function renderSiteShell() {
  const base = document.body.dataset.base || "";
  const section = document.body.dataset.section || document.body.dataset.page || "home";
  const page = document.body.dataset.page || "home";
  const path = (file) => `${base}${file}`;
  const active = (name) => section === name ? ' aria-current="page"' : "";
  const header = document.querySelector("[data-site-header]");
  const footer = document.querySelector("[data-site-footer]");

  if (header) {
    header.innerHTML = `
      <div class="topbar">
        <p data-i18n="tagline">Unis pour défendre, engagés pour changer</p>
        <div class="topbar-actions">
          <a href="${path("pages/publications.html")}" data-i18n="docCenter">Centre de documentation</a>
          <select class="language-select" aria-label="Langue" data-i18n-aria-label="languageLabel">
            <option value="ht">Kreyòl Ayisyen</option>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </div>
      </div>
      <nav class="navbar" aria-label="Navigation principale" data-i18n-aria-label="navMainLabel">
        <a class="brand" href="${publicHomeUrl}" aria-label="Accueil SKL" data-i18n-aria-label="homeLabel">
          <img src="${path("assets/skl-logo-160.webp")}" alt="Logo Sant Karl Lévêque SKL" width="160" height="103">
          <span>Sant Karl Lévêque</span>
        </a>
        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="primary-menu" aria-label="Ouvrir le menu principal" data-i18n-aria-label="openMenuLabel">
          <span></span><span></span><span></span>
        </button>
        <ul id="primary-menu" class="nav-menu">
          <li class="has-menu${section === "about" ? " is-current" : ""}">
            <div class="nav-item-row">
              <a href="${path("pages/about.html")}" data-i18n="navWho"${active("about")}>Qui nous sommes</a>
              <button class="submenu-toggle" type="button" aria-expanded="false" aria-controls="about-menu" aria-label="Ouvrir le sous-menu Qui nous sommes" data-i18n-aria-label="openAboutLabel"><span aria-hidden="true"></span></button>
            </div>
            <div class="mega-menu" id="about-menu">
              <a href="${path("pages/heritage.html")}" data-i18n="navHeritage"${page === "heritage" ? ' aria-current="page"' : ""}>Notre héritage</a>
              <a href="${path("pages/mission-vision.html")}" data-i18n="navMission"${page === "mission" ? ' aria-current="page"' : ""}>Mission et vision</a>
              <a href="${path("pages/directeur.html")}" data-i18n="navDirector"${page === "director" ? ' aria-current="page"' : ""}>Mot du Directeur</a>
              <a href="${path("pages/equipe.html")}" data-i18n="navTeam"${page === "team" ? ' aria-current="page"' : ""}>Équipe</a>
            </div>
          </li>
          <li class="has-menu${section === "areas" ? " is-current" : ""}">
            <div class="nav-item-row">
              <a href="${path("pages/interventions.html")}" data-i18n="navAreas"${active("areas")}>Nos domaines d'intervention</a>
              <button class="submenu-toggle" type="button" aria-expanded="false" aria-controls="areas-menu" aria-label="Ouvrir le sous-menu Domaines d'intervention" data-i18n-aria-label="openAreasLabel"><span aria-hidden="true"></span></button>
            </div>
            <div class="mega-menu mega-menu-wide" id="areas-menu">
              ${areas.map(([, key], index) => `<a href="${path(`pages/${areaSlugs[index]}`)}" data-i18n="${key}"${page === "area" && Number(document.body.dataset.area) === index ? ' aria-current="page"' : ""}>${translations.fr[key]}</a>`).join("")}
            </div>
          </li>
          <li><a href="${path("pages/actions.html")}" data-i18n="navActions"${active("actions")}>Actions & réalisations</a></li>
          <li><a href="${path("pages/publications.html")}" data-i18n="navNews"${active("publications")}>Actualités & publications</a></li>
          <li><a href="${path("pages/contact.html")}" data-i18n="navContact"${active("contact")}>Contact & implication</a></li>
          <li><a class="btn btn-primary" href="${path("pages/soutenir.html")}" data-i18n="donate"${active("support")}>Soutenir SKL</a></li>
        </ul>
      </nav>`;
  }

  if (footer) {
    footer.innerHTML = `
      <div class="footer-brand"><h2>Sant Karl Lévêque (SKL)</h2><p data-i18n="footerText">Organisation haïtienne engagée pour les droits humains, la justice sociale et l'État de droit.</p></div>
      <nav aria-label="Navigation secondaire"><h3 data-i18n="quickLinks">Navigation</h3><a href="${path("pages/about.html")}" data-i18n="navWho">Qui nous sommes</a><a href="${path("pages/interventions.html")}" data-i18n="navAreas">Domaines d'intervention</a><a href="${path("pages/actions.html")}" data-i18n="navActions">Actions & réalisations</a><a href="${path("pages/publications.html")}" data-i18n="navNews">Actualités & publications</a></nav>
      <div><h3 data-i18n="resources">Ressources</h3><a href="${path("pages/mentions-legales.html")}" data-i18n="legalNotice">Mentions légales</a><a href="${path("pages/confidentialite.html")}" data-i18n="privacy">Confidentialité</a><a href="${path("pages/accessibilite.html")}" data-i18n="accessibility">Accessibilité</a></div>
      <address><h3 data-i18n="navContact">Contact & implication</h3><span data-i18n="officialAddress">${localize(organization.address)}</span><br><a href="mailto:${organization.email}">${organization.email}</a><br><span data-i18n="officialHours">${localize(organization.hours)}</span></address>
      <div class="footer-bottom"><label><span data-i18n="footerLanguage">Choisir la langue</span><select class="language-select" aria-label="Langue" data-i18n-aria-label="languageLabel"><option value="ht">Kreyòl Ayisyen</option><option value="fr">Français</option><option value="en">English</option></select></label><p>&copy; <span data-current-year></span> Sant Karl Lévêque. <span data-i18n="copyright">Tous droits réservés.</span></p></div>`;
    footer.querySelector("[data-current-year]").textContent = new Date().getFullYear();
  }
}

function getInitialLanguage() {
  const requested = new URLSearchParams(window.location.search).get("lang");
  if (requested && translations[requested]) return requested;
  const saved = localStorage.getItem("skl-language");
  if (saved && translations[saved]) return saved;
  const browser = (navigator.language || "fr").toLowerCase();
  if (browser.startsWith("ht")) return "ht";
  if (browser.startsWith("en")) return "en";
  return "fr";
}

function t(key) {
  return translations[state.lang]?.[key] ?? translations.fr?.[key];
}

function localize(value) {
  if (value && typeof value === "object") return value[state.lang] || value.fr || "";
  return value;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function updatePageMetadata() {
  const page = document.body.dataset.page || "home";
  const area = areas[Number(document.body.dataset.area)];
  const titleByPage = {
    home: "Sant Karl Lévêque - SKL",
    about: `${t("navWho")} - Sant Karl Lévêque`,
    heritage: `${t("navHeritage")} - SKL`,
    mission: `${t("navMission")} - SKL`,
    director: `${t("navDirector")} - SKL`,
    team: `${t("navTeam")} - SKL`,
    areas: `${t("navAreas")} - SKL`,
    news: `${t("navActions")} - SKL`,
    docs: `${t("navNews")} - SKL`,
    contact: `${t("navContact")} - SKL`,
    support: `${t("donate")} - SKL`,
    donation: `${t("donationEyebrow")} - SKL`,
    "finance-contact": `${t("financeEyebrow")} - SKL`,
    legal: `${t("legalTitle")} - SKL`,
    privacy: `${t("privacyTitle")} - SKL`,
    accessibility: `${t("accessibilityTitle")} - SKL`
  };
  const descriptionKeyByPage = {
    home: "heroLead",
    about: "aboutLead",
    heritage: "heritageHeroLead",
    mission: "missionHeroLead",
    director: "directorHeroLead",
    team: "teamLead",
    areas: "areasLead",
    news: "newsPageLead",
    docs: "docsLead",
    contact: "contactLead",
    support: "supportLead",
    donation: "donationLead",
    "finance-contact": "financeLead",
    legal: "legalLead",
    privacy: "privacyLead",
    accessibility: "accessibilityLead"
  };
  // Page d'article (rendue par le serveur) : titre et résumé de la langue affichée.
  const article = page === "article" ? document.querySelector(`[data-article-lang="${state.lang}"]`) : null;
  if (article) document.title = `${article.querySelector("h1")?.textContent || ""} - Sant Karl Lévêque`;
  else if (page === "area" && area) document.title = `${t(area[1])} - SKL`;
  else if (titleByPage[page]) document.title = titleByPage[page];
  const description = article ? (article.querySelector(".article-hero h1 + p")?.textContent || document.title)
    : page === "area" && area ? localize(area[2]) : descriptionKeyByPage[page] ? t(descriptionKeyByPage[page]) : document.querySelector('meta[name="description"]')?.content || "";
  if (description) document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
  document.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
  document.querySelector('meta[name="twitter:title"]')?.setAttribute("content", document.title);
  document.querySelector('meta[name="twitter:description"]')?.setAttribute("content", description);
}

function updateLanguageUrls() {
  const current = new URL(window.location.href);
  current.searchParams.set("lang", state.lang);
  window.history.replaceState({}, "", `${current.pathname}${current.search}${current.hash}`);
  document.querySelectorAll('a[href]:not([href^="#"]):not([href^="mailto:"]):not([href^="tel:"]):not([download])').forEach((link) => {
    const href = link.getAttribute("href");
    if (!href || /^(https?:)?\/\//.test(href)) return;
    const url = new URL(href, window.location.href);
    url.searchParams.set("lang", state.lang);
    link.href = `${url.pathname}${url.search}${url.hash}`;
  });
  document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => {
    const lang = link.getAttribute("hreflang");
    if (!supportedLanguages.includes(lang)) return;
    const url = new URL(link.href);
    url.searchParams.set("lang", lang);
    link.href = url.href;
  });
  document.querySelector('meta[property="og:locale"]')?.setAttribute("content", state.lang === "fr" ? "fr_HT" : state.lang === "ht" ? "ht_HT" : "en_US");
}

/** Bandeau « site en maintenance », réglé depuis le back office (texte seul, jamais de HTML). */
function renderMaintenance() {
  let banner = document.querySelector("[data-maintenance-banner]");
  if (!maintenance?.enabled) { banner?.remove(); return; }
  if (!banner) {
    banner = document.createElement("div");
    banner.className = "maintenance-banner";
    banner.setAttribute("role", "status");
    banner.dataset.maintenanceBanner = "";
    const header = document.querySelector("[data-site-header]");
    if (header) header.after(banner); else document.body.prepend(banner);
  }
  const message = maintenance.message?.[state.lang] || maintenance.message?.fr || t("maintenanceDefault");
  const label = document.createElement("strong");
  label.textContent = t("maintenanceLabel");
  banner.replaceChildren(label, document.createTextNode(` ${message}`));
}

function setLanguage(lang) {
  state.lang = translations[lang] ? lang : "fr";
  localStorage.setItem("skl-language", state.lang);
  document.documentElement.lang = state.lang;
  document.querySelectorAll(".language-select").forEach((select) => {
    select.value = state.lang;
  });
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const value = t(node.dataset.i18n);
    if (value !== undefined) node.textContent = value;
  });
  // Mots clés en gras dans un texte traduit (le texte reste du texte, jamais du HTML)
  document.querySelectorAll("[data-i18n][data-i18n-emph]").forEach((node) => {
    const phrase = t(node.dataset.i18nEmph);
    const text = node.textContent;
    const at = phrase ? text.indexOf(phrase) : -1;
    if (at < 0) return;
    const strong = document.createElement("strong");
    strong.textContent = phrase;
    node.replaceChildren(text.slice(0, at), strong, text.slice(at + phrase.length));
  });
  // Réseaux de l'héritage : sigle en gras, description en texte normal (texte venant des traductions, jamais de HTML)
  document.querySelectorAll(".legacy-network-list li[data-i18n]").forEach((item) => {
    const [abbr, ...rest] = item.textContent.split(" — ");
    if (!rest.length) return;
    const strong = document.createElement("strong");
    strong.textContent = abbr;
    item.replaceChildren(strong, ` — ${rest.join(" — ")}`);
  });
  ["aria-label", "placeholder", "alt", "title"].forEach((attribute) => {
    const dataName = `i18n${attribute.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join("")}`;
    document.querySelectorAll(`[data-i18n-${attribute}]`).forEach((node) => {
      const value = t(node.dataset[dataName]);
      if (value !== undefined) node.setAttribute(attribute, value);
    });
  });
  document.querySelectorAll("[data-article-lang]").forEach((block) => {
    block.hidden = block.dataset.articleLang !== state.lang;
  });
  updatePageMetadata();
  renderAll();
  updateLanguageUrls();
}

function renderAreas() {
  const target = document.querySelector('[data-render="areas"]');
  if (!target) return;
  const base = document.body.dataset.base || "";
  target.innerHTML = areas.map(([abbr, key, text], index) => `
    <a class="area-card" href="${base}pages/${areaSlugs[index]}">
      <div class="icon-box" aria-hidden="true">${areaIcons[abbr] || abbr}</div>
      <h3>${t(key)}</h3>
      <p>${text[state.lang] || text.fr}</p>
      <span class="card-link" aria-hidden="true">&rarr;</span>
    </a>
  `).join("");
}

function renderAreaDetail() {
  const target = document.querySelector('[data-render="area-detail"]');
  if (!target) return;
  const index = Number(document.body.dataset.area);
  const area = areas[index];
  const details = areaDetails[index];
  if (!area || !details) return;
  const [, key, description] = area;
  const heroLead = document.querySelector(".page-hero > p:not(.eyebrow)");
  if (heroLead) heroLead.textContent = description[state.lang] || description.fr;
  const labels = state.lang === "en"
    ? ["Protect", "Accompany", "Transform"]
    : state.lang === "ht"
      ? ["Pwoteje", "Akonpaye", "Transfòme"]
      : ["Protéger", "Accompagner", "Transformer"];
  const items = details[state.lang] || details.fr;
  target.innerHTML = `
    <div class="detail-shell">
      <aside class="detail-aside area-aside">
        <div class="area-aside-head">
          <span class="area-aside-icon" aria-hidden="true">${areaIcons[area[0]] || ""}</span>
          <span class="detail-number">${t("areaCounter").replace("{n}", index + 1).replace("{total}", areas.length)}</span>
        </div>
        <nav aria-label="${t("navAreas")}">
          <ul class="area-switcher">
            ${areas.map(([, areaKey], areaIndex) => `<li><a href="${areaSlugs[areaIndex]}"${areaIndex === index ? ' aria-current="page"' : ""}>${t(areaKey)}</a></li>`).join("")}
          </ul>
        </nav>
      </aside>
      <div class="detail-content">
        <p class="eyebrow">SKL</p>
        <h2>${state.lang === "en" ? "An approach grounded in rights and local realities." : state.lang === "ht" ? "Yon apwòch ki chita sou dwa ak reyalite lokal yo." : "Une approche fondée sur les droits et les réalités locales."}</h2>
        <div class="action-list">
          ${items.map((item, itemIndex) => `<article><span>0${itemIndex + 1}</span><h3>${labels[itemIndex]}</h3><p>${item}</p></article>`).join("")}
        </div>
      </div>
    </div>`;
}

function newsCard(item, index = 0) {
  const cover = item.cover || defaultNewsCover(item, index);
  const link = remoteContent && item.slug ? assetUrl(`actualites/${item.slug}?lang=${state.lang}`) : "";
  const title = escapeHtml(localize(item.title));
  return `
    <article class="news-card has-cover">
      <div class="news-thumb"><img src="${escapeHtml(assetUrl(cover))}" alt="" loading="lazy" decoding="async" width="960" height="640"><span class="tag">${escapeHtml(localize(item.date))}</span></div>
      <div class="news-body">
        <p class="news-meta">${t(`filter${item.category === "field" ? "Field" : item.category === "network" ? "Network" : "Advocacy"}`)}</p>
        <h3>${link ? `<a href="${escapeHtml(link)}">${title}</a>` : title}</h3>
        <p>${escapeHtml(localize(item.text))}</p>
        ${link && item.hasBody ? `<a class="text-link" href="${escapeHtml(link)}" aria-hidden="true" tabindex="-1">${t("readArticle")}</a>` : ""}
      </div>
    </article>
  `;
}

function formatEventDate(value) {
  if (!value) return "";
  const locale = state.lang === "en" ? "en-US" : "fr-FR";
  return new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short", timeZone: "America/Port-au-Prince" }).format(new Date(value));
}

function renderEvents() {
  const target = document.querySelector('[data-render="events"]');
  if (!target) return;
  const section = target.closest("[data-events-section]");
  const now = Date.now();
  const upcoming = events
    .filter((event) => new Date(event.endsAt || event.startsAt).getTime() >= now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, 6);
  if (section) section.hidden = upcoming.length === 0;
  target.innerHTML = upcoming.map((event) => `
    <article class="event-card">
      <p class="event-date"><time datetime="${escapeHtml(event.startsAt)}">${escapeHtml(formatEventDate(event.startsAt))}</time></p>
      <h3>${escapeHtml(localize(event.title))}</h3>
      ${localize(event.text) ? `<p>${escapeHtml(localize(event.text))}</p>` : ""}
      <p class="event-place">${escapeHtml(event.location || (event.onlineUrl ? t("eventOnline") : ""))}</p>
      ${event.onlineUrl ? `<a class="text-link" href="${escapeHtml(event.onlineUrl)}" target="_blank" rel="noopener noreferrer">${t("eventJoin")} ↗</a>` : ""}
    </article>`).join("");
}

function renderNews() {
  const full = document.querySelector('[data-render="news"]');
  const featured = document.querySelector('[data-render="featured-news"]');
  if (full) {
    const filtered = state.newsFilter === "all" ? news : news.filter((item) => item.category === state.newsFilter);
    full.innerHTML = filtered.map((item) => newsCard(item, news.indexOf(item))).join("");
  }
  if (featured) {
    featured.innerHTML = news.slice(0, 3).map((item, index) => newsCard(item, index)).join("");
  }
}

function renderGallery() {
  const target = document.querySelector('[data-render="gallery"]');
  if (!target) return;
  const base = document.body.dataset.base || "";
  target.innerHTML = gallery.map((item) => {
    const alt = escapeHtml(localize(item.alt));
    const local = !/^(https?:)?\/\//.test(item.image) && /\.png$/.test(item.image);
    const picture = local
      ? `<picture><source type="image/webp" srcset="${base}${item.image.replace(/\.png$/, "-640.webp")} 640w, ${base}${item.image.replace(/\.png$/, "-960.webp")} 960w, ${base}${item.image.replace(/\.png$/, ".webp")} 1448w" sizes="(max-width: 620px) 100vw, (max-width: 900px) 50vw, 33vw"><img src="${base}${item.image}" alt="${alt}" loading="lazy" decoding="async" width="1448" height="1086"></picture>`
      : `<img src="${escapeHtml(assetUrl(item.image))}" alt="${alt}" loading="lazy" decoding="async"${item.width && item.height ? ` width="${Number(item.width)}" height="${Number(item.height)}"` : ""}>`;
    const label = localize(item.label);
    return `
    <article class="gallery-card">
      <div class="gallery-thumb">
        ${picture}
        ${label ? `<span class="tag">${escapeHtml(label)}</span>` : ""}
      </div>
      <h3>${escapeHtml(localize(item.title))}</h3>
      <p>${escapeHtml(localize(item.text))}</p>
    </article>
  `; }).join("");
}

function formatFileSize(bytes) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

function renderDocuments() {
  const target = document.querySelector('[data-render="documents"]');
  if (!target) return;
  const query = state.docSearch.trim().toLowerCase();
  const filtered = documents.filter((doc) => {
    const text = `${localize(doc.title)} ${localize(doc.text)} ${localize(doc.year)}`.toLowerCase();
    const matchesType = state.docFilter === "all" || doc.type === state.docFilter;
    const matchesQuery = !query || text.includes(query);
    return matchesType && matchesQuery;
  }).sort((a, b) => {
    if (state.docSort === "title") return localize(a.title).localeCompare(localize(b.title), state.lang);
    const aDate = documentMetadata[a.file]?.date || "0000-00-00";
    const bDate = documentMetadata[b.file]?.date || "0000-00-00";
    return state.docSort === "date-asc" ? aDate.localeCompare(bDate) : bDate.localeCompare(aDate);
  });
  const typeKeys = {
    institutional: "filterInstitutional",
    analysis: "filterAnalysis",
    advocacy: "filterAdvocacy",
    report: "filterReports",
    press: "filterPress",
    correspondence: "filterCorrespondence"
  };
  target.innerHTML = filtered.length ? filtered.map((doc) => {
    const meta = documentMetadata[doc.file] || {};
    const date = typeof doc.year === "object" ? localize(doc.year) : doc.year;
    return `
    <article class="doc-card">
      <div>
        <span class="doc-type"><time${meta.date ? ` datetime="${escapeHtml(meta.date)}"` : ""}>${escapeHtml(date)}</time> · ${t(typeKeys[doc.type])}</span>
        <h3>${escapeHtml(localize(doc.title))}</h3>
        <p class="doc-meta">${escapeHtml(localize(doc.text))}</p>
        <p class="doc-facts">PDF · ${formatFileSize(meta.size || 0)} · ${state.lang.toUpperCase()} · ${meta.pages || "–"} ${t("documentPages")}</p>
      </div>
      <div class="doc-actions"><button class="btn btn-secondary" type="button" data-document-open data-document-src="${escapeHtml(assetUrl(doc.file))}" data-document-title="${escapeHtml(localize(doc.title))}">${t("openDocument")}</button><a class="btn btn-primary" href="${escapeHtml(assetUrl(doc.file))}" download>${t("download")}</a></div>
    </article>
  `; }).join("") : `<div class="empty-state"><h3>${t("noResults")}</h3><p>${t("changeSearch")}</p></div>`;
  const status = document.querySelector("[data-doc-results]");
  if (status) status.textContent = `${filtered.length} ${filtered.length === 1 ? t("resultSingle") : t("resultPlural")}`;
}

function renderPeople() {
  const target = document.querySelector('[data-render="people"]');
  if (!target) return;
  const base = document.body.dataset.base || "";
  const photo = (person) => {
    if (!person.image) return `<div class="profile-initials" aria-hidden="true">${escapeHtml(person.initials || "")}</div>`;
    const alt = escapeHtml(`${person.name} — ${localize(person.role)}`);
    if (person.image === "assets/gardy-maisonneuve.webp") {
      return `<picture class="profile-photo"><source type="image/webp" srcset="${base}assets/gardy-maisonneuve-480.webp 480w, ${base}${person.image} 1214w" sizes="180px"><img src="${base}assets/gardy-maisonneuve.png" alt="${alt}" width="1214" height="1296" loading="lazy"></picture>`;
    }
    return `<picture class="profile-photo"><img src="${escapeHtml(assetUrl(person.image))}" alt="${alt}" loading="lazy" decoding="async"></picture>`;
  };
  target.innerHTML = people.map((person, index) => `
    <article class="profile-card">
      ${photo(person)}
      <div><p class="profile-role">${escapeHtml(localize(person.role))}</p><h2>${escapeHtml(person.name)}</h2><p>${escapeHtml(localize(person.bio))}</p>${index === 0 ? `<a class="text-link" href="directeur.html">${t("readMessage")}</a>` : ""}</div>
    </article>`).join("");
}

function renderOrganization() {
  const target = document.querySelector('[data-render="organization"]');
  if (!target) return;
  const node = ([abbr, label, occupant], level) => {
    const person = escapeHtml(occupant?.name || t("orgUnpublished"));
    const initials = escapeHtml(occupant?.initials || "SKL");
    const role = escapeHtml(localize(label));
    return `<button class="org-node org-node-${level}" type="button" aria-label="${role} — ${t("orgCurrentHolder")}: ${person}">
      <span class="org-node-top"><span class="org-code">${escapeHtml(abbr)}</span><span class="org-status" aria-hidden="true"></span></span>
      <strong class="org-role">${role}</strong>
      <span class="org-person"><span class="org-avatar" aria-hidden="true">${initials}</span><span><small>${t("orgCurrentHolder")}</small><b>${person}</b></span></span>
    </button>`;
  };
  // Niveau explicite (back office) ; à défaut, la position dans la liste intégrée.
  const tierOf = (office, index) => office[3] || (index === 0 ? "direction" : index === 1 ? "secretariat" : index === executiveOffices.length - 1 ? "regional" : "office");
  const byTier = (tier) => executiveOffices.filter((office, index) => tierOf(office, index) === tier);
  const [director] = byTier("direction");
  const [secretariat] = byTier("secretariat");
  const offices = byTier("office");
  const regional = byTier("regional");
  target.innerHTML = [
    director ? `<div class="org-tier org-tier-director">${node(director, "director")}</div>` : "",
    director && secretariat ? `<span class="org-connector org-connector-vertical" aria-hidden="true"></span>` : "",
    secretariat ? `<div class="org-tier org-tier-secretariat">${node(secretariat, "secretariat")}</div>` : "",
    offices.length ? `<span class="org-connector org-connector-branches" aria-hidden="true"></span><div class="org-tier org-tier-offices">${offices.map((office) => node(office, "office")).join("")}</div>` : "",
    regional.length ? `<span class="org-connector org-connector-regional" aria-hidden="true"></span><div class="org-tier org-tier-regional">${regional.map((office) => node(office, "regional")).join("")}</div>` : "",
  ].join("");
}

function bindOrganizationDialog() {
  const dialog = document.querySelector("[data-org-dialog]");
  const openButton = document.querySelector("[data-org-open]");
  const closeButton = dialog?.querySelector("[data-org-close]");
  if (!dialog || !openButton || !closeButton) return;

  openButton.addEventListener("click", () => {
    dialog.showModal();
    document.body.classList.add("dialog-open");
    closeButton.focus();
  });
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    document.body.classList.remove("dialog-open");
    openButton.focus();
  });
}

function bindPaymentDialogs() {
  document.querySelectorAll("[data-payment-open]").forEach((openButton) => {
    const dialog = document.getElementById(openButton.dataset.paymentOpen);
    const closeButton = dialog?.querySelector("[data-payment-close]");
    if (!dialog || !closeButton) return;
    openButton.addEventListener("click", () => {
      dialog.showModal();
      document.body.classList.add("dialog-open");
      closeButton.focus();
    });
    closeButton.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
      document.body.classList.remove("dialog-open");
      openButton.focus();
    });
  });
}

function renderMethodology() {
  const target = document.querySelector('[data-render="methodology"]');
  if (!target) return;
  target.innerHTML = methodology.map((step, index) => `
    <article class="method-card"><span>0${index + 1}</span><h3>${localize(step.title)}</h3><p>${localize(step.text)}</p></article>`).join("");
}

function renderTerritories() {
  document.querySelectorAll('[data-render="territories"]').forEach((target) => {
    target.innerHTML = territories.map((territory) => `<li><strong>${localize(territory.region)}</strong><span>${territory.places}</span></li>`).join("");
  });
}

function renderPartners() {
  document.querySelectorAll('[data-render="partners"]').forEach((target) => {
    target.innerHTML = partners.map((partner) => `<span>${localize(partner)}</span>`).join("");
  });
}

function renderAchievements() {
  const target = document.querySelector('[data-render="achievements"]');
  if (!target) return;
  target.innerHTML = achievements.map((item, index) => `<li><span>${String(index + 1).padStart(2, "0")}</span><p>${localize(item)}</p></li>`).join("");
}

function renderInstitutionProfile() {
  document.querySelectorAll('[data-render="institution-profile"]').forEach((target) => {
    target.innerHTML = `
      <article><span>${t("foundingLabel")}</span><strong>${organization.founded}</strong></article>
      <article><span>${t("contactAddress")}</span><strong>${localize(organization.address)}</strong></article>
      <article><span>${t("contactEmail")}</span><a href="mailto:${organization.email}">${organization.email}</a></article>
      <article><span>${t("contactHours")}</span><strong>${localize(organization.hours)}</strong></article>`;
  });
}

function renderAll() {
  renderMaintenance();
  renderConsentTexts();
  renderAreas();
  renderAreaDetail();
  renderEvents();
  renderNews();
  renderGallery();
  renderDocuments();
  renderPeople();
  renderOrganization();
  renderMethodology();
  renderTerritories();
  renderPartners();
  renderAchievements();
  renderInstitutionProfile();
}

function bindNavigation() {
  const toggle = document.querySelector(".nav-toggle");
  const menu = document.querySelector("#primary-menu");
  if (!toggle || !menu) return;
  toggle.addEventListener("click", () => {
    const open = menu.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  const closeSubmenus = (exception = null) => {
    menu.querySelectorAll(".has-menu.is-open").forEach((item) => {
      if (item === exception) return;
      item.classList.remove("is-open");
      item.querySelector(".submenu-toggle")?.setAttribute("aria-expanded", "false");
    });
  };

  menu.querySelectorAll(".submenu-toggle").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const item = button.closest(".has-menu");
      const willOpen = !item.classList.contains("is-open");
      closeSubmenus(item);
      item.classList.toggle("is-open", willOpen);
      button.setAttribute("aria-expanded", String(willOpen));
    });
  });

  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    menu.querySelectorAll(".has-menu").forEach((item) => {
      let closeTimer;
      const button = item.querySelector(".submenu-toggle");
      item.addEventListener("mouseenter", () => {
        window.clearTimeout(closeTimer);
        closeSubmenus(item);
        item.classList.add("is-open");
        button?.setAttribute("aria-expanded", "true");
      });
      item.addEventListener("mouseleave", () => {
        closeTimer = window.setTimeout(() => {
          item.classList.remove("is-open");
          button?.setAttribute("aria-expanded", "false");
        }, 180);
      });
    });
  }

  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menu.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });

  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target) && !toggle.contains(event.target)) {
      menu.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      closeSubmenus();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    menu.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    closeSubmenus();
  });
}

function enhanceInterface() {
  const header = document.querySelector(".site-header");
  const updateHeader = () => header?.classList.toggle("is-scrolled", window.scrollY > 56);
  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });

  const revealTargets = document.querySelectorAll(".value-card, .area-card, .news-card, .gallery-card, .doc-card, .team-card, .mission-grid article");
  revealTargets.forEach((node) => node.setAttribute("data-reveal", ""));
  if (!("IntersectionObserver" in window)) {
    revealTargets.forEach((node) => node.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: "0px 0px -30px" });
  revealTargets.forEach((node) => observer.observe(node));
}

function bindFilters() {
  document.querySelectorAll("[data-news-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      state.newsFilter = button.dataset.newsFilter;
      document.querySelectorAll("[data-news-filter]").forEach((item) => item.classList.toggle("is-active", item === button));
      renderNews();
    });
  });
  document.querySelectorAll("[data-doc-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      state.docFilter = button.dataset.docFilter;
      document.querySelectorAll("[data-doc-filter]").forEach((item) => item.classList.toggle("is-active", item === button));
      renderDocuments();
    });
  });
  const search = document.querySelector("#doc-search");
  if (search) {
    search.addEventListener("input", (event) => {
      state.docSearch = event.target.value;
      renderDocuments();
    });
  }
  const sort = document.querySelector("#doc-sort");
  if (sort) {
    sort.addEventListener("change", (event) => {
      state.docSort = event.target.value;
      renderDocuments();
    });
  }
}

function loadPdfEngine() {
  const base = document.body.dataset.base || "";
  const workerUrl = new URL(`${base}assets/vendor/pdfjs/pdf.worker.min.mjs?v=${encodeURIComponent(assetVersion)}`, document.baseURI).href;
  pdfjsEngine.GlobalWorkerOptions.workerSrc = workerUrl;
  return Promise.resolve(pdfjsEngine);
}

function loadPageFlipEngine() {
  return Promise.resolve({ PageFlip });
}

function resetBookReader(dialog) {
  const pages = dialog.querySelector("[data-reader-pages]");
  if (documentReaderState.pageFlip) {
    try {
      documentReaderState.pageFlip.clear();
      documentReaderState.pageFlip.getUI().destroy();
    } catch (error) {
      console.warn("Book reader cleanup", error);
    }
  }
  documentReaderState.pageFlip = null;
  documentReaderState.mode = "scroll";
  dialog.classList.remove("is-book-mode");
  pages.classList.remove("document-reader-book", "stf__parent");
  pages.removeAttribute("style");
}

function updateDocumentReaderControls() {
  const dialog = document.querySelector("[data-document-reader]");
  if (!dialog) return;
  dialog.dataset.readerPage = String(documentReaderState.page);
  dialog.dataset.readerZoom = String(Math.round(documentReaderState.zoom * 100));
}

function setDocumentReaderZoom(dialog, nextZoom, pointer = null) {
  const stage = dialog.querySelector("[data-reader-stage]");
  const pages = dialog.querySelector("[data-reader-pages]");
  const previousZoom = documentReaderState.zoom;
  const zoom = Math.max(0.75, Math.min(2.5, Math.round(nextZoom * 10) / 10));
  if (zoom === previousZoom) return;
  const stageRect = stage.getBoundingClientRect();
  const anchorX = pointer ? pointer.clientX - stageRect.left : stage.clientWidth / 2;
  const anchorY = pointer ? pointer.clientY - stageRect.top : stage.clientHeight / 2;
  const contentX = stage.scrollLeft + anchorX;
  const contentY = stage.scrollTop + anchorY;
  documentReaderState.zoom = zoom;
  pages.style.zoom = String(zoom);
  updateDocumentReaderControls();
  window.requestAnimationFrame(() => {
    const ratio = zoom / previousZoom;
    stage.scrollLeft = contentX * ratio - anchorX;
    stage.scrollTop = contentY * ratio - anchorY;
  });
}

function goToDocumentPage(pageNumber, behavior = "smooth") {
  if (!documentReaderState.pdf) return;
  const previousPage = documentReaderState.page;
  documentReaderState.page = Math.max(1, Math.min(pageNumber, documentReaderState.pdf.numPages));
  updateDocumentReaderControls();
  if (documentReaderState.mode === "book" && documentReaderState.pageFlip) {
    if (behavior === "auto") documentReaderState.pageFlip.turnToPage(documentReaderState.page - 1);
    else if (documentReaderState.page > previousPage) documentReaderState.pageFlip.flipNext("bottom");
    else documentReaderState.pageFlip.flipPrev("bottom");
    return;
  }
  const dialog = document.querySelector("[data-document-reader]");
  const stage = dialog?.querySelector("[data-reader-stage]");
  const target = dialog?.querySelector(`[data-reader-page="${documentReaderState.page}"]`);
  if (!stage || !target) return;
  if (documentReaderState.page === 1) {
    stage.scrollTo({ top: 0, left: 0, behavior });
    return;
  }
  const targetTop = target.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop;
  stage.scrollTo({ top: targetTop, left: stage.scrollLeft, behavior });
}

function shouldUseBookReader(pdf = documentReaderState.pdf) {
  return Boolean(pdf && pdf.numPages > 4 && window.matchMedia("(min-width: 900px)").matches);
}

function getDocumentReaderLayoutSignature(dialog, pdf = documentReaderState.pdf) {
  const stage = dialog.querySelector("[data-reader-stage]");
  if (!pdf || !stage) return "";
  const mode = shouldUseBookReader(pdf) ? "book" : "scroll";
  return `${mode}:${Math.round(stage.clientWidth)}x${Math.round(stage.clientHeight)}`;
}

async function initializeBookReader(dialog, pageToRestore) {
  const stage = dialog.querySelector("[data-reader-stage]");
  const pages = dialog.querySelector("[data-reader-pages]");
  const firstCanvas = pages.querySelector("canvas");
  if (!firstCanvas) return;
  const { PageFlip } = await loadPageFlipEngine();
  const pageWidth = Math.max(260, parseFloat(firstCanvas.style.width) || firstCanvas.width);
  const pageHeight = Math.max(340, parseFloat(firstCanvas.style.height) || firstCanvas.height);
  const ratio = pageWidth / pageHeight;
  const maxHeight = Math.max(420, stage.clientHeight - 8);
  const maxWidth = Math.max(300, Math.floor((stage.clientWidth - 8) / 2));
  documentReaderState.mode = "book";
  dialog.classList.add("is-book-mode");
  pages.classList.add("document-reader-book");
  const pageFlip = new PageFlip(pages, {
    width: Math.round(pageWidth),
    height: Math.round(pageHeight),
    size: "stretch",
    minWidth: 240,
    maxWidth,
    minHeight: Math.round(240 / ratio),
    maxHeight,
    autoSize: true,
    showCover: false,
    usePortrait: false,
    drawShadow: true,
    maxShadowOpacity: 0.55,
    flippingTime: 420,
    mobileScrollSupport: false,
    swipeDistance: 24,
    showPageCorners: false,
    disableFlipByClick: false
  });
  documentReaderState.pageFlip = pageFlip;
  pageFlip.on("flip", (event) => {
    documentReaderState.page = Number(event.data) + 1;
    updateDocumentReaderControls();
  });
  pageFlip.loadFromHTML(pages.querySelectorAll(".document-reader-page"));
  pageFlip.turnToPage(Math.max(0, pageToRestore - 1));
  documentReaderState.page = pageFlip.getCurrentPageIndex() + 1;
  pages.style.zoom = String(documentReaderState.zoom);
  updateDocumentReaderControls();
}

async function renderDocumentPages(dialog) {
  const pdf = documentReaderState.pdf;
  if (!pdf) return;
  const stage = dialog.querySelector("[data-reader-stage]");
  const pages = dialog.querySelector("[data-reader-pages]");
  const loading = dialog.querySelector("[data-reader-loading]");
  const token = ++documentReaderState.renderToken;
  const pageToRestore = documentReaderState.page;
  resetBookReader(dialog);
  dialog.classList.add("is-rendering");
  stage.scrollTop = 0;
  stage.scrollLeft = 0;
  pages.replaceChildren();
  loading.hidden = false;

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    if (token !== documentReaderState.renderToken) return;
    loading.textContent = `${t("documentReaderLoading")} ${pageNumber} / ${pdf.numPages}`;
    const page = await pdf.getPage(pageNumber);
    const naturalViewport = page.getViewport({ scale: 1 });
    const useBookReader = shouldUseBookReader(pdf);
    const targetWidth = useBookReader ? stage.clientWidth / 2 : stage.clientWidth;
    const availableWidth = Math.max(260, targetWidth - 8);
    const fitScale = Math.min(useBookReader ? 1.75 : 3, availableWidth / naturalViewport.width);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale: fitScale * documentReaderState.zoom * pixelRatio });
    const canvas = document.createElement("canvas");
    const pageShell = document.createElement("section");
    const pageLabel = document.createElement("span");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${Math.floor(viewport.width / pixelRatio)}px`;
    canvas.style.height = `${Math.floor(viewport.height / pixelRatio)}px`;
    canvas.setAttribute("aria-label", `${t("documentPage")} ${pageNumber}`);
    pageShell.className = "document-reader-page";
    pageShell.dataset.readerPage = String(pageNumber);
    pageLabel.className = "document-reader-page-label";
    pageLabel.textContent = `${t("documentPage")} ${pageNumber}`;
    pageShell.append(canvas, pageLabel);
    pages.append(pageShell);
    await page.render({ canvasContext: canvas.getContext("2d", { alpha: false }), viewport }).promise;
  }

  if (token !== documentReaderState.renderToken) return;
  loading.hidden = true;
  if (shouldUseBookReader(pdf)) await initializeBookReader(dialog, pageToRestore);
  else {
    pages.style.zoom = String(documentReaderState.zoom);
    dialog.classList.remove("is-rendering");
    goToDocumentPage(pageToRestore, "auto");
  }
  dialog.classList.remove("is-rendering");
  documentReaderState.layoutSignature = getDocumentReaderLayoutSignature(dialog, pdf);
}

function bindDocumentReader() {
  const dialog = document.querySelector("[data-document-reader]");
  const list = document.querySelector('[data-render="documents"]');
  if (!dialog || !list) return;
  const stage = dialog.querySelector("[data-reader-stage]");
  const pages = dialog.querySelector("[data-reader-pages]");
  const loading = dialog.querySelector("[data-reader-loading]");
  const error = dialog.querySelector("[data-reader-error]");
  const title = dialog.querySelector("[data-reader-title]");

  const scheduleResponsiveRender = () => {
    window.clearTimeout(documentReaderState.resizeTimer);
    documentReaderState.resizeTimer = window.setTimeout(async () => {
      if (!dialog.open || !documentReaderState.pdf) return;
      const nextSignature = getDocumentReaderLayoutSignature(dialog);
      if (!nextSignature || nextSignature === documentReaderState.layoutSignature) return;
      if (dialog.classList.contains("is-rendering")) {
        scheduleResponsiveRender();
        return;
      }
      try {
        await renderDocumentPages(dialog);
      } catch (renderError) {
        console.error("PDF responsive render error", renderError);
        dialog.classList.remove("is-rendering");
        loading.hidden = true;
        error.hidden = false;
      }
    }, 180);
  };

  // PageFlip temporarily resizes its stage during a turn. Re-render only for
  // actual viewport changes so an animation cannot tear down its own pages.
  window.addEventListener("resize", scheduleResponsiveRender, { passive: true });
  window.addEventListener("orientationchange", scheduleResponsiveRender, { passive: true });

  list.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-document-open]");
    if (!button) return;
    const source = new URL(button.dataset.documentSrc, document.baseURI).href;
    documentReaderState.returnFocus = button;
    documentReaderState.page = 1;
    documentReaderState.zoom = 1;
    documentReaderState.mode = "scroll";
    documentReaderState.layoutSignature = "";
    title.textContent = button.dataset.documentTitle;
    error.hidden = true;
    loading.hidden = false;
    loading.textContent = t("documentReaderLoading");
    pages.replaceChildren();
    dialog.showModal();
    document.body.classList.add("dialog-open");
    dialog.querySelector("[data-reader-close]").focus();
    updateDocumentReaderControls();

    try {
      const pdfjs = await loadPdfEngine();
      if (!dialog.open) return;
      const pdfResponse = await fetch(source);
      if (!pdfResponse.ok) throw new Error(`PDF request failed: ${pdfResponse.status}`);
      const pdfData = new Uint8Array(await pdfResponse.arrayBuffer());
      if (!dialog.open) return;
      documentReaderState.loadingTask = pdfjs.getDocument({ data: pdfData });
      const pdf = await documentReaderState.loadingTask.promise;
      if (!dialog.open) {
        await documentReaderState.loadingTask.destroy();
        return;
      }
      documentReaderState.pdf = pdf;
      updateDocumentReaderControls();
      await renderDocumentPages(dialog);
    } catch (renderError) {
      if (!dialog.open) return;
      console.error("PDF reader error", renderError);
      dialog.classList.remove("is-rendering");
      loading.hidden = true;
      error.hidden = false;
    }
  });

  dialog.querySelector("[data-reader-close]").addEventListener("click", () => dialog.close());
  stage.addEventListener("wheel", (event) => {
    const shouldZoom = documentReaderState.mode === "book" || event.ctrlKey;
    if (!shouldZoom || !documentReaderState.pdf) return;
    event.preventDefault();
    setDocumentReaderZoom(dialog, documentReaderState.zoom + (event.deltaY < 0 ? 0.1 : -0.1), event);
  }, { passive: false });
  stage.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "PageUp") {
      event.preventDefault();
      if (documentReaderState.mode === "book") documentReaderState.pageFlip?.flipPrev("bottom");
      else goToDocumentPage(documentReaderState.page - 1);
    }
    if (event.key === "ArrowRight" || event.key === "PageDown") {
      event.preventDefault();
      if (documentReaderState.mode === "book") documentReaderState.pageFlip?.flipNext("bottom");
      else goToDocumentPage(documentReaderState.page + 1);
    }
  });
  stage.addEventListener("scroll", () => {
    if (documentReaderState.mode === "book") return;
    window.cancelAnimationFrame(documentReaderState.scrollFrame);
    documentReaderState.scrollFrame = window.requestAnimationFrame(() => {
      const stageTop = stage.getBoundingClientRect().top;
      const visiblePage = [...pages.children].reduce((closest, page) => {
        const distance = Math.abs(page.getBoundingClientRect().top - stageTop - 16);
        return !closest || distance < closest.distance ? { page, distance } : closest;
      }, null)?.page;
      if (!visiblePage) return;
      documentReaderState.page = Number(visiblePage.dataset.readerPage);
      updateDocumentReaderControls();
    });
  }, { passive: true });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    documentReaderState.renderToken += 1;
    window.clearTimeout(documentReaderState.resizeTimer);
    dialog.classList.remove("is-rendering");
    resetBookReader(dialog);
    documentReaderState.loadingTask?.destroy();
    documentReaderState.pdf = null;
    documentReaderState.loadingTask = null;
    documentReaderState.layoutSignature = "";
    pages.replaceChildren();
    document.body.classList.remove("dialog-open");
    documentReaderState.returnFocus?.focus();
  });
}

function bindFinanceForm() {
  const form = document.querySelector("[data-finance-form]");
  const status = document.querySelector("[data-finance-status]");
  if (!form || !status) return;
  const requestedType = new URLSearchParams(window.location.search).get("type");
  const typeSelect = form.elements.namedItem("donationType");
  if (typeSelect instanceof HTMLSelectElement && ["recurring", "one-time"].includes(requestedType)) typeSelect.value = requestedType;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    status.hidden = false;
    status.textContent = t("financePendingMessage");
    status.focus();
  });
}

function initializeApp() {
  const initialLanguage = getInitialLanguage();
  state.lang = initialLanguage;
  renderSiteShell();
  bindNavigation();
  bindFilters();
  bindFinanceForm();
  bindOrganizationDialog();
  bindPaymentDialogs();
  bindDocumentReader();
  document.querySelectorAll(".language-select").forEach((select) => {
    select.addEventListener("change", (event) => setLanguage(event.target.value));
  });
  setLanguage(initialLanguage);
  initConsent(t);
  enhanceInterface();
  if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
    const base = document.body.dataset.base || "";
    navigator.serviceWorker.register(`${base}service-worker.js?v=${encodeURIComponent(assetVersion)}`, { updateViaCache: "none" }).catch(() => {});
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initializeApp, { once: true });
else initializeApp();
