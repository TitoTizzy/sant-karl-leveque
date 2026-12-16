// Contrôle du socle backend (Vercel + API Node.js + Supabase).
import { access, readFile, readdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const errors = [];
const read = (file) => readFile(resolve(root, file), "utf8");

const requiredFiles = [
  "vercel.json",
  ".env.example",
  "api/health.js",
  "api/_lib/http.js",
  "api/_lib/supabase.js",
  "api/_lib/admin-pin.js",
  "api/_lib/permissions.js",
  "api/_lib/rate-limit.js",
  "api/_lib/activity.js",
  "api/_lib/session.js",
  "api/auth.js",
  "api/admin.js",
  "api/_auth/login.js",
  "api/_auth/refresh.js",
  "api/_auth/logout.js",
  "api/_auth/me.js",
  "api/_auth/pin.js",
  "api/_auth/password.js",
  "api/_admin/users.js",
  "api/public.js",
  "api/_public/content.js",
  "api/_public/article.js",
  "api/_public/sitemap.js",
  "assets/fonts/newsreader-latin-600-normal.woff2",
  "assets/fonts/inter-latin-400-normal.woff2",
  "api/_admin/content.js",
  "api/_admin/media.js",
  "api/_admin/translate.js",
  "api/_lib/content-config.js",
  "api/_lib/sanitize.js",
  "admin/js/contenus.js",
  "admin/js/pilotage.js",
  "api/_admin/dashboard.js",
  "api/_admin/settings.js",
  "api/_admin/maintenance.js",
  "api/_lib/site-settings.js",
  "api/_lib/ga.js",
  "api/_admin/audience.js",
  "api/_admin/notifications.js",
  "api/_lib/push.js",
  "scripts/import-content.mjs",
  "supabase/migrations/202612120001_contenus.sql",
  "supabase/seeds/import-contenus.sql",
  "admin/js/admin.js",
  "admin/css/admin.css",
  "admin/manifest.webmanifest",
  "admin/sw.js",
  "supabase/migrations/202612110001_acces_back_office.sql",
  "admin/index.html",
  "supabase/config.toml",
  "supabase/migrations/202612100001_plateforme.sql",
  "docs/backend-supabase.md",
  "docs/PLAN-MODERNISATION.md"
];
for (const file of requiredFiles) {
  try { await access(resolve(root, file)); } catch { errors.push(`Backend: fichier absent ${file}`); }
}

// 1. Syntaxe de chaque fichier de l'API
async function listJs(dir) {
  const entries = await readdir(resolve(root, dir), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await listJs(path));
    else if (entry.name.endsWith(".js")) files.push(path);
  }
  return files;
}
const apiFiles = await listJs("api");
for (const file of apiFiles) {
  try { execFileSync(process.execPath, ["--check", resolve(root, file)], { stdio: "pipe" }); }
  catch (error) { errors.push(`API: syntaxe invalide dans ${file}\n${error.stderr}`); }
}

// 2. Schéma : chaque table verrouillée (RLS + aucun droit anon / authenticated)
const migration = await read("supabase/migrations/202612100001_plateforme.sql");
const tables = [
  "profiles", "access_changes", "activity_logs", "api_rate_limits",
  "media_assets", "media_translations", "content_items", "content_translations",
  "documents", "events", "event_translations", "team_members", "team_member_translations",
  "organization_positions", "organization_position_translations", "content_versions", "site_settings"
];
const lockBlock = migration.slice(migration.indexOf("foreach t in array"));
for (const table of tables) {
  if (!migration.includes(`create table public.${table} (`)) errors.push(`Backend: table absente ${table}`);
  if (!lockBlock.includes(`'${table}'`)) errors.push(`Backend: table ${table} absente du verrouillage RLS`);
}
for (const required of ["enable row level security", "revoke all on public.%I from public, anon, authenticated", "extensions.crypt(", "access_changes", "char_length(btrim(reason)) between 10 and 1000"]) {
  if (!migration.includes(required)) errors.push(`Backend: élément de sécurité absent du schéma (${required})`);
}
if (/\bpartners\b|trivia|\bmembers\b/i.test(migration.replace(/--.*$/gm, ""))) errors.push("Backend: le schéma contient un module exclu du plan (partenaires, trivia ou membres)");

