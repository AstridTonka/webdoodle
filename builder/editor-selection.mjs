import {t} from './i18n.mjs';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
export function selectionPath(section, target) {
  if (!section) return [];
  const path = [{kind: 'section', id: section.id, label: section.name}],
    seen = new Set(),
    elements = new Map(section.elements.map(element => [element.id, element]));
  const append = id => {
    const element = elements.get(id);
    if (!element || seen.has(id)) return;
    seen.add(id);
    if (elements.has(element.parentId)) {
      append(element.parentId);
      if (elements.get(element.parentId).type !== 'stack-container')
        path.push({
          kind: 'cell',
          id: element.parentId,
          slot: element.slot,
          label:
            elements.get(element.parentId).containerCells?.find(cell => cell.slot === element.slot)?.name ||
            `${t('Spalte')} ${element.slot + 1}`
        });
    }
    path.push({kind: 'element', id, label: element.name});
  };
  if (target && target.kind !== 'section') {
    append(target.id);
    if (target.slot != null)
      path.push({
        kind: 'cell',
        id: target.id,
        slot: target.slot,
        label:
          elements.get(target.id)?.containerCells?.find(cell => cell.slot === target.slot)?.name ||
          `${t('Spalte')} ${target.slot + 1}`
      });
  }
  return path;
}
export function parentSelection(section, target) {
  return selectionPath(section, target).at(-2) || null;
}
export function selectionTrail(section, target) {
  const path = selectionPath(section, target);
  return `<nav class="selection-trail" aria-label="${t('Auswahlpfad')}">${path.map((item, i) => (i === path.length - 1 ? `<span aria-current="true">${esc(item.label)}</span>` : `<button type="button" data-selection-kind="${item.kind}" data-selection-id="${esc(item.id)}" ${item.slot == null ? '' : `data-selection-slot="${item.slot}"`} title="${esc(t('{name} auswählen', {name: item.label}))}">${esc(item.label)}</button>`)).join('<span aria-hidden="true">›</span>')}</nav>`;
}
export function isEditingTarget(event) {
  return (
    event.isComposing ||
    Boolean(
      event.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]')
    )
  );
}
