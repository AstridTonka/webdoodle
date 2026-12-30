import {t} from './i18n.mjs';
import {splitCSSSelectors} from './export-css.mjs';
// HTML raw-text elements do not honor CSS strings. Escape every opening angle
// bracket at the serialization boundary, including CSS supplied by other modules.
export const inlineStyleText = value => String(value).replaceAll('<', '\\3c ');

function withoutComments(text) {
  let result = '',
    quote = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '\\') {
      result += char + (text[++i] || '');
      continue;
    }
    if (quote) {
      result += char;
      if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      result += char;
      continue;
    }
    if (char === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      if (end < 0) throw Error(t('Ein CSS-Kommentar ist nicht geschlossen.'));
      i = end + 1;
      continue;
    }
    result += char;
  }
  if (quote) throw Error(t('Ein CSS-String ist nicht geschlossen.'));
  return result;
}
// Parse CSS in the browser before applying it. Rules stay inside their element.
export function scopeCustomCSS(source, selector, {parse} = {}) {
  const text = withoutComments(String(source || '').trim());
  if (!text) return '';
  const decoded = text.replace(/\\([a-f\d]{1,6})\s?|\\([^\r\n])/gi, (_, hex, char) =>
    hex ? String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)) : char
  );
  if (/@import|@namespace|@font-face|@property|expression\s*\(|javascript\s*:|<\/style/i.test(decoded))
    throw Error(
      t('Hier nur CSS für dieses Element eintragen; externe Imports und globale Definitionen sind nicht erlaubt.')
    );
  const scope = selectors =>
    splitCSSSelectors(selectors)
      .map(part => {
        const trimmed = part.trim().replace(/^:scope\b/, '&');
        // Only a leading nesting selector is supported. Functional selector lists
        // such as :is(&, body) and sibling combinators can escape the element.
        if (/\\|[+~|]/.test(trimmed) || trimmed.slice(trimmed.startsWith('&') ? 1 : 0).includes('&'))
          throw Error(t('Selektoren müssen innerhalb dieses Elements bleiben. & ist nur am Anfang erlaubt.'));
        return trimmed.startsWith('&') ? selector + trimmed.slice(1) : `${selector} ${trimmed}`;
      })
      .join(',');
  const block = (css, depth = 0) => {
    if (depth > 8) throw Error(t('Zu viele verschachtelte CSS-Bereiche.'));
    let out = '',
      pos = 0;
    while (pos < css.length) {
      const open = css.indexOf('{', pos);
      if (open < 0) {
        if (css.slice(pos).trim()) throw Error(t('CSS-Regel mit { … } ergänzen.'));
        break;
      }
      const heading = css.slice(pos, open).trim();
      let quote = '',
        level = 1,
        end = open + 1;
      for (; end < css.length && level; end++) {
        const char = css[end];
        if (char === '\\') {
          end++;
          continue;
        }
        if (quote) {
          if (char === quote) quote = '';
        } else if (char === '"' || char === "'") quote = char;
        else if (char === '{') level++;
        else if (char === '}') level--;
      }
      if (level) throw Error(t('Eine schließende CSS-Klammer fehlt.'));
      const body = css.slice(open + 1, end - 1);
      if (heading.startsWith('@')) {
        if (!/^@(media|supports|container)\b/.test(heading))
          throw Error(t('Erlaubt sind normale CSS-Regeln und @media, @supports oder @container.'));
        out += `${heading}{${block(body, depth + 1)}}`;
      } else {
        if (!heading || /[{};]/.test(heading)) throw Error(t('Ungültiger CSS-Selektor.'));
        if (/[{}@]/.test(body.replace(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g, '')))
          throw Error(t('Verschachtelte Regeln nur mit @media, @supports oder @container verwenden.'));
        out += `${scope(heading)}{${body}}`;
      }
      pos = end;
    }
    return out;
  };
  const normalized = text.includes('{') ? text : `&{${text}}`,
    result = block(normalized);
  if (parse) parse(result);
  return result;
}
// Columns and containers isolate their content so their own background layers stay behind it. A blend mode
// would then only mix with the empty column. When an element blends, the containers around it give up that
// isolation, so it mixes with the section background; their own background layers stay before the content.
// The cell layer is an inline style, hence !important; it only matters for overlapping cells.
function blendThrough(css, own) {
  if (!/mix-blend-mode\s*:\s*(?!normal\b)[a-z]/i.test(String(css || ''))) return '';
  return `.site-root :is(.layout-wrapper,.layout-cell,.layout-container):has(${own}){isolation:auto!important;z-index:auto!important}.site-root :is(.layout-wrapper,.layout-cell):has(${own})>.section-background{z-index:0}`;
}
export function projectCustomCSS(project) {
  return project.pages
    .flatMap(page =>
      page.sections.flatMap(section =>
        section.elements.map(e => {
          try {
            const own = `.raster-element-${e.id}`;
            return scopeCustomCSS(e.customCSS, own) + blendThrough(e.customCSS, own);
          } catch {
            return '';
          }
        })
      )
    )
    .join('\n');
}
