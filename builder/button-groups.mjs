import {t} from './i18n.mjs';
import {stackDefaults} from './stack-layout.mjs';
import {makeElement, clone, uid} from './core.mjs';
import {ensureCell} from './layout-containers.mjs';
import {responsiveValue, setResponsive} from './responsive.mjs';

export function addButtonBeside(section, id, device = 'desktop') {
  const original = section.elements.find(e => e.id === id);
  if (original?.type !== 'button') return null;
  const parent = section.elements.find(e => e.id === original.parentId),
    cell = parent && ensureCell(parent, original.slot),
    viewCell = cell && responsiveValue(cell, device),
    siblings = section.elements.filter(e => e.parentId === original.parentId && e.slot === original.slot);
  let group = parent,
    slot = original.slot;
  if (
    !parent ||
    viewCell.cellDirection !== 'row' ||
    viewCell.cellWrap !== 'wrap' ||
    siblings.some(e => e.type !== 'button')
  ) {
    const view = responsiveValue(original, device);
    group = makeElement('flex-container', {
      name: t('Button-Zeile'),
      col: original.col,
      row: original.row,
      span: original.span,
      rows: original.rows,
      parentId: original.parentId,
      slot: original.slot,
      containerColumns: 1,
      containerCellCount: 1,
      containerGap: 12,
      containerRowGap: 12
    });
    // The group occupies the old slot on every device; each button remains editable.
    for (const [target, values] of Object.entries(original.responsive || {}))
      for (const key of ['col', 'row', 'span', 'rows'])
        if (Object.hasOwn(values, key)) setResponsive(group, target, key, values[key]);
    if (device !== 'desktop')
      for (const key of ['col', 'row', 'span', 'rows']) setResponsive(group, device, key, view[key]);
    for (const key of Object.keys(stackDefaults)) if (Object.hasOwn(original, key)) group[key] = original[key];
    const row = ensureCell(group, 0);
    Object.assign(row, {name: 'Buttons', cellDirection: 'row', cellWrap: 'wrap', cellAlign: 'center', cellGap: 12});
    slot = 0;
    section.elements.splice(section.elements.indexOf(original), 0, group);
    original.parentId = group.id;
    original.slot = slot;
  }
  const copy = makeElement('button', {
    ...clone(original),
    id: uid(),
    name: 'Button',
    label: t('Weiterer Button'),
    href: '',
    buttonNewTab: false,
    richText: {},
    parentId: group.id,
    slot
  });
  section.elements.splice(section.elements.indexOf(original) + 1, 0, copy);
  return copy;
}
