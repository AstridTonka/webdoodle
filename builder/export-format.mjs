// Format our generated markup without changing whitespace inside text elements.
const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const blockTags = new Set(
  'html head body header nav main section article aside div footer h1 h2 h3 h4 h5 h6 p ul ol li form fieldset legend style script template'.split(
    ' '
  )
);
function cleanTag(token) {
  let result = '',
    quote = '';
  for (const char of token) {
    if (quote) {
      result += char;
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
      result += char;
    } else if (/\s/.test(char)) {
      if (!result.endsWith(' ')) result += ' ';
    } else {
      if (char === '>' && result.endsWith(' ')) result = result.slice(0, -1);
      result += char;
    }
  }
  return result.replace(/\bclass="([^"]*)"/g, (_, value) => `class="${value.trim().replace(/\s+/g, ' ')}"`);
}
export function formatHTML(source) {
  const root = {children: []},
    stack = [root];
  for (const token of source.match(/<[^>]+>|[^<]+/g) || []) {
    const closing = token.match(/^<\/([\w-]+)\s*>$/);
    if (closing) {
      if (stack.length > 1) {
        stack.at(-1).close = token;
        stack.pop();
      }
      continue;
    }
    const opening = token.match(/^<([a-z][\w-]*)\b/i);
    if (opening) {
      const node = {tag: opening[1].toLowerCase(), open: cleanTag(token), close: '', children: []};
      stack.at(-1).children.push(node);
      if (!voidTags.has(node.tag) && !token.endsWith('/>')) stack.push(node);
    } else stack.at(-1).children.push({text: token});
  }
  const flat = node =>
    node.text !== undefined ? node.text : node.open + node.children.map(flat).join('') + node.close;
  const multiline = node =>
    node.children?.some(child => blockTags.has(child.tag)) ||
    (blockTags.has(node.tag) &&
      node.children.filter(child => child.tag).length > 1 &&
      node.children.every(child => child.tag || !child.text.trim()));
  const render = (node, depth) => {
    const indent = '  '.repeat(depth);
    if (node.text !== undefined) return node.text.trim() ? indent + node.text.trim() : '';
    if (!multiline(node)) return indent + flat(node);
    return [
      indent + node.open,
      ...node.children.map(child => render(child, depth + 1)).filter(Boolean),
      indent + node.close
    ]
      .filter(Boolean)
      .join('\n');
  };
  return (
    root.children
      .map(node => render(node, 0))
      .filter(Boolean)
      .join('\n') + '\n'
  );
}
export function formatCSS(source) {
  const lines = [];
  let buffer = '',
    indent = 0,
    quote = '',
    escaped = false,
    comment = false,
    parentheses = 0;
  const flush = (declaration = false) => {
    const value = buffer.trim();
    if (value) lines.push('  '.repeat(indent) + (declaration ? value.replace(/^([\w-]+):\s*/, '$1: ') : value));
    buffer = '';
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i],
      next = source[i + 1];
    if (comment) {
      buffer += char;
      if (char === '*' && next === '/') {
        buffer += '/';
        i++;
        comment = false;
        if (buffer.trimStart().startsWith('/*')) flush();
      }
      continue;
    }
    if (quote) {
      buffer += char;
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '/' && next === '*') {
      buffer += '/*';
      i++;
      comment = true;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      buffer += char;
      continue;
    }
    if (char === '(') parentheses++;
    if (char === ')') parentheses--;
    if (!parentheses && char === '{') {
      buffer = buffer.trim() + ' {';
      flush();
      indent++;
    } else if (!parentheses && char === '}') {
      if (buffer.trim() && !buffer.trimEnd().endsWith(';')) buffer += ';';
      flush(true);
      indent = Math.max(0, indent - 1);
      lines.push('  '.repeat(indent) + '}');
      if (indent === 0) lines.push('');
    } else if (!parentheses && char === ';') {
      buffer += ';';
      flush(true);
    } else buffer += char;
  }
  flush();
  return lines.join('\n').trim() + '\n';
}
export function externalizeStyles(html, rules, styles = new Map()) {
  return html.replace(/<([a-z][\w-]*)([^>]*?)\sstyle="([^"]*)"([^>]*)>/gi, (_, tag, before, value, after) => {
    const style = value
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
    let className = styles.get(style);
    if (!className) {
      className = `raster-style-${rules.length + 1}`;
      styles.set(style, className);
      rules.push(`#website-root.${className},#website-root .${className}{${style}}`);
    }
    let attributes = before + after;
    if (/\bclass="[^"]*"/.test(attributes))
      attributes = attributes.replace(/\bclass="([^"]*)"/, `class="$1 ${className}"`);
    else attributes += ` class="${className}"`;
    return `<${tag}${attributes}>`;
  });
}
// The preview takes the same route as the export: inline styles become classes, so it shows exactly the
// cascade of the published website. Elements before the website root (the surrounding area) get a plain
// class selector, like readableClassNames() gives them in the export. Script contents stay untouched.
export function moveInlineStyles(html) {
  const rules = [],
    styles = new Map(),
    rootAt = html.search(/<[a-z][^>]*\sid="website-root"/i);
  let offset = 0;
  const out = html
    .split(/(<script\b[\s\S]*?<\/script>)/i)
    .map(part => {
      const start = offset;
      offset += part.length;
      if (/^<script\b/i.test(part)) return part;
      return part.replace(/<([a-z][\w-]*)([^>]*?)\sstyle="([^"]*)"([^>]*)>/gi, (_, tag, before, value, after, at) => {
        const style = value
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&amp;/g, '&'),
          outside = rootAt >= 0 && start + at < rootAt,
          key = (outside ? 'outside:' : '') + style;
        let className = styles.get(key);
        if (!className) {
          className = `raster-style-${rules.length + 1}`;
          styles.set(key, className);
          rules.push(`${outside ? `.${className}` : `#website-root.${className},#website-root .${className}`}{${style}}`);
        }
        let attributes = before + after;
        if (/\bclass="[^"]*"/.test(attributes)) attributes = attributes.replace(/\bclass="([^"]*)"/, `class="$1 ${className}"`);
        else attributes += ` class="${className}"`;
        return `<${tag}${attributes}>`;
      });
    })
    .join('');
  return {html: out, css: rules.join('\n')};
}
