import {t} from './i18n.mjs';
// The German group name stays the internal key (order, fold memory); the shown name is translated.
export const styleGroup = (title, body, heading = true) =>
  body
    ? `<section class="inspector-property-group" data-group-key="${title}" aria-label="${groupTitle(title)}">${heading ? `<h3 class="panel-section-label">${groupTitle(title).toUpperCase()}</h3>` : ''}${body}</section>`
    : '';
// Shown names of the style groups (studio language). The keys are the internal group names.
const groupTitles = {
  Größe: t('Größe'),
  Abstände: t('Abstände'),
  'Slider-Navigation': t('Slider-Navigation'),
  Einträge: t('Einträge'),
  Öffnungszeiten: t('Öffnungszeiten'),
  'Reiter & Inhalt': t('Reiter & Inhalt'),
  Galerie: t('Galerie'),
  Formular: t('Formular'),
  Liste: t('Liste'),
  Tabelle: t('Tabelle'),
  Darstellung: t('Darstellung'),
  News: t('Beiträge'),
  Medienplayer: t('Medienplayer'),
  Linie: t('Linie'),
  Hintergrund: t('Hintergrund'),
  Farben: t('Farben'),
  'Schrift & Ausrichtung': t('Schrift & Ausrichtung'),
  Texteffekte: t('Texteffekte'),
  Rahmen: t('Rahmen'),
  Rundungen: t('Rundungen'),
  Schatten: t('Schatten'),
  Mischmodus: t('Mischmodus'),
  Bildanpassung: t('Bildanpassung'),
  Bildfilter: t('Bildfilter'),
  Scrollbalken: t('Scrollbalken'),
  Position: t('Position'),
  Container: t('Container'),
  'Eigenes CSS': t('Eigenes CSS'),
  'Weitere Layout-Einstellungen': t('Weitere Layout-Einstellungen'),
  'Weitere Spalten-Einstellungen': t('Weitere Spalten-Einstellungen'),
  Animation: t('Animation'),
  Bild: t('Bild'),
  Icon: t('Icon'),
  Button: t('Button'),
  Text: t('Text'),
  Inhalt: t('Inhalt')
};
export const groupTitle = title => groupTitles[title] || title;

// One order everywhere, the way a designer works through a box: size and space first, then surface
// (background, colors), type and effects, edges (frame, corners, shadow), media, placement, own CSS.
const order = {
  Größe: 10,
  Abstände: 20,
  'Slider-Navigation': 25,
  Einträge: 25,
  Öffnungszeiten: 25,
  'Reiter & Inhalt': 25,
  Galerie: 25,
  Formular: 25,
  Liste: 25,
  Tabelle: 25,
  Darstellung: 25,
  News: 25,
  Medienplayer: 25,
  Linie: 26,
  Hintergrund: 30,
  Farben: 31,
  'Schrift & Ausrichtung': 40,
  Texteffekte: 41,
  Rahmen: 50,
  Rundungen: 60,
  Schatten: 70,
  Mischmodus: 75,
  Bildanpassung: 80,
  Bildfilter: 81,
  Scrollbalken: 85,
  Position: 90,
  Container: 91,
  'Eigenes CSS': 100
};
export function orderStyleGroups(panel) {
  if (!panel) return;
  const groups = [...panel.querySelectorAll(':scope > .inspector-property-group')];
  groups.sort((a, b) => (order[a.dataset.groupKey || a.getAttribute('aria-label')] ?? 10) - (order[b.dataset.groupKey || b.getAttribute('aria-label')] ?? 10));
  for (const group of groups) panel.append(group);
}

// Detail groups fold away below the quick bar ("Feintuning").
// Shown names of groups (the internal name stays for ordering).
const foldTitles = {Rundungen: t('Ecken'), 'Schrift & Ausrichtung': t('Schrift')};
export function collapseStyleGroups(panel) {
  if (!panel) return;
  const doc = panel.ownerDocument;
  for (const group of panel.querySelectorAll(':scope > section.inspector-property-group')) {
    const title = group.dataset.groupKey || group.getAttribute('aria-label') || '';
    const details = doc.createElement('details');
    details.className = 'inspector-property-group inspector-fold';
    details.setAttribute('aria-label', foldTitles[title] || groupTitle(title));
    details.dataset.group = title;
    const summary = doc.createElement('summary');
    // The dot for changed settings is added afterwards (fold-status), with the data at hand.
    summary.innerHTML = `<span>${foldTitles[title] || groupTitle(title)}</span>`;
    details.append(summary);
    const body = doc.createElement('div');
    body.className = 'inspector-fold-body';
    group.querySelector(':scope > h3.panel-section-label')?.remove();
    body.append(...group.childNodes);
    // A heading inside that only repeats the group name ("RAHMEN" under "Rahmen") goes.
    const first = body.querySelector(':scope > .panel-section-label, :scope > :first-child > .panel-section-label:first-child');
    if (first && [title, groupTitle(title)].some(name => first.textContent.trim().toLowerCase() === name.toLowerCase())) first.remove();
    // The custom CSS box has its own summary; inside a fold it simply stays open.
    const css = body.querySelector(':scope > details.custom-css-controls');
    if (css) css.open = true;
    details.append(body);
    group.replaceWith(details);
  }
}

// Folded groups start closed for each newly selected element, section or column. While working on the
// same one they stay as they are: a change re-renders the inspector, and the open groups come back.
const memory = {key: '', open: new Set()};
export function restoreFolds(root, key) {
  if (!root) return;
  if (key !== memory.key) {
    memory.key = key;
    memory.open = new Set();
    return;
  }
  for (const fold of root.querySelectorAll('details.inspector-fold[data-group]')) if (memory.open.has(fold.dataset.group)) fold.open = true;
}
export function bindFoldMemory(doc) {
  // "toggle" does not bubble; the capture phase still sees it.
  doc.addEventListener(
    'toggle',
    event => {
      const fold = event.target;
      if (!fold.matches?.('#inspector details.inspector-fold[data-group]')) return;
      if (fold.open) memory.open.add(fold.dataset.group);
      else memory.open.delete(fold.dataset.group);
    },
    true
  );
}
