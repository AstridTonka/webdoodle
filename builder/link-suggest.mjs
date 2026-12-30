import {t} from './i18n.mjs';
import {sectionAnchor} from './navigation.mjs';

const fold = text =>
  String(text || '')
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

// Every page and section of the project as a link target, seen from the page being edited.
export function linkTargets(project, current) {
  return (project?.pages || []).flatMap(page => {
    const file = page.id === current?.id ? '' : `${page.slug}.html`,
      name = page.name || page.slug;
    return [
      {href: file || '#', label: name, detail: file || t('diese Seite'), kind: 'page'},
      ...page.sections.map(section => {
        const anchor = sectionAnchor(page, section);
        return {href: `${file}#${anchor}`, label: section.name || anchor, detail: `${name} · ${file}#${anchor}`, kind: 'section'};
      })
    ];
  });
}

// Targets matching the typed text in name or address; with nothing typed, the pages come first.
export function matchLinkTargets(targets, query, limit = 8) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return targets.filter(target => target.kind === 'page').slice(0, limit);
  return targets
    .map(target => {
      const label = fold(target.label),
        text = `${label} ${fold(target.detail)} ${fold(target.href)}`;
      if (!words.every(word => text.includes(word))) return null;
      // Names starting with the typed text rank first, then pages before sections.
      return {target, rank: (label.startsWith(words[0]) ? 0 : 2) + (target.kind === 'page' ? 0 : 1)};
    })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(entry => entry.target);
}

// Suggestions below link fields (data-link-suggest): typing filters pages and sections, a tap or
// Enter puts the address into the field. Own addresses can still be typed freely.
export function bindLinkSuggestions(doc, {getProject, getPage}) {
  let list = null,
    field = null,
    active = -1,
    shown = [],
    choosing = false;
  const close = () => {
    list?.remove();
    list = null;
    field?.setAttribute('aria-expanded', 'false');
    field = null;
    active = -1;
    shown = [];
  };
  const choose = target => {
    const input = field;
    close();
    input.value = target.href;
    // The field's own handlers save the address; the list stays closed meanwhile.
    choosing = true;
    input.dispatchEvent(new doc.defaultView.Event('input', {bubbles: true}));
    input.dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
    choosing = false;
  };
  const mark = () =>
    list?.querySelectorAll('[role="option"]').forEach((option, index) => {
      option.setAttribute('aria-selected', String(index === active));
      if (index === active) option.scrollIntoView({block: 'nearest'});
    });
  // On focus all pages are offered (the field may already hold a link); typing filters.
  const open = (input, query = input.value) => {
    if (field !== input) close();
    field = input;
    shown = matchLinkTargets(linkTargets(getProject(), getPage()), query === '#' ? '' : query);
    active = -1;
    if (!shown.length) {
      list?.remove();
      list = null;
      input.setAttribute('aria-expanded', 'false');
      return;
    }
    if (!list) {
      list = doc.createElement('ul');
      list.className = 'link-suggestions';
      list.id = 'link-suggestions';
      list.setAttribute('role', 'listbox');
      list.setAttribute('aria-label', t('Vorschläge: Seiten und Abschnitte'));
      // Keep focus in the field so tapping a suggestion does not close the list first.
      list.addEventListener('pointerdown', event => event.preventDefault());
      list.addEventListener('click', event => {
        const option = event.target.closest('[data-link-index]');
        if (option) choose(shown[Number(option.dataset.linkIndex)]);
      });
      input.closest('label')?.after(list);
    }
    list.innerHTML = shown
      .map(
        (target, index) =>
          `<li role="option" aria-selected="false" data-link-index="${index}" class="link-suggestion is-${target.kind}"><strong></strong><small></small></li>`
      )
      .join('');
    // Names come from the project: set as text, never as markup.
    list.querySelectorAll('[role="option"]').forEach((option, index) => {
      option.querySelector('strong').textContent = (shown[index].kind === 'section' ? '↳ ' : '') + shown[index].label;
      option.querySelector('small').textContent = shown[index].detail;
    });
    input.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-controls', 'link-suggestions');
  };
  const isLinkField = node => node?.matches?.('input[data-link-suggest]');
  const onFocus = event => isLinkField(event.target) && open(event.target, '');
  const onInput = event => isLinkField(event.target) && !choosing && open(event.target);
  const onBlur = event => event.target === field && close();
  const onKey = event => {
    if (!isLinkField(event.target) || !list) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      active = (active + step + shown.length) % shown.length;
      mark();
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      choose(shown[active]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };
  doc.addEventListener('focusin', onFocus);
  doc.addEventListener('input', onInput);
  doc.addEventListener('focusout', onBlur);
  doc.addEventListener('keydown', onKey, true);
  return {
    close,
    destroy() {
      close();
      doc.removeEventListener('focusin', onFocus);
      doc.removeEventListener('input', onInput);
      doc.removeEventListener('focusout', onBlur);
      doc.removeEventListener('keydown', onKey, true);
    }
  };
}
