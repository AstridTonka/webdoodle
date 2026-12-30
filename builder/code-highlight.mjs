import {t} from './i18n.mjs';
// Small, dependency-free syntax highlighting for code blocks (HTML, CSS, JavaScript). It runs when the
// page is built, so the exported website needs no script; the code text itself stays unchanged.
const escape = value =>
  String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

export const codeLanguages = [
  ['auto', t('Automatisch erkennen')],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['js', 'JavaScript'],
  ['plain', t('Nur Text (ohne Farben)')]
];
export function detectLanguage(code) {
  const text = String(code ?? '').trim();
  if (/^<[!a-z/]/i.test(text)) return 'html';
  if (/^[@.#:\w\s,>*[\]="-]+\{[^}]*:[^}]*\}/m.test(text) && !/\b(function|const|let|var|=>|return)\b/.test(text)) return 'css';
  return 'js';
}

// One pass per language: [regex group → token class].
const grammars = {
  html: [
    /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][\w:-]*)|(\s[a-zA-Z_:@][\w:.-]*)(?=\s*=)|("[^"]*"|'[^']*')|(\/?>)/g,
    ['comment', 'tag', 'attr', 'string', 'tag']
  ],
  css: [
    /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(@[a-z-]+)|(#[0-9a-fA-F]{3,8}\b)|([a-z-]+)(?=\s*:(?![^{]*\{))|(-?\d*\.?\d+(?:px|rem|em|vh|vw|%|s|ms|deg|fr)?)\b/g,
    ['comment', 'string', 'keyword', 'number', 'prop', 'number']
  ],
  js: [
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|class|extends|new|import|export|from|default|async|await|try|catch|finally|throw|typeof|instanceof|of|in|true|false|null|undefined|this)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_$][\w$]*)(?=\s*\()/g,
    ['comment', 'string', 'keyword', 'number', 'fn']
  ]
};
export function highlightCode(code, language = 'auto') {
  const text = String(code ?? ''),
    lang = language === 'auto' ? detectLanguage(text) : language,
    grammar = grammars[lang];
  if (!grammar) return escape(text);
  const [pattern, classes] = grammar,
    regex = new RegExp(pattern.source, pattern.flags);
  let html = '',
    last = 0,
    match;
  while ((match = regex.exec(text))) {
    if (!match[0]) {
      regex.lastIndex++;
      continue;
    }
    html += escape(text.slice(last, match.index));
    const group = match.findIndex((value, index) => index > 0 && value !== undefined);
    html += group > 0 ? `<span class="tok-${classes[group - 1]}">${escape(match[0])}</span>` : escape(match[0]);
    last = match.index + match[0].length;
  }
  return html + escape(text.slice(last));
}
