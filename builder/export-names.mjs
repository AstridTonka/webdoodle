// Readable class names for the website export.
//
// The renderer works with unique but unreadable names (raster-element-<uuid>,
// raster-section-<uuid>) and moves inline styles into numbered classes
// (raster-style-N). This module replaces them consistently in HTML and CSS of the finished export:
//   raster-element-<uuid>  -> el-<type>-<n>       (e.g. el-hero-1)
//   raster-section-<uuid>  -> sec-<anchor>        (e.g. sec-kontakt)
//   section-<uuid> (ID)    -> section-<n>
//   raster-style-N         -> removed; the declarations hang on the element or on
//                             a meaningful name such as sec-start-grid.
// Specificity and order of the rules are kept. Editor and preview are not affected.

const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|r-[0-9]+-[a-z0-9]+';
const elementPattern = new RegExp(`^raster-element-(${uuid})$`),
  sectionPattern = new RegExp(`^raster-section-(${uuid})$`),
  stylePattern = /^raster-style-\d+$/;
const voidTags = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
  'param'
]);
const rawTags = new Set(['script', 'style', 'textarea', 'title']);
const shortTypes = {
  'flex-container': 'flex',
  'grid-container': 'grid',
  'stack-container': 'stack',
  'content-slider': 'slider'
};
const slug = value =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

// Splits generated HTML into start tags with the class attribute position and parent relation.
export function scan(html) {
  const nodes = [],
    stack = [],
    tag = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s=>\/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*(\/?)>/g;
  let match;
  while ((match = tag.exec(html))) {
    const [whole, closing, rawName, attributes, selfClosing] = match,
      name = rawName.toLowerCase();
    if (closing) {
      const index = stack.map(entry => entry.name).lastIndexOf(name);
      if (index >= 0) stack.length = index;
      continue;
    }
    const classMatch = /(\sclass=")([^"]*)"/.exec(attributes),
      idMatch = /\sid="([^"]*)"/.exec(attributes);
    const offset = match.index + 1 + rawName.length;
    const node = {
      name,
      start: match.index,
      parent: stack.length ? stack.at(-1).node : null,
      classes: classMatch ? classMatch[2].split(/\s+/).filter(Boolean) : [],
      id: idMatch ? idMatch[1] : '',
      classStart: classMatch ? offset + classMatch.index + classMatch[1].length : -1,
      classEnd: classMatch ? offset + classMatch.index + classMatch[1].length + classMatch[2].length : -1,
      tagEnd: match.index + whole.length - (selfClosing ? 2 : 1)
    };
    nodes.push(node);
    if (rawTags.has(name)) {
      const end = html.toLowerCase().indexOf(`</${name}`, tag.lastIndex);
      tag.lastIndex = end < 0 ? html.length : end;
      continue;
    }
    if (!selfClosing && !voidTags.has(name)) stack.push({name, node});
  }
  return nodes;
}
const insideRoot = node => {
  for (let current = node.parent; current; current = current.parent) if (current.id === 'website-root') return true;
  return false;
};

// Splits a CSS rule list at top level; keeps at-rules intact for recursive handling.
function rules(css) {
  const out = [];
  let position = 0;
  while (position < css.length) {
    const open = css.indexOf('{', position);
    if (open < 0) {
      out.push({raw: css.slice(position)});
      break;
    }
    let depth = 1,
      end = open + 1,
      quote = '';
    for (; end < css.length && depth; end++) {
      const c = css[end];
      if (quote) {
        if (c === quote && css[end - 1] !== '\\') quote = '';
      } else if (c === '"' || c === "'") quote = c;
      else if (c === '{') depth++;
      else if (c === '}') depth--;
    }
    out.push({prelude: css.slice(position, open), body: css.slice(open + 1, end - 1)});
    position = end;
  }
  return out;
}

