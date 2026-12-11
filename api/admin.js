// Dispatcher /api/admin/* → /api/_admin/:action (vercel.json réécrit /api/admin/:action vers /api/admin?action=:action).
// Chaque module vérifie lui-même la session, le PIN et sa permission.
import usersHandler from './_admin/users.js';
import contentHandler from './_admin/content.js';
import mediaHandler from './_admin/media.js';
import translateHandler from './_admin/translate.js';
import { json } from './_lib/http.js';

const ROUTES = {
  users: usersHandler,
  content: contentHandler,
  media: mediaHandler,
  translate: translateHandler,
};

export default async function handler(req, res) {
  const route = ROUTES[String(req.query?.action || '')];
  if (!route) return json(res, 404, { error: 'Module inconnu.' });
  return route(req, res);
}
