import {t} from './i18n.mjs';
// Show or hide elements and sections per device ("visible on: desktop · tablet · phone").
// `hideOn` lists the devices a target is hidden on. The website hides it there with CSS; the editor keeps
// it visible (dimmed, with a note) in that device view so it can still be selected and edited.
// [id, label, "on the device" phrase, editor note]: full phrases so every language can word them its own way.
export const visibilityDevices = [
  ['desktop', t('Desktop'), t('auf dem Desktop'), t('Ausgeblendet auf dem Desktop')],
  ['tablet', t('Tablet'), t('auf dem Tablet'), t('Ausgeblendet auf dem Tablet')],
  ['mobile', t('Mobil'), t('auf dem Handy'), t('Ausgeblendet auf dem Handy')]
];
const deviceIds = visibilityDevices.map(([id]) => id);
export const deviceMedia = {
  desktop: '(min-width:1025px)',
  tablet: '(min-width:761px) and (max-width:1024px)',
  mobile: '(max-width:760px)'
};
export const normalizeHideOn = value =>
  Array.isArray(value) ? deviceIds.filter(device => value.includes(device)) : [];
// Elements hidden with the older "hide on the website" option count as hidden everywhere.
export const hiddenDevices = target =>
  target?.hidden === true && target.type ? [...deviceIds] : normalizeHideOn(target?.hideOn);
export function toggleDeviceVisibility(target, device) {
  if (!deviceIds.includes(device)) return target;
  const hidden = new Set(hiddenDevices(target));
  if (target.hidden === true) target.hidden = false;
  if (hidden.has(device)) hidden.delete(device);
  else hidden.add(device);
  const list = normalizeHideOn([...hidden]);
  if (list.length) target.hideOn = list;
  else delete target.hideOn;
  return target;
}
// Editor marker: the element/section names the devices it is hidden on.
export const hideOnAttribute = target => {
  const list = normalizeHideOn(target?.hideOn);
  return list.length ? ` data-hide-on="${list.join(' ')}"` : '';
};
export function deviceVisibilityCSS(project) {
  const rules = Object.fromEntries(deviceIds.map(device => [device, []]));
  for (const page of project.pages)
    for (const section of page.sections) {
      for (const device of normalizeHideOn(section.hideOn)) rules[device].push(`#website-root .raster-section-${section.id}`);
      for (const element of section.elements)
        for (const device of normalizeHideOn(element.hideOn)) rules[device].push(`#website-root .raster-element-${element.id}`);
    }
  return deviceIds
    .filter(device => rules[device].length)
    .map(device => `@media ${deviceMedia[device]}{${rules[device].join(',')}{display:none!important}}`)
    .join('\n');
}
export function deviceVisibilityControls(target, scope = 'element') {
  const hidden = hiddenDevices(target),
    shown = visibilityDevices.filter(([id]) => !hidden.includes(id));
  return `<div class="device-visibility" role="group" aria-label="${t('Sichtbar auf')}"><span class="device-visibility-label">${t('Sichtbar auf')}</span><div class="device-visibility-chips">${visibilityDevices
    .map(
      ([id, label, where]) =>
        `<button type="button" class="quick-chip" data-action="device-visibility" data-visibility-device="${id}" data-scope="${scope}" aria-pressed="${!hidden.includes(id)}" title="${hidden.includes(id) ? t('Wieder {where} zeigen', {where}) : t('{where} ausblenden', {where})}">${label}</button>`
    )
    .join('')}</div><p class="small-note">${
    !hidden.length
      ? t('Auf allen Geräten sichtbar. Antippen blendet auf diesem Gerät aus.')
      : !shown.length
        ? t('Auf keinem Gerät sichtbar – nur im Editor zu sehen.')
        : t('Nur {devices} sichtbar. Im Editor bleibt es in jeder Ansicht auswählbar.', {devices: shown.map(([, , where]) => where).join(` ${t('und')} `)})
  }</p></div>`;
}
// Editor CSS: in the device view of the canvas, targets hidden there are dimmed and named.
export const deviceVisibilityEditorCSS = visibilityDevices
  .map(
    ([id, , , note]) =>
      `[data-editor-device="${id}"] :is(.editable-element,.editable-section)[data-hide-on~="${id}"]{opacity:.45;outline:1px dashed #9476cf;outline-offset:-1px}[data-editor-device="${id}"] .editable-element[data-hide-on~="${id}"]::after,[data-editor-device="${id}"] .editable-section[data-hide-on~="${id}"]::after{content:'${note.replace(/'/g, "\'")}';position:absolute;right:4px;top:4px;z-index:9;border-radius:4px;padding:2px 6px;background:#ede7f7;color:#62546f;font:600 10px/1.4 system-ui;pointer-events:none}`
  )
  .join('');
