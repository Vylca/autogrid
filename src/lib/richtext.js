// Formatted text: the student's production and the appreciation.
// Stored as a small HTML subset: p, br, strong, em, u, s, ul, ol, li,
// mark data-hl="<kind>" for the coloured highlights and
// span data-miss="<kind>" for a missing word, in the colour of its kind.

// Highlight kinds, in the order of their shortcuts (Alt+1 to Alt+5).
// Pronunciation only for oral productions.
export const HIGHLIGHTS = [
  { key: 'spelling', color: '#fde68a', border: '#d9a400' },
  { key: 'grammar', color: '#bbf7d0', border: '#1f9d55' },
  { key: 'coherence', color: '#fecaca', border: '#d64541' },
  { key: 'pronunciation', color: '#e9d5ff', border: '#8b46d6', oral: true },
  // Correct but awkward or not idiomatic.
  { key: 'awkward', color: '#bae6fd', border: '#0284c7' },
];

// Highlights offered by a grid: none without the content option.
export function highlightsFor(grid) {
  if (!grid?.studentContent) return [];
  return HIGHLIGHTS.filter((h) => !h.oral || grid.contentMode === 'oral');
}

function escapeText(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function isRich(s) {
  return /^\s*<(p|ul|ol)[\s>]/i.test(String(s || ''));
}

// Plain text (comments written before 0.13) -> paragraphs.
export function toHtml(s) {
  if (!s) return '';
  if (isRich(s)) return String(s);
  return String(s)
    .split(/\r?\n/)
    .map((line) => `<p>${escapeText(line)}</p>`)
    .join('');
}

const ALLOWED = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'mark']);
const KINDS = new Set(HIGHLIGHTS.map((h) => h.key));

// A missing word: an empty span drawn as a caret by highlights.css.
export function missingHtml(kind) {
  return `<span class="miss" data-miss="${kind}">&nbsp;&nbsp;</span>`;
}
const MISS_RE = /<span\b[^>]*\bdata-miss\s*=\s*"([a-z]+)"[^>]*>[^<]*<\/span>/gi;

// Keeps only the allowed tags, without attributes, except the kind of a highlight
// or of a missing word.
export function sanitizeRich(html) {
  // Missing words become a token that the tag filter leaves alone, then come back.
  const src = toHtml(html).replace(MISS_RE, (_, kind) => (KINDS.has(kind) ? `\u0001${kind}\u0001` : ''));
  let out = '';
  let last = 0;
  const re = /<\/?([a-zA-Z0-9]+)([^>]*)>/g;
  let m;
  while ((m = re.exec(src))) {
    out += src.slice(last, m.index).replace(/</g, '&lt;').replace(/>/g, '&gt;');
    last = re.lastIndex;
    const tag = m[1].toLowerCase();
    if (!ALLOWED.has(tag)) continue;
    const closing = m[0].startsWith('</');
    if (closing) {
      if (tag !== 'br') out += `</${tag}>`;
      continue;
    }
    if (tag === 'mark') {
      const kind = /data-hl\s*=\s*"([a-z]+)"/i.exec(m[2])?.[1];
      out += KINDS.has(kind) ? `<mark data-hl="${kind}">` : '<mark>';
    } else {
      out += tag === 'br' ? '<br>' : `<${tag}>`;
    }
  }
  out += src.slice(last).replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return out.replace(/\u0001([a-z]+)\u0001/g, (_, kind) => missingHtml(kind));
}

// Kinds of the missing words of a text.
export function usedMissing(html) {
  const used = new Set();
  for (const m of String(html || '').matchAll(MISS_RE)) if (KINDS.has(m[1])) used.add(m[1]);
  return used;
}

// Text without tags, to know if something was written.
export function richText(html) {
  return toHtml(html)
    .replace(MISS_RE, ' \u2038 ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Highlight kinds used in a text.
export function usedHighlights(html) {
  const used = new Set();
  for (const m of String(html || '').matchAll(/data-hl="([a-z]+)"/g)) used.add(m[1]);
  return used;
}
