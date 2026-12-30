import {t} from './i18n.mjs';
import {hideOnAttribute} from './device-visibility.mjs';
import {distanceCSS} from './distance-units.mjs';
import {renderContentSlider} from './content-slider.mjs';
import {renderTextEffectDefinitions} from './text-effects.mjs';
import {hexColor} from './colors.mjs';
import {stackStyle, isStackChild} from './stack-layout.mjs';
import {elementBoxStyle} from './element-style.mjs';
import {
  isContainer,
  flexCellStyle,
  layoutTextColorStyle,
  containerStyle,
  layoutCells,
  gridArea
} from './layout-containers.mjs';
import {renderSectionBackground} from './section-background.mjs';
import {motionAttributes} from './motion-effects.mjs';
import {elementHeightKind, elementHeightValue} from './element-height.mjs';
import {fittedMedia, tiltedMedia, elementBlends} from './visual-effects.mjs';
import {swapsImage} from './image-swap.mjs';
export const cellScrollStyle = cell =>
  `--cell-overflow:${cell.cellScroll === true ? 'auto' : 'hidden'};--cell-scrollbar-thumb:${cell.cellScrollbarColor ? hexColor(cell.cellScrollbarColor) : 'var(--primary)'};--cell-scrollbar-track:${cell.cellScrollbarTrackColor ? hexColor(cell.cellScrollbarTrackColor) : 'transparent'};`;