// 3. Aucun secret serveur côté navigateur
const browserFiles = ["admin/index.html", "admin/js/admin.js", "admin/sw.js", "js/app.js", "service-worker.js"];
for (const file of browserFiles) {
  const content = await read(file);
  for (const forbidden of ["SUPABASE_SERVICE_ROLE_KEY", "service_role", "ADMIN_PIN_COOKIE_SECRET"]) {
    if (content.includes(forbidden)) errors.push(`Backend: secret serveur référencé côté navigateur (${forbidden} dans ${file})`);
  }
  if (/eyJ[A-Za-z0-9_-]{20,}/.test(content)) errors.push(`Backend: une clé semble être commitée dans ${file}`);
}
const envExample = await read(".env.example");
if (/=\s*(eyJ|sk_live|sk_test)/.test(envExample)) errors.push("Backend: .env.example contient une vraie valeur");

// 4. Back office sur /admin du domaine public : plus de garde d'hôte, page non indexable
const adminHtml = await read("admin/index.html");
if (adminHtml.includes("host-guard")) errors.push("Backend: host-guard est encore chargé par le back office");
if (!adminHtml.includes('meta name="robots" content="noindex, nofollow, noarchive"')) errors.push("Backend: page admin indexable");
const vercel = JSON.parse(await read("vercel.json"));
if (!vercel.redirects?.some((rule) => rule.source === "/admin" && rule.destination === "/admin/")) errors.push("Backend: redirection /admin → /admin/ absente de vercel.json");
const csp = vercel.headers?.find((rule) => rule.source === "/(.*)")?.headers.find((h) => h.key === "Content-Security-Policy")?.value || "";
if (!csp.includes("frame-ancestors 'none'") || !csp.includes("object-src 'none'")) errors.push("Backend: Content-Security-Policy incomplète");
if (!(await read("supabase/config.toml")).includes("enable_signup = false")) errors.push("Backend: inscriptions publiques non désactivées");

// 5. Phase 2 : chaque route réécrite existe dans son dispatcher, sans dépendance externe côté admin
for (const rule of vercel.rewrites || []) {
  const match = rule.source.match(/^\/api\/(auth|admin)\/:action\(([^)]+)\)$/);
  if (!match) continue;
  const dispatcher = await read(`api/${match[1]}.js`);
  for (const action of match[2].split("|")) {
    if (!new RegExp(`\\b${action.replace(/-/g, "\\-")}\\s*:`).test(dispatcher) && !dispatcher.includes(`'${action}':`)) {
      errors.push(`API: route /api/${match[1]}/${action} absente du dispatcher`);
    }
  }
}
if (/<script[^>]+src="https?:/i.test(adminHtml)) errors.push("Backend: le back office charge un script externe");
if (!/\(api\|admin\)/.test(await read("service-worker.js"))) errors.push("PWA: le service worker public doit ignorer /api et /admin");
const usersApi = await read("api/_admin/users.js");
for (const rule of ["assertCanManage", "assertGrantable", "reasonOf", "code: 'stale'", "HISTORY_LIMIT = 25"]) {
  if (!usersApi.includes(rule)) errors.push(`Accès: règle absente de l’écran des permissions (${rule})`);
}

// 6. Phase 3 : le HTML saisi est toujours nettoyé côté serveur ; le seed d'import est à jour
const { sanitizeHtml } = await import(resolve(root, "api/_lib/sanitize.js"));
for (const attack of ['<img src=x onerror=alert(1)>', '<a href="javascript:alert(1)">x</a>', '<script>alert(1)</script>', '<p onclick="x()">t</p>', '<svg onload=alert(1)>']) {
  const cleaned = sanitizeHtml(attack);
  if (/<script|onerror|onload|onclick|javascript:|<img|<svg/i.test(cleaned)) errors.push(`Sécurité: le nettoyage HTML laisse passer ${attack}`);
}
const freshSeed = execFileSync(process.execPath, [resolve(root, "scripts/import-content.mjs")], { encoding: "utf8" });
if (freshSeed.trim() !== (await read("supabase/seeds/import-contenus.sql")).trim()) errors.push("Contenus: supabase/seeds/import-contenus.sql est périmé (npm run import:content)");

// 7. Phase 4a : pages publiques générées par l'API
const publicApi = await read("api/_public/article.js");
if (!publicApi.includes("escapeHtml(t.title)")) errors.push("Public: le titre d’article doit être échappé");
if (!vercel.functions?.["api/public.js"]?.includeFiles?.includes("pages/actions.html")) errors.push("Public: le gabarit des articles doit être inclus dans la fonction");
if ((await read("scripts/vercel-output.mjs")).match(/"sitemap\.xml"/)) errors.push("Public: sitemap.xml statique masquerait le plan du site généré");
for (const header of vercel.headers || []) {
  if (header.source === "/api/(.*)") errors.push("Public: /api/public ne doit pas hériter de Cache-Control: no-store");
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log(`Validation backend réussie: ${apiFiles.length} fichiers d’API, ${tables.length} tables verrouillées par RLS, aucun secret côté navigateur.`);
