// Conservative pruning: preserve states and unsupported selectors, discard only
// rules demonstrably unrelated to any exported page. Never prune custom CSS.
export function splitCSSSelectors(source) {
  const parts = [];
  let start = 0,
    depth = 0,
    quote = '';
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quote) {
      if (c === quote && source[i - 1] !== '\\') quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && !depth) {
      parts.push(source.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(source.slice(start));
  return parts;
}
// Attributes that only the website scripts set at runtime; selectors using them must survive pruning.
// All other attributes are written once into the HTML, so their values can be matched exactly
// (e.g. only the navigation layout a page really uses survives).
const runtimeAttributes =
  /\[(?:data-state|hidden|inert|open|src|target|role|aria-(?:pressed|expanded|current|hidden|busy|modal|valuetext|label)|data-gallery|data-gallery-playing|data-consent-blocked|data-media-enhanced|data-gallery-lightbox|data-gallery-autoplay|data-slider-autoplay|data-model-(?:loop|rotate)|data-motion-library|data-form-mode|auto-rotate|poster)(?:[~|^$*]?=(?:"[^"]*"|'[^']*'|[^\]]*))?\]/g;
// Classes the website scripts toggle at runtime.
const runtimeClasses = /\.(?:is-[\w-]+|has-[\w-]+|open|active|show|grid-visible|nav-opens-left)\b/g;
export function pruneExportCSS(css, html, {DOMParser = globalThis.DOMParser} = {}) {
  if (!DOMParser) return css;
  const doc = new DOMParser().parseFromString('<!doctype html><html><body>' + html + '</body></html>', 'text/html');
  const used = selector => {
    // raster-style-N rules exist only because an element carried that inline style; readableClassNames() fixes their selectors.
    if (
      selector.includes('raster-element-') ||
      selector.includes('raster-section-') ||
      selector.includes('raster-style-') ||
      selector.includes('export-style-')
    )
      return true;
    // The search window fills its result list at runtime: keep its rules whenever the page offers search.
    if (selector.includes('site-search')) return Boolean(doc.querySelector('[data-site-search]'));
    const probe = selector
      .replace(/:not\([^)]*\)/g, '')
      .replace(/::[\w-]+(?:\([^)]*\))?/g, '')
      // Pseudo-elements in the old single-colon spelling never match querySelector either.
      .replace(/:(?:before|after|first-line|first-letter)\b/g, '')
      .replace(
        /:(?:hover|active|focus-visible|focus-within|focus|visited|link|checked|disabled|enabled|valid|invalid|indeterminate|fullscreen|first-child|last-child|nth-child\([^)]*\)|nth-of-type\([^)]*\))/g,
        ''
      )
      .replace(runtimeClasses, '')
      .replace(runtimeAttributes, '')
      .trim();
    if (!probe) return true;
    try {
      return Boolean(doc.querySelector(probe));
    } catch {
      return true;
    }
  };
  const parse = source => {
    let out = '',
      position = 0;
    while (position < source.length) {
      while (/\s/.test(source[position] || '') && position < source.length) position++;
      if (source.startsWith('/*', position)) {
        const end = source.indexOf('*/', position + 2);
        position = end < 0 ? source.length : end + 2;
        continue;
      }
      let open = -1,
        semicolon = -1,
        quote = '',
        parens = 0;
      for (let i = position; i < source.length; i++) {
        const c = source[i];
        if (quote) {
          if (c === quote && source[i - 1] !== '\\') quote = '';
        } else if (c === '"' || c === "'") quote = c;
        else if (c === '(') parens++;
        else if (c === ')') parens--;
        else if (!parens && c === '{') {
          open = i;
          break;
        } else if (!parens && c === ';') {
          semicolon = i;
          break;
        }
      }
      if (semicolon >= 0) {
        out += source.slice(position, semicolon + 1);
        position = semicolon + 1;
        continue;
      }
      if (open < 0) break;
      let level = 1,
        end = open + 1;
      quote = '';
      for (; end < source.length && level; end++) {
        const c = source[end];
        if (quote) {
          if (c === quote && source[end - 1] !== '\\') quote = '';
        } else if (c === '"' || c === "'") quote = c;
        else if (c === '{') level++;
        else if (c === '}') level--;
      }
      if (level) return source;
      const heading = source.slice(position, open).trim(),
        body = source.slice(open + 1, end - 1);
      if (/^@(media|supports|container|layer)\b/.test(heading)) {
        const nested = parse(body);
        if (nested.trim()) out += heading + '{' + nested + '}';
      } else if (heading.startsWith('@')) out += heading + '{' + body + '}';
      else {
        const kept = splitCSSSelectors(heading).filter(used);
        if (kept.length) out += kept.join(',') + '{' + body + '}';
      }
      position = end;
    }
    return out;
  };
  return parse(css);
}
// Removes custom property declarations that nothing reads: not via var() in the CSS and not by name
// in the HTML or JavaScript. Repeats until stable, because removed values can free further variables.
export function pruneUnusedCustomProperties(css, otherText = '') {
  const blocks = source => {
    const out = [];
    let position = 0;
    while (position < source.length) {
      const open = source.indexOf('{', position);
      if (open < 0) {
        out.push({text: source.slice(position)});
        break;
      }
      let depth = 1,
        end = open + 1,
        quote = '';
      for (; end < source.length && depth; end++) {
        const c = source[end];
        if (quote) {
          if (c === quote && source[end - 1] !== '\\') quote = '';
        } else if (c === '"' || c === "'") quote = c;
        else if (c === '{') depth++;
        else if (c === '}') depth--;
      }
      out.push({prelude: source.slice(position, open), body: source.slice(open + 1, end - 1)});
      position = end;
    }
    return out;
  };
  const declarations = body => {
    const parts = [];
    let start = 0,
      quote = '',
      depth = 0;
    for (let i = 0; i < body.length; i++) {
      const c = body[i];
      if (quote) {
        if (c === quote && body[i - 1] !== '\\') quote = '';
      } else if (c === '"' || c === "'") quote = c;
      else if (c === '(') depth++;
      else if (c === ')') depth--;
      else if (c === ';' && !depth) {
        parts.push(body.slice(start, i + 1));
        start = i + 1;
      }
    }
    if (body.slice(start).trim()) parts.push(body.slice(start));
    return parts;
  };
  const prune = (source, unused) =>
    blocks(source)
      .map(block => {
        if (block.text !== undefined) return block.text;
        if (/^\s*(?:\/\*[\s\S]*?\*\/\s*)*@(?:media|supports|container|layer)\b/.test(block.prelude)) {
          const inner = prune(block.body, unused);
          return inner.replace(/\/\*[\s\S]*?\*\//g, '').trim()
            ? `${block.prelude}{${inner}}`
            : block.prelude.match(/^\s*(?:\/\*[\s\S]*?\*\/\s*)*/)[0];
        }
        if (/^\s*(?:\/\*[\s\S]*?\*\/\s*)*@/.test(block.prelude)) return `${block.prelude}{${block.body}}`;
        const kept = declarations(block.body).filter(part => {
          const name = part.trim().match(/^(--[\w-]+)\s*:/)?.[1];
          return !name || !unused.has(name);
        });
        // Keep leading comments of a removed rule (section headings).
        return kept.join('').trim()
          ? `${block.prelude}{${kept.join('')}}`
          : block.prelude.match(/^\s*(?:\/\*[\s\S]*?\*\/\s*)*/)[0];
      })
      .join('');
  for (let round = 0; round < 5; round++) {
    const declared = new Set([...css.matchAll(/(?:^|[{;\s])(--[\w-]+)\s*:/g)].map(m => m[1])),
      read = new Set([...css.matchAll(/var\(\s*(--[\w-]+)/g)].map(m => m[1]));
    const unused = new Set([...declared].filter(name => !read.has(name) && !otherText.includes(name)));
    if (!unused.size) break;
    css = prune(css, unused);
  }
  return css;
}
export function putExportAssetsInFolders(files) {
  if (files['styles.css']) {
    files['css/site.css'] = files['styles.css'].replace(
      /url\(\s*(["']?)(assets\/|Medien\/|Downloads\/)/g,
      'url($1../$2'
    );
    delete files['styles.css'];
  }
  for (const [from, to] of [['script.js', 'js/site.js'], ['script-en.js', 'js/site-en.js']])
    if (files[from]) {
      files[to] = files[from];
      delete files[from];
    }
  for (const name of Object.keys(files))
    if (name.endsWith('.html'))
      files[name] = files[name]
        .replaceAll('href="styles.css"', 'href="css/site.css"')
        .replaceAll('src="script.js"', 'src="js/site.js"')
        .replaceAll('src="script-en.js"', 'src="js/site-en.js"');
  return files;
}
