import {t} from './i18n.mjs';
import {deviceVisibilityControls} from './device-visibility.mjs';
import {normalizeStack} from './stack-layout.mjs';
import {sectionBackgroundControls} from './section-background-ui.mjs';
import {spacingControls, frameControls} from './box-model-ui.mjs';
import {shadowControls} from './visual-effects-ui.mjs';
import {styleGroup} from './inspector-groups.mjs';
import {elementHeightControls} from './element-height-ui.mjs';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
const anchorNames = {
  'top-left': t('Oben links'),
  'top-center': t('Oben mittig'),
  'top-right': t('Oben rechts'),
  'middle-left': t('Mitte links'),
  'middle-center': t('Mitte'),
  'middle-right': t('Mitte rechts'),
  'bottom-left': t('Unten links'),
  'bottom-center': t('Unten mittig'),
  'bottom-right': t('Unten rechts')
};
// The nine anchored places plus "free": used in the quick bar of layers ("Schnell gestalten").
export function stackAnchorGrid(element) {
  const n = normalizeStack(element);
  return `<div class="stack-anchor" role="group" aria-label="${t('Position im Ebenen-Bereich')}">${Object.entries(anchorNames)
    .map(
      ([anchor, label]) =>
        `<button type="button" data-action="stack-anchor" data-anchor="${anchor}" aria-pressed="${n.stackAnchor === anchor}" title="${label}" aria-label="${label}"><i aria-hidden="true"></i></button>`
    )
    .join('')}</div>`;
}
export function stackPlacementControls(element, {field, anchors = true}) {
  const n = normalizeStack(element),
    free = n.stackAnchor === 'free';
  return `<div class="panel-section-label">${t('POSITION IN DEN EBENEN')}</div>${
    anchors
      ? `${stackAnchorGrid(element)}<button type="button" class="btn btn-wide btn-outline stack-anchor-free" data-action="stack-anchor" data-anchor="free" aria-pressed="${free}">${t('Frei positionieren')}</button>`
      : ''
  }<p class="small-note">${free ? t('Frei: Position über „Von links“ und „Von oben“.') : t('Verankert: {anchor}. Die Ebene bleibt dort, auch wenn sich ihre Höhe ändert. Text darin zentrierst du zusätzlich mit „Textausrichtung: Mitte“.', {anchor: anchorNames[n.stackAnchor]})}</p>${free ? `<div class="field-row">${field(t('Von links (%)'), 'element.stackX', n.stackX, 'number', 'min="0" max="100" step="any"')}${field(t('Von oben (%)'), 'element.stackY', n.stackY, 'number', 'min="0" max="100" step="any"')}</div>` : `<div class="field-row">${n.stackAnchor.endsWith('center') ? '' : field(t('Abstand zum Rand seitlich (%)'), 'element.stackInsetX', n.stackInsetX, 'number', 'min="0" max="50" step="any"')}${n.stackAnchor.startsWith('middle') ? '' : field(n.stackAnchor.startsWith('top') ? t('Abstand nach oben (%)') : t('Abstand nach unten (%)'), 'element.stackInsetY', n.stackInsetY, 'number', 'min="0" max="50" step="any"')}</div>`}<div class="stack-place" role="group" aria-label="${t('Größe')}">${[
    ['fill', t('Ganze Fläche')],
    ['width', t('Volle Breite')]
  ]
    .map(([place, label]) => `<button type="button" class="btn btn-outline" data-action="stack-place" data-place="${place}">${label}</button>`)
    .join('')}</div><div class="field-row">${field(t('Breite (%)'), 'element.stackWidth', n.stackWidth, 'number', 'min="1" max="100" step="any"')}${field(t('Höhe (%)'), 'element.stackHeight', n.stackHeight, 'number', 'min="0" max="100" step="any"')}</div><p class="small-note">${t('Höhe 0 = automatisch, so hoch wie der Inhalt.')}</p>${field(t('Stapelreihenfolge (z-index)'), 'element.stackZ', n.stackZ, 'number', 'min="0" max="1000"')}<p class="small-note">${t('Größere Zahl = weiter vorne. Position und Größe beziehen sich auf diesen Ebenen-Bereich. Tablet und Mobil können eigene Werte erhalten.')}</p><button type="button" class="btn btn-wide btn-quiet" data-action="select-element" data-id="${esc(element.parentId)}">${t('↑ Zum Ebenen-Bereich')}</button>`;
}
export function stackInspector(element, {field, select, colorField, active, device, section}) {
  const input = (label, key, value, type = 'number', extra = '') => field(label, 'element.' + key, value, type, extra),
    children = section.elements
      .filter(child => child.parentId === element.id)
      .sort((a, b) => normalizeStack(b).stackZ - normalizeStack(a).stackZ),
    parent = section.elements.find(parent => parent.id === element.parentId);
  const panel = (id, body) =>
    `<div class="inspector-panel" role="tabpanel" id="inspector-panel-${id}" aria-labelledby="inspector-tab-${id}" ${active === id ? '' : 'hidden'}>${body}</div>`;
  const layout =
    input(t('Name im Editor'), 'name', element.name, 'text') +
    `<div class="panel-section-label">${t('SICHTBARKEIT')}</div>${deviceVisibilityControls(element)}` +
    `<label class="config-check"><input type="checkbox" data-field="element.stackClip" ${element.stackClip ? 'checked' : ''}> ${t('Überstehende Inhalte abschneiden')}</label><p class="info-note">${t('Dieser Rahmen arbeitet mit relativer Positionierung. Seine Inhalte liegen absolut übereinander. z-index gibt es für eingefügte Elemente nur innerhalb dieses Bereichs.')}</p><div class="stack-add-controls">${[
      ['text', t('Text')],
      ['image', t('Bild')],
      ['button', t('Button')]
    ]
      .map(
        ([type, label]) =>
          `<button type="button" class="btn btn-outline" data-action="stack-add" data-id="${esc(element.id)}" data-type="${type}">+ ${label}</button>`
      )
      .join(
        ''
      )}</div><p class="small-note">${t('Weitere Elemente in den Bereich ziehen oder den Bereich auswählen und links ein Element hinzufügen.')}</p><div class="panel-section-label">${t('EBENEN · VORNE NACH HINTEN')}</div><div class="stack-layer-list">${children.map(child => `<button type="button" class="btn btn-wide btn-outline" data-action="select-element" data-id="${esc(child.id)}"><span>${esc(child.name)}</span><small>z-index ${normalizeStack(child).stackZ}</small></button>`).join('') || `<p class="small-note">${t('Noch keine Elemente. Füge zum Beispiel ein Bild und darüber einen Text ein.')}</p>`}</div>`;
  const style =
    styleGroup('Größe', elementHeightControls(element, {field, select})) +
    styleGroup('Hintergrund', sectionBackgroundControls(element, 'element', device), false) +
    styleGroup('Farben', colorField(t('Textfarbe'), 'element.color', element.color)) +
    styleGroup('Rahmen', frameControls(element), false) +
    styleGroup('Rundungen', input(t('Rundung (px)'), 'radius', element.radius, 'number', 'min="0" max="80"')) +
    styleGroup('Schatten', shadowControls(element, {field, label: t('Containerschatten')}), false) +
    styleGroup('Abstände', spacingControls(element), false);
  const geometry =
    parent?.type === 'stack-container'
      ? stackPlacementControls(element, {field})
      : element.parentId
        ? `<p class="small-note">${t('Dieser Ebenen-Bereich liegt in einem übergeordneten Container.')}</p>`
        : `<div class="field-row">${input(t('Startspalte'), 'col', element.col)}${input(t('Breite (Spalten)'), 'span', element.span)}</div><div class="field-row">${input(t('Startzeile'), 'row', element.row)}${input(t('Höhe (Zeilen)'), 'rows', element.rows)}</div>`;
  return `<div class="inspector-header"><div class="panel-heading"><div><span class="overline">${t('LAYOUT GESTALTEN')}</span><h2>${t('Ebenen')}</h2></div></div><div class="inspector-tabs" role="tablist" aria-label="${t('Ebenen bearbeiten')}">${[
    ['content', t('Layout')],
    ['style', t('Stil')],
    ['motion', t('Erweitert')]
  ]
    .map(
      ([id, label]) =>
        `<button type="button" role="tab" id="inspector-tab-${id}" data-inspector-tab="${id}" aria-controls="inspector-panel-${id}" aria-selected="${active === id}" class="${active === id ? 'active' : ''}">${label}</button>`
    )
    .join(
      ''
    )}</div></div><div class="inspector-body"><div class="selected-type"><strong>${esc(element.name)}</strong><small>${device === 'desktop' ? 'Desktop' : device === 'tablet' ? 'Tablet' : 'Mobil'}</small></div>${panel('content', layout)}${panel('style', style)}${panel('motion', styleGroup('Position', geometry))}</div>`;
}
