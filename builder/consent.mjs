import {t} from './i18n.mjs';
const esc = v =>
  String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
export const consentDefaults = {
  cookieNoticeEnabled: false,
  cookieNoticeTitle: t('Deine Privatsphäre'),
  cookieNoticeText:
    t('Diese Website verwendet notwendige Funktionen. Externe Medien wie Karten oder Videos werden erst mit deiner Zustimmung geladen. Du kannst deine Entscheidung jederzeit ändern.'),
  cookieNoticeImage: '',
  cookieNoticeAccept: t('Alle akzeptieren'),
  cookieNoticeReject: t('Nur notwendige'),
  cookieNoticeBackground: '#ffffff',
  cookieNoticeColor: '#22232b',
  cookieNoticeAccent: '#7764df',
  cookieNoticeRevision: '1'
};
export function normalizeConsent(input, {image = v => v, color = v => v} = {}) {
  const result = {...consentDefaults};
  for (const key of [
    'cookieNoticeTitle',
    'cookieNoticeText',
    'cookieNoticeAccept',
    'cookieNoticeReject',
    'cookieNoticeRevision'
  ])
    result[key] = String(input[key] ?? result[key]).slice(0, key === 'cookieNoticeText' ? 12000 : 250);
  result.cookieNoticeEnabled = input.cookieNoticeEnabled === true;
  result.cookieNoticeImage = image(input.cookieNoticeImage || '');
  for (const key of ['cookieNoticeBackground', 'cookieNoticeColor', 'cookieNoticeAccent'])
    result[key] = color(input[key] || result[key], result[key]);
  return result;
}
export function renderCookieNotice(s) {
  if (!s.cookieNoticeEnabled) return '';
  let hash = 0;
  for (const char of s.cookieNoticeTitle + s.cookieNoticeText + s.cookieNoticeRevision)
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `<div class="consent-wall" data-consent-wall data-consent-version="${Math.abs(hash)}" role="dialog" aria-modal="true" aria-labelledby="consent-title" aria-describedby="consent-text" hidden style="--consent-bg:${s.cookieNoticeBackground};--consent-color:${s.cookieNoticeColor};--consent-accent:${s.cookieNoticeAccent}"><section class="consent-panel">${s.cookieNoticeImage ? `<img src="${esc(s.cookieNoticeImage)}" alt="" class="consent-image">` : ''}<h2 id="consent-title">${esc(s.cookieNoticeTitle)}</h2><p id="consent-text">${esc(s.cookieNoticeText).replaceAll('\n', '<br>')}</p><div class="consent-actions"><button type="button" data-consent-choice="necessary">${esc(s.cookieNoticeReject)}</button><button type="button" data-consent-choice="all">${esc(s.cookieNoticeAccept)}</button></div></section></div><button type="button" class="consent-reopen" data-consent-settings>Cookie-Einstellungen</button>`;
}
export function gateExternalContent(html, s) {
  if (!s.cookieNoticeEnabled) return html;
  return html.replace(/<(iframe|video|audio|source|model-viewer|img|div)\b([^>]*)>/gi, (tag, kind, attrs) => {
    const background =
      kind.toLowerCase() === 'div' && /\bclass=["'][^"']*\bsection-background-(?:image|slide)\b/i.test(attrs);
    if (kind.toLowerCase() === 'div' && !background) return tag;
    if (kind.toLowerCase() === 'img' && !/\sdata-gallery-video-poster\b/i.test(attrs)) return tag;
    if (
      background
        ? !/\burl\(\s*(?:&quot;|&#39;)?https?:/i.test(attrs)
        : !/\s(?:srcdoc=|(?:src|poster|data-model-src)=["']https?:)/i.test(attrs)
    )
      return tag;
    const deferred = attrs.replace(
      /\s(src|srcdoc|poster|data-model-src|style)=(["'])([\s\S]*?)\2/gi,
      (_, name, quote, value) =>
        ` data-consent-${name === 'data-model-src' ? 'model-src' : name}=${quote}${value}${quote}`
    );
    return `${kind === 'iframe' ? '<div class="consent-embed-placeholder" data-consent-placeholder>Externe Inhalte sind deaktiviert. <button type="button" data-consent-settings>Auswahl ändern</button></div>' : ''}<${kind}${deferred} data-consent-blocked hidden>`;
  });
}
export function consentControls(s, {field, area, paint}) {
  return `<details class="theme-group" data-theme-group="cookies"><summary><span>${t('Cookie-Notice & Scroll-Wall')}<small>${t('Ein-/ausschalten und Inhalte gestalten')}</small></span><i>⌄</i></summary><div class="theme-group-body"><label class="config-check"><input type="checkbox" data-field="settings.cookieNoticeEnabled" ${s.cookieNoticeEnabled ? 'checked' : ''}> ${t('Cookie-Notice vorschalten und Scrollen bis zur Auswahl sperren')}</label>${field(t('Überschrift'), 'settings.cookieNoticeTitle', s.cookieNoticeTitle)}${area(t('Text der Notice'), 'settings.cookieNoticeText', s.cookieNoticeText, 6)}<label class="upload-button">${t('Bild für die Notice hochladen')}<input type="file" data-upload="cookieNoticeImage" accept="image/png,image/jpeg,image/webp,image/avif" hidden></label>${s.cookieNoticeImage ? `<img src="${esc(s.cookieNoticeImage)}" alt="${t('Vorschau der Cookie-Notice')}" style="max-width:100%;max-height:160px;object-fit:contain"><button type="button" class="text-button" data-action="cookie-image-remove">${t('Bild entfernen')}</button>` : ''}${field(t('Button: akzeptieren'), 'settings.cookieNoticeAccept', s.cookieNoticeAccept)}${field(t('Button: nur notwendige'), 'settings.cookieNoticeReject', s.cookieNoticeReject)}${paint(t('Notice-Hintergrund'), 'cookieNoticeBackground', s.cookieNoticeBackground)}${paint(t('Notice-Schrift'), 'cookieNoticeColor', s.cookieNoticeColor)}${paint(t('Notice-Akzent'), 'cookieNoticeAccent', s.cookieNoticeAccent)}${field(t('Version der Einwilligung'), 'settings.cookieNoticeRevision', s.cookieNoticeRevision)}<p class="small-note">${t('Bei geänderten Texten oder einer neuen Version wird erneut gefragt. Karten und externe Einbettungen bleiben bis zur Zustimmung aus. Nach Ablehnen bleibt die Website benutzbar. Über „Cookie-Einstellungen“ kann die Auswahl später geändert werden.')}</p><button type="button" class="btn btn-wide btn-outline" data-action="preview">${t('Website mit Notice testen')}</button></div></details>`;
}
