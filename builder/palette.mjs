import {t} from './i18n.mjs';
import {elementGroups, htmlDefinition} from './html-elements.mjs';
import {esc} from './core.mjs';
const legacyGroups = {
  'content-slider': 'media',
  accordion: 'text',
  tabs: 'text',
  modal: 'text',
  'stack-container': 'layout',
  news: 'components',
  hours: 'components',
  pdf: 'media',
  embed: 'media',
  download: 'text',
  icon: 'media',
  list: 'text',
  table: 'text',
  hero: 'components',
  heading: 'text',
  text: 'text',
  image: 'media',
  button: 'text',
  card: 'components',
  slider: 'media',
  form: 'form',
  scene: 'media',
  spacer: 'layout',
  'layout-section': 'layout',
  'flex-container': 'layout',
  'grid-container': 'layout'
};
// Details/summary is covered by the accordion: it stays supported in existing projects but is no
// longer offered in the toolbox.
export const additionalTextTypes = ['html-blockquote', 'html-pre', 'html-progress'];
const additional = new Set(additionalTextTypes);
const omitted = new Set([
  'html-q',
  'html-cite',
  'html-summary',
  'html-code',
  'html-wbr',
  'html-br',
  'html-span',
  'html-bdi',
  'html-bdo',
  'html-hidden',
  'html-translate',
  'html-figure',
  'html-figcaption',
  'html-picture'
]);
const visibleTypes = new Set([
  'content-slider',
  'accordion',
  'tabs',
  'modal',
  'stack-container',
  'news',
  'hours',
  'flex-container',
  'grid-container',
  'layout-section',
  'spacer',
  'hero',
  'heading',
  'text',
  'image',
  'slider',
  'button',
  'card',
  'form',
  'scene',
  'pdf',
  'embed',
  'download',
  'icon',
  'list',
  'table',
  'html-hr',
  'html-video',
  'html-audio',
  ...additionalTextTypes
]);
export const paletteCatalog = catalog => catalog.filter(item => visibleTypes.has(item[0]) && !omitted.has(item[0]));
const itemMarkup = ([type, name, description, symbol]) =>
  `<button type="button" class="palette-item${description.startsWith('HTML') ? ' has-tag' : ''}" draggable="true" data-action="add-element" data-type="${type}" title="${esc(description)} · ${t('Klicken oder ins Raster ziehen')}"><span aria-hidden="true">${symbol}</span><strong>${esc(name)}</strong>${description.startsWith('HTML') ? `<small>${esc(description.slice(5))}</small>` : ''}<i aria-hidden="true">+</i></button>`;
export function paletteMarkup(catalog, search = '', openGroups = new Set(['text', 'components'])) {
  catalog = paletteCatalog(catalog);
  const synonyms = {image: 'Foto Photo', button: 'Schaltfläche', modal: 'Popup Pop-up', news: 'News Blog Beiträge'};
  const query = search.trim().toLowerCase(),
    items = catalog.filter(item =>
      `${synonyms[item[0]] || ""} ${item[0]} ${item[1]} ${item[2]} ${item[0] === 'heading' ? 'h1 h2 h3 h4 h5 h6' : item[0] === 'text' ? 'Absatz Paragraf paragraph p' : item[0] === 'image' ? 'figure figcaption picture responsive Bildunterschrift' : ''} ${additional.has(item[0]) ? 'Weitere Textelemente' : ''}`
        .toLowerCase()
        .includes(query)
    );
  if (!items.length) return `<p class="empty-search">${t('Kein passendes Element gefunden.')}</p><button class="btn btn-outline btn-wide" data-action="clear-search">${t('Alle Elemente zeigen')}</button>`;
  return `<div class="palette-groups" data-palette-query="${esc(query)}">${elementGroups
    .map(([id, label]) => {
      const group = items.filter(
        item =>
          (additional.has(item[0]) || item[0] === 'html-hr'
            ? 'text'
            : htmlDefinition(item[0])?.group || legacyGroups[item[0]]) === id
      );
      if (!group.length) return '';
      const basic = group.filter(item => !additional.has(item[0])),
        more = additionalTextTypes.map(type => group.find(item => item[0] === type)).filter(Boolean),
        order =
          id === 'text'
            ? ['heading', 'text', 'html-hr', 'list', 'button', 'accordion', 'tabs', 'modal', 'download', 'table']
            : id === 'media'
              ? ['image', 'slider', 'content-slider', 'icon', 'html-video', 'html-audio', 'scene', 'pdf', 'embed']
              : id === 'layout'
                ? ['flex-container', 'grid-container', 'stack-container', 'layout-section', 'spacer']
                : null;
      if (order) basic.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
      return `<details class="palette-group" data-palette-group="${id}" ${query || openGroups.has(id) ? 'open' : ''}><summary><span>${label}</span><small>${group.length}</small><i aria-hidden="true">⌄</i></summary><div class="palette-items">${basic.map(itemMarkup).join('')}${more.length ? `<details class="palette-more" data-palette-more="text" ${query || openGroups.has('text-more') ? 'open' : ''}><summary><span>${t('Weitere Textelemente')}</span><small>${more.length}</small><i aria-hidden="true">⌄</i></summary><div class="palette-items">${more.map(itemMarkup).join('')}</div></details>` : ''}</div></details>`;
    })
    .join('')}</div><p class="small-note">${t('Anklicken oder ins Raster ziehen. Texte und Bilder bearbeitest du direkt auf der Leinwand.')}</p>`;
}
