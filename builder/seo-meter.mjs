import {t} from './i18n.mjs';
// Length guide for search titles and descriptions: a coloured bar instead of a bare character count.
// The ranges are rough guides; search engines cut by pixel width, not by characters.
export const seoRanges = {title: [30, 60], description: [70, 160]};

export const seoMeterMarkup = kind =>
  `<span class="seo-meter" data-seo-meter="${kind}"><span class="seo-meter-bar" aria-hidden="true"><i></i></span><small data-seo-meter-text></small></span>`;

export function seoMeterState(kind, length) {
  const [min, max] = seoRanges[kind] || seoRanges.description;
  if (!length) return 'empty';
  if (length < min) return 'short';
  return length > max ? 'long' : 'good';
}

// value: the text the user typed; shown: the text search engines get (the automatic one when value is empty).
export function updateSEOMeter(meter, kind, value, shown = value) {
  if (!meter) return;
  const typed = String(value || '').trim(),
    text = String(shown || '').trim(),
    length = text.length,
    state = seoMeterState(kind, length),
    max = (seoRanges[kind] || seoRanges.description)[1];
  meter.dataset.state = state;
  meter.style.setProperty('--seo-meter-fill', `${Math.min(100, Math.round((length / max) * 100))}%`);
  const message = {
    empty: t('Noch leer'),
    short: t('{count} Zeichen · etwas kurz, hier ist noch Platz', {count: length}),
    good: t('{count} Zeichen · passt gut', {count: length}),
    long:
      kind === 'title'
        ? t('{count} Zeichen · wird in Google wahrscheinlich abgekürzt', {count: length})
        : t('{count} Zeichen · Google zeigt wahrscheinlich nur den Anfang', {count: length})
  }[state];
  meter.querySelector('[data-seo-meter-text]').textContent =
    !typed && length ? t('Automatisch: {message}', {message}) : message;
}

// Optional fields sit in folded sections: open the fold when one of its fields fails validation,
// so the browser can show the message instead of silently refusing to submit.
export const openFoldOnInvalid = form =>
  form.addEventListener('invalid', event => event.target.closest?.('details')?.setAttribute('open', ''), true);
