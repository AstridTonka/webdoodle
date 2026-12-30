import {plainAddress} from './link-address.mjs';
import {t} from './i18n.mjs';
import {hexColor, parseColor} from './colors.mjs';
import {gradientCSS, normalizeGradientStops} from './gradients.mjs';
import {distanceCSS, distanceNumber, isDistanceKey, copyDistanceUnits} from './distance-units.mjs';
import {chromeLinkIcon, normalizeChromeLinkIcon} from './chrome-links.mjs';
import {parseLibraryIcon, renderIcon} from './icons.mjs';
import {renderButtonIcon} from './button-icons.mjs';
import {normalizeHTMLEmbed, renderHTMLEmbed} from './html-embed.mjs';
import {renderChromeFlag} from './chrome-flags.mjs';
import {resolveNavItem} from './navigation.mjs';
import {isChromeFont, chromeFontCSS} from './navigation-fonts.mjs';
export function renderChromeIcon(icon) {
  const library = parseLibraryIcon(icon);
  return icon?.startsWith('flag:')
    ? renderChromeFlag(icon)
    : library
      ? renderIcon(library, {decorative: true})
      : renderButtonIcon(icon);
}

const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
export const chromeRows = [['main', 'Bereich']];
export const chromeZones = [
  ['left', 'Links'],
  ['center', 'Mitte'],
  ['right', 'Rechts']
];
export const chromeTypes = [
  ['brand', 'Logo & Name'],
  ['menu', 'Menü'],
  ['extra-menu', 'Weiteres Menü'],
  ['text', 'Text / Kontakt'],
  ['button', 'Button'],
  ['icon', 'Icon / Link'],
  ['social', 'Linkliste / Social'],
  ['languages', 'Flaggen / Sprachen'],
  ['copyright', 'Copyright'],
  ['divider', 'Trennlinie'],
  ['spacer', 'Abstand'],
  ['html', 'HTML / Einbettung']
];
const devices = ['desktop', 'tablet', 'mobile'];
const limits = {
  paddingX: [0, 120],
  paddingY: [0, 100],
  minHeight: [0, 400],
  gap: [0, 80],
  fontSize: [10, 40],
  borderWidth: [0, 12]
};
const colors = ['background', 'background2', 'textColor', 'linkColor', 'borderColor'];
const rowStyle = {
  paddingX: 28,
  paddingY: 18,
  minHeight: 0,
  gap: 16,
  fontSize: 14,
  borderWidth: 0,
  background: '',
  background2: '',
  textColor: '',
  linkColor: '',
  borderColor: '',
  layout: 'columns',
  leftFlow: 'row',
  centerFlow: 'row',
  rightFlow: 'row'
};
const blockLimits = {
  fontSize: [10, 96],
  fontWeight: [100, 900],
  paddingX: [0, 120],
  paddingY: [0, 100],
  borderWidth: [0, 12],
  radius: [0, 100],
  gap: [0, 80],
  iconSize: [12, 80]
};
export const chromeBlockView = (block, device) => ({
  ...block.style,
  ...(device === 'desktop' ? {} : block.responsive?.[device])
});
function blockStyle(input = {}) {
  if (!input || typeof input !== 'object') return {};
  const result = {};
  for (const [key, [min, max]] of Object.entries(blockLimits))
    if (Number.isFinite(input[key]))
      result[key] = isDistanceKey(key) ? distanceNumber(input, key, min, max, min) : number(input[key], min, max, min);
  for (const key of ['color', 'background', 'hoverColor', 'borderColor'])
    if (parseColor(input[key])) result[key] = hexColor(input[key]);
  if (['inherit', 'left', 'center', 'right'].includes(input.align)) result.align = input.align;
  if (isChromeFont(input.fontFamily)) result.fontFamily = input.fontFamily;
  return copyDistanceUnits(result, input, ['paddingX', 'paddingY', 'gap']);
}
const number = (value, min, max, fallback) =>
  Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : fallback;