export function gridCellWidthStyle(cell, important = false) {
  const width = cell.cellGridWidth ?? 100,
    offset = cell.cellGridOffset ?? 0;
  if (width === 100 && !offset && !important) return '';
  const priority = important ? '!important' : '';
  return `width:${width === 100 ? 'auto' : width + '%'}${priority};left:${offset ? offset + '%' : 'auto'}${priority};justify-self:${width === 100 ? 'stretch' : 'start'};`;
}
// Marks columns that lay out their content side by side; the website CSS cannot see inline styles
// (the export and the preview move them into classes).
const cellRowClass = cell => (String(cell.cellDirection || '').startsWith('row') ? ' cell-row' : '');
export function cellStyle(cell) {
  return (
    elementBoxStyle({...cell, type: 'flex-container', customRadius: true}) +
    layoutTextColorStyle(cell, true) +
    `flex-direction:${cell.cellDirection};flex-wrap:${cell.cellWrap || 'nowrap'};align-items:${cell.cellAlign};justify-content:${cell.cellJustify};gap:${distanceCSS(cell, 'cellGap')};text-align:${cell.align};color:${cell.color || 'inherit'};z-index:${cell.cellLayer};align-self:${cell.cellSelf};${cellScrollStyle(cell)}`
  );
}
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
export function renderElements(section, settings, {editing = false, selected = '', headingId = '', renderContent}) {
  const render = (e, depth = 0) => {
    if (depth > 200) return '';
    let content;
    if (e.type === 'content-slider') {
      content =
        renderSectionBackground(e, editing) +
        renderContentSlider(e, {
          editing,
          esc,
          cells: layoutCells(e, section.elements),
          renderSlide: cell => {
            const children = section.elements.filter(child => child.parentId === e.id && child.slot === cell.slot);
            return `<div class="layout-cell layout-wrapper content-slide-cell layout-cell-${e.id}-${cell.slot}${cellRowClass(cell)}" style="${cellStyle(cell)}" ${editing ? `data-container-cell="${cell.slot}" data-container-id="${e.id}" tabindex="0" aria-label="${esc(cell.name)}"` : ''}>${renderSectionBackground(cell, editing)}${children.map(child => render(child, depth + 1)).join('')}${editing && !children.length ? `<button type="button" class="empty-cell" data-select-container-cell="${cell.slot}" data-container-id="${e.id}">${t('+ Elemente in {name} einfügen', {name: esc(cell.name)})}</button>` : ''}</div>`;
          }
        });
    } else if (e.type === 'stack-container') {
      const children = section.elements.filter(child => child.parentId === e.id);
      content =
        renderSectionBackground(e, editing) +
        `<div class="layout-container layout-stack" style="${containerStyle(e, 1)}--stack-overflow:${e.stackClip === false ? 'visible' : 'hidden'};" ${editing ? `data-container-layout="${e.id}"` : ''}><div class="layout-cell stack-stage" ${editing ? `data-container-cell="0" data-container-id="${e.id}"` : ''}>${children.map(child => render(child, depth + 1)).join('')}${editing && !children.length ? `<button type="button" class="empty-cell" data-stack-add="${esc(e.id)}">${t('+ Text als erste Ebene einfügen')}</button>` : ''}</div></div>`;
    } else if (isContainer(e)) {
      const entries = layoutCells(e, section.elements),
        cells = entries
          .map(cell => {
            const slot = cell.slot,
              children = section.elements.filter(child => child.parentId === e.id && child.slot === slot),
              area = gridArea(cell, e),
              grid = e.type === 'grid-container';
            const geometry = grid
              ? `grid-column:${area.cellColumn}/span ${area.cellWidth}${editing ? '!important' : ''};grid-row:${area.cellRow}/span ${area.cellHeight}${editing ? '!important' : ''};z-index:${cell.cellLayer};align-self:${cell.cellSelf};`
              : '';
            return `<div class="layout-cell layout-wrapper layout-cell-${e.id}-${slot}${cellRowClass(cell)}" style="${grid ? '' : `--cell-weight:var(--container-slot-weight-${slot},1);order:calc(var(--container-order-direction,1) * ${slot});`}${geometry}${flexCellStyle(cell, e)}${cellStyle(cell)}${grid ? gridCellWidthStyle(cell) : ''}" ${!editing && grid && (cell.cellScroll || Object.values(cell.responsive || {}).some(values => values.cellScroll)) ? 'tabindex="0" role="region" aria-label="' + esc(cell.name) + '" ' : ''}${editing ? `data-container-cell="${slot}" data-container-id="${e.id}" tabindex="0" aria-label="${esc(cell.name)}"` : ''}>${renderSectionBackground(cell, editing)}${
              editing && grid
                ? `<div class="grid-area-toolbar"><button type="button" data-grid-move data-container-id="${e.id}" data-slot="${slot}" aria-label="${t('{name} verschieben', {name: esc(cell.name)})}">✥ ${esc(cell.name)}</button></div><span class="grid-area-size" data-grid-area-size>${area.cellWidth} × ${area.cellHeight}</span>${[
                    [
                      'se',
                      t('{name}: unten rechts ziehen', {name: esc(cell.name)}),
                      t('Unten rechts: ziehen oder Pfeiltasten'),
                      '⤢'
                    ],
                    [
                      'e',
                      t('{name}: rechts ziehen', {name: esc(cell.name)}),
                      t('Rechts: ziehen oder Pfeiltasten'),
                      '↔'
                    ],
                    ['s', t('{name}: unten ziehen', {name: esc(cell.name)}), t('Unten: ziehen oder Pfeiltasten'), '↕']
                  ]
                    .map(
                      ([edge, label, hint, symbol]) =>
                        `<button class="grid-area-resize" type="button" data-grid-resize="${edge}" data-container-id="${e.id}" data-slot="${slot}" aria-label="${label}" title="${hint}"><span class="grid-area-resize-icon">${symbol}</span></button>`
                    )
                    .join('')}`
                : ''
            }${children.map(child => render(child, depth + 1)).join('')}${editing && !children.length ? `<button type="button" class="empty-cell" data-select-container-cell="${slot}" data-container-id="${e.id}">${grid ? t('+ Inhalt') : t('+ Spalte {number}', {number: slot + 1})}</button>` : ''}</div>`;
          })
          .join('');
      let handles =
        editing && e.type === 'flex-container'
          ? entries
              .slice(0, -1)
              .map(
                (cell, index) =>
                  `<button type="button" class="container-divider" data-container-divider="${index}" data-container-cell-a="${cell.slot}" data-container-cell-b="${entries[index + 1].slot}" data-container-id="${e.id}" role="slider" aria-orientation="horizontal" aria-label="${t('{first} und {second} aufteilen', {first: esc(cell.name), second: esc(entries[index + 1].name)})}" aria-valuemin="1" aria-valuemax="99" aria-valuenow="50" title="${t('Ziehen: benachbarte Spalten aufteilen. Pfeiltasten: 1 %, Umschalt: 5 %.')}" hidden><span>↔</span></button>`
              )
              .join('')
          : '';
      if (editing && e.type === 'flex-container')
        handles += entries
          .map(
            cell =>
              `<button type="button" class="container-divider" data-container-divider="edge-${cell.slot}" data-container-cell-edge="${cell.slot}" data-container-id="${e.id}" role="slider" aria-orientation="horizontal" aria-label="${t('{name}: Breite', {name: esc(cell.name)})}" aria-valuemin="1" aria-valuemax="100" aria-valuenow="50" title="${t('Ziehen: Spaltenbreite anpassen. Pfeiltasten: 1 %, Umschalt: 5 %.')}" hidden><span>↔</span></button>`
          )
          .join('');
      content =
        renderSectionBackground(e, editing) +
        `<div class="layout-container ${e.type === 'flex-container' ? 'layout-flex' : 'layout-grid'}" style="${containerStyle(e, Math.max(...layoutCells(e, section.elements).map(cell => cell.slot + 1), 0))}" ${editing ? `data-container-layout="${e.id}"` : ''}>${cells}${handles}</div>`;
    } else content = renderContent(e, settings, editing, e.id === headingId ? 'h1' : 'h2', section.kind === 'form');
    if (editing && e.type === 'button')
      content += `<button type="button" class="button-add-beside" data-button-add="${esc(e.id)}" title="${t('Weiteren Button daneben einfügen')}">${t('+ Button')}</button>`;
    if (editing && e.type === 'table')
      content =
        `<div class="content-edit-toolbar" role="toolbar" aria-label="${t('Tabelle bearbeiten')}"><button type="button" data-table-action="add-row">${t('+ Zeile')}</button><button type="button" data-table-action="add-column">${t('+ Spalte')}</button><button type="button" data-table-action="remove-row">${t('− Zeile')}</button><button type="button" data-table-action="remove-column">${t('− Spalte')}</button></div>` +
        content;
    if (editing && e.type === 'list')
      content =
        `<div class="content-edit-toolbar" role="toolbar" aria-label="${t('Listenart')}">${[
          ['disc', '•'],
          ['decimal', '1.'],
          ['lower-alpha', 'a.'],
          ['check', '✓'],
          ['icon', t('Icon')]
        ]
          .map(
            ([key, label]) =>
              `<button type="button" data-list-style="${key}" aria-pressed="${e.listStyle === key}">${label}</button>`
          )
          .join('')}</div>` + content;
    const editableImage = [
        'image',
        'slider',
        'html-figure',
        'html-picture',
        'html-svg',
        'html-map',
        'html-area',
        'input-image'
      ].includes(e.type),
      fileMedia = ['html-video', 'html-audio', 'pdf', 'embed', 'download'].includes(e.type),
      replaceLabel =
        e.type === 'embed' || e.type === 'pdf'
          ? e.type === 'pdf' || e.embedMode === 'pdf'
            ? e.documentSrc
              ? t('PDF ersetzen')
              : t('PDF hochladen')
            : t('Einbettung bearbeiten')
          : e.type === 'download'
            ? e.downloadSrc
              ? t('Datei ersetzen')
              : t('Datei hochladen')
            : fileMedia
              ? e.type === 'html-video'
                ? e.mediaSrc
                  ? t('Video ersetzen')
                  : t('Video hochladen')
                : e.mediaSrc
                  ? t('Audio ersetzen')
                  : t('Audio hochladen')
              : (e.type === 'slider' ? e.slides.length : e.src)
                ? t('Bild ersetzen')
                : e.type === 'slider'
                  ? t('Bilder hinzufügen')
                  : t('Bild hinzufügen');
    const replaceButton =
      editing && (editableImage || fileMedia)
        ? `<button type="button" class="media-replace-button" data-replace-media aria-label="${esc(replaceLabel)}" title="${esc(replaceLabel)}">${esc(replaceLabel)}</button>`
        : '';
    const handle = editing
      ? `<button class="element-handle" draggable="true" data-drag-element="${esc(e.id)}" aria-label="${t('{name} verschieben', {name: esc(e.name)})}">⠿ <span>${esc(e.name)}</span></button>`
      : '';
    const grid = e.type === 'grid-container',
      flex = e.type === 'flex-container';
    const add = grid
      ? `<button type="button" class="grid-add-area" data-grid-add="${e.id}">${t('+ Spalte')}</button>`
      : flex
        ? `<button type="button" class="flex-add-column" data-flex-add="${e.id}" ${layoutCells(e, section.elements).length >= 96 ? 'disabled' : ''}>${t('+ Spalte')}</button>`
        : '';
    const editorBar = editing && (grid || flex) ? `<div class="container-editor-bar">${handle}${add}</div>` : handle;
    const heightKind = elementHeightKind(e),
      height = elementHeightValue(e),
      media = heightKind === 'media';
    // A modal is only its button on the page: no height grip.
    const heightHandle =
      editing && heightKind && !(e.type === 'content-slider' && e.panelMode === 'modal')
        ? `<button class="element-resize-handle element-height-handle" type="button" data-resize-height="${esc(e.id)}" role="slider" aria-label="${media ? t('Bildhöhe ändern') : t('Höhe ändern')}" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="${heightKind === 'spacer' ? 1600 : 3000}" aria-valuenow="${height}" aria-valuetext="${height ? t('{value} Pixel', {value: height}) : t('Automatische Höhe')}" title="${media ? t('Bildhöhe ziehen · ↑/↓: 10 px · Umschalt: 50 px') : t('Höhe ziehen · ↑/↓: 10 px · Umschalt: 50 px')}">↕</button>`
        : '';
    return `<div ${!editing && e.hidden === true ? 'hidden ' : ''}${['yes', 'no'].includes(e.translate) ? `translate="${e.translate}" ` : ''}${motionAttributes(e)} class="site-element ${e.parentId ? 'nested-element' : ''} ${isStackChild(e, section.elements) ? 'layer-element' : ''} ${isContainer(e) ? 'layout-wrapper' : ''} ${editing && e.hidden === true ? 'is-hidden-in-editor' : ''} raster-element-${e.id} element-${esc(e.type)} align-${esc(e.align)} ${fittedMedia(e, e.parentId ? section.elements.find(parent => parent.id === e.parentId) : null) ? 'media-fitted' : ''} ${e.color && !isContainer(e) ? 'has-custom-color' : ''} ${elementBlends(e) ? 'has-blend' : ''} ${tiltedMedia(e) ? 'media-tilted' : ''} ${swapsImage(e) ? 'image-swap' : ''} ${editing ? 'editable-element' : ''} ${selected === e.id ? 'is-selected' : ''}"${editing ? hideOnAttribute(e) : ''} style="${e.parentId ? '' : e.type === 'spacer' ? `grid-column:1/-1;grid-row:${e.row}/span 1;` : `grid-column:${e.col}/span ${e.span};grid-row:${e.row}/span ${e.rows};`}${elementBoxStyle(e, settings)}${stackStyle(e, section.elements)}" ${editing ? `data-element="${esc(e.id)}" tabindex="0" aria-label="${t('{name} auswählen', {name: esc(e.name)})}"` : ''}>${editorBar}${content}${renderTextEffectDefinitions(e)}${replaceButton}${heightHandle}${editing && !e.parentId && e.type !== 'spacer' ? `<button class="element-resize-handle" type="button" data-resize-element="${esc(e.id)}" role="slider" aria-label="${t('Breite in Spalten')}" aria-valuemin="1" aria-valuemax="12" aria-valuenow="${e.span}" title="${t('Ziehen: Breite ändern · Pfeiltasten: eine Spalte')}">↔</button>` : ''}</div>`;
  };
  return section.elements
    .filter(e => !e.parentId)
    .map(e => render(e))
    .join('');
}
