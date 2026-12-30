import {t} from './i18n.mjs';
import {esc} from './core.mjs';
import {paletteSwatches} from './inspector-quick.mjs';
import {sameColor} from './palette-swatches.mjs';

// "Schnell gestalten" for sections and for a selected column (cell), plus "Inhalte in den Spalten"
// for Flex/Grid containers. Same chips as for elements; `scope` decides what a chip changes.
const chip = (label, values, active, {scope = 'target', title = ''} = {}) =>
  `<button type="button" class="quick-chip" data-action="quick-set" data-quick-scope="${scope}" data-quick='${esc(JSON.stringify(values))}' aria-pressed="${active}"${title ? ` title="${esc(title)}"` : ''}>${label}</button>`;
const swatch = (values, current, name, scope) => {
  const value = values.background;
  return `<button type="button" class="quick-swatch" data-action="quick-set" data-quick-scope="${scope}" data-quick='${esc(JSON.stringify(values))}' aria-pressed="${value ? sameColor(current, value) : !current}" title="${esc(name)}" aria-label="${esc(name)}"><i style="${value ? `background:${esc(value)}` : ''}" class="${value ? '' : 'is-auto'}"></i></button>`;
};
const row = (label, chips) =>
  `<div class="quick-row"><span class="quick-label">${label}</span><div class="quick-chips" role="group" aria-label="${esc(label)}">${chips}</div></div>`;
const block = (title, rows) =>
  `<section class="inspector-quick" aria-label="${esc(title)}"><h3 class="panel-section-label">${title.toUpperCase()}</h3>${rows.join('')}</section>`;
const px = (target, key) => ((target[`${key}Unit`] || 'px') === 'px' ? Number(target[key]) || 0 : null);
const backgroundRow = (target, settings, scope) =>
  row(
    t('Hintergrund'),
    swatch({background: ''}, target.background, t('Kein Hintergrund'), scope) +
      paletteSwatches(settings)
        .map(entry => swatch({background: entry.color, backgroundType: 'color'}, target.background, entry.name, scope))
        .join('')
  );
const steps = (target, key, list, scope, extra = {}) =>
  list
    .map(([label, value]) => chip(label, {...extra, [key]: value, [`${key}Unit`]: 'px'}, px(target, key) === value, {scope, title: `${value} px`}))
    .join('');

export function sectionQuickControls(section, {settings = {}} = {}) {
  if (!section) return '';
  const scope = 'section',
    padding = (section.paddingMode || 'all') === 'all' ? px(section, 'padding') : null,
    rows = [backgroundRow(section, settings, scope)];
  rows.push(
    row(
      t('Innenabstand'),
      [
        ['0', 0],
        ['S', 24],
        ['M', 56],
        ['L', 96],
        ['XL', 140]
      ]
        .map(([label, value]) => chip(label, {paddingMode: 'all', padding: value, paddingUnit: 'px'}, padding === value, {scope, title: t('{value} px rundum', {value})}))
        .join('')
    )
  );
  rows.push(
    row(
      t('Abstand der Elemente'),
      steps(section, 'gap', [
        ['0', 0],
        ['S', 8],
        ['M', 16],
        ['L', 24],
        ['XL', 40]
      ], scope)
    )
  );
  if (['section', 'full-width'].includes(section.kind))
    rows.push(
      row(
        t('Breite'),
        chip(t('Inhaltsbreite'), {kind: 'section'}, section.kind === 'section', {scope}) +
          chip(t('Volle Breite'), {kind: 'full-width'}, section.kind === 'full-width', {scope})
      )
    );
  return block(t('Schnell gestalten'), rows);
}

