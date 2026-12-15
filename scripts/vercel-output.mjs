// Construction Vercel : copie uniquement les fichiers publics du site dans public/.
// Les pages sont déjà pré-rendues dans le dépôt ; rien n'est généré ici.
// Le dossier api/ reste à la racine : Vercel en fait des fonctions serverless.
// sitemap.xml n'est pas copié : /sitemap.xml est généré par l'API (pages + actualités publiées).
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "public");

const PUBLIC_ENTRIES = [
  "index.html", "404.html", "offline.html",
  "manifest.webmanifest", "robots.txt", "service-worker.js",
  "pages", "css", "js", "assets", "admin"
];

rmSync(out, { recursive: true, force: true });
mkdirSync(out);

for (const entry of PUBLIC_ENTRIES) {
  const source = resolve(root, entry);
  if (!existsSync(source)) throw new Error(`Fichier public absent : ${entry}`);
  cpSync(source, resolve(out, entry), { recursive: true });
}

// Contrôle minimal : les publications PDF doivent être présentes.
if (!existsSync(resolve(out, "assets/docs/brochure-officielle-skl.pdf"))) {
  throw new Error("Les PDF de assets/docs/ n'ont pas été copiés.");
}

console.log(`Sortie Vercel prête : ${PUBLIC_ENTRIES.length} éléments copiés dans public/.`);
