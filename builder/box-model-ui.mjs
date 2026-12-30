import {t} from './i18n.mjs';
import {boxSides, normalizeFrame, spacingUnits} from './box-model.mjs';
import {colorControl} from './color-picker.mjs';
import {gradientEditorMarkup} from './gradient-editor.mjs';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
const bind = (scope, key, wizard) => (wizard ? `name="${key}"` : `data-field="${scope}.${key}"`);
const number = (label, key, value, scope, wizard, max = 240) =>
  `<label class="field"><span>${label}</span><input type="number" ${bind(scope, key, wizard)} value="${value}" min="0" max="${max}"></label>`;
const select = (label, key, value, items, scope, wizard) =>
  `<label class="field"><span>${label}</span><select ${bind(scope, key, wizard)}>${items.map(([id, label]) => `<option value="${id}" ${id === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`;
export function frameControls(
  target,
  {
    scope = 'element',
    prefix = 'frame',
    wizard = false,
    title = 'Rahmen',
    gradient = scope === 'settings' ||
      scope === 'section' ||
      ['flex-container', 'grid-container', 'layout-cell'].includes(target.type)
  } = {}
) {
  const f = normalizeFrame(target, prefix),
    enabled = f[prefix + 'Enabled'],
    mode = f[prefix + 'Mode'],
    supportsGradient = gradient,
    paint = supportsGradient && f[prefix + 'Paint'] === 'gradient';
  const header =
    '<div class="panel-section-label">' +
    esc(title.toUpperCase()) +
    '</div><label class="config-check"><input type="checkbox" ' +
    bind(scope, prefix + 'Enabled', wizard) +
    (enabled ? ' checked' : '') +
    `> ${t('Rahmen gestalten')}</label>`;
  const root = '<div class="frame-controls" data-frame-controls="' + prefix + '" data-frame-scope="' + scope + '">';
  if (!enabled) return root + header + '<div data-frame-body hidden></div></div>';
  const panel = side => {
    const key = prefix + side;
    return (
      number(t('Rahmenbreite (px)'), key + 'Width', f[key + 'Width'], scope, wizard, 40) +
      (paint
        ? ''
        : select(
            t('Linienart'),
            key + 'Style',
            f[key + 'Style'],
            [
              ['solid', t('Durchgezogen')],
              ['dashed', t('Gestrichelt')],
              ['dotted', t('Gepunktet')],
              ['double', t('Doppelt')],
              ['none', t('Ohne Linie')]
            ],
            scope,
            wizard
          ) +
          colorControl(t('Rahmenfarbe'), key + 'Color', f[key + 'Color'], wizard, '#dedce5', {
            scope,
            idPrefix: scope + '-' + (target.id || 'design') + '-' + prefix + '-' + (side || 'all')
          }))
    );
  };
  const all = '<div data-frame-all ' + (mode === 'all' ? '' : 'hidden') + '>' + panel('') + '</div>';
  const sides =
    '<div data-frame-sides ' +
    (mode === 'sides' ? '' : 'hidden') +
    `><div class="frame-side-picker" role="group" aria-label="${t('Rahmenseite auswählen')}">` +
    boxSides
      .map(
        ([side, label], index) =>
          '<button type="button" data-frame-side="' +
          side +
          '" aria-pressed="' +
          (index === 0) +
          '" title="' +
          label +
          '">' +
          label +
          '</button>'
      )
      .join('') +
    '<span aria-hidden="true">□</span></div>' +
    boxSides
      .map(
        ([side, label], index) =>
          '<div data-frame-panel="' +
          side +
          '" ' +
          (index ? 'hidden' : '') +
          '><strong>' +
          label +
          '</strong>' +
          panel(side) +
          '</div>'
      )
      .join('') +
    '</div>';
  const fill = supportsGradient
    ? select(
        t('Rahmenfüllung'),
        prefix + 'Paint',
        f[prefix + 'Paint'],
        [
          ['color', t('Farbe')],
          ['gradient', t('Farbverlauf')]
        ],
        scope,
        wizard
      )
    : '';
  const editor = paint
    ? '<div class="frame-gradient-controls">' +
      select(
        t('Verlaufsart'),
        prefix + 'GradientMode',
        f[prefix + 'GradientMode'],
        [
          ['linear', t('Linear')],
          ['radial', t('Radial')]
        ],
        scope,
        wizard
      ) +
      gradientEditorMarkup(prefix, {...target, ...f}, wizard) +
      (f[prefix + 'GradientMode'] === 'radial'
        ? ''
        : number(t('Richtung (Grad)'), prefix + 'GradientAngle', f[prefix + 'GradientAngle'], scope, wizard, 360)) +
      '</div>'
    : '';
  return (
    root +
    header +
    '<div data-frame-body>' +
    select(
      t('Rahmenseiten'),
      prefix + 'Mode',
      mode,
      [
        ['all', t('Alle Seiten gleich')],
        ['sides', t('Seiten einzeln gestalten')]
      ],
      scope,
      wizard
    ) +
    fill +
    all +
    sides +
    editor +
    '</div></div>'
  );
}
export function spacingControls(e, {scope = 'element', includePadding = true} = {}) {
  const length = (label, key, max = 240) => {
    const id = `spacing-${scope}-${e.id || 'layout'}-${key}`,
      name = key.startsWith('margin') ? t('Außen {side}', {side: label.toLowerCase()}) : t('Innen {side}', {side: label.toLowerCase()}),
      unit = e[key + 'Unit'] || 'px',
      value = e[key] || 0,
      {max: sliderMax, step} = spacingSliderBounds(unit, max, value);
    return `<div class="spacing-length field" data-responsive-group data-spacing-control><div class="spacing-length-heading"><label id="${esc(id)}-label" for="${esc(id)}">${esc(label)}</label><span data-spacing-origin></span></div><div class="spacing-length-input"><input type="range" data-spacing-slider data-spacing-unit="${unit}" min="0" max="${sliderMax}" step="${spacingSliderStep(0, value, step)}" value="${value}" aria-label="${esc(name)}: ${t('Schieberegler')}" aria-valuetext="${value} ${unit}" style="--spacing-progress:${Math.min(100, (value / sliderMax) * 100)}%"><input id="${esc(id)}" type="number" data-spacing-number ${bind(scope, key, false)} value="${value}" min="0" max="${max}" step="any" aria-label="${esc(name)}"><select ${bind(scope, key + 'Unit', false)} aria-label="${esc(name)}: ${t('Einheit')}">${spacingUnits.map(option => `<option value="${option}" ${unit === option ? 'selected' : ''}>${option}</option>`).join('')}</select></div></div>`;
  };
  return (
    '<div class="spacing-controls">' +
    (includePadding
      ? `<section class="spacing-section" aria-label="${t('Innenabstand')}"><h4>${t('Innenabstand')}</h4>` +
        select(
          t('Abstand je Seite'),
          'paddingMode',
          e.paddingMode || 'all',
          [
            ['all', t('Alle Seiten gleich')],
            ['sides', t('Seiten einzeln')]
          ],
          scope,
          false
        ) +
        '<div data-padding-all ' +
        (e.paddingMode === 'sides' ? 'hidden' : '') +
        '>' +
        length(t('Alle Seiten'), 'padding', scope === 'section' ? 160 : 80) +
        '</div><div class="box-side-fields" data-padding-sides ' +
        (e.paddingMode === 'sides' ? '' : 'hidden') +
        '>' +
        boxSides.map(([side, label]) => length(label, 'padding' + side)).join('') +
        '</div></section>'
      : '') +
    `<section class="spacing-section" aria-label="${t('Außenabstand')}"><h4>${t('Außenabstand')}</h4><div class="box-side-fields">` +
    boxSides.map(([side, label]) => length(label, 'margin' + side)).join('') +
    '</div></section></div>'
  );
}
export function spacingSliderBounds(unit, max, value = 0) {
  const relative = ['rem', 'em'].includes(unit),
    limit = unit === 'px' ? max : Math.min(max, relative ? 10 : 100);
  return {
    max: Math.min(max, Math.max(limit, Math.ceil(Number(value) || 0))),
    step: unit === 'px' ? 1 : relative ? 0.05 : 0.5
  };
}
export function spacingSliderStep(min, value, preferred) {
  const steps = (value - min) / preferred;
  if (Number.isFinite(steps) && Math.abs(steps - Math.round(steps)) < 1e-7) return preferred;
  const precision = number => (Number(number).toFixed(8).replace(/0+$/, '').split('.')[1] || '').length;
  return Math.min(preferred, Number('1e-' + Math.max(precision(min), precision(value))));
}
export function syncSpacingControls(root) {
  for (const row of root?.querySelectorAll('[data-spacing-control]') || []) {
    const number = row.querySelector('[data-spacing-number]'),
      slider = row.querySelector('[data-spacing-slider]'),
      unit = row.querySelector('select').value,
      value = Number(number.value) || 0,
      {max, step} = spacingSliderBounds(unit, Number(number.max), value);
    slider.max = slider.dataset.spacingUnit === unit ? Math.max(max, Number(slider.max) || max) : max;
    slider.dataset.spacingUnit = unit;
    slider.step = spacingSliderStep(0, value, step);
    slider.value = value;
    slider.setAttribute('aria-valuetext', `${value} ${unit}`);
    slider.style.setProperty(
      '--spacing-progress',
      `${Math.max(0, Math.min(100, (value / Number(slider.max)) * 100))}%`
    );
  }
}
export function bindBoxControls(doc) {
  const slide = event => {
    const slider = event.target.closest('[data-spacing-slider]');
    if (!slider) return;
    const number = slider.closest('[data-spacing-control]').querySelector('[data-spacing-number]');
    number.value = slider.value;
    number.dispatchEvent(new doc.defaultView.Event(event.type, {bubbles: true}));
  };
  doc.addEventListener('input', slide);
  doc.addEventListener('change', slide);
  doc.addEventListener('click', event => {
    const button = event.target.closest('[data-frame-side]');
    if (!button) return;
    const root = button.closest('[data-frame-controls]');
    for (const item of root.querySelectorAll('[data-frame-side]'))
      item.setAttribute('aria-pressed', String(item === button));
    for (const panel of root.querySelectorAll('[data-frame-panel]'))
      panel.hidden = panel.dataset.framePanel !== button.dataset.frameSide;
  });
  doc.addEventListener('input', event => {
    const key =
        event.target.name || event.target.dataset.field?.split('.').at(-1) || event.target.dataset.navField || '',
      root = event.target.closest('[data-frame-controls]');
    if (root) {
      if (key.endsWith('Enabled')) root.querySelector('[data-frame-body]').hidden = !event.target.checked;
      if (key === root.dataset.frameControls + 'Mode') {
        root.querySelector('[data-frame-all]').hidden = event.target.value !== 'all';
        root.querySelector('[data-frame-sides]').hidden = event.target.value !== 'sides';
      }
    }
    const spacing = event.target.closest('.spacing-controls');
    if (spacing && key === 'paddingMode') {
      spacing.querySelector('[data-padding-all]').hidden = event.target.value === 'sides';
      spacing.querySelector('[data-padding-sides]').hidden = event.target.value !== 'sides';
    }
    if (spacing) syncSpacingControls(spacing);
  });
}
