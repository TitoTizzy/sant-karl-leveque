// Session du back office.
// - Le jeton d'accès Supabase (1 h) reste en mémoire dans le navigateur.
// - Le jeton de renouvellement est gardé dans un cookie HttpOnly, illisible par le JavaScript de la page,
//   limité aux routes /api/auth et à ce domaine.
const REFRESH_COOKIE = 'skl_refresh';
const REFRESH_MAX_AGE = 60 * 60 * 24 * 7; // 7 jours sans activité → nouvelle connexion

export function parseCookies(req) {
  return String(req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim().split('='))
    .reduce((cookies, [name, ...rest]) => {
      if (name) cookies[name] = decodeURIComponent(rest.join('='));
      return cookies;
    }, {});
}

function secureAttribute(req) {
  const forwardedProto = String(req?.headers?.['x-forwarded-proto'] || '');
  return process.env.VERCEL || forwardedProto === 'https' ? '; Secure' : '';
}

export function readRefreshToken(req) {
  const value = parseCookies(req)[REFRESH_COOKIE];
  return value && value.length < 4096 ? value : null;
}

export function refreshCookie(req, token) {
  return `${REFRESH_COOKIE}=${encodeURIComponent(token)}; Path=/api/auth; HttpOnly${secureAttribute(req)}; SameSite=Strict; Max-Age=${REFRESH_MAX_AGE}`;
}

export function clearRefreshCookie(req) {
  return `${REFRESH_COOKIE}=; Path=/api/auth; HttpOnly${secureAttribute(req)}; SameSite=Strict; Max-Age=0`;
}

/** Réponse commune après connexion ou renouvellement. */
export function sessionPayload(session) {
  return {
    access_token: session.access_token,
    expires_at: session.expires_at || Math.floor(Date.now() / 1000) + (session.expires_in || 3600),
  };
}