export function cellStyleQuick(cell, {settings = {}} = {}) {
  if (!cell) return '';
  const padding = (cell.paddingMode || 'all') === 'all' ? px(cell, 'padding') : null,
    radius = (cell.radiusMode || 'all') === 'all' ? Number(cell.radius) || 0 : null,
    shadow = cell.shadowEnabled === true;
  return block(t('Schnell gestalten'), [
    backgroundRow(cell, settings, 'target'),
    row(
      t('Innenabstand'),
      [
        ['0', 0],
        ['S', 8],
        ['M', 16],
        ['L', 32],
        ['XL', 56]
      ]
        .map(([label, value]) => chip(label, {paddingMode: 'all', padding: value, paddingUnit: 'px'}, padding === value, {title: t('{value} px rundum', {value})}))
        .join('')
    ),
    row(
      t('Rundung'),
      [
        ['0', 0],
        ['S', 6],
        ['M', 12],
        ['L', 24],
        ['XL', 48]
      ]
        .map(([label, value]) => chip(label, {radiusMode: 'all', radius: value}, radius === value, {title: `${value} px`}))
        .join('')
    ),
    row(
      t('Schatten'),
      chip(t('Aus'), {shadowEnabled: false}, !shadow) +
        chip(t('Weich'), {shadowEnabled: true, shadowX: 0, shadowY: 8, shadowBlur: 24, shadowSpread: 0, shadowInset: false, shadowColor: '#0000002e'}, shadow && Number(cell.shadowBlur) === 24) +
        chip(t('Stark'), {shadowEnabled: true, shadowX: 0, shadowY: 18, shadowBlur: 44, shadowSpread: 0, shadowInset: false, shadowColor: '#00000047'}, shadow && Number(cell.shadowBlur) === 44)
    )
  ]);
}

export {textAlign};
// Which cell key moves content up/down and which left/right depends on the column's direction; in a
// reversed direction start and end swap on the main axis (as in the detailed select).
export function cellAxes(cell = {}) {
  const column = (cell.cellDirection || 'column').startsWith('column');
  return {vertical: column ? 'cellJustify' : 'cellAlign', horizontal: column ? 'cellAlign' : 'cellJustify', reverse: (cell.cellDirection || '').endsWith('reverse'), column};
}
// The value for a visual place ("flex-start" = top/left) on one axis of this cell.
export function axisValue(cell, axis, place) {
  const {column, reverse} = cellAxes(cell),
    main = (axis === 'vertical') === column;
  if (!main || !reverse || !['flex-start', 'flex-end'].includes(place)) return place;
  return place === 'flex-start' ? 'flex-end' : 'flex-start';
}
const verticalChoices = [
  ['flex-start', t('Oben')],
  ['center', t('Mitte')],
  ['flex-end', t('Unten')]
];
const textAlign = {'flex-start': 'left', center: 'center', 'flex-end': 'right'};
const horizontalChoices = [
  ['flex-start', t('Links')],
  ['center', t('Mitte')],
  ['flex-end', t('Rechts')]
];

// Layout tab of a selected column: how its content sits inside it.
export function cellLayoutQuick(cell) {
  if (!cell) return '';
  const {vertical, horizontal} = cellAxes(cell);
  return block(t('Inhalte positionieren'), [
    row(
      t('Ausrichtung vertikal'),
      verticalChoices
        .map(([place, label]) => {
          const value = axisValue(cell, 'vertical', place);
          return chip(label, {[vertical]: value}, cell[vertical] === value);
        })
        .join('')
    ),
    // Each horizontal position moves the elements and aligns their text together.
    row(
      t('Ausrichtung horizontal'),
      horizontalChoices
        .map(([place, label]) => {
          const value = axisValue(cell, 'horizontal', place),
            text = textAlign[place];
          return chip(label, {[horizontal]: value, align: text}, cell[horizontal] === value && (cell.align || 'left') === text);
        })
        .join('')
    ),
    row(
      t('Abstand'),
      steps(cell, 'cellGap', [
        ['0', 0],
        ['S', 8],
        ['M', 16],
        ['L', 24],
        ['XL', 40]
      ], 'target')
    )
  ]);
}

// Flex/Grid container: place the content of all its columns at once.
export function containerCellsQuick(cells = []) {
  if (!cells.length) return '';
  const button = (axis, value, label) =>
    `<button type="button" class="quick-chip" data-action="cells-align" data-axis="${axis}" data-value="${value}" aria-pressed="${cells.every(cell => cell[cellAxes(cell)[axis]] === axisValue(cell, axis, value) && (axis === 'vertical' || (cell.align || 'left') === textAlign[value]))}">${label}</button>`;
  return (
    row(t('Ausrichtung vertikal'), verticalChoices.map(([value, label]) => button('vertical', value, label)).join('')) +
    row(t('Ausrichtung horizontal'), horizontalChoices.map(([value, label]) => button('horizontal', value, label)).join(''))
  );
}
