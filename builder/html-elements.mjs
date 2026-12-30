import {t} from './i18n.mjs';
import {highlightCode} from './code-highlight.mjs';
import {distanceCSS} from './distance-units.mjs';
import {hasTextEffects} from './text-effects.mjs';
import {buttonContents} from './button-icons.mjs';
import {renderRichText} from './rich-text.mjs';
import {normalizeTextElementOptions, dividerStyle} from './text-element-options.mjs';
import {fileMediaURL, localAssetPattern} from './file-media.mjs';
import {renderMediaPlayer} from './media-player.mjs';
import {isReservedFormName} from './form-area.mjs';
// Authorable body elements. Document/head settings remain in the site settings.
export const elementGroups = [
  ['layout', t('Layout & Bereiche')],
  ['text', t('Schriften & Texte')],
  ['media', t('Bilder / Medien')],
  ['components', t('Vorgefertigte Elemente')],
  ['form', t('Formularbereich')]
];
const names = {
  h1: t('Überschrift H1'),
  h2: t('Überschrift H2'),
  h3: t('Überschrift H3'),
  h4: t('Überschrift H4'),
  h5: t('Überschrift H5'),
  h6: t('Überschrift H6'),
  p: t('Absatz'),
  span: t('Textspanne'),
  strong: t('Fett'),
  em: t('Betont'),
  b: t('Fetter Text'),
  i: t('Kursiver Text'),
  u: t('Unterstrichen'),
  s: t('Durchgestrichen'),
  small: t('Kleiner Text'),
  mark: t('Markierung'),
  sub: t('Tiefgestellt'),
  sup: t('Hochgestellt'),
  code: t('Code'),
  pre: t('Codeblock'),
  kbd: t('Tastatureingabe'),
  samp: t('Programmausgabe'),
  var: t('Variable'),
  blockquote: t('Zitatblock'),
  q: t('Zitat'),
  cite: t('Quellenangabe'),
  abbr: t('Abkürzung'),
  address: t('Adresse'),
  time: t('Datum / Zeit'),
  data: t('Datenwert'),
  del: t('Gelöschter Text'),
  ins: t('Eingefügter Text'),
  dfn: t('Begriff'),
  bdi: t('Textrichtung isolieren'),
  bdo: t('Textrichtung'),
  ruby: t('Ruby-Text'),
  rt: t('Ruby-Aussprache'),
  rp: t('Ruby-Klammer'),
  br: t('Zeilenumbruch'),
  wbr: t('Wortumbruch'),
  a: t('Link'),
  figure: t('Bild mit Unterschrift'),
  figcaption: t('Bildunterschrift'),
  picture: t('Responsives Bild'),
  video: t('Video'),
  audio: t('Audio'),
  iframe: t('Einbettung'),
  canvas: t('Zeichenfläche'),
  svg: t('SVG-Grafik'),
  source: t('Medienquelle'),
  track: t('Untertitelspur'),
  map: t('Bildkarte'),
  area: t('Bildkarten-Link'),
  div: t('Container'),
  section: t('Abschnitt'),
  article: t('Artikel'),
  aside: t('Seitenbereich'),
  header: t('Kopfbereich'),
  footer: t('Fußbereich'),
  main: t('Hauptbereich'),
  nav: t('Navigation'),
  search: t('Suchbereich'),
  hr: t('Trennlinie'),
  details: t('Aufklappbarer Bereich'),
  summary: t('Aufklapp-Titel'),
  dialog: t('Dialog'),
  ul: t('Aufzählung'),
  ol: t('Nummerierte Liste'),
  li: t('Listeneintrag'),
  dl: t('Definitionsliste'),
  dt: t('Begriff der Liste'),
  dd: t('Definition'),
  table: t('Tabelle'),
  caption: t('Tabellentitel'),
  thead: t('Tabellenkopf'),
  tbody: t('Tabelleninhalt'),
  tfoot: t('Tabellenfuß'),
  tr: t('Tabellenzeile'),
  th: t('Kopfzelle'),
  td: t('Tabellenzelle'),
  colgroup: t('Spaltengruppe'),
  col: t('Tabellenspalte'),
  label: t('Beschriftung'),
  textarea: t('Textbereich'),
  select: t('Auswahlliste'),
  option: t('Auswahloption'),
  optgroup: t('Optionsgruppe'),
  datalist: t('Vorschlagsliste'),
  fieldset: t('Feldgruppe'),
  legend: t('Feldgruppen-Titel'),
  button: t('Schaltfläche'),
  output: t('Ausgabe'),
  progress: t('Fortschritt'),
  meter: t('Messwert')
};
Object.assign(names, {
  hgroup: 'Überschriftengruppe',
  menu: 'Menüliste',
  embed: 'Medien-Einbettung',
  object: 'Objekt / PDF',
  noscript: 'Inhalt ohne JavaScript',
  template: 'HTML-Vorlage',
  slot: 'Inhaltsplatzhalter'
});
Object.assign(names, {blockquote: t('Zitat mit Quellenangabe'), details: t('Details mit Titel'), pre: 'Code'});
const media = new Set(
  'figure figcaption picture video audio iframe canvas svg source track map area embed object'.split(' ')
);
const layout = new Set(
  'div section article aside header footer main nav search hr details summary dialog hgroup noscript template slot'.split(
    ' '
  )
);
const dataTags = new Set('ul ol li menu dl dt dd table caption thead tbody tfoot tr th td colgroup col'.split(' '));
const form = new Set(
  'label textarea select option optgroup datalist fieldset legend button output progress meter'.split(' ')
);
export const htmlTags = Object.keys(names);
export const htmlDefinitions = Object.entries(names).map(([tag, name]) => ({
  type: `html-${tag}`,
  tag,
  name,
  group: media.has(tag)
    ? 'media'
    : layout.has(tag)
      ? 'layout'
      : dataTags.has(tag)
        ? 'data'
        : form.has(tag)
          ? 'form'
          : 'text'
}));
htmlDefinitions.push(
  {type: 'html-hidden', tag: 'span', name: t('Ausgeblendeter Text'), group: 'text', attribute: 'hidden'},
  {type: 'html-translate', tag: 'span', name: t('Browser-Übersetzung'), group: 'text', attribute: 'translate'}
);
for (const inputType of [
  'text',
  'email',
  'tel',
  'url',
  'search',
  'password',
  'number',
  'date',
  'datetime-local',
  'month',
  'week',
  'time',
  'checkbox',
  'radio',
  'range',
  'color',
  'file',
  'hidden',
  'submit',
  'reset',
  'button',
  'image'
])
  htmlDefinitions.push({
    type: `input-${inputType}`,
    tag: 'input',
    inputType,
    name:
      {
        text: t('Textfeld'),
        email: t('E-Mail-Feld'),
        tel: t('Telefonfeld'),
        url: t('URL-Feld'),
        search: t('Suchfeld'),
        password: t('Passwortfeld'),
        number: t('Zahlenfeld'),
        date: t('Datum'),
        checkbox: t('Checkbox'),
        radio: t('Radiobutton'),
        range: t('Schieberegler'),
        color: t('Farbwahl'),
        file: t('Datei-Upload'),
        hidden: t('Verstecktes Feld'),
        submit: t('Absenden'),
        reset: t('Zurücksetzen'),
        button: t('Eingabebutton'),
        image: t('Bildbutton')
      }[inputType] || inputType,
    group: 'form'
  });
