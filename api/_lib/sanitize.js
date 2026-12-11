// Nettoyage du texte mis en forme saisi dans le back office (éditeur visuel).
// Liste blanche stricte : seules quelques balises de mise en forme survivent, sans aucun attribut
// sauf href (http, https, mailto) sur les liens. Tout le reste est retiré ; le texte est conservé.
const ALLOWED = new Set(['p', 'h2', 'h3', 'strong', 'em', 'ul', 'ol', 'li', 'blockquote', 'br', 'a']);
const RENAME = { b: 'strong', i: 'em', div: 'p', h1: 'h2', h4: 'h3', h5: 'h3', h6: 'h3' };
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript', 'svg', 'math', 'head', 'title']);
const VOID = new Set(['br']);

const escapeText = (text) => text.replace(/&(?!(#\d+|#x[0-9a-f]+|[a-z]+);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function decodeEntities(value) {
  return value
    .replace(/&#(\d+);?/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);?/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

function safeHref(raw) {
  const value = decodeEntities(String(raw || '')).trim().replace(/[\u0000-\u001f\u007f\s]+/g, '');
  if (/^(https?:|mailto:)/i.test(value)) return value;
  if (/^\/(?!\/)/.test(value) || /^#/.test(value)) return value;
  return null;
}

export function sanitizeHtml(input, { maxLength = 60000 } = {}) {
  const html = String(input || '').slice(0, maxLength * 2).replace(/<!--[\s\S]*?-->/g, '');
  const out = [];
  const stack = [];
  let dropDepth = 0;
  const tagPattern = /<\/?([a-z][a-z0-9]*)\b([^>]*)>/gi;
  let last = 0;
  let match;
  while ((match = tagPattern.exec(html))) {
    const text = html.slice(last, match.index);
    if (text && !dropDepth) out.push(escapeText(text));
    last = tagPattern.lastIndex;
    const closing = match[0][1] === '/';
    let name = match[1].toLowerCase();
    if (DROP_WITH_CONTENT.has(name)) {
      if (closing) dropDepth = Math.max(0, dropDepth - 1); else if (!/\/\s*$/.test(match[2])) dropDepth += 1;
      continue;
    }
    if (dropDepth) continue;
    name = RENAME[name] || name;
    if (!ALLOWED.has(name)) continue;
    if (closing) {
      const index = stack.lastIndexOf(name);
      if (index === -1) continue;
      while (stack.length > index) out.push(`</${stack.pop()}>`);
      continue;
    }
    if (VOID.has(name)) { out.push('<br>'); continue; }
    if (name === 'a') {
      const hrefMatch = match[2].match(/href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const href = safeHref(hrefMatch ? (hrefMatch[2] ?? hrefMatch[3] ?? hrefMatch[4]) : '');
      if (!href) continue; // lien refusé : le texte reste, sans lien
      const external = /^https?:/i.test(href);
      out.push(`<a href="${escapeAttr(href)}"${external ? ' rel="noopener noreferrer" target="_blank"' : ''}>`);
      stack.push('a');
      continue;
    }
    out.push(`<${name}>`);
    stack.push(name);
  }
  const tail = html.slice(last);
  if (tail && !dropDepth) out.push(escapeText(tail));
  while (stack.length) out.push(`</${stack.pop()}>`);
  return out.join('')
    .replace(/<p>(\s|&nbsp;|<br>)*<\/p>/g, '')
    .replace(/(<br>\s*){3,}/g, '<br><br>')
    .trim()
    .slice(0, maxLength);
}

/** Texte brut (résumés, titres) : aucune balise, espaces normalisés. */
export function plainText(input, max = 1000) {
  return decodeEntities(String(input ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
