import {t} from './i18n.mjs';
import {deviceVisibilityControls} from './device-visibility.mjs';
import {stackInspector, stackPlacementControls} from './stack-ui.mjs';
import {contentSliderControls, contentSliderStyleControls, contentSliderMotionControls} from './content-slider-ui.mjs';
import {panelMode} from './content-panels.mjs';
import {layoutCells, gridArea, gridPresets} from './layout-containers.mjs';
import {containerControls} from './layout-container-ui.mjs';
import {sectionBackgroundControls} from './section-background-ui.mjs';
import {spacingControls, frameControls} from './box-model-ui.mjs';
import {shadowControls} from './visual-effects-ui.mjs';
import {styleGroup} from './inspector-groups.mjs';
import {elementHeightControls} from './element-height-ui.mjs';
const esc = v =>
  String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const directions = [
  ['column', t('↓ Untereinander')],
  ['row', t('→ Nebeneinander')],
  ['column-reverse', t('↑ Umgekehrt')],
  ['row-reverse', t('← Umgekehrt')]
];
const distributions = [
  ['space-between', t('Mit Abstand dazwischen')],
  ['space-around', t('Mit Abstand außen und dazwischen')],
  ['space-evenly', t('Gleichmäßig verteilen')]
];
function cellContentControls(cell, {select, input}) {
  const column = cell.cellDirection.startsWith('column'),
    reverse = cell.cellDirection.endsWith('reverse');
  const positions = (first, last, flipped = false) => [
    [flipped ? 'flex-end' : 'flex-start', first],
    ['center', t('Mittig')],
    [flipped ? 'flex-start' : 'flex-end', last]
  ];
  const vertical = column ? 'cellJustify' : 'cellAlign',
    horizontal = column ? 'cellAlign' : 'cellJustify';
  const verticalOptions = [
    ...positions(t('Oben'), t('Unten'), column && reverse),
    ...(column ? distributions : [['stretch', t('Strecken')]])
  ];
  const horizontalOptions = [
    ...positions(t('Links'), t('Rechts'), !column && reverse),
    ...(column ? [['stretch', t('Strecken')]] : distributions)
  ];
  return `<div class="panel-section-label">${t('INHALTE VERTIKAL AUSRICHTEN')}</div>${select(t('Vertikale Ausrichtung'), 'element.' + vertical, cell[vertical], verticalOptions)}<p class="small-note">${t('Bestimmt die Position der Inhalte innerhalb dieser Spalte. Für eine sichtbare Verteilung braucht die Spalte freie Höhe.')}</p>${input(t('Abstand zwischen Inhalten (px)'), 'cellGap', cell.cellGap, 'number', 'min="0" max="160"')}<details class="flex-advanced" data-cell-content-options><summary>${t('Weitere Inhalts-Einstellungen')}</summary>${select(t('Richtung der Inhalte'), 'element.cellDirection', cell.cellDirection, directions)}${select(t('Horizontale Ausrichtung'), 'element.' + horizontal, cell[horizontal], horizontalOptions)}${select(
    t('Textausrichtung'),
    'element.align',
    cell.align,
    [
      ['left', t('Links')],
      ['center', t('Mitte')],
      ['right', t('Rechts')]
    ]
  )}</details>`;
}
export function layoutInspector(e, cell, {field, select, colorField, corners, active, device, section, settingsIcon = ''}) {
  if (e.type === 'stack-container') return stackInspector(e, {field, select, colorField, active, device, section});
  const target = cell || e,
    grid = e.type === 'grid-container',
    slider = e.type === 'content-slider',
    cells = layoutCells(e, section.elements);
  const panel = (id, content) =>
    `<div class="inspector-panel" role="tabpanel" id="inspector-panel-${id}" aria-labelledby="inspector-tab-${id}" ${active === id ? '' : 'hidden'}>${content}</div>`;
  const input = (label, key, value, type = 'number', extra = '') => field(label, 'element.' + key, value, type, extra);
  const area = grid && cell ? gridArea(cell, e) : null;
  const gridPosition = area
    ? `<div class="panel-section-label">${t('FLÄCHE IM GRID')}</div><div class="field-row">${input(t('Startspalte'), 'cellColumn', area.cellColumn, 'number', `min="1" max="${e.containerColumns}"`)}${input(t('Startzeile'), 'cellRow', area.cellRow, 'number', `min="1" max="${e.containerRows}"`)}</div><div class="field-row">${input(t('Spalten breit'), 'cellWidth', area.cellWidth, 'number', `min="1" max="${e.containerColumns}"`)}${input(t('Zeilen hoch'), 'cellHeight', area.cellHeight, 'number', `min="1" max="${25 - area.cellRow}"`)}</div>`
    : '';
  let layout = cell
    ? input(t('Name im Editor'), 'name', cell.name, 'text')
    : input(t('Name im Editor'), 'name', e.name, 'text') +
      (slider ? contentSliderControls(e, section, {field}) : containerControls(e, {field, select, device})) +
      `<div class="panel-section-label">${t('SICHTBARKEIT')}</div>${deviceVisibilityControls(e)}`;
  if (grid && !cell)
    layout += `<label class="config-check"><input type="checkbox" data-field="element.containerAutoRows" ${e.containerAutoRows ? 'checked' : ''}> ${t('Zeilen an Inhalt anpassen')}</label><p class="small-note">${t('Bei aktiver Option ist die Zeilenhöhe eine Mindesthöhe. Längere Inhalte vergrößern die Zeile.')}</p>`;
  if (cell) {
    if (slider)
      layout += `<p class="small-note slider-height-hint"><strong>${t('Höhe:')}</strong> ${t('gilt für den ganzen Slider. Den Slider selbst auswählen (oben im Pfad), dann am Griff ↕ ziehen oder unter Stil → Größe einstellen.')}</p>`;
    if (grid)
      layout += `<div class="panel-section-label">${t('SCROLLEN')}</div><label class="config-check"><input type="checkbox" data-field="element.cellScroll" ${cell.cellScroll ? 'checked' : ''}> ${t('Scrollen in dieser Spalte erlauben')}</label><p class="small-note">${t('Standardmäßig werden überstehende Inhalte abgeschnitten. Bei aktivem Scrollen erscheinen Scrollbalken, sobald der Inhalt größer als die Spalte ist.')}</p>`;
    layout +=
      cellContentControls(cell, {select, input}) +
      (grid
        ? select(t('Spalte im Grid vertikal ausrichten'), 'element.cellSelf', cell.cellSelf, [
            ['auto', t('Vom Grid übernehmen')],
            ['stretch', t('Strecken')],
            ['start', t('Oben')],
            ['center', t('Mitte')],
            ['end', t('Unten')]
          ])
        : '');
  } else if (!slider) {
    if (grid)
      layout += `<div class="grid-preset-choices">${Object.entries(gridPresets)
        .map(([id, p]) => `<button type="button" class="btn btn-outline" data-grid-preset="${id}">${p.label}</button>`)
        .join(
          ''
        )}</div><div class="grid-blueprint" style="--blueprint-cols:${e.containerColumns};--blueprint-rows:${e.containerRows}" aria-label="${t('Grid-Übersicht')}">${cells
        .map(c => {
          const a = gridArea(c, e);
          return `<button type="button" data-layout-cell="${c.slot}" style="grid-column:${a.cellColumn}/span ${a.cellWidth};grid-row:${a.cellRow}/span ${a.cellHeight}" title="${esc(c.name)}">${c.slot + 1}</button>`;
        })
        .join(
          ''
        )}</div><button class="btn btn-wide btn-soft" data-action="grid-add-cell">${t('+ Spalte hinzufügen')}</button><label class="config-check"><input type="checkbox" data-field="element.containerOverlap" ${e.containerOverlap ? 'checked' : ''}> ${t('Überlappende Flächen erlauben')}</label><p class="small-note">${t('Am Namensgriff verschieben. Rechts die Breite, unten die Höhe und an der Ecke beides ziehen. Beim Aufziehen teilen sich benachbarte Spalten zunächst den Platz. Erreicht ein Nachbar seine Mindestgröße, weicht er nach unten aus. Der Container wächst bei Bedarf bis zu 24 Rasterzeilen. In gemischten Zeilen bleiben die Rasterbreiten unverändert. Pfeiltasten bewegen, Umschalt + Pfeil ändert die Größe. Escape verwirft den Zug.')}</p>`;
    layout += `${!grid && cells.some(c => c.cellFlexWidth) ? `<p class="small-note">${t('Ziehe die Trennlinie zwischen zwei Spalten. Nur dieses Spaltenpaar wird angepasst, auch nach einem Umbruch.')}</p><button type="button" class="btn btn-wide btn-quiet" data-action="flex-reset-cell-widths">${t('Alle Spalten auf Standardbreite')}</button>` : ''}<div class="panel-section-label">${t('SPALTEN BEARBEITEN')}</div><div class="layout-cell-list">${cells.map(c => `<button class="btn btn-outline" data-layout-cell="${c.slot}">${t('Spalte')} ${c.slot + 1} <span>${!grid && c.cellFlexWidth ? c.cellFlexWidth + ' %' : '→'}</span></button>`).join('')}</div>${!grid ? `<button type="button" class="btn btn-wide btn-soft flex-add-button" data-action="flex-add-cell" ${cells.length >= 96 ? 'disabled' : ''}>${t('+ Spalte hinzufügen')}</button><p class="small-note">${cells.length === 1 ? t('1 Spalte insgesamt') : t('{count} Spalten insgesamt', {count: cells.length})} · ${e.containerColumns === 1 ? t('1 Standardspalte pro Zeile.') : t('{count} Standardspalten pro Zeile.', {count: e.containerColumns})} ${cells.some(c => c.cellFlexWidth) ? t('Eigene Spaltenbreiten bestimmen den Umbruch. Ziehe die Griffe direkt an den Spalten, um ihre Breite anzupassen.') : t('Weitere Spalten beginnen automatisch eine neue Zeile.')}</p>` : ''}`;
  }
  const colors =
    colorField(t('Fließtextfarbe'), 'element.color', target.color) +
    colorField(t('Überschriftenfarbe'), 'element.headingColor', target.headingColor) +
    colorField(t('Linkfarbe'), 'element.linkColor', target.linkColor) +
    colorField(t('Linkfarbe bei Hover'), 'element.linkHoverColor', target.linkHoverColor);
  const style =
    (slider && !cell && ['accordion', 'tabs'].includes(panelMode(e))
      ? styleGroup(
          panelMode(e) === 'tabs' ? 'Reiter & Inhalt' : 'Einträge',
          colorField(panelMode(e) === 'tabs' ? t('Reiter · Hintergrund') : t('Kopfzeile · Hintergrund'), 'element.panelHeaderBackground', e.panelHeaderBackground) +
            colorField(panelMode(e) === 'tabs' ? t('Reiter · Text') : t('Kopfzeile · Text'), 'element.panelHeaderColor', e.panelHeaderColor) +
            colorField(panelMode(e) === 'tabs' ? t('Aktiver Reiter · Hintergrund') : t('Geöffnet · Hintergrund'), 'element.panelActiveBackground', e.panelActiveBackground) +
            colorField(panelMode(e) === 'tabs' ? t('Aktiver Reiter · Text') : t('Geöffnet · Text'), 'element.panelActiveColor', e.panelActiveColor) +
            colorField(t('Inhalt · Hintergrund'), 'element.panelContentBackground', e.panelContentBackground) +
            colorField(t('Inhalt · Text'), 'element.panelContentColor', e.panelContentColor) +
            colorField(t('Trennlinie'), 'element.panelBorderColor', e.panelBorderColor) +
            input(panelMode(e) === 'tabs' ? t('Abstand der Reiter (px)') : t('Abstand der Einträge (px)'), 'panelGap', e.panelGap || 0, 'number', 'min="0" max="48"') +
            input(panelMode(e) === 'tabs' ? t('Ecken des Inhalts (px)') : t('Ecken (px)'), 'panelRadius', e.panelRadius || 0, 'number', 'min="0" max="40"') +
            (panelMode(e) === 'tabs'
              ? input(t('Ecken der Reiter (px, 999 = Pille)'), 'panelTabRadius', e.panelTabRadius || 0, 'number', 'min="0" max="999"')
              : '')
        )
      : '') +
    (slider && !cell && panelMode(e) === 'slider'
      ? styleGroup('Slider-Navigation', contentSliderStyleControls(e, {field, select, colorField}))
      : '') +
    // A modal is only its button on the page: a height makes no sense there.
    (slider && !cell && panelMode(e) === 'modal' ? '' : styleGroup('Größe', elementHeightControls(target, {field, select}))) +
    styleGroup('Hintergrund', sectionBackgroundControls(target, 'element', device), false) +
    styleGroup('Farben', colors) +
    styleGroup('Rahmen', frameControls(target), false) +
    (slider && !cell && ['accordion', 'tabs'].includes(panelMode(e))
      ? ''
      : styleGroup('Rundungen', corners ? corners(target) : input(t('Rundung (px)'), 'radius', target.radius, 'number', 'min="0" max="80"'))) +
    styleGroup('Schatten', shadowControls(target, {field, label: cell ? t('Spaltenschatten') : t('Containerschatten')}), false) +
    styleGroup('Abstände', spacingControls(target), false) +
    (grid && cell
      ? styleGroup(
          'Scrollbalken',
          colorField(t('Scrollbalkenfarbe'), 'element.cellScrollbarColor', cell.cellScrollbarColor) +
            colorField(t('Hintergrund der Scrollspur'), 'element.cellScrollbarTrackColor', cell.cellScrollbarTrackColor)
        )
      : '');
  let advanced = cell
    ? gridPosition + `<p class="small-note">${t('Ausrichtung und Anordnung der Inhalte findest du unter Layout.')}</p>`
    : slider
      ? (panelMode(e) === 'slider' ? contentSliderMotionControls(e, {field, select}) : '')
      : '';
  if (!cell)
    advanced +=
      section.elements.find(parent => parent.id === e.parentId)?.type === 'stack-container'
        ? stackPlacementControls(e, {field})
        : e.parentId
          ? `<p class="small-note">${t('Dieser Container liegt in einem übergeordneten Layout.')}</p>`
          : `<div class="panel-section-label">${t('POSITION IM ABSCHNITT')}</div><div class="field-row">${input(t('Startspalte'), 'col', e.col, 'number', 'min="1" max="12"')}${input(t('Breite'), 'span', e.span, 'number', 'min="1" max="12"')}</div><div class="field-row">${input(t('Startzeile'), 'row', e.row, 'number', 'min="1" max="100"')}${input(t('Höhe (Zeilen)'), 'rows', e.rows, 'number', 'min="1" max="30"')}</div>`;
  return `<div class="inspector-header"><div class="panel-heading"><div><span class="overline">${t('FEINSCHLIFF')}</span><h2>${t('Eigenschaften')}</h2></div>${settingsIcon}</div><div class="inspector-tabs" role="tablist" aria-label="${t('Layout bearbeiten')}">${[
    ['content', t('Layout')],
    ['style', t('Stil')],
    ['motion', t('Erweitert')]
  ]
    .map(
      ([id, label]) =>
        `<button role="tab" id="inspector-tab-${id}" data-inspector-tab="${id}" aria-controls="inspector-panel-${id}" aria-selected="${active === id}" tabindex="${active === id ? 0 : -1}" class="${active === id ? 'active' : ''}">${label}</button>`
    )
    .join(
      ''
    )}</div></div><div class="inspector-body"><div class="selected-type"><div><strong>${esc(target.name)}</strong><small>${device === 'desktop' ? 'Desktop' : device === 'tablet' ? 'Tablet' : t('Mobil')} · ${cell ? t('einzelner Bereich') : t('Hauptcontainer')}</small></div></div>${cell ? `<button class="btn btn-wide btn-quiet" data-action="layout-parent">${t('↑ Zum Hauptcontainer')}</button>` : ''}${panel('content', layout)}${panel('style', style)}${panel('motion', advanced)}</div>`;
}
