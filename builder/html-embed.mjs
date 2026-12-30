import {t} from './i18n.mjs';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
export const htmlEmbedDefaults = {
  textMode: 'text',
  htmlContent: '',
  embedHeight: 600,
  embedTitle: t('Eingebetteter Inhalt')
};
export function normalizeHTMLEmbed(e) {
  return {
    textMode: e.textMode === 'html' ? 'html' : 'text',
    htmlContent: String(e.htmlContent || '').slice(0, 200000),
    embedHeight: Math.round(Math.max(100, Math.min(3000, Number(e.embedHeight) || 600))),
    embedTitle: String(e.embedTitle || t('Eingebetteter Inhalt')).slice(0, 250)
  };
}
function iframeSource(html) {
  const match = html.match(/^\s*<iframe\b([\s\S]*?)>\s*<\/iframe>\s*$/i);
  if (!match) return '';
  const attrs = new Map();
  for (const m of match[1].matchAll(/([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g))
    attrs.set(m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? '');
  const src = (attrs.get('src') || '').replace(/&amp;/g, '&');
  if (attrs.has('srcdoc')) return '';
  try {
    const url = new URL(src);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
export function renderHTMLEmbed(input, {editing = false} = {}) {
  const e = normalizeHTMLEmbed(input),
    source = iframeSource(e.htmlContent),
    document = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;min-height:100%;font:16px/1.5 system-ui}*,*:before,*:after{box-sizing:border-box}iframe,video,img{max-width:100%}</style></head><body>${e.htmlContent}</body></html>`;
  const frame = source
    ? `src="${esc(source)}" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"`
    : `srcdoc="${esc(document)}" sandbox="allow-scripts allow-forms allow-popups"`;
  const ratio = input.type === 'embed' && ['16/9', '4/3', '1/1'].includes(input.embedRatio) ? input.embedRatio : '';
  return `<div class="content-html-embed${ratio ? ' has-ratio' : ''}" style="${ratio ? `aspect-ratio:${ratio};height:auto` : `height:${e.embedHeight}px`}"><iframe title="${esc(e.embedTitle)}" ${frame} loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>${editing ? `<button type="button" class="html-embed-edit" data-media-settings aria-label="${t('HTML-Einbettung bearbeiten')}"><span>${t('HTML bearbeiten')}</span></button>` : ''}</div>`;
}
