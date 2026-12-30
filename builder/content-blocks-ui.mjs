import {t} from './i18n.mjs';
import {normalizeContent} from './content-blocks.mjs';
import {iconPicker} from './icons.mjs';
import {colorControl} from './color-picker.mjs';
export function contentBlockControls(e, {field, area, select, esc}) {
  const n = normalizeContent(e),
    check = (label, key) =>
      `<label class="config-check"><input type="checkbox" data-field="element.${key}" ${n[key] ? 'checked' : ''}> ${label}</label>`;
  if (e.type === 'embed' || e.type === 'pdf')
    return (
      (n.embedMode === 'pdf'
        ? `<label class="upload-button">${t('PDF hochladen')}<input type="file" data-content-upload="document" data-target-id="${e.id}" accept="application/pdf,.pdf" hidden></label>${field(t('Oder PDF-Adresse'), 'element.documentSrc', /^https?:/.test(n.documentSrc) ? n.documentSrc : '', 'url', `placeholder="${t('https://…/dokument.pdf')}"`)}${n.documentFileName ? `<p class="small-note">${esc(n.documentFileName)}</p>` : ''}`
        : area(t('Einbettungscode'), 'element.htmlContent', e.htmlContent, 7) +
          select(t('Seitenverhältnis'), 'element.embedRatio', n.embedRatio, [
            ['16/9', t('Breitbild · 16:9')],
            ['4/3', t('Klassisch · 4:3')],
            ['1/1', t('Quadratisch')],
            ['auto', t('Feste Höhe (Stil → Größe)')]
          ]) +
          `<p class="small-note">${t('Den iframe-Code von YouTube, Google Maps oder einem anderen Anbieter hier einfügen. Die Breite passt sich automatisch an. Die Höhe stellst du unter „Stil → Größe“ ein oder ziehst sie am Griff unten.')}</p>`) +
      field(t('Beschreibung / Titel'), 'element.embedTitle', e.embedTitle)
    );
  if (e.type === 'download')
    return (
      field(t('Button-Beschriftung'), 'element.label', e.label) +
      `<label class="upload-button">${t('Datei hochladen')}<input type="file" data-content-upload="download" data-target-id="${e.id}" hidden></label>${n.downloadFileName ? `<p class="small-note">${esc(n.downloadFileName)}</p>` : ''}${field(t('Oder Download-Adresse'), 'element.downloadSrc', /^https?:/.test(n.downloadSrc) ? n.downloadSrc : '', 'url', `placeholder="${t('https://…/datei.pdf')}"`)}<p class="small-note">${t('PDF, ZIP, Office-Dateien, Texte, Bilder, Audio oder Video bis 100 MB. Hochgeladene Dateien werden beim Export mitgeliefert.')}</p>`
    );
  if (e.type === 'icon')
    return iconPicker(e) + field(t('Beschreibung für Screenreader (optional)'), 'element.alt', e.alt || '') + `<p class="small-note">${t('Leer lassen, wenn das Icon nur schmückt oder der Text daneben schon alles sagt.')}</p>` + field(t('Icon-Größe (px)'), 'element.iconSize', n.iconSize, 'number', 'min="12" max="240"');
  if (e.type === 'list')
    return `<div class="list-style-choices" role="group" aria-label="${t('Darstellung der Liste')}">${[
      ['disc', '•'],
      ['circle', '○'],
      ['square', '▪'],
      ['decimal', '1.'],
      ['lower-alpha', 'a.'],
      ['upper-roman', 'I.'],
      ['check', '✓'],
      ['icon', t('Icon')],
      ['none', t('Ohne')]
    ]
      .map(
        ([key, label]) =>
          `<button type="button" data-list-style="${key}" aria-pressed="${n.listStyle === key}">${label}</button>`
      )
      .join(
        ''
      )}</div><p class="small-note">${t('Listenpunkte direkt auf der Zeichenfläche anklicken und bearbeiten. Enter fügt einen Punkt ein; Rücktaste entfernt einen leeren Punkt. Strg/Cmd+Enter beendet die Bearbeitung.')}</p>${area(t('Einträge – ein Punkt pro Zeile'), 'element.text', e.text, 7)}${n.listStyle === 'icon' ? iconPicker(e, {prefix: 'listIcon'}) : ''}`;
  if (e.type === 'table')
    return (
      `<p class="small-note">${t('Zellen direkt auf der Zeichenfläche anklicken. Tab wechselt die Zelle, Enter die Zeile. Strg/Cmd+Enter beendet die Bearbeitung; Escape verwirft die aktuelle Änderung.')}</p>` +
      field(t('Tabellenüberschrift'), 'element.title', e.title) +
      area(t('Tabelleninhalt (Spalten mit Tab trennen)'), 'element.text', e.text, 8) +
      `<div class="field-row"><button type="button" class="btn btn-outline" data-table-action="add-row">${t('+ Zeile')}</button><button type="button" class="btn btn-outline" data-table-action="add-column">${t('+ Spalte')}</button></div><div class="field-row"><button type="button" class="btn btn-outline" data-table-action="remove-row">${t('− Zeile')}</button><button type="button" class="btn btn-outline" data-table-action="remove-column">${t('− Spalte')}</button></div>${check(t('Erste Zeile als Kopfzeile'), 'tableHeader')}${check(t('Letzte Zeile als Fußzeile (z. B. Summe)'), 'tableFooter')}${check(t('Abwechselnde Zeilenfarben'), 'tableStriped')}${check(t('Zellenrahmen anzeigen'), 'tableBordered')}${check(t('Kompakte Zellen'), 'tableCompact')}<p class="small-note">${t('Tabellen lassen sich auch aus einer Tabellenkalkulation in das Inhaltsfeld kopieren. Auf schmalen Bildschirmen kann die Tabelle horizontal gescrollt werden.')}</p>`
    );
  return '';
}
export function contentBlockStyleControls(e, {field, select, colors}) {
  const n = normalizeContent(e),
    paint = (label, key, fallback) =>
      colorControl(label, key, n[key], false, fallback, {
        scope: 'element',
        idPrefix: 'content-' + e.id,
        automatic: true,
        resetAction: 'element-color-reset'
      });
  if (['button', 'download'].includes(e.type))
    return `<div class="panel-section-label">${t('BUTTON')}</div><label class="config-check"><input type="checkbox" data-field="element.buttonFullWidth" ${n.buttonFullWidth ? 'checked' : ''}> ${t('Ganze verfügbare Breite verwenden')}</label>${field(t('Innenabstand links/rechts (px; −1 = Designvorgabe)'), 'element.buttonPaddingX', n.buttonPaddingX, 'number', 'min="-1" max="120"')}${field(t('Innenabstand oben/unten (px; −1 = Designvorgabe)'), 'element.buttonPaddingY', n.buttonPaddingY, 'number', 'min="-1" max="120"')}`;
  if (e.type === 'icon')
    return `<div class="panel-section-label">${t('ICON-FORM')}</div>${select(t('Form'), 'element.iconShape', n.iconShape, [
      ['plain', t('Freie Form / wie Element')],
      ['circle', t('Kreis')],
      ['pill', t('Oval / Kapsel')]
    ])}${field(t('Icon-Größe (px)'), 'element.iconSize', n.iconSize, 'number', 'min="12" max="240"')}${n.iconShape === 'plain' ? '' : field(n.iconShape === 'circle' ? t('Durchmesser (px)') : t('Form-Breite (px)'), 'element.iconBadgeSize', n.iconBadgeSize, 'number', 'min="24" max="480"')}${n.iconShape === 'pill' ? field(t('Form-Höhe (px)'), 'element.iconBadgeHeight', n.iconBadgeHeight, 'number', 'min="24" max="480"') : ''}<p class="small-note">${n.iconShape === 'plain' ? t('Hintergrund und Rundung folgen dem Element.') : t('Das Icon sitzt mittig in seiner Form. Hintergrund, Icon-Farbe, Innenabstand und Rahmen lassen sich darunter gestalten.')}</p>`;
  if (e.type === 'list')
    return (
      paint(t('Farbe der Listenpunkte / Icons'), 'listMarkerColor', colors.primary) +
      field(t('Abstand zwischen Einträgen (px)'), 'element.listItemGap', n.listItemGap, 'number', 'min="0" max="80"') +
      field(t('Einrückung (px)'), 'element.listIndent', n.listIndent, 'number', 'min="0" max="120"') +
      field(t('Spalten der Liste'), 'element.listColumns', n.listColumns, 'number', 'min="1" max="4"')
    );
  if (e.type === 'table')
    return (
      paint(t('Tabellenschrift'), 'tableTextColor', colors.text) +
      paint(t('Kopf- und Fußzeile: Hintergrund'), 'tableHeaderBackground', colors.surface) +
      paint(t('Kopf- und Fußzeile: Schrift'), 'tableHeaderColor', colors.text) +
      paint(t('Abwechselnde Zeilenfarbe'), 'tableStripeColor', colors.surface) +
      // Only offered while rows alternate; a dark stripe usually needs its own text color.
      (n.tableStriped ? paint(t('Schrift in abwechselnden Zeilen'), 'tableStripeTextColor', n.tableTextColor || colors.text) : '') +
      paint(t('Rahmenfarbe'), 'tableBorderColor', colors.border) +
      field(t('Zellen-Innenabstand (px)'), 'element.tableCellPadding', n.tableCellPadding, 'number', 'min="0" max="60"')
    );
  return '';
}
export function tableAction(e, action) {
  const rows = String(e.text || '')
      .split('\n')
      .slice(0, 100)
      .map(row => row.split('\t').slice(0, 30)),
    width = Math.max(1, ...rows.map(row => row.length));
  for (const row of rows) while (row.length < width) row.push('');
  if (action === 'add-row' && rows.length < 100) rows.push(Array(width).fill(''));
  if (action === 'add-column' && width < 30) rows.forEach(row => row.push(''));
  if (action === 'remove-row' && rows.length > 1) rows.pop();
  if (action === 'remove-column' && width > 1) rows.forEach(row => row.pop());
  e.text = rows.map(row => row.join('\t')).join('\n');
}
