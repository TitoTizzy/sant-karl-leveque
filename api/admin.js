// Dispatcher /api/admin/* → /api/_admin/:action (vercel.json réécrit /api/admin/:action vers /api/admin?action=:action).
// Chaque module vérifie lui-même la session, le PIN et sa permission.
import usersHandler from './_admin/users.js';
import { json } from './_lib/http.js';

const ROUTES = {
  users: usersHandler,
};

export default async function handler(req, res) {
  const route = ROUTES[String(req.query?.action || '')];
  if (!route) return json(res, 404, { error: 'Module inconnu.' });
  return route(req, res);
}
