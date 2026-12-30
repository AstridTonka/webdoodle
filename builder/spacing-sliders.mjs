import {t} from './i18n.mjs';
import {spacingSliderBounds, spacingSliderStep} from './box-model-ui.mjs';
import {distanceUnits, distanceBounds, isDistanceKey} from './distance-units.mjs';

const bindings = [
  'data-field',
  'data-nav-field',
  'data-nav-item-field',
  'data-structure-nav-field',
  'data-structure-item-field',
  'data-chrome-field',
  'name'
];
const binding = input =>
  bindings.map(attribute => ({attribute, value: input.getAttribute(attribute)})).find(item => item.value);
export const isSpacingKey = key =>
  !/letterSpacing/i.test(key) &&
  (/(?:padding|margin|gap|spacing|spacebefore|spaceafter|indent|inset)/i.test(key) || key === 'spacerHeight');
// Every length gets the same control: number + slider, plus a unit select for unit-capable keys.
// Plain px lengths (heights, corner radii, motion distance) are recognised by their “(px” label.
const pxLabel = input => /\(px\b/.test(input.closest('label')?.querySelector('span')?.textContent || '');
function eligible(input) {
  const key = binding(input)?.value.split('.').at(-1) || '';
  return (
    input.matches('input[type="number"]') &&
    !input.closest('[data-spacing-control],[data-spacing-range-control]') &&
    (input.hasAttribute('data-spacing-input') || isSpacingKey(key) || isDistanceKey(key) || input.dataset.rangeUnit || pxLabel(input))
  );
}
function unitControl(input) {
  const bound = binding(input);
  if (bound) {
    const candidates = [
      input.parentElement,
      input.closest('.field-row'),
      input.closest('#wizard-form,#inspector,#left-panel,[data-chrome-editor],.structure-editor')
    ].filter(Boolean);
    for (const root of candidates) {
      const unit = [...root.querySelectorAll(`select[${bound.attribute}]`)].find(
        select => select.getAttribute(bound.attribute) === bound.value + 'Unit'
      );
      if (unit) return unit;
    }
  }
  return null;
}
// data-range-unit: a value in a fixed unit such as degrees; its slider spans the whole range.
const unitFor = input =>
  input.dataset.rangeUnit || unitControl(input)?.value || (/letterSpacing/i.test(binding(input)?.value || '') ? 'em' : 'px');
export function syncSpacingSlider(control) {
  const input = control.querySelector('input[type="number"]'),
    slider = control.querySelector('[data-spacing-range]');
  if (!input || !slider) return;
  const unit = unitFor(input);
  if (control.querySelector('[data-spacing-unit-select]')) {
    const [min, max] = distanceBounds(Number(control.dataset.baseMin), Number(control.dataset.baseMax), unit),
      step = unit === 'px' ? control.dataset.baseStep : 'any';
    if (input.min !== String(min)) input.min = min;
    if (input.max !== String(max)) input.max = max;
    if (input.step !== step) input.step = step;
    control.querySelector('[data-spacing-unit-select]').disabled = input.disabled || input.readOnly;
  }
  const minimum = input.min === '' ? 0 : Number(input.min),
    limit = input.max === '' ? 240 : Number(input.max),
    value = input.value === '' ? minimum : Number(input.value),
    scale = input.dataset.rangeUnit ? {max: limit, step: 1} : spacingSliderBounds(unit, limit, Math.max(0, value));
  const maximum = Math.min(
    limit,
    slider.dataset.unit === unit ? Math.max(scale.max, Number(slider.max) || scale.max) : scale.max
  );
  const step = input.step && input.step !== 'any' ? Number(input.step) : scale.step;
  slider.min = minimum;
  slider.max = Math.max(minimum, maximum);
  slider.step = spacingSliderStep(minimum, value, unit === 'px' || input.dataset.rangeUnit ? step : Math.min(step, scale.step));
  slider.value = value;
  slider.disabled = input.disabled || input.readOnly;
  slider.dataset.unit = unit;
  slider.setAttribute('aria-valuetext', input.value === '' ? t('Automatisch') : `${input.value} ${unit}`);
  slider.style.setProperty(
    '--spacing-progress',
    `${Math.max(0, Math.min(100, ((value - minimum) / (Number(slider.max) - minimum || 1)) * 100))}%`
  );
}
export function decorateSpacingSliders(root, {getUnit = () => undefined} = {}) {
  const doc = root.ownerDocument || root;
  const numbers = [
    ...(root.matches?.('input[type="number"]') ? [root] : []),
    ...root.querySelectorAll('input[type="number"]')
  ];
  for (const input of numbers) {
    if (!eligible(input)) continue;
    const wrapper = doc.createElement('span');
    wrapper.className = 'spacing-range-control';
    wrapper.dataset.spacingRangeControl = '';
    wrapper.dataset.baseMin = input.min || '0';
    wrapper.dataset.baseMax = input.max || '240';
    wrapper.dataset.baseStep = input.step || 'any';
    const slider = doc.createElement('input');
    slider.type = 'range';
    slider.dataset.spacingRange = '';
    const label =
      input.getAttribute('aria-label') ||
      input.closest('label')?.querySelector('span')?.textContent ||
      input.closest('.type-length-field')?.querySelector('label')?.textContent ||
      binding(input)?.value ||
      t('Abstand');
    slider.setAttribute('aria-label', `${label.trim()}: ${t('Schieberegler')}`);
    // Keep the original number first so implicit labels and existing form logic keep their target.
    const bound = binding(input),
      hasUnit = unitControl(input),
      key = bound?.value.split('.').at(-1);
    input.before(wrapper);
    wrapper.append(input, slider);
    if (!hasUnit && bound && (isDistanceKey(key) || input.hasAttribute('data-spacing-input'))) {
      const unit = doc.createElement('select');
      unit.setAttribute(bound.attribute, bound.value + 'Unit');
      unit.dataset.spacingUnitSelect = '';
      unit.setAttribute('aria-label', t('{label}: Einheit', {label: label.trim()}));
      for (const value of distanceUnits) {
        const option = doc.createElement('option');
        option.value = value;
        option.textContent = value;
        unit.append(option);
      }
      unit.value = getUnit(input) || 'px';
      wrapper.append(unit);
      const labelText = input.closest('label')?.querySelector('span:not(.spacing-range-control)');
      if (labelText)
        for (const node of labelText.childNodes)
          if (node.nodeType === 3)
            node.textContent = node.textContent.replace(/\s*\(px\)/g, '').replace(/\(px;\s*/g, '(');
    }
    addAutoToggle(input, wrapper);
    syncSpacingSlider(wrapper);
  }
  for (const wrapper of root.querySelectorAll('[data-spacing-range-control]')) {
    syncAutoToggle(wrapper);
    syncSpacingSlider(wrapper);
  }
}
// "Automatisch" as an explicit state instead of magic numbers (0 = automatisch, −1 = Designvorgabe, 0 = voll).
// The stored value stays the same, so projects and exports are unaffected.
const sentinel = /\s*\((?:px)?[,;]?\s*([−-]?\d+)\s*=\s*([^)]+)\)/;
function addAutoToggle(input, wrapper) {
  const doc = input.ownerDocument,
    field = input.closest('label'),
    span = field?.querySelector('span');
  let auto = input.dataset.autoValue,
    text = input.dataset.autoLabel;
  const match = span && sentinel.exec(span.textContent);
  if (auto === undefined && match) {
    auto = match[1].replace('−', '-');
    const meaning = match[2].trim();
    text = /voll|full/i.test(meaning)
      ? t('Volle Breite')
      : /design/i.test(meaning)
        ? t('Designvorgabe')
        : /gemeinsam|shared/i.test(meaning)
          ? t('Gemeinsamer Wert')
          : /einstellung$/i.test(meaning)
            ? 'Wie ' + meaning.replace(/einstellung$/i, '')
            : t('Automatisch');
  }
  if (auto === undefined || !field) return;
  if (match)
    for (const node of span.childNodes)
      if (node.nodeType === 3)
        node.textContent = node.textContent.replace(
          sentinel,
          wrapper.querySelector('[data-spacing-unit-select]') ? '' : ' (px)'
        );
  const toggle = doc.createElement('label');
  toggle.className = 'config-check auto-check';
  toggle.innerHTML = '<input type="checkbox" data-auto-toggle> ';
  toggle.append(text || t('Automatisch'));
  wrapper.dataset.autoValue = auto;
  field.after(toggle);
  const box = toggle.querySelector('input');
  box.addEventListener('change', () => {
    if (box.checked) {
      if (input.value !== auto) input.dataset.autoPrevious = input.value;
      input.value = auto;
    } else {
      const previous = input.dataset.autoPrevious;
      const max = Number(input.max) || 3000,
        fallback = auto === '-1' ? 16 : max <= 200 ? Math.round(max / 4) : text === t('Volle Breite') ? 1200 : 400;
      input.value =
        previous && previous !== auto ? previous : input.dataset.autoDefault || String(Math.min(max, fallback));
    }
    input.readOnly = false;
    input.dispatchEvent(new doc.defaultView.Event('input', {bubbles: true}));
    input.dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
    syncAutoToggle(wrapper);
    syncSpacingSlider(wrapper);
  });
  syncAutoToggle(wrapper);
}
function syncAutoToggle(wrapper) {
  if (wrapper.dataset.autoValue === undefined) return;
  const input = wrapper.querySelector('input[type="number"]'),
    box = wrapper.closest('label')?.nextElementSibling?.querySelector('[data-auto-toggle]');
  if (!input || !box) return;
  const automatic = Number(input.value) === Number(wrapper.dataset.autoValue);
  box.checked = automatic;
  // readOnly instead of disabled: forms that read values via FormData keep the stored value.
  // Only write on change: re-setting the attribute would wake the MutationObserver again.
  if (input.readOnly !== automatic) input.readOnly = automatic;
  wrapper.classList.toggle('is-automatic', automatic);
  const slider = wrapper.querySelector('[data-spacing-range]');
  if (slider) slider.disabled = automatic;
}
export function bindSpacingSliders(doc, options = {}) {
  const win = doc.defaultView;
  let queued = false,
    destroyed = false;
  const refresh = () => {
    queued = false;
    if (!destroyed && doc.body) decorateSpacingSliders(doc.body, options);
  };
  const schedule = () => {
    if (!queued) {
      queued = true;
      win.queueMicrotask(refresh);
    }
  };
  const relay = event => {
    const slider = event.target.closest?.('[data-spacing-range]');
    if (!slider) {
      if (event.target.matches?.('input[type="number"],select')) schedule();
      return;
    }
    event.stopImmediatePropagation();
    if (slider.disabled) return;
    const wrapper = slider.closest('[data-spacing-range-control]'),
      input = wrapper.querySelector('input[type="number"]');
    input.value = slider.value;
    input.dispatchEvent(new win.Event(event.type, {bubbles: true}));
    if (wrapper.isConnected) syncSpacingSlider(wrapper);
  };
  doc.addEventListener('input', relay, true);
  doc.addEventListener('change', relay, true);
  const observer = new win.MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.target.matches('input[type="number"]')) {
          const wrapper = record.target.closest('[data-spacing-range-control]');
          if (wrapper) syncSpacingSlider(wrapper);
          else decorateSpacingSliders(record.target, options);
        }
        continue;
      }
      for (const node of record.addedNodes)
        if (node.nodeType === 1 && node.isConnected) decorateSpacingSliders(node, options);
    }
  });
  observer.observe(doc.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['value', 'min', 'max', 'step', 'disabled', 'readonly']
  });
  refresh();
  return {
    refresh,
    destroy() {
      destroyed = true;
      observer.disconnect();
      doc.removeEventListener('input', relay, true);
      doc.removeEventListener('change', relay, true);
    }
  };
}
