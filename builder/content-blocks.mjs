import {t} from './i18n.mjs';
import {distanceCSS, distanceNumber, isDistanceKey, copyDistanceUnits, addDistanceRules} from './distance-units.mjs';
import {buttonContents} from './button-icons.mjs';
import {parseColor, hexColor} from './colors.mjs';
import {iconDefaults, normalizeIcon, renderIcon} from './icons.mjs';
import {scopeCustomCSS} from './custom-css.mjs';
import {runLines, renderRuns} from './rich-text.mjs';
const esc = v =>
  String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
export const contentDefaults = {
  ...iconDefaults,
  buttonFullWidth: false,
  buttonNewTab: false,
  buttonPaddingX: -1,
  buttonPaddingY: -1,
  iconShape: 'plain',
  iconBadgeSize: 96,
  iconBadgeHeight: 128,
  embedMode: 'code',
  embedRatio: '16/9',
  documentSrc: '',
  documentFileName: '',
  documentFileSize: 0,
  downloadSrc: '',
  downloadFileName: '',
  downloadFileSize: 0,
  downloadNewTab: false,
  listStyle: 'disc',
  listMarkerColor: '',
  listItemGap: 8,
  listIndent: 24,
  listColumns: 1,
  listIconLibrary: 'material',
  listIconVariant: 'outlined',
  listIconName: 'check',
  tableHeader: true,
  tableFooter: false,
  tableStriped: true,
  tableBordered: true,
  tableCompact: false,
  tableHeaderBackground: '',
  tableHeaderColor: '',
  tableStripeColor: '',
  tableBorderColor: '',
  tableTextColor: '',
  tableStripeTextColor: '',
  tableCellPadding: 12,
  customCSS: ''
};
export const contentStyleFields = {
  buttonFullWidth: 'boolean',
  buttonPaddingX: [-1, 120],
  buttonPaddingY: [-1, 120],
  iconSize: [12, 240],
  iconShape: ['plain', 'circle', 'pill'],
  iconBadgeSize: [24, 480],
  iconBadgeHeight: [24, 480],
  listMarkerColor: 'color',
  listItemGap: [0, 80],
  listIndent: [0, 120],
  listColumns: [1, 4],
  tableHeaderBackground: 'color',
  tableHeaderColor: 'color',
  tableStripeColor: 'color',
  tableBorderColor: 'color',
  tableTextColor: 'color',
  tableStripeTextColor: 'color',
  tableCellPadding: [0, 60]
};
addDistanceRules(contentStyleFields);
export function contentFileURL(value, {pdf = false} = {}) {
  const text = String(value || '').trim();
  if (/^asset:[a-z\d-]{8,100}$/i.test(text)) return text;
  if (
    (pdf
      ? /^data:application\/pdf;base64,[a-z\d+/=]+$/i
      : /^data:(?:application\/[\w.+-]+|text\/(?:plain|csv)|image\/(?:png|jpeg|webp)|audio\/[\w.+-]+|video\/[\w.+-]+);base64,[a-z\d+/=]+$/i
    ).test(text)
  )
    return text;
  try {
    const url = new URL(text);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
export function normalizeContent(e) {
  const out = {...contentDefaults, ...normalizeIcon(e), ...normalizeIcon(e, 'listIcon')};
  for (const key of ['documentSrc', 'downloadSrc']) out[key] = contentFileURL(e[key], {pdf: key === 'documentSrc'});
  for (const key of ['documentFileName', 'downloadFileName'])
    out[key] = String(e[key] || '')
      .replace(/[<>\x00-\x1f]/g, '')
      .slice(0, 250);
  for (const key of ['documentFileSize', 'downloadFileSize'])
    out[key] = Math.max(0, Math.min(100 * 1024 * 1024, Number(e[key]) || 0));
  for (const key of ['buttonNewTab', 'tableHeader', 'tableFooter', 'tableStriped', 'tableBordered', 'tableCompact'])
    if (typeof e[key] === 'boolean') out[key] = e[key];
  for (const [key, rule] of Object.entries(contentStyleFields)) {
    if (rule === 'color') out[key] = parseColor(e[key]) ? hexColor(e[key]) : '';
    else if (rule === 'boolean') out[key] = e[key] === true;
    else if (typeof rule[0] === 'number') {
      if (Number.isFinite(e[key]))
        out[key] = isDistanceKey(key)
          ? distanceNumber(e, key, ...rule, out[key])
          : Math.max(rule[0], Math.min(rule[1], Math.round(e[key])));
    } else if (rule.includes(e[key])) out[key] = e[key];
  }
  if (['code', 'pdf'].includes(e.embedMode)) out.embedMode = e.embedMode;
  if (e.type === 'pdf') out.embedMode = 'pdf';
  if (['16/9', '4/3', '1/1', 'auto'].includes(e.embedRatio)) out.embedRatio = e.embedRatio;
  if (
    ['disc', 'circle', 'square', 'decimal', 'lower-alpha', 'upper-roman', 'check', 'icon', 'none'].includes(e.listStyle)
  )
    out.listStyle = e.listStyle;
  out.customCSS = String(e.customCSS || '').slice(0, 30000);
  try {
    scopeCustomCSS(out.customCSS, '.element');
  } catch {
    out.customCSS = '';
  }
  return copyDistanceUnits(out, e);
}
export function contentStyle(e) {
  const n = normalizeContent(e);
  if (['button', 'download'].includes(e.type))
    return `--button-author-width:${n.buttonFullWidth ? '100%' : 'auto'};--button-wrapper-width:${n.buttonFullWidth ? '100%' : 'auto'};--button-x:${n.buttonPaddingX < 0 ? 'inherit' : distanceCSS(n, 'buttonPaddingX')};--button-y:${n.buttonPaddingY < 0 ? 'inherit' : distanceCSS(n, 'buttonPaddingY')};`;
  if (e.type === 'icon') {
    const shaped = n.iconShape !== 'plain',
      align = {left: 'start', center: 'center', right: 'end'}[e.align] || 'start';
    return `--icon-size:${distanceCSS(n, 'iconSize')};--icon-box-width:${shaped ? `min(100%,${n.iconBadgeSize}px)` : 'auto'};--icon-box-ratio:${n.iconShape === 'circle' ? '1' : n.iconShape === 'pill' ? `${n.iconBadgeSize}/${n.iconBadgeHeight}` : 'auto'};--icon-box-radius:${n.iconShape === 'circle' ? '50%' : n.iconShape === 'pill' ? '999px' : 'var(--element-radius,0px)'};--icon-box-self:${shaped ? 'center' : 'auto'};--icon-box-position:${shaped ? align : 'auto'};--icon-content-align:${shaped ? 'center' : 'inherit'};--icon-content-padding:${shaped ? '0px' : '4px'};`;
  }
  if (e.type === 'list')
    return `--list-marker:${n.listMarkerColor || 'var(--primary)'};--list-gap:${distanceCSS(n, 'listItemGap')};--list-indent:${distanceCSS(n, 'listIndent')};--list-columns:${n.listColumns};`;
  if (e.type === 'table')
    return `--table-head-bg:${n.tableHeaderBackground || 'var(--surface)'};--table-head-color:${n.tableHeaderColor || 'var(--ink)'};--table-stripe:${n.tableStripeColor || 'var(--surface)'};--table-border:${n.tableBorderColor || 'var(--border)'};${n.tableTextColor ? `--table-color:${n.tableTextColor};` : ''}${n.tableStripeTextColor ? `--table-stripe-color:${n.tableStripeTextColor};` : ''}--table-padding:${n.tableCompact ? `min(6px,${distanceCSS(n, 'tableCellPadding')})` : distanceCSS(n, 'tableCellPadding')};`;
  return '';
}
export function renderContentBlock(e, {editing = false, renderEmbed} = {}) {
  const n = {...e, ...normalizeContent(e)},
    fileAttr = (src, attribute = 'src') =>
      /^asset:/.test(src)
        ? `data-local-asset="${esc(src)}" data-local-attribute="${attribute}"`
        : `${attribute}="${esc(src)}"`;
  if (e.type === 'embed' || e.type === 'pdf') {
    if (n.embedMode === 'pdf')
      return `<div class="content-pdf">${n.documentSrc ? `<iframe ${fileAttr(n.documentSrc)} title="${esc((e.embedTitle && !['Eingebetteter Inhalt', t('Eingebetteter Inhalt')].includes(e.embedTitle) ? e.embedTitle : '') || n.documentFileName || 'PDF-Dokument')}" style="height:${e.embedHeight || 600}px" loading="lazy"></iframe><a ${fileAttr(n.documentSrc, 'href')} target="_blank" rel="noopener">PDF in neuem Fenster öffnen</a>` : '<div class="media-placeholder">' + t('PDF über den Button oben rechts hochladen') + '</div>'}${editing ? `<button type="button" class="html-embed-edit" data-media-settings>${t('PDF bearbeiten')}</button>` : ''}</div>`;
    return renderEmbed(e, {editing});
  }
  if (e.type === 'download')
    return `<a class="btn btn-brand site-button content-download" ${n.downloadSrc ? fileAttr(n.downloadSrc, 'href') : 'href="#"'} download="${esc(n.downloadFileName)}">${buttonContents(e, `<span ${editing ? 'data-inline-field="label" tabindex="0"' : ''}>${esc(e.label || 'Datei herunterladen')}</span>`)}</a>${editing && !n.downloadSrc ? `<small class="small-note">${t('Datei über den Button oben rechts auswählen.')}</small>` : ''}`;
  if (e.type === 'icon') return `<div class="content-icon">${renderIcon(n, {alt: e.alt})}</div>`;
  if (e.type === 'list') {
    const ordered = ['decimal', 'lower-alpha', 'upper-roman'].includes(n.listStyle),
      tag = ordered ? 'ol' : 'ul',
      special = ['check', 'icon'].includes(n.listStyle);
    const lines = runLines({...e, text: String(e.text ?? 'Erster Eintrag\nZweiter Eintrag\nDritter Eintrag')});
    return `<${tag} class="content-author-list ${special ? 'list-with-icons' : ''}" style="list-style-type:${special ? 'none' : n.listStyle}">${lines
      .map(
        (line, i) =>
          `<li>${special ? renderIcon(n.listStyle === 'check' ? {iconLibrary: 'material', iconName: 'check'} : n, {prefix: n.listStyle === 'check' ? 'icon' : 'listIcon', decorative: true}) : ''}<span ${editing ? `data-inline-field="text" data-inline-list="${i}" tabindex="0" aria-label="${t('Listenpunkt {n} bearbeiten', {n: i + 1})}"` : ''}>${renderRuns(line)}</span></li>`
      )
      .join('')}</${tag}>`;
  }
  if (e.type === 'table') {
    const rows = String(e.text ?? 'Spalte 1\tSpalte 2\nEintrag 1\tEintrag 2')
        .split('\n')
        .map(row => row.split('\t')),
      width = Math.max(1, ...rows.map(row => row.length)),
      start = n.tableHeader ? 1 : 0,
      // The last row becomes the footer (e.g. a total) when there is a row left besides the header.
      footer = n.tableFooter && rows.length > start,
      end = footer ? rows.length - 1 : rows.length,
      renderRow = (row, i, tag) =>
        `<tr>${Array.from({length: width}, (_, j) => `<${tag}${tag === 'th' ? ' scope="col"' : ''}${editing ? ` data-inline-field="text" data-inline-cell="${i}:${j}" tabindex="0" aria-label="${t('Zeile {row}, Spalte {column} bearbeiten', {row: i + 1, column: j + 1})}"` : ''}>${esc(row[j] || '')}</${tag}>`).join('')}</tr>`;
    return `<div class="content-table-scroll" role="region" aria-label="${esc(e.title || 'Tabelle')}" tabindex="0"><table class="content-author-table ${n.tableStriped ? 'is-striped' : ''} ${n.tableBordered ? 'is-bordered' : ''}">${e.title ? `<caption${editing ? ' data-inline-field="title" tabindex="0"' : ''}>${esc(e.title)}</caption>` : ''}${n.tableHeader ? `<thead>${renderRow(rows[0], 0, 'th')}</thead>` : ''}<tbody>${rows
      .slice(start, end)
      .map((row, i) => renderRow(row, i + start, 'td'))
      .join('')}</tbody>${footer ? `<tfoot>${renderRow(rows[end], end, 'td')}</tfoot>` : ''}</table></div>`;
  }
  return null;
}
