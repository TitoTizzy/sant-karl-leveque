// Mesure d'audience : Google Analytics via Google Tag Manager, seulement après accord du visiteur.
// - Sans choix enregistré : bannière « Accepter / Refuser » (les deux boutons ont le même poids).
// - Refus ou absence de choix : rien n'est chargé depuis Google.
// - Accord : Tag Manager est chargé, avec le mode consentement de Google réglé sur
//   « mesure autorisée, publicité refusée ».
// - Le choix se modifie depuis la page Confidentialité ([data-consent-manage]).
// Seuls les domaines de production mesurent : les aperçus et GitHub Pages ne faussent pas les chiffres.

export const GTM_ID = "GTM-5K9ZM87D";
const STORAGE_KEY = "skl-consent";
const CONSENT_VERSION = 1;
const PRODUCTION_HOSTS = ["santkarlleveque.com", "www.santkarlleveque.com", "sant-karl-leveque.vercel.app"];

let t = (key) => key;
let loaded = false;

export const isMeasuredHost = (hostname = window.location.hostname) => PRODUCTION_HOSTS.includes(hostname);

function readChoice() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved?.version === CONSENT_VERSION && ["granted", "denied"].includes(saved.analytics)) return saved.analytics;
  } catch { /* stockage indisponible : aucun choix */ }
  return null;
}

function saveChoice(analytics) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: CONSENT_VERSION, analytics, date: new Date().toISOString() })); } catch { /* navigation privée */ }
}

/** Supprime les cookies Google Analytics du site (après un refus). */
function clearAnalyticsCookies() {
  const host = window.location.hostname;
  const domains = ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`];
  document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter((name) => /^_ga(_|$)|^_gid$|^_gat/.test(name)).forEach((name) => {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ""}; SameSite=Lax`;
    }
  });
}

function loadTagManager() {
  if (loaded || !isMeasuredHost()) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_ID)}`;
  document.head.append(script);
}

function removeBanner() {
  document.querySelector("[data-consent-banner]")?.remove();
}

function setChoice(analytics) {
  const previous = readChoice();
  saveChoice(analytics);
  removeBanner();
  if (analytics === "granted") loadTagManager();
  else {
    clearAnalyticsCookies();
    // Tag Manager déjà chargé ne peut pas être retiré de la page : on recharge pour l'arrêter.
    if (loaded || previous === "granted") { window.location.reload(); return; }
  }
  renderConsentTexts();
}

function showBanner() {
  if (document.querySelector("[data-consent-banner]")) return;
  const banner = document.createElement("section");
  banner.className = "consent-banner";
  banner.dataset.consentBanner = "";
  banner.setAttribute("aria-labelledby", "consent-title");
  const base = document.body.dataset.base || "";
  banner.innerHTML = `
    <div class="consent-copy">
      <h2 id="consent-title" data-consent-text="consentTitle"></h2>
      <p><span data-consent-text="consentText"></span> <a href="${base}pages/confidentialite.html#mesure-audience" data-consent-text="consentMore"></a></p>
    </div>
    <div class="consent-actions">
      <button class="btn btn-secondary" type="button" data-consent-choice="denied" data-consent-text="consentRefuse"></button>
      <button class="btn btn-primary" type="button" data-consent-choice="granted" data-consent-text="consentAccept"></button>
    </div>`;
  banner.querySelectorAll("[data-consent-choice]").forEach((button) => {
    button.addEventListener("click", () => setChoice(button.dataset.consentChoice));
  });
  document.body.append(banner);
  renderConsentTexts();
}

/** Textes de la bannière et de la page Confidentialité dans la langue courante (textContent seulement). */
export function renderConsentTexts() {
  document.querySelectorAll("[data-consent-text]").forEach((node) => { node.textContent = t(node.dataset.consentText); });
  const choice = readChoice();
  document.querySelectorAll("[data-consent-manage]").forEach((button) => {
    button.hidden = !isMeasuredHost();
    button.textContent = t(choice === "granted" ? "consentWithdraw" : "consentChange");
  });
  const status = document.querySelector("[data-consent-status]");
  if (status) {
    status.textContent = !isMeasuredHost()
      ? t("consentStatusInactive")
      : t(choice === "granted" ? "consentStatusGranted" : choice === "denied" ? "consentStatusDenied" : "consentStatusNone");
  }
}

export function initConsent(translate) {
  t = translate;
  document.querySelectorAll("[data-consent-manage]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!isMeasuredHost()) return;
      const choice = readChoice();
      if (choice === "granted") setChoice("denied");
      else { removeBanner(); showBanner(); document.querySelector("[data-consent-banner] [data-consent-choice]")?.focus(); }
    });
  });
  if (!isMeasuredHost()) { renderConsentTexts(); return; }
  const choice = readChoice();
  if (choice === "granted") loadTagManager();
  else if (choice === null) showBanner();
  renderConsentTexts();
}
