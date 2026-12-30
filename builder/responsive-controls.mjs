import {t} from './i18n.mjs';
import {headingSizeKey} from './typography.mjs';
import {typographyForDevice} from './responsive-typography.mjs';
import {responsiveValue, responsiveField} from './responsive.mjs';
import {cellResponsiveFields} from './layout-containers.mjs';
const contexts = new WeakMap();
export function responsiveOrigin(target, view, device, key) {
  if (device === 'desktop') return 'base';
  if (Object.hasOwn(target.responsive?.[device] || {}, key)) return 'own';
  return JSON.stringify(target[key]) === JSON.stringify(view[key]) ? 'desktop' : 'default';
}
export function resetResponsiveField(target, device, key) {
  if (device === 'desktop' || !Object.hasOwn(target.responsive?.[device] || {}, key)) return false;
  delete target.responsive[device][key];
  if (!Object.keys(target.responsive[device]).length) delete target.responsive[device];
  return true;
}
// Use the canvas result for sizes affected by CSS (including fluid H1 and mobile H2).
export function syncRenderedSize(root) {
  const hint = root?.querySelector('[data-size-element]');
  if (!hint) return;
  const canvas = root.ownerDocument.querySelector('#canvas')?.contentDocument;
  const wrapper = canvas?.querySelector(`[data-element="${hint.dataset.sizeElement}"]`);
  const text = wrapper?.querySelector(':scope > :is(h1,h2,h3,h4,h5,h6,p,.site-button),.hero-title');
  if (!text) return;
  const pixels = parseFloat(canvas.defaultView.getComputedStyle(text).fontSize);
  if (Number.isFinite(pixels)) hint.textContent = `${Math.round(pixels * 100) / 100} px · ${hint.dataset.sizeOrigin}`;
}