export function chromeLink(value) {
  const link = String(value || '')
    .trim()
    .slice(0, 1000);
  if (/[\s<>"'\\\x00-\x1f]/.test(link) || link.startsWith('//')) return '';
  if (/^https?:\/\//i.test(link)) {
    try {
      const url = new URL(link);
      return !url.username && !url.password ? url.href : '';
    } catch {
      return '';
    }
  }
  if (/^mailto:[^@]+@[^@]+$/i.test(link) || /^tel:[+\d().-]+$/i.test(link)) return link;
  const plain = plainAddress(link);
  if (plain) return plain;
  return /^(?:#[\w-]+|\/?(?:\.{1,2}\/)*(?:[\w%.-]+\/)*[\w%.-]+(?:\.html)?(?:[?#][\w%=&.#/-]*)?|\/)$/i.test(link) &&
    !link.includes(':')
    ? link
    : '';
}
// Older blocks without an explicit selection display the first custom menu.
export function chromeExtraMenu(project, block) {
  return block.menuId ? project.menus?.find(menu => menu.id === block.menuId) : project.menus?.[0];
}
export function newChromeBlock(type, id) {
  return {
    id,
    type: chromeTypes.some(([key]) => key === type) ? type : 'text',
    text: {text: t('Dein Text'), button: t('Kontakt aufnehmen'), icon: 'Link', copyright: '© {year} {brand}'}[type] || '',
    href: type === 'button' ? t('#kontakt') : '',
    brandDisplay: 'both',
    logoHeight: 0,
    newTab: false,
    links: [],
    linkDisplay: type === 'languages' ? 'icons' : 'both',
    style: {},
    responsive: {},
    ...(type === 'icon' ? {icon: 'external'} : {}),
    ...(type === 'extra-menu' ? {menuId: ''} : {}),
    ...(type === 'html' ? normalizeHTMLEmbed({embedHeight: 160}) : {}),
    ...(type === 'divider' || type === 'spacer' ? {width: 32, height: type === 'divider' ? 32 : 16} : {}),
    visible: {desktop: true, tablet: true, mobile: true}
  };
}
export function newChromeLayout(kind = 'header') {
  const rows = chromeRows.map(([id]) => ({
    id,
    ...rowStyle,
    visible: {desktop: id === 'main', tablet: id === 'main', mobile: id === 'main'},
    responsive: {},
    zones: {left: [], center: [], right: []}
  }));
  if (kind === 'header') {
    rows[0].zones.left.push(newChromeBlock('brand', 'header-brand'));
    rows[0].zones.right.push(newChromeBlock('menu', 'header-menu'));
  } else {
    const text = newChromeBlock('text', 'footer-text');
    text.text = t('{brand} · Mit guten Ideen beginnt alles.');
    rows[0].zones.left.push(text);
    rows[0].zones.right.push(newChromeBlock('copyright', 'footer-copyright'));
    rows[0].responsive.mobile = {layout: 'stack'};
  }
  return {maxWidth: 1240, fullWidth: false, rows};
}
function style(input = {}, partial = false) {
  const result = partial ? {} : {...rowStyle};
  for (const [key, [min, max]] of Object.entries(limits))
    if (!partial || Object.hasOwn(input, key))
      result[key] = isDistanceKey(key)
        ? distanceNumber(input, key, min, max, rowStyle[key])
        : number(input[key], min, max, rowStyle[key]);
  for (const key of colors)
    if (!partial || Object.hasOwn(input, key)) result[key] = parseColor(input[key]) ? hexColor(input[key]) : '';
  if (['color', 'gradient'].includes(input.backgroundPaint)) result.backgroundPaint = input.backgroundPaint;
  if (Object.hasOwn(input, 'backgroundGradientStops')) {
    result.backgroundGradientStops = normalizeGradientStops(input.backgroundGradientStops);
    if (result.backgroundGradientStops.length) result.background2 = result.backgroundGradientStops.at(-1).color;
  }
  if (!partial || Object.hasOwn(input, 'layout')) result.layout = input.layout === 'stack' ? 'stack' : 'columns';
  for (const [zone] of chromeZones) {
    const key = zone + 'Flow';
    if (!partial || Object.hasOwn(input, key)) result[key] = input[key] === 'column' ? 'column' : 'row';
  }
  return copyDistanceUnits(result, input, ['paddingX', 'paddingY', 'gap']);
}
export function normalizeChromeLayout(input, kind = 'header') {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  // Merge older multi-row layouts without dropping their blocks or visibility.
  const oldRows = Array.isArray(input.rows)
    ? ['top', 'main', 'bottom'].map(id => input.rows.find(row => row?.id === id)).filter(Boolean)
    : [];
  if (oldRows.length > 1) {
    const main = oldRows.find(row => row.id === 'main') || oldRows[0],
      merged = {...main, id: 'main', visible: {}, zones: {}};
    for (const device of devices) merged.visible[device] = oldRows.some(row => row.visible?.[device] !== false);
    for (const [zone] of chromeZones)
      merged.zones[zone] = oldRows.flatMap(row =>
        (Array.isArray(row.zones?.[zone]) ? row.zones[zone] : []).map(block => ({
          ...block,
          visible: Object.fromEntries(
            devices.map(device => [device, row.visible?.[device] !== false && block?.visible?.[device] !== false])
          )
        }))
      );
    input = {...input, rows: [merged]};
  }
  const defaults = newChromeLayout(kind),
    ids = new Set();
  let menu = false,
    total = 0;
  const rows = defaults.rows.map((fallback, index) => {
    const raw = Array.isArray(input.rows) ? input.rows.find(row => row?.id === fallback.id) || {} : {},
      result = {id: fallback.id, ...style(raw), visible: {}, responsive: {}, zones: {left: [], center: [], right: []}};
    for (const device of devices)
      result.visible[device] =
        typeof raw.visible?.[device] === 'boolean' ? raw.visible[device] : fallback.visible[device];
    for (const device of ['tablet', 'mobile'])
      if (raw.responsive?.[device] && typeof raw.responsive[device] === 'object')
        result.responsive[device] = style(raw.responsive[device], true);
    for (const [zone] of chromeZones)
      for (const item of (Array.isArray(raw.zones?.[zone]) ? raw.zones[zone] : fallback.zones[zone]).slice(0, 36)) {
        if (!item || !chromeTypes.some(([type]) => type === item.type) || total >= 36 || (item.type === 'menu' && menu))
          continue;
        const stem = /^[\w-]{1,80}$/.test(item.id) ? item.id : `${kind}-${index}-${zone}-${total}`;
        let id = stem,
          suffix = 2;
        while (ids.has(id)) id = stem.slice(0, 72) + '-' + suffix++;
        ids.add(id);
        total++;
        if (item.type === 'menu') menu = true;
        const block = newChromeBlock(item.type, id);
        block.text = String(item.text ?? block.text).slice(0, 4000);
        block.href = chromeLink(item.href);
        block.newTab = item.newTab === true;
        block.brandDisplay = ['both', 'logo', 'name'].includes(item.brandDisplay) ? item.brandDisplay : 'both';
        block.logoHeight = number(item.logoHeight, 0, 180, 0);
        block.links = (Array.isArray(item.links) ? item.links : [])
          .slice(0, 12)
          .filter(link => link && typeof link === 'object')
          .map(link => ({
            text: String(link.text ?? '').slice(0, 100),
            href: chromeLink(link.href),
            icon: normalizeChromeLinkIcon(link.icon),
            visible: link.visible !== false
          }));
        if (item.type === 'html') Object.assign(block, normalizeHTMLEmbed(item));
        if (item.type === 'icon') block.icon = normalizeChromeLinkIcon(item.icon);
        if (item.type === 'extra-menu') block.menuId = /^[\w-]{1,40}$/.test(item.menuId || '') ? item.menuId : '';
        if (item.type === 'divider' || item.type === 'spacer') {
          block.width = distanceNumber(item, 'width', 1, 600, 32);
          block.height = distanceNumber(item, 'height', 1, 400, 16);
          copyDistanceUnits(block, item, ['width', 'height']);
        }
        block.linkDisplay = ['both', 'icons', 'text'].includes(item.linkDisplay) ? item.linkDisplay : 'both';
        block.style = blockStyle(item.style);
        for (const device of ['tablet', 'mobile'])
          if (item.responsive?.[device] && typeof item.responsive[device] === 'object')
            block.responsive[device] = blockStyle(item.responsive[device]);
        for (const device of devices) block.visible[device] = item.visible?.[device] !== false;
        result.zones[zone].push(block);
      }
    return result;
  });
  return {maxWidth: number(input.maxWidth, 320, 2400, 1240), fullWidth: input.fullWidth === true, rows};
}
export const chromeRowView = (row, device) => {
  const own = device === 'desktop' ? {} : row.responsive?.[device] || {},
    view = {...row, ...own};
  view.backgroundPaint =
    own.backgroundPaint ||
    (Object.hasOwn(own, 'background2')
      ? own.background2
        ? 'gradient'
        : 'color'
      : row.backgroundPaint || (view.background2 ? 'gradient' : 'color'));
  return view;
};
export const chromeHasMenu = layout =>
  layout?.rows.some(row => Object.values(row.zones).some(blocks => blocks.some(block => block.type === 'menu')));
const rowTokens = row =>
  devices
    .flatMap(device => {
      const value = chromeRowView(row, device),
        paint =
          value.backgroundPaint === 'gradient'
            ? gradientCSS({
                angle: 135,
                start: value.background || 'transparent',
                end: value.background2,
                stops: value.backgroundGradientStops
              })
            : value.background || 'var(--nav-background,transparent)';
      const flows = Object.fromEntries(
        chromeZones.flatMap(([zone]) => [
          [zone + '-flow', value[zone + 'Flow'] || 'row'],
          [
            zone + '-align',
            value[zone + 'Flow'] === 'column'
              ? {left: 'flex-start', center: 'center', right: 'flex-end'}[zone]
              : 'center'
          ]
        ])
      );
      return Object.entries({
        background: paint,
        color: value.textColor || 'var(--ink)',
        link: value.linkColor || 'var(--nav-hover-color,var(--primary))',
        border: value.borderWidth + 'px solid ' + (value.borderColor || 'var(--border)'),
        x: distanceCSS(value, 'paddingX'),
        y: distanceCSS(value, 'paddingY'),
        height: value.minHeight + 'px',
        gap: distanceCSS(value, 'gap'),
        size: value.fontSize + 'px',
        display: row.visible[device] ? 'block' : 'none',
        ...flows
      }).map(([key, v]) => `--chrome-${key}-${device}:${v}`);
    })
    .join(';');
export function renderChromeRows(layout, kind, project, page, {editing = false, menu = '', device = 'desktop'} = {}) {
  const text = value =>
    esc(
      String(value || '')
        .replaceAll('{year}', String(new Date().getFullYear()))
        .replaceAll('{brand}', project.settings.brand)
    );
  const link = (label, href, newTab = false, cls = '') =>
    href
      ? `<a class="${cls}" href="${esc(href)}"${newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`
      : `<span class="${cls}">${label}</span>`;
  const blockMarkup = block => {
    let body = '';
    if (block.type === 'brand') {
      const s = project.settings,
        logo =
          s.logo && block.brandDisplay !== 'name'
            ? `<img src="${esc(s.logo)}" alt="${esc(s.brand)}"${block.logoHeight ? ` style="height:${block.logoHeight}px"` : ''}>`
            : '';
      body = link(
        (logo || '<span class="brand-symbol" aria-hidden="true">✳</span>') +
          (block.brandDisplay !== 'logo' || !logo ? `<span>${text(s.brand)}</span>` : ''),
        block.href || 'index.html',
        block.newTab,
        'site-brand chrome-brand'
      );
    } else if (block.type === 'menu') body = menu;
    else if (block.type === 'extra-menu') {
      // One of the project's own menus as a link list; entries whose target is gone are left out.
      const own = chromeExtraMenu(project, block),
        entries = (own?.items || []).map(item => ({item, target: resolveNavItem(project, page, item)})).filter(({target}) => !target.missing);
      body = own
        ? `<nav class="chrome-link-list chrome-extra-menu" aria-label="${esc(own.name)}">${entries
            .map(({item, target}) =>
              link(`<span>${esc(target.label)}</span>`, target.href, item.newTab, target.active ? 'is-active' : '')
            )
            .join('')}</nav>`
        : editing
          ? `<span class="chrome-empty-hint">${t('Noch kein weiteres Menü angelegt')}</span>`
          : '';
    }
    else if (block.type === 'languages' && !block.links.length && (project._translationRoot || project).localizations?.length)
      // Without own links the element shows the project's language versions; renderPage fills in the counterparts.
      body = `<nav class="chrome-link-list" data-language-links="${block.linkDisplay}" aria-label="Languages / Sprachen"></nav>`;
    else if (['social', 'languages'].includes(block.type))
      body = `<nav class="chrome-link-list" aria-label="${block.type === 'languages' ? 'Sprachversionen' : 'Weitere Links'}">${block.links
        .filter(entry => entry.visible !== false)
        .map(entry => {
          const icon = chromeLinkIcon(entry),
            glyph = block.linkDisplay === 'text' ? '' : renderChromeIcon(icon),
            label = entry.text || entry.href || 'Link';
          return link(
            glyph +
              `<span${block.linkDisplay === 'icons' && glyph ? ' class="chrome-link-label-hidden"' : ''}>${text(label)}</span>`,
            entry.href,
            block.newTab,
            'chrome-social-link'
          );
        })
        .join(
          ''
        )}${editing && !block.links.length ? `<span class="chrome-empty-links">${t('Links hinzufügen')}</span>` : ''}</nav>`;
    else if (block.type === 'icon')
      body = link(
        renderChromeIcon(chromeLinkIcon(block)) +
          `<span class="chrome-link-label-hidden">${text(block.text || 'Link')}</span>`,
        block.href,
        block.newTab,
        'chrome-icon-link'
      );
    else if (block.type === 'html') body = renderHTMLEmbed(block);
    else if (block.type === 'divider')
      body = `<span class="chrome-divider" role="separator" style="width:${distanceCSS(block, 'width')};height:${distanceCSS(block, 'height')}"></span>`;
    else if (block.type === 'spacer')
      body = `<span class="chrome-spacer" aria-hidden="true" style="width:${distanceCSS(block, 'width')};height:${distanceCSS(block, 'height')}"></span>`;
    else
      body = link(
        text(block.text).replaceAll('\n', '<br>'),
        block.href,
        block.newTab,
        block.type === 'button' ? 'site-button chrome-button' : 'chrome-copy'
      );
    const visibility = devices.map(d => `--chrome-item-${d}:${block.visible[d] ? 'contents' : 'none'}`).join(';');
    const tokens = devices
      .flatMap(d =>
        Object.entries(chromeBlockView(block, d))
          .filter(([key]) => !key.endsWith('Unit'))
          .map(
            ([key, value]) =>
              `--chrome-block-${key}-${d}:${isDistanceKey(key) ? distanceCSS(chromeBlockView(block, d), key) : key === 'fontFamily' ? chromeFontCSS(value, project.settings) : typeof value === 'number' && key !== 'fontWeight' ? value + 'px' : value}`
          )
      )
      .join(';');
    const styled = [...new Set(devices.flatMap(d => Object.keys(chromeBlockView(block, d))))].join(' ');
    return `<div class="chrome-item chrome-item-${block.type}${block.type === 'menu' && kind === 'header' ? ' chrome-item-header-menu' : ''}" data-chrome-item="${esc(block.id)}"${styled ? ` data-chrome-style="${esc(styled)}"` : ''} style="${esc(visibility + (tokens ? ';' + tokens : ''))}">${body}</div>`;
  };
  return (
    layout.rows
      .map(
        row =>
          `<div class="chrome-row" data-chrome-row="${row.id}" data-layout-desktop="${row.layout}" data-layout-tablet="${chromeRowView(row, 'tablet').layout}" data-layout-mobile="${chromeRowView(row, 'mobile').layout}" style="${esc(rowTokens(row))}"><div class="chrome-row-inner">${chromeZones.map(([zone]) => `<div class="chrome-zone chrome-zone-${zone}">${row.zones[zone].map(blockMarkup).join('')}</div>`).join('')}</div></div>`
      )
      .join('') +
    (editing
      ? `<button class="chrome-edit" type="button" data-edit-chrome="${kind}">${kind === 'header' ? t('Kopfzeile gestalten') : t('Fußzeile gestalten')}</button>`
      : '')
  );
}
export function renderChromeFooter(project, page, options = {}) {
  const layout = project.settings.footerBuilder;
  if (!layout) return '';
  const links = (options.links || [])
    .map(entry => `<a href="${esc(entry.href)}"${entry.active ? ' aria-current="page"' : ''}>${esc(entry.label)}</a>`)
    .join('');
  const rows = renderChromeRows(layout, 'footer', project, page, {...options, menu: `<nav class="chrome-link-list" aria-label="Fußnavigation">${links}</nav>`}),
    // Legal pages of the automatic menu that the footer does not link yet get their own small line.
    legal = (options.legal || []).filter(entry => !rows.includes(`href="${esc(entry.href)}"`));
  return `<footer class="site-footer site-chrome" data-chrome-kind="footer" ${options.editing ? `data-chrome-device="${options.device || 'desktop'}"` : ''} style="--chrome-width:${layout.fullWidth ? 'none' : layout.maxWidth + 'px'}">${rows}${legal.length ? `<div class="chrome-legal"><nav class="chrome-link-list" aria-label="Rechtliches">${legal.map(entry => `<a href="${esc(entry.href)}"${entry.active ? ' aria-current="page"' : ''}>${esc(entry.label)}</a>`).join('')}</nav></div>` : ''}</footer>`;
}