export function readableClassNames(files) {
  const pages = Object.keys(files).filter(name => name.endsWith('.html') && typeof files[name] === 'string');
  const elementNames = new Map(),
    sectionNames = new Map(),
    sectionIds = new Map(),
    used = new Set(),
    counters = new Map();
  const claim = base => {
    let name = base,
      n = 2;
    while (used.has(name)) name = `${base}-${n++}`;
    used.add(name);
    return name;
  };
  const scans = new Map(pages.map(page => [page, scan(files[page])]));

  // 1. Assign element and section names in document order.
  for (const page of pages)
    for (const node of scans.get(page)) {
      for (const token of node.classes) {
        let m = elementPattern.exec(token);
        if (m && !elementNames.has(m[1])) {
          const type = node.classes.find(c => c.startsWith('element-'))?.slice(8) || 'element',
            short = shortTypes[type] || type,
            count = (counters.get(short) || 0) + 1;
          counters.set(short, count);
          elementNames.set(m[1], claim(`el-${short}-${count}`));
        }
        m = sectionPattern.exec(token);
        if (m && !sectionNames.has(m[1])) {
          const anchor = node.id && !new RegExp(`^section-(?:${uuid})$`).test(node.id) ? slug(node.id) : '';
          const count = sectionNames.size + 1;
          sectionNames.set(m[1], claim(anchor ? `sec-${anchor}` : `sec-${count}`));
        }
      }
      const idMatch = new RegExp(`^section-(${uuid})$`).exec(node.id);
      if (idMatch && !sectionIds.has(idMatch[1])) sectionIds.set(idMatch[1], `section-${sectionIds.size + 1}`);
    }
  const ownName = node => {
    for (const token of node.classes) {
      const e = elementPattern.exec(token);
      if (e) return elementNames.get(e[1]);
      const s = sectionPattern.exec(token);
      if (s) return sectionNames.get(s[1]);
    }
    return '';
  };

  // 2. For every style class, decide which readable name its declarations hang on.
  const ownCount = new Map();
  // Count site-wide: all pages share one CSS file.
  for (const page of pages)
    for (const node of scans.get(page)) {
      const own = ownName(node);
      if (own) ownCount.set(own, (ownCount.get(own) || 0) + 1);
    }
  // An existing class may only carry declarations if every element using it shares that same style;
  // otherwise the style of a footer icon, for example, would reach all icons of the site.
  const classStyles = new Map();
  for (const page of pages)
    for (const node of scans.get(page)) {
      const style = node.classes.find(c => stylePattern.test(c)) || '';
      for (const token of node.classes)
        classStyles.set(token, (classStyles.get(token) || new Set()).add(style));
    }
  // styleTargets: style class -> (name -> selector); assigned: "base name|style class" -> name.
  const styleTargets = new Map(),
    assigned = new Map(),
    nameStyle = new Map(),
    edits = new Map(pages.map(page => [page, []]));
  const nameFor = (base, styleClass, reuse) => {
    const key = base + '|' + styleClass;
    if (assigned.has(key)) return assigned.get(key);
    // Use existing names (own element name, existing class) only while they carry exactly one style.
    const name = reuse && !nameStyle.has(base) ? base : claim(base);
    used.add(name);
    assigned.set(key, name);
    nameStyle.set(name, styleClass);
    return name;
  };
  for (const page of pages)
    for (const node of scans.get(page)) {
      const styleClass = node.classes.find(c => stylePattern.test(c));
      if (!styleClass) continue;
      const own = ownName(node);
      let name, selector;
      if (node.id === 'website-root') {
        // Same specificity as before (#website-root.raster-style-N), so device variants keep working unchanged.
        name = nameFor('site-root', styleClass, node.classes.includes('site-root'));
        selector = `#website-root.${name}`;
      } else {
        const role =
          node.classes.find(c => !c.startsWith('raster-') && !c.startsWith('element-') && !c.startsWith('align-')) ||
          node.name;
        let owner = '';
        for (let current = node.parent; current && !owner; current = current.parent) owner = ownName(current);
        if (own) name = nameFor(own, styleClass, ownCount.get(own) === 1);
        else if (owner) name = nameFor(`${owner}-${slug(role.replace(/^site-/, ''))}`, styleClass, false);
        else {
          const base = slug(role),
            exclusive = classStyles.get(base)?.size === 1;
          if (classStyles.has(base) && !exclusive) used.add(base);
          name = nameFor(base, styleClass, exclusive && node.classes.includes(base));
        }
        selector = insideRoot(node) ? `#website-root .${name}` : `.${name}`;
      }
      if (!styleTargets.has(styleClass)) styleTargets.set(styleClass, new Map());
      styleTargets.get(styleClass).set(name, selector);
      edits.get(page).push({node, styleClass, add: node.classes.includes(name) || name === own ? '' : name});
    }

  // 3. Rewrite the HTML: remove style classes, set new names, adjust IDs and anchor links.
  const renameToken = token => {
    let m = elementPattern.exec(token);
    if (m) return elementNames.get(m[1]);
    m = sectionPattern.exec(token);
    if (m) return sectionNames.get(m[1]);
    return token;
  };
  for (const page of pages) {
    let html = files[page];
    const changes = new Map(edits.get(page).map(edit => [edit.node, edit]));
    const nodes = scans
      .get(page)
      .filter(
        node =>
          node.classStart >= 0 &&
          (changes.has(node) || node.classes.some(token => elementPattern.test(token) || sectionPattern.test(token)))
      )
      .sort((a, b) => b.classStart - a.classStart);
    for (const node of nodes) {
      const change = changes.get(node),
        tokens = node.classes.filter(token => token !== change?.styleClass).map(renameToken);
      if (change?.add && !tokens.includes(change.add)) tokens.push(change.add);
      html = html.slice(0, node.classStart) + [...new Set(tokens)].join(' ') + html.slice(node.classEnd);
    }
    // Elements without their own class attribute that only had a style class don't exist: externalizeStyles always sets class.
    html = html.replace(new RegExp(`section-(${uuid})`, 'g'), (whole, id) => sectionIds.get(id) || whole);
    files[page] = html.replace(/ class=""/g, '');
  }

  // 4. Rewrite the CSS.
  const renameSelectors = text =>
    text
      .replace(new RegExp(`raster-element-(${uuid})`, 'g'), (whole, id) => elementNames.get(id) || whole)
      .replace(new RegExp(`raster-section-(${uuid})`, 'g'), (whole, id) => sectionNames.get(id) || whole)
      .replace(new RegExp(`section-(${uuid})`, 'g'), (whole, id) => sectionIds.get(id) || whole);
  const rewrite = css =>
    rules(css)
      .map(rule => {
        if (rule.raw !== undefined) return rule.raw;
        // Leading comments (section headings) belong to the output, not to the selector.
        const lead = rule.prelude.match(/^\s*(?:\/\*[\s\S]*?\*\/\s*)*/)[0],
          prelude = rule.prelude.slice(lead.length).trim();
        if (prelude.startsWith('@'))
          return (
            lead +
            (/^@(media|supports|container|layer)\b/.test(prelude)
              ? `${prelude}{${rewrite(rule.body)}}`
              : `${prelude}{${rule.body}}`)
          );
        const styleClass = /\.(raster-style-\d+)\b/.exec(prelude)?.[1];
        if (styleClass) {
          const targets = styleTargets.get(styleClass);
          return lead + (targets ? [...targets.values()].map(selector => `${selector}{${rule.body}}`).join('\n') : '');
        }
        return `${lead}${renameSelectors(prelude)}{${rule.body}}`;
      })
      .join('');
  for (const name of Object.keys(files))
    if (name.endsWith('.css') && typeof files[name] === 'string') files[name] = rewrite(files[name]);
  return files;
}