function describeQuickValues(root, {target, device, settings}) {
  const size = root.querySelector('[data-quick-custom="element.fontSize"]');
  const current = responsiveValue(target, device);
  const describe = (slot, text) => {
    const row = slot?.closest('.quick-row');
    if (!row) return;
    let hint = row.querySelector('.quick-value');
    if (!hint) {
      hint = root.ownerDocument.createElement('span');
      hint.className = 'quick-value';
      row.querySelector('.quick-label').after(hint);
    }
    hint.textContent = text;
    return hint;
  };
  if (size) {
    const own = target.responsive?.[device] || {};
    const custom = Object.hasOwn(own, 'fontSize') || Object.hasOwn(own, 'fontSizeUnit');
    const design = typographyForDevice(settings, device);
    const key = current.type === 'heading' ? headingSizeKey(Number(current.headingLevel?.slice(1)) || 2)
      : current.type === 'hero' ? 'heroSize' : current.type === 'button' ? 'buttonSize' : 'fontSize';
    const value = current.fontSize || design[key];
    const unit = (current.fontSize ? current.fontSizeUnit : design[key + 'Unit']) || 'px';
    const origin = !current.fontSize ? t('Design') : device === 'desktop' ? t('Grundwert')
      : custom ? (device === 'tablet' ? t('Nur Tablet') : t('Nur Mobil')) : t('Von Desktop');
    const hint = describe(size, `${value} ${unit} · ${origin}`);
    hint.dataset.sizeElement = current.id;
    hint.dataset.sizeOrigin = origin;
    syncRenderedSize(root);
    const field = size.querySelector('[data-field="element.fontSize"]');
    if (field && !current.fontSize && field !== root.ownerDocument.activeElement) {
      field.value = '';
      field.placeholder = t('Design');
    }
    const row = size.closest('.quick-row');
    row.querySelector('[data-responsive-reset]')?.remove();
    if (custom) row.insertAdjacentHTML('beforeend',
      `<button type="button" class="text-button quick-reset" data-responsive-reset="element.fontSize" data-responsive-reset-fields="element.fontSize element.fontSizeUnit">${t('Größe von Desktop übernehmen')}</button>`);
  }
  for (const key of ['color', 'background']) {
    const slot = root.querySelector(`[data-quick-custom="element.${key}"]`);
    const role = key === 'background' ? (current.type === 'button' ? t('Aus dem Design · Buttons') : t('Kein Hintergrund'))
      : current.type === 'heading' || current.type === 'hero' ? t('Aus dem Design · Überschriften')
      : current.type === 'button' ? t('Aus dem Design · Buttons') : t('Automatisch');
    describe(slot, current[key] ? t('Fest · {value}', {value: current[key]}) : role);
  }
}
export function markResponsiveControls(root, context = contexts.get(root)) {
  if (!root || !context?.target) return;
  contexts.set(root, context);
  const {target, view, device, scope} = context;
  if (scope === 'element' && context.settings) describeQuickValues(root, context);
  const groups = new Map();
  for (const meta of root.querySelectorAll('[data-responsive-for]')) meta.remove();
  for (const control of root.querySelectorAll('[data-field]')) {
    const [fieldScope, key] = control.dataset.field.split('.');
    if (
      fieldScope !== scope ||
      !(target.type === 'layout-cell' ? Object.hasOwn(cellResponsiveFields, key) : responsiveField(scope, key))
    )
      continue;
    delete control.dataset.responsiveOrigin;
    if (device === 'desktop') continue;
    const origin = responsiveOrigin(target, view, device, key);
    control.dataset.responsiveOrigin = origin;
    if (control.closest('[data-quick-custom="element.fontSize"]')) continue;
    const group = control.closest('[data-responsive-group]');
    if (group) {
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push({control, origin});
      continue;
    }
    const host = control.closest('[data-color-field]') || control.closest('label');
    if (!host) continue;
    const meta = root.ownerDocument.createElement('span');
    meta.className = 'responsive-field-meta';
    meta.dataset.responsiveFor = control.dataset.field;
    const label = origin === 'own' ? t('Eigener Wert') : origin === 'default' ? 'Standardlayout' : t('Von Desktop');
    meta.append(root.ownerDocument.createTextNode((key.endsWith('Unit') ? t('Einheit: ') : '') + label));
    if (origin === 'own') {
      const reset = root.ownerDocument.createElement('button');
      reset.type = 'button';
      reset.dataset.responsiveReset = control.dataset.field;
      reset.textContent = '↶';
      reset.title = t('Diesen Gerätewert zurücksetzen');
      reset.setAttribute(
        'aria-label',
        t('{label}: Gerätewert zurücksetzen', {label: control.getAttribute('aria-label') || host.querySelector('span')?.textContent || key})
      );
      meta.append(reset);
    }
    const heading = host.querySelector('.theme-color-heading');
    (heading || host).append(meta);
  }
  for (const group of root.querySelectorAll('[data-responsive-group]')) {
    delete group.dataset.responsiveOrigin;
    const entries = groups.get(group);
    if (!entries?.length) continue;
    const origin = entries.some(entry => entry.origin === 'own')
      ? 'own'
      : entries.some(entry => entry.origin === 'default')
        ? 'default'
        : 'desktop';
    group.dataset.responsiveOrigin = origin;
    const meta = root.ownerDocument.createElement('span');
    meta.className = 'responsive-field-meta';
    meta.dataset.responsiveFor = entries[0].control.dataset.field;
    const label = root.ownerDocument.createElement('span');
    label.textContent = origin === 'own' ? t('Eigener Wert') : origin === 'default' ? 'Standardlayout' : t('Von Desktop');
    meta.append(label);
    if (origin === 'own') {
      const reset = root.ownerDocument.createElement('button');
      reset.type = 'button';
      reset.dataset.responsiveReset = entries[0].control.dataset.field;
      reset.dataset.responsiveResetFields = entries.map(entry => entry.control.dataset.field).join(' ');
      reset.textContent = '↶';
      reset.title = t('Wert und Einheit von Desktop übernehmen');
      reset.setAttribute(
        'aria-label',
        t('{label}: Wert und Einheit von Desktop übernehmen', {label: entries[0].control.getAttribute('aria-label') || t('Abstand')})
      );
      meta.append(reset);
    }
    (group.querySelector('[data-spacing-origin]') || group).append(meta);
  }
}
