import {t} from './i18n.mjs';
import {anchorFromName} from './section-anchors.mjs';

export function pageFilename(name, pages = [], pageId = '') {
  const base = anchorFromName(String(name || '').trim() || 'Seite')
      .slice(0, 60)
      .replace(/-+$/, ''),
    used = new Set(pages.filter(page => page.id !== pageId).map(page => page.slug));
  let slug = base,
    suffix = 2;
  while (used.has(slug)) {
    const end = `-${suffix++}`;
    slug = base.slice(0, 60 - end.length).replace(/-+$/, '') + end;
  }
  return slug;
}

export function bindPageAddressForm(form, pages, {pageId = '', automatic = false} = {}) {
  const name = form.elements.namedItem('name'),
    slug = form.elements.namedItem('slug'),
    note = form.querySelector('[data-page-slug-note]');
  if (!name || !slug || slug.readOnly) return;
  const refresh = () => {
    name.setCustomValidity('');
    if (automatic) slug.value = name.value.trim() ? pageFilename(name.value, pages, pageId) : '';
    slug.setCustomValidity('');
    if (note)
      note.textContent = automatic
        ? t('Wird automatisch aus dem Seitennamen erstellt. Du kannst den Dateinamen auch selbst anpassen.')
        : t('Eigener Dateiname. Änderungen am Seitennamen lassen ihn unverändert.');
  };
  name.addEventListener('input', refresh);
  slug.addEventListener('input', () => {
    automatic = false;
    refresh();
  });
  form.querySelector('[data-page-slug-auto]')?.addEventListener('click', () => {
    automatic = true;
    refresh();
  });
  refresh();
}
