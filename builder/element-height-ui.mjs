import {t} from './i18n.mjs';
import {
  hasElementHeight,
  elementHeightKind,
  normalizeElementHeight,
  usesFrameHeight,
  automaticFrameHeight
} from './element-height.mjs';
import {containerMinHeightControls} from './layout-container-ui.mjs';

export function elementHeightControls(element, {field, select}) {
  if (elementHeightKind(element) === 'grid' && !Number.isFinite(element.stackHeight))
    return (
      field(t('Zeilenhöhe (px)'), 'element.containerMinRow', element.containerMinRow, 'number', 'min="24" max="1200" step="1"') +
      `<p class="small-note">${t('Den Griff unten am Grid ziehen: Alle Zeilen wachsen oder schrumpfen gemeinsam. Die Zeilenzahl ergibt sich aus den Flächen im Grid.')}</p>` +
      // A minimum height from an earlier version keeps applying until it is set to 0.
      (Number(element.containerMinHeight) > 0 ? containerMinHeightControls(element, {field, select}) + `<p class="small-note">${t('Stammt aus einer früheren Version. Auf 0 setzen, damit nur die Zeilenhöhe gilt.')}</p>` : '')
    );
  if (!hasElementHeight(element) || Number.isFinite(element.stackHeight)) return '';
  if (element.type === 'flex-container') {
    // Older projects may still carry a px minimum height from the resize grip; it keeps applying until set to 0.
    const legacy = normalizeElementHeight(element.elementHeight);
    return (
      containerMinHeightControls(element, {field, select}) +
      (legacy
        ? field(t('Frühere Mindesthöhe (px)'), 'element.elementHeight', legacy, 'number', 'min="0" max="3000" step="1"') +
          `<p class="small-note">${t('Stammt aus einer älteren Version und gilt zusätzlich. Auf 0 setzen, um nur noch die Mindesthöhe oben zu verwenden.')}</p>`
        : '')
    );
  }
  const label = elementHeightKind(element) === 'minimum' ? t('Mindesthöhe (px)') : t('Höhe (px)');
  const automatic =
    element.type === 'stack-container'
      ? t('Automatisch: {value}.', {value: `${Number(element.containerMinHeight) || 420} ${element.containerMinHeightUnit || 'px'}`})
      : usesFrameHeight(element)
        ? t('Automatisch: {value}.', {value: automaticFrameHeight(element)})
        : t('Automatisch: passt sich dem Inhalt an.');
  // Switching "Automatisch" off starts from the height the element had automatically (if it is a px value).
  const start = /^(\d+) px$/.exec(usesFrameHeight(element) ? automaticFrameHeight(element) : '')?.[1];
  return (
    field(
      label,
      'element.elementHeight',
      normalizeElementHeight(element.elementHeight),
      'number',
      `min="0" max="3000" step="1" data-auto-value="0"${start ? ` data-auto-default="${start}"` : ''}`
    ) + `<p class="small-note">${automatic} ${t('Mit dem Griff unten am Element direkt auf der Leinwand ändern.')}</p>`
  );
}