const byType = new Map(htmlDefinitions.map(definition => [definition.type, definition]));
export const htmlDefinition = type => byType.get(type);
export const htmlCatalog = htmlDefinitions.map(d => [
  d.type,
  d.name,
  `HTML ${{blockquote: '<blockquote> + <cite>', details: '<details> + <summary>', pre: '<code> · ' + t('Codeblock / Inline-Code')}[d.tag] || d.attribute || `<${d.tag}>`}${d.inputType ? ` · ${d.inputType}` : ''}`,
  d.tag === 'input' ? '☷' : d.group === 'media' ? '▧' : d.group === 'layout' ? '▦' : d.group === 'data' ? '≡' : 'T',
  d.group === 'media' ? 6 : 6,
  d.group === 'media' ? 8 : d.tag === 'table' ? 8 : 3
]);
export const inlineAttributes = (key, editing) =>
  editing ? ` data-inline-field="${key}" tabindex="0" title="${t('Anklicken und direkt bearbeiten')}"` : '';
export function renderHTMLElement(e, {editing, esc, safeUrl}) {
  const definition = htmlDefinition(e.type);
  if (!definition) return '';
  const fieldName = isReservedFormName(e.fieldName) ? 'field_' + e.id : e.fieldName;
  const tag = definition.tag,
    attr = key => inlineAttributes(key, editing),
    text = (key = 'text') =>
      hasTextEffects(e) ? `<span class="text-effect-text">${renderRichText(e, key)}</span>` : renderRichText(e, key);
  const options = normalizeTextElementOptions(e);
  const label = `<span${attr('label')}>${esc(e.label)}</span>`;
  const mediaURL = ['video', 'audio'].includes(tag)
    ? fileMediaURL(e.mediaSrc, tag)
    : /^https?:\/\/[^\s<>"']+$/i.test(e.mediaSrc || '')
      ? e.mediaSrc
      : '';
  const image = e.src
    ? `<img class="img-fluid" src="${esc(safeUrl(e.src, true))}" alt="${esc(e.alt)}" loading="lazy"${editing ? ' data-inline-media' : ''}>`
    : `<div class="image-placeholder"${editing ? ` data-inline-media tabindex="0" role="button" title="${t('Bild auswählen')}"` : ''}><span aria-hidden="true">▧</span>${editing ? ' ' + t('Bild auswählen') : ''}</div>`;
  const size = e.fontSize ? ` style="font-size:${Math.max(10, Math.min(120, Number(e.fontSize) || 16))}px"` : '';
  if (/^h[1-6]$/.test(tag)) {
    const level = /^h[1-6]$/.test(e.headingLevel) ? e.headingLevel : tag;
    return `<${level}${attr('title')}${size}>${text('title')}</${level}>`;
  }
  if (['ul', 'ol', 'li', 'menu'].includes(tag)) {
    const list = tag === 'ol' ? 'ol' : tag === 'menu' ? 'menu' : 'ul';
    return `<${list} class="content-list"${attr('text')}>${String(e.text)
      .split('\n')
      .map(line => `<li>${esc(line)}</li>`)
      .join('')}</${list}>`;
  }
  if (['dl', 'dt', 'dd'].includes(tag))
    return `<dl${attr('text')}>${String(e.text)
      .split('\n')
      .map(line => {
        const [term, ...description] = line.split(':');
        return `<dt>${esc(term)}</dt><dd>${esc(description.join(':') || 'Beschreibung')}</dd>`;
      })
      .join('')}</dl>`;
  if (['table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'colgroup', 'col'].includes(tag)) {
    const rows = String(e.text)
      .split('\n')
      .map(row => row.split('\t'));
    const cells = (row, i, cell) =>
      row
        .map(
          (value, j) =>
            `<${cell}${attr('text')}${editing ? ` data-inline-cell="${i}:${j}"` : ''}>${esc(value)}</${cell}>`
        )
        .join('');
    return `<div class="table-scroll"><table class="table table-striped"><caption${attr('title')}>${esc(e.title)}</caption>${['col', 'colgroup'].includes(tag) ? `<colgroup>${rows[0].map(() => '<col>').join('')}</colgroup>` : ''}<thead><tr>${cells(rows[0], 0, 'th')}</tr></thead><tbody>${rows
      .slice(1)
      .map((row, i) => `<tr>${cells(row, i + 1, 'td')}</tr>`)
      .join(
        ''
      )}</tbody>${tag === 'tfoot' ? `<tfoot><tr>${cells(rows.at(-1), rows.length - 1, 'td')}</tr></tfoot>` : ''}</table></div>`;
  }
  if (['figure', 'picture', 'svg'].includes(tag))
    return tag === 'figure'
      ? `<figure>${image}<figcaption${attr('text')}>${text()}</figcaption></figure>`
      : tag === 'picture'
        ? `<picture>${image}</picture>`
        : `<svg viewBox="0 0 200 120" role="img" aria-label="${esc(e.alt || 'SVG-Grafik')}"${editing ? ' data-inline-media tabindex="0"' : ''}>${e.src ? `<image href="${esc(safeUrl(e.src, true))}" width="200" height="120" preserveAspectRatio="xMidYMid meet"/>` : '<rect width="200" height="120" rx="16" fill="var(--accent)"/><circle cx="100" cy="60" r="36" fill="var(--primary)"/>'}</svg>`;
  if (['video', 'audio', 'source', 'track'].includes(tag)) {
    if (['video', 'audio'].includes(tag))
      return renderMediaPlayer(e, {editing, esc, url: mediaURL, local: localAssetPattern.test(mediaURL)});
    const kind = tag === 'audio' ? 'audio' : 'video',
      local = localAssetPattern.test(mediaURL),
      source = local ? `data-local-asset="${esc(mediaURL)}"` : mediaURL ? `src="${esc(mediaURL)}"` : '';
    const player = `<${kind} controls preload="metadata" ${tag !== 'source' && tag !== 'track' ? source : ''}>${tag === 'source' ? `<source src="${esc(mediaURL)}">` : tag === 'track' ? `<track kind="captions" src="${esc(mediaURL)}" srclang="de" label="Deutsch">` : ''}</${kind}>`;
    if (!editing) return player;
    return mediaURL && ['video', 'audio'].includes(tag)
      ? `<div class="content-media-preview">${player}<button type="button" class="media-settings-button" data-media-settings>${kind === 'audio' ? t('Audio bearbeiten') : t('Video bearbeiten')}</button></div>`
      : `<button type="button" class="media-placeholder" data-media-settings>${t('Medien laden oder Adresse festlegen')}</button>`;
  }
  if (tag === 'iframe')
    return mediaURL && !editing
      ? `<iframe src="${esc(mediaURL)}" title="${esc(e.title)}" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-presentation" allowfullscreen></iframe>`
      : `<div class="media-placeholder"${editing ? ' data-media-settings tabindex="0" role="button"' : ''}>↗ ${t('Einbettung')}<small>${t('Adresse am Element festlegen')}</small></div>`;
  if (tag === 'embed' || tag === 'object')
    return editing
      ? `<div class="media-placeholder" data-media-settings tabindex="0" role="button">${t('Dokument / Medien-Adresse festlegen')}</div>`
      : tag === 'embed'
        ? `<embed src="${esc(mediaURL)}" title="${esc(e.title)}">`
        : `<object data="${esc(mediaURL)}" aria-label="${esc(e.title)}">${text()}</object>`;
  if (tag === 'canvas') return `<canvas width="640" height="360" aria-label="${esc(e.title)}">${text()}</canvas>`;
  if (['map', 'area'].includes(tag))
    return `${image}<map name="map-${esc(e.id)}"><area shape="default" href="${esc(safeUrl(e.href))}" alt="${esc(e.alt || e.label)}"></map>`.replace(
      '<img ',
      '<img usemap="#map-' + esc(e.id) + '" '
    );
  if (tag === 'input') {
    const type = definition.inputType,
      attrs = `name="${esc(fieldName)}" ${e.required ? 'required' : ''} ${editing ? 'tabindex="-1"' : ''}`;
    if (['submit', 'reset', 'button'].includes(type))
      return `<input type="${type}" class="btn btn-brand site-button" name="${esc(fieldName)}" value="${esc(e.label)}">`;
    if (type === 'image')
      return `<input type="image" name="${esc(fieldName)}" src="${esc(safeUrl(e.src, true))}" alt="${esc(e.alt || e.label)}"${editing ? ' data-inline-media tabindex="0"' : ''}>`;
    if (type === 'hidden')
      return editing
        ? `<span class="field-preview">${t('Verstecktes Feld')}</span>`
        : `<input type="hidden" name="${esc(fieldName)}" value="${esc(e.text)}">`;
    return `<label class="${['radio', 'checkbox'].includes(type) ? 'form-check' : 'form-group'}">${label}<input class="${['radio', 'checkbox', 'range', 'color', 'file'].includes(type) ? '' : 'input'}" type="${type}" ${attrs} placeholder="${esc(e.placeholder)}" ${type === 'range' ? 'min="0" max="100"' : type === 'color' ? 'value="#7764df"' : ''}></label>`;
  }
  if (['select', 'option', 'optgroup', 'datalist'].includes(tag)) {
    const options = String(e.options)
      .split('\n')
      .map(value => `<option value="${esc(value)}">${esc(value)}</option>`)
      .join('');
    return `<label class="form-group">${label}${tag === 'datalist' ? `<input class="input" name="${esc(fieldName)}" list="list-${esc(e.id)}"><datalist id="list-${esc(e.id)}">${options}</datalist>` : `<select class="select" name="${esc(fieldName)}" ${e.required ? 'required' : ''}>${tag === 'optgroup' ? `<optgroup label="${esc(e.title)}">${options}</optgroup>` : options}</select>`}</label>`;
  }
  if (tag === 'textarea')
    return `<label class="form-group">${label}<textarea class="input" name="${esc(fieldName)}" placeholder="${esc(e.placeholder)}" ${e.required ? 'required' : ''}></textarea></label>`;
  if (['fieldset', 'legend'].includes(tag))
    return `<fieldset><legend${attr('title')}>${esc(e.title)}</legend><label class="form-group">${label}<input class="input" name="${esc(fieldName)}" placeholder="${esc(e.placeholder)}"></label></fieldset>`;
  if (tag === 'button')
    return `<button type="button" class="btn btn-brand site-button">${buttonContents(e, label)}</button>`;
  if (tag === 'progress' || tag === 'meter') {
    const value = Math.max(0, Math.min(100, Number(e.value) || 0));
    if (tag === 'progress')
      return `<div class="content-progress${options.progressAnimated ? ' is-animated' : ''}" style="--progress-fill:${options.barColor || 'var(--brand)'};--progress-track:${options.trackColor || 'var(--border)'};--progress-height:${distanceCSS(options, 'barHeight')}">${options.progressShowLabel ? `<label for="progress-${esc(e.id)}"${attr('label')}>${esc(e.label)}</label>` : ''}<div class="content-progress-track"><progress id="progress-${esc(e.id)}" aria-label="${esc(e.label || 'Fortschritt')}" value="${value}" max="100">${value}%</progress>${options.progressDisplay === 'percentage' ? `<span class="content-progress-value" aria-hidden="true">${value}%</span>` : ''}</div></div>`;
    return `<label class="content-progress" style="--progress-fill:${options.barColor || 'var(--brand)'};--progress-track:${options.trackColor || 'var(--border)'};--progress-height:${distanceCSS(options, 'barHeight')}">${label}<${tag} value="${value}" max="100">${value}%</${tag}></label>`;
  }
  if (tag === 'details' || tag === 'summary')
    return `<details class="content-details" ${editing ? 'open' : ''}><summary${attr('title')}>${text('title')}</summary><p${attr('text')}>${text()}</p></details>`;
  if (tag === 'dialog')
    return `<div class="dialog-example"><h3${attr('title')}>${text('title')}</h3><p${attr('text')}>${text()}</p><button type="button" class="site-button" data-open-dialog="dialog-${esc(e.id)}">${buttonContents(e, label)}</button><dialog id="dialog-${esc(e.id)}"><h3>${text('title')}</h3><p>${text()}</p><form method="dialog"><button class="site-button">Schließen</button></form></dialog></div>`;
  if (tag === 'hr') return `<hr class="content-divider" style="${dividerStyle(e)}">`;
  if (tag === 'br' || tag === 'wbr') return editing ? `<span class="field-preview">↵ ${t('Umbruch')}</span>` : `<${tag}>`;
  if (tag === 'a') return `<a class="text-link" href="${esc(safeUrl(e.href))}"${attr('label')}>${esc(e.label)}</a>`;
  if (tag === 'pre' || tag === 'code')
    return options.codeDisplay === 'inline'
      ? `<code${attr('text')}>${esc(e.text)}</code>`
      : `<pre class="code-block code-theme-${options.codeTheme}"${attr('text')}><code>${highlightCode(e.text, options.codeLanguage)}</code></pre>`;
  if (tag === 'blockquote')
    return `<blockquote><p${attr('text')}>${text()}</p>${e.quoteSource || editing ? `<footer><cite${attr('quoteSource')}>${esc(e.quoteSource)}</cite></footer>` : ''}</blockquote>`;
  if (tag === 'hgroup')
    return `<hgroup><h2${attr('title')}>${text('title')}</h2><p${attr('text')}>${text()}</p></hgroup>`;
  if (tag === 'noscript' || tag === 'template')
    return editing
      ? `<div class="field-preview"><small>&lt;${tag}&gt;</small><p${attr('text')}>${text()}</p></div>`
      : `<${tag}>${tag === 'template' ? `<p>${text()}</p>` : text()}</${tag}>`;
  if (tag === 'ruby' || tag === 'rt' || tag === 'rp')
    return `<ruby${attr('text')}>${text()}<rp>(</rp><rt>${esc(e.label)}</rt><rp>)</rp></ruby>`;
  return `<${tag}${attr(['label', 'output'].includes(tag) ? 'label' : 'text')}${size}${tag === 'abbr' ? ` title="${esc(e.title)}"` : tag === 'bdo' ? ' dir="rtl"' : tag === 'data' ? ` value="${esc(e.label)}"` : ''}>${['label', 'output'].includes(tag) ? esc(e.label) : text()}</${tag}>`;
}
