// Dispatcher /api/auth/* → /api/_auth/:action (vercel.json réécrit /api/auth/:action vers /api/auth?action=:action).
// Une seule fonction serverless pour toute l'authentification (limite de fonctions de la formule Hobby).
import loginHandler from './_auth/login.js';
import refreshHandler from './_auth/refresh.js';
import logoutHandler from './_auth/logout.js';
import meHandler from './_auth/me.js';
import pinHandler from './_auth/pin.js';
import passwordHandler from './_auth/password.js';
import { json } from './_lib/http.js';

const ROUTES = {
  login: loginHandler,
  refresh: refreshHandler,
  logout: logoutHandler,
  me: meHandler,
  pin: pinHandler,
  password: passwordHandler,
};

export default async function handler(req, res) {
  const route = ROUTES[String(req.query?.action || '')];
  if (!route) return json(res, 404, { error: 'Route inconnue.' });
  return route(req, res);
}
