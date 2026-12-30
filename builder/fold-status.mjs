import {t} from './i18n.mjs';
import {makeElement, makeSection} from './core.mjs';
import {normalizeCell} from './layout-containers.mjs';

// Fine-tuning groups show a dot when something in them differs from the standard, and offer
// "Zurücksetzen" for exactly those settings. On tablet and mobile the standard is the desktop value:
// the dot means "own values for this device", and resetting removes them again.
export function foldDefaults(scope, target, {columns = 1} = {}) {
  if (scope === 'section') return makeSection();
  if (target?.type === 'layout-cell') return normalizeCell({}, target.slot || 0, columns);
  return makeElement(target?.type || 'text', target?.type === 'content-slider' ? {panelMode: target.panelMode} : {});
}
const same = (a, b) => {
  const empty = value => value === undefined || value === null || value === '';
  if (empty(a) && empty(b)) return true;
  if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  return String(a) === String(b);
};
const fieldKey = control => control.dataset.field.replace(/^(element|section)\./, '');
export function foldKeys(fold, {visibleOnly = false} = {}) {
  const keys = new Set();
  for (const control of fold.querySelectorAll('.inspector-fold-body [data-field]')) {
    if (!/^(element|section)\./.test(control.dataset.field)) continue;
    if (control.dataset.field === 'element.name') continue;
    if (visibleOnly && control.closest('[hidden]')) continue;
    keys.add(fieldKey(control));
  }
  return [...keys];
}
export function changedKeys(keys, {target, view, defaults, device = 'desktop'}) {
  if (device !== 'desktop') return keys.filter(key => Object.hasOwn(target?.responsive?.[device] || {}, key));
  return keys.filter(key => Object.hasOwn(defaults, key) && !same(view?.[key], defaults[key]));
}
export function markFolds(root, {scope, target, view, device = 'desktop', columns = 1}) {
  if (!root || !target) return;
  const defaults = foldDefaults(scope, target, {columns}),
    deviceName = {tablet: 'Tablet', mobile: 'Mobil'}[device];
  for (const fold of root.querySelectorAll('details.inspector-fold[data-group]')) {
    if (fold.classList.contains('content-fold')) continue;
    fold.querySelector(':scope > summary .fold-active')?.remove();
    fold.querySelector(':scope > .inspector-fold-body > .fold-reset')?.remove();
    const shown = changedKeys(foldKeys(fold, {visibleOnly: true}), {target, view, defaults, device});
    if (!shown.length) continue;
    const resettable = changedKeys(foldKeys(fold), {target, view, defaults, device});
    const summary = fold.querySelector(':scope > summary');
    summary?.insertAdjacentHTML(
      'beforeend',
      `<i class="fold-active" title="${deviceName ? (device === 'tablet' ? t('Enthält eigene Tablet-Einstellungen') : t('Enthält eigene Mobil-Einstellungen')) : t('Enthält eigene Einstellungen')}"></i>`
    );
    fold
      .querySelector(':scope > .inspector-fold-body')
      ?.insertAdjacentHTML(
        'beforeend',
        `<button type="button" class="fold-reset" data-action="fold-reset" data-scope="${scope}" data-keys='${JSON.stringify(resettable)}'>${deviceName ? (device === 'tablet' ? t('Tablet-Werte entfernen') : t('Mobil-Werte entfernen')) : t('Zurücksetzen')}</button>`
      );
  }
}
