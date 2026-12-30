import {t} from './i18n.mjs';
import {
  newChromeLayout,
  newChromeBlock,
  normalizeChromeLayout,
  chromeZones,
  chromeTypes,
  chromeRowView,
  chromeHasMenu,
  chromeExtraMenu,
  chromeBlockView,
  chromeLink,
  renderChromeIcon
} from './site-chrome.mjs';
import {chromeLinkIcons, chromeFlags, chromeLinkIcon} from './chrome-links.mjs';
import {bindNavigation} from './navigation-runtime.mjs';
import {navigationFontOptions} from './navigation-fonts.mjs';
import {fontPicker} from './font-picker.mjs';
import {deviceIcon} from './device-icons.mjs';
import {gradientEditorMarkup} from './gradient-editor.mjs';
import {colorControl} from './color-picker.mjs';
import {parseColor, hexColor} from './colors.mjs';
import {gradientStops} from './gradients.mjs';
// Studio names for the element types and zones; the website module keeps its own labels.
const typeNames = () => ({brand: t('Logo & Name'), menu: t('Menü'), 'extra-menu': t('Weiteres Menü'), text: t('Text / Kontakt'), button: t('Button'), icon: t('Icon / Link'), social: t('Linkliste / Social'), languages: t('Flaggen / Sprachen'), copyright: t('Copyright'), divider: t('Trennlinie'), spacer: t('Abstand'), html: t('HTML / Einbettung')});
const typeOptions = () => chromeTypes.map(([id, label]) => [id, typeNames()[id] || label]);
const zoneOptions = () => chromeZones.map(([id, label]) => [id, {left: t('Links'), center: t('Mitte'), right: t('Rechts')}[id] || label]);
const esc = v =>
  String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const clone = value => JSON.parse(JSON.stringify(value));
const field = (label, key, value, type = 'text', extra = '') =>
  `<label class="field"><span>${label}</span><input data-chrome-field="${key}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const select = (label, key, value, options) =>
  `<label class="field"><span>${label}</span><select data-chrome-field="${key}">${options.map(([id, text]) => `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
const check = (label, key, value) =>
  `<label class="config-check"><input type="checkbox" data-chrome-field="${key}" ${value ? 'checked' : ''}> ${label}</label>`;
const button = (action, label, extra = '') =>
  `<button type="button" class="btn btn-outline" data-chrome-action="${action}" ${extra}>${label}</button>`;
export function createChromeEditor(api) {
  const doc = api.document;
  let kind = 'header',
    device = 'desktop',
    rowID = 'main',
    zone = 'left',
    selected = '',
    before = null,
    drag = null,
    controller = null,
    observer = null,
    active = false,
    previewScroll = null,
    // An opened menu stays open while its design is being changed (the preview reloads on every edit).
    menuOpen = false,
    blockPanel = 'content',
    pickerZone = '',
    addIcon = 'awesome:brands:instagram';
  const key = () => kind + 'Builder',
    enabledKey = () => (kind === 'header' ? 'siteHeaderEnabled' : 'siteFooterEnabled');
  const layout = () => api.getProject().settings[key()] || newChromeLayout(kind);
  const shell = () => doc.querySelector('[data-chrome-editor]');
  const paintControl = (label, path, value, fallback) => {
    const [scope, name] = path.split('.'),
      action = scope === 'row' ? 'reset-color' : 'reset-block-color';
    return colorControl(label, name, value || '', false, fallback || '#ffffff', {
      automatic: true,
      binding: false,
      idPrefix: 'chrome-' + kind + '-' + (selected || rowID),
      resetAction: action
    })
      .replace('data-color-value ', 'data-color-value data-chrome-field="' + path + '" ')
      .replace('data-action="' + action + '"', 'data-chrome-action="' + action + '"')
      .replace('data-key="' + name + '"', 'data-color-key="' + name + '"');
  };
  const row = () => layout().rows.find(item => item.id === rowID) || layout().rows[0];
  const find = id => {
    for (const r of layout().rows)
      for (const [z, items] of Object.entries(r.zones)) {
        const block = items.find(item => item.id === id);
        if (block) return {row: r, zone: z, items, block};
      }
    return null;
  };
  const finish = () => {
    if (before) {
      api.commit(before);
      before = null;
    }
  };
  const begin = () => {
    if (!before) before = clone(api.getProject());
    const project = api.getProject();
    if (!project.settings[key()]) project.settings[key()] = newChromeLayout(kind);
  };
  const normalize = () => {
    api.getProject().settings[key()] = normalizeChromeLayout(api.getProject().settings[key()], kind);
  };
  const change = fn => {
    finish();
    begin();
    fn();
    normalize();
    finish();
    api.renderCanvas();
    render();
  };
  const scale = () => {
    const frame = shell()?.querySelector('[data-chrome-preview]');
    if (!frame) return;
    const width = {desktop: 1120, tablet: 900, mobile: 390}[device],
      ratio = Math.min(1, (frame.parentElement.clientWidth || width) / width);
    Object.assign(frame.style, {
      width: width + 'px',
      height: Math.max(360, (frame.parentElement.clientHeight || 400) / ratio) + 'px',
      transform: `scale(${ratio})`
    });
  };
  const updatePreview = () => {
    const frame = shell()?.querySelector('[data-chrome-preview]');
    if (!frame) return;
    const old = frame.contentDocument;
    if (old?.querySelector('.site-root')) previewScroll = old.defaultView.scrollY;
    // Without a controller the previous reload has not finished yet: keep the remembered state.
    if (controller) menuOpen = controller.controllers.some(entry => entry.expanded);
    const p = clone(api.getProject());
    p.settings[key()] = clone(layout());
    p.settings[enabledKey()] = true;
    controller?.destroy();
    controller = null;
    frame.onload = () => {
      const view = frame.contentDocument;
      if (!view || !frame.isConnected) return;
      view.querySelectorAll('.site-chrome').forEach(node => {
        node.dataset.chromeDevice = device;
        if (node.hasAttribute('data-navigation')) node.dataset.navDevice = device;
      });
      const css = view.createElement('style');
      css.textContent =
        '[data-chrome-item]{cursor:pointer}[data-chrome-item]:hover>*{outline:1px dashed #9476cf;outline-offset:3px}' +
        (menuOpen ? '.nav-panel,.nav-backdrop{animation:none!important}' : '');
      view.head.append(css);
      controller = bindNavigation(view, {device, editing: true, open: menuOpen});
      view.addEventListener('click', event => {
        if (event.target.closest('[data-nav-toggle],[data-nav-close],[data-nav-backdrop]')) return;
        const item = event.target.closest('[data-chrome-item]');
        if (event.target.closest('a,button')) event.preventDefault();
        if (item && item.closest('[data-chrome-kind]')?.dataset.chromeKind === kind) {
          const located = find(item.dataset.chromeItem);
          if (located) {
            selected = located.block.id;
            rowID = located.row.id;
            zone = located.zone;
            render(false);
          }
        }
      });
      view.addEventListener('submit', event => event.preventDefault());
      if (kind === 'footer') view.querySelector('.site-footer')?.scrollIntoView?.({block: 'end'});
      else if (previewScroll) view.defaultView.scrollTo?.(0, previewScroll);
      scale();
    };
    frame.srcdoc = api.previewDocument(p).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    scale();
  };
  function blockName(block) {
    if (block.type === 'extra-menu') return chromeExtraMenu(api.getProject(), block)?.name || t('Weiteres Menü');
    return typeNames()[block.type] || block.type;
  }
  function addButtons(picker) {
    const menus = api.getProject().menus || [];
    const symbols = {
      brand: '◈', menu: '☰', 'extra-menu': '☷', text: 'T', button: '▭', icon: '☆',
      social: '↗', languages: '⚑', copyright: '©', divider: '│', spacer: '↔', html: '‹/›'
    };
    return typeOptions().flatMap(([type, label]) => {
      const choices = type === 'extra-menu' && menus.length ? menus : [null];
      return choices.map(menu => {
        const menuAttr = menu ? ` data-chrome-menu="${esc(menu.id)}"` : '';
        const mode = !picker ? ' draggable="true"' : type === 'menu' && chromeHasMenu(layout()) ? ' disabled' : '';
        const icon = picker ? `<span aria-hidden="true">${symbols[type] || '◇'}</span>` : '';
        const caption = menu ? `<span>${esc(label)}<strong>${esc(menu.name)}</strong></span>` : esc(label);
        return `<button type="button" data-chrome-action="add" data-chrome-type="${type}"${menuAttr}${mode}>${icon}${caption}</button>`;
      });
    }).join('');
  }
  function controls() {
    const p = api.getProject(),
      r = row(),
      view = chromeRowView(r, device),
      located = find(selected),
      block = located?.block;
    const color = (label, name, value, fallback) => paintControl(label, 'row.' + name, value, fallback);
    let html = `${check(kind === 'header' ? t('Kopfzeile anzeigen') : t('Fußzeile anzeigen'), 'enabled', p.settings[enabledKey()])}<p class="small-note">${t('Gilt für alle Seiten. Änderungen werden automatisch gespeichert.')}</p><details class="chrome-palette" ${block ? '' : 'open'}><summary>${t('Elemente hinzufügen')}</summary><p>${t('Zum Platzieren anklicken oder in einen Bereich ziehen.')}</p><div>${addButtons(false)}</div><small>${t('Ziel: {zone}', {zone: zoneOptions().find(([id]) => id === zone)[1]})}</small></details>`;
    if (block) {
      html += `<h3>${esc(blockName(block))}</h3><div class="chrome-element-tabs" role="tablist" aria-label="${t('Element bearbeiten')}">${[
        ['content', t('Inhalt')],
        ['design', t('Gestaltung')]
      ]
        .map(([id, label]) =>
          button(
            'panel',
            label,
            `data-panel="${id}" role="tab" id="chrome-tab-${id}" aria-controls="chrome-panel-${id}" aria-selected="${blockPanel === id}" tabindex="${blockPanel === id ? 0 : -1}"`
          )
        )
        .join(
          ''
        )}</div><section role="tabpanel" id="chrome-panel-content" aria-labelledby="chrome-tab-content" ${blockPanel === 'content' ? '' : 'hidden'}>${select(t('Bereich'), 'position.zone', located.zone, zoneOptions())}${select(
        t('Elemente in diesem Bereich'),
        'row.' + located.zone + 'Flow',
        view[located.zone + 'Flow'],
        [
          ['row', t('Nebeneinander')],
          ['column', t('Untereinander')]
        ]
      )}${check(t('In {device} anzeigen', {device: {desktop: t('Desktop'), tablet: t('Tablet'), mobile: t('Mobil')}[device]}), 'block.visible', block.visible[device])}`;
      if (['text', 'button', 'copyright', 'icon'].includes(block.type))
        html += `<label class="field"><span>${block.type === 'button' || block.type === 'icon' ? t('Beschriftung') : t('Text')}</span><textarea data-chrome-field="block.text" rows="3" maxlength="4000">${esc(block.text)}</textarea></label><p class="small-note">${t('{brand} steht für deinen Website-Namen, {year} für das aktuelle Jahr.', {brand: '{brand}', year: '{year}'})}</p>${field(t('Link (optional)'), 'block.href', block.href, 'text', `placeholder="${t('kontakt.html, #kontakt, mailto:… oder https://…')}"`)}${check(t('Link in neuem Tab öffnen'), 'block.newTab', block.newTab)}`;
      if (block.type === 'icon') html += select(t('Icon'), 'block.icon', block.icon, chromeLinkIcons);
      if (block.type === 'brand')
        html += `${select(t('Anzeigen'), 'block.brandDisplay', block.brandDisplay, [
          ['both', t('Logo und Name')],
          ['logo', t('Nur Logo')],
          ['name', t('Nur Name')]
        ])}${field(t('Logohöhe (0 = Navigationseinstellung)'), 'block.logoHeight', block.logoHeight, 'number', 'min="0" max="180"')}${field(t('Linkziel (leer = Startseite)'), 'block.href', block.href, 'text', 'placeholder="index.html"')}${check(t('Link in neuem Tab öffnen'), 'block.newTab', block.newTab)}${button('identity', t('Marke & Logo bearbeiten'))}`;
      if (block.type === 'menu')
        html += `<p class="small-note">${t('Verwendet deine Navigation. Menüpunkte, mobile Menüschalter und Untermenüs bearbeitest du links unter „Navigation“.')}</p>${button('navigation', t('Navigation bearbeiten'))}`;
      if (block.type === 'extra-menu') {
        const menus = p.menus || [];
        const current = chromeExtraMenu(p, block);
        const options = menus.map(menu => [menu.id, menu.name]);
        if (!current) options.unshift(['', t('Welches Menü?')]);
        html += menus.length
          ? `${select(t('Welches Menü?'), 'block.menuId', current?.id || '', options)}<p class="small-note">${t('Die Einträge bearbeitest du unter „Seiten, Beiträge & Menü“.')}</p>${button('navigation', t('Menüs bearbeiten'))}`
          : `<p class="small-note">${t('Lege zuerst unter „Seiten, Beiträge & Menü“ mit „+ Menü anlegen“ ein weiteres Menü an, zum Beispiel für Datenschutz und Impressum.')}</p>${button('navigation', t('Menü anlegen'))}`;
      }
      if (['social', 'languages'].includes(block.type)) html += linkControls(block);
      if (block.type === 'html')
        html += `<label class="field"><span>${t('HTML-Code / Einbettung')}</span><textarea data-chrome-field="block.htmlContent" rows="6" maxlength="200000">${esc(block.htmlContent)}</textarea></label>${field(t('Titel für Barrierefreiheit'), 'block.embedTitle', block.embedTitle)}${field(t('Höhe (px)'), 'block.embedHeight', block.embedHeight, 'number', 'min="100" max="3000"')}`;
      if (['divider', 'spacer'].includes(block.type))
        html += `<div class="field-row">${field(t('Breite (px)'), 'block.width', block.width, 'number', 'min="1" max="600"' + (block.type === 'spacer' ? ' data-spacing-input' : ''))}${field(t('Höhe (px)'), 'block.height', block.height, 'number', 'min="1" max="400"' + (block.type === 'spacer' ? ' data-spacing-input' : ''))}</div>`;
      html += `</section><section role="tabpanel" id="chrome-panel-design" aria-labelledby="chrome-tab-design" ${blockPanel === 'design' ? '' : 'hidden'}>${designControls(block)}</section>`;
      html += `<div class="chrome-order">${button('up', t('↑ Nach vorn'))}${button('down', t('↓ Nach hinten'))}${button('remove', t('Entfernen'))}</div>`;
    } else {
      html += `<h3>${kind === 'header' ? t('Kopfbereich') : t('Fußbereich')}</h3>${check(t('In dieser Ansicht anzeigen'), 'row.visible', r.visible[device])}${select(
        t('Bereiche anordnen'),
        'row.layout',
        view.layout,
        [
          ['columns', t('Links · Mitte · Rechts')],
          ['stack', t('Untereinander, mittig')]
        ]
      )}<div class="field-row">${field(t('Min. Höhe (px)'), 'row.minHeight', view.minHeight, 'number', 'min="0" max="400"')}${field(t('Abstand (px)'), 'row.gap', view.gap, 'number', 'min="0" max="80"')}</div><div class="field-row">${field(t('Seitlicher Abstand'), 'row.paddingX', view.paddingX, 'number', 'min="0" max="120"')}${field(t('Oben / unten'), 'row.paddingY', view.paddingY, 'number', 'min="0" max="100"')}</div>${select(t('Bereich zum Stapeln'), 'target.zone', zone, zoneOptions())}${select(
        t('Elemente in diesem Bereich'),
        'row.' + zone + 'Flow',
        view[zone + 'Flow'],
        [
          ['row', t('Nebeneinander')],
          ['column', t('Untereinander')]
        ]
      )}${field(t('Textgröße (px)'), 'row.fontSize', view.fontSize, 'number', 'min="10" max="40"')}${select(
        t('Hintergrundfüllung'),
        'row.backgroundPaint',
        view.backgroundPaint,
        [
          ['color', t('Farbe')],
          ['gradient', t('Farbverlauf')]
        ]
      )}${view.backgroundPaint === 'gradient' ? gradientEditorMarkup('background', {id: kind + '-' + rowID, backgroundGradientStart: view.background || 'transparent', backgroundGradientEnd: view.background2, backgroundGradientStops: view.backgroundGradientStops}, false) : color(t('Hintergrund'), 'background', view.background, p.settings.background || '#ffffff')}${color(t('Schrift##Farbe'), 'textColor', view.textColor, p.settings.text)}${color(t('Links bei Hover'), 'linkColor', view.linkColor, p.settings.primary)}${color(t('Trennlinie'), 'borderColor', view.borderColor, p.settings.border)}${field(t('Breite der Trennlinie (px)'), 'row.borderWidth', view.borderWidth, 'number', 'min="0" max="12"')}${device !== 'desktop' ? button('reset-device', t('Desktop-Gestaltung übernehmen')) : ''}<p class="small-note">${t('↺ entfernt die eigene Farbe. Tablet und Mobil übernehmen Desktop-Werte, bis du sie hier anpasst.')}</p>`;
    }
    return (
      html +
      `<details class="chrome-global"><summary>${t('Breite & weitere Einstellungen')}</summary>${check(t('Über die ganze Breite'), 'layout.fullWidth', layout().fullWidth)}${field(t('Maximale Inhaltsbreite (px)'), 'layout.maxWidth', layout().maxWidth, 'number', 'min="320" max="2400"')}${kind === 'header' ? button('navigation', t('Menü, Logo & Scrollverhalten')) : ''}</details>`
    );
  }
  function linkControls(block) {
    const flags = block.type === 'languages',
      options = flags ? chromeFlags : chromeLinkIcons.filter(([id]) => id !== 'none' && !id.startsWith('flag:'));
    const choice = options.some(([id]) => id === addIcon) ? addIcon : options[0][0];
    return `<div class="chrome-links">${block.links.map((entry, index) => `<details class="chrome-link-entry" data-chrome-link-index="${index}"><summary><span data-chrome-link-symbol>${renderChromeIcon(chromeLinkIcon(entry))}</span><span data-chrome-link-title>${esc(entry.text || t('Neuer Link'))}</span><span aria-hidden="true">⌄</span></summary><div class="chrome-link-fields">${select(flags ? t('Flagge / Sprache') : t('Icon'), 'link.icon', entry.icon || 'auto', chromeLinkIcons)}${field(t('Beschriftung'), 'link.text', entry.text, 'text', 'maxlength="100"')}${field(t('Linkadresse'), 'link.href', entry.href, 'text', `placeholder="${t('https://… oder kontakt.html')}" maxlength="1000"`)}<small class="chrome-link-error" data-chrome-link-error role="status"></small>${check(t('Link anzeigen'), 'link.visible', entry.visible !== false)}<div class="chrome-link-actions">${button('link-up', '↑', `data-index="${index}" aria-label="${t('Link nach oben')}" ${index === 0 ? 'disabled' : ''}`)}${button('link-down', '↓', `data-index="${index}" aria-label="${t('Link nach unten')}" ${index === block.links.length - 1 ? 'disabled' : ''}`)}${button('link-remove', t('Entfernen'), `data-index="${index}"`)}</div></div></details>`).join('')}</div>${!block.links.length ? `<p class="small-note">${t('Wähle unten ein Icon und füge die Linkadresse hinzu.')}</p>` : ''}<div class="chrome-link-add">${select(flags ? t('Sprache hinzufügen') : t('Plattform / Icon hinzufügen'), 'target.icon', choice, options)}${button('link-add', t('+ Hinzufügen'), block.links.length >= 12 ? 'disabled' : '')}</div>${select(
      t('Anzeige'),
      'block.linkDisplay',
      block.linkDisplay,
      [
        ['both', t('Icons und Beschriftung')],
        ['icons', t('Nur Icons')],
        ['text', t('Nur Beschriftung')]
      ]
    )}${check(t('Links in neuem Tab öffnen'), 'block.newTab', block.newTab)}${flags ? `<p class="small-note">${t('Ohne eigene Links erscheinen hier automatisch die Sprachversionen dieses Projekts. Eigene Links ersetzen sie.')}</p>` : `<p class="small-note">${t('„Automatisch erkennen“ wählt das Icon anhand der Adresse. Bis zu 12 Links.')}</p>`}`;
  }
  function fontControl(value) {
    const s = api.getProject().settings;
    return fontPicker(t('Schriftfamilie'), 'chrome-element', value.fontFamily || '', false, false, s, {
      lead: [['', t('Übernehmen')], ...navigationFontOptions(s, value.fontFamily)],
      binding: 'data-chrome-field="style.fontFamily"'
    });
  }
  function designControls(block) {
    const value = chromeBlockView(block, device),
      paint = (label, name, fallback) => paintControl(label, 'style.' + name, value[name], fallback);
    if (block.type === 'menu' && kind === 'header') {
      // The header menu either shows its links in the bar or only a switch that unfolds the menu panel.
      // The panel has its own colors and type in the navigation design, so point there instead of offering
      // bar settings that would have no visible effect.
      const jump = button('menu-panel', t('Aufgeklapptes Menü gestalten'));
      if ((api.getProject().navigation || {})[device + 'Display'] === 'toggle')
        return `${fontControl(value)}<p class="info-note">${t('In dieser Ansicht zeigt die Kopfzeile nur den Menüschalter. Hintergrund, Textfarbe und Schriftgröße des aufgeklappten Menüs stellst du unter „Aufklappbare Menüfläche“ ein.')}</p>${jump}`;
      return `<p class="small-note">${t('Diese Einstellungen gelten für die Menüleiste. Das aufgeklappte Menü hinter dem Menüschalter hat eigene Farben.')}</p>${designFields(block, value, paint)}${jump}`;
    }
    return designFields(block, value, paint);
  }
  function designFields(block, value, paint) {
    return `<p class="small-note">${t('Gestaltung für {device}. Leere Werte übernehmen das Website-Design.', {device: {desktop: t('Desktop'), tablet: t('Tablet'), mobile: t('Mobil')}[device]})}</p>${['divider', 'spacer', 'html'].includes(block.type) ? '' : fontControl(value)}<div class="field-row">${field(t('Schriftgröße (px)'), 'style.fontSize', value.fontSize ?? '', 'number', 'min="10" max="96"')}${select(
      t('Schriftstärke'),
      'style.fontWeight',
      String(value.fontWeight || ''),
      [
        ['', t('Übernehmen')],
        ['400', t('Normal')],
        ['500', t('Medium')],
        ['600', t('Halbfett')],
        ['700', t('Fett')],
        ['900', t('Extra fett')]
      ]
    )}</div>${select(t('Ausrichtung'), 'style.align', value.align || 'inherit', [
      ['inherit', t('Vom Bereich')],
      ['left', t('Links')],
      ['center', t('Mitte')],
      ['right', t('Rechts')]
    ])}${paint(t('Text / Icons'), 'color', api.getProject().settings.text)}${paint(t('Hintergrund'), 'background', api.getProject().settings.primary)}${paint(t('Links bei Hover'), 'hoverColor', api.getProject().settings.primary)}<div class="field-row">${field(t('Innenabstand seitlich'), 'style.paddingX', value.paddingX ?? '', 'number', 'min="0" max="120"')}${field(t('Innenabstand oben / unten'), 'style.paddingY', value.paddingY ?? '', 'number', 'min="0" max="100"')}</div><div class="field-row">${field(t('Rahmenbreite (px)'), 'style.borderWidth', value.borderWidth ?? '', 'number', 'min="0" max="12"')}${field(t('Rundung (px)'), 'style.radius', value.radius ?? '', 'number', 'min="0" max="100"')}</div>${paint(t('Rahmenfarbe'), 'borderColor', api.getProject().settings.border)}${['social', 'languages', 'icon'].includes(block.type) ? `<div class="field-row">${field(t('Icongröße (px)'), 'style.iconSize', value.iconSize ?? '', 'number', 'min="12" max="80"')}${field(t('Abstand (px)'), 'style.gap', value.gap ?? '', 'number', 'min="0" max="80"')}</div>` : ''}${block.type === 'menu' ? `<p class="small-note">${t('Weitere Menüoptionen findest du unter „Navigation bearbeiten“ im Reiter Inhalt.')}</p>` : ''}${button('reset-block-style', device === 'desktop' ? t('Elementgestaltung zurücksetzen') : t('Desktop-Gestaltung übernehmen'))}`;
  }
  function board() {
    const r = row(),
      label = kind === 'header' ? t('Kopfbereich') : t('Fußbereich');
    const chip = item => {
      const name = (item.text || blockName(item)).replace(/\s+/g, ' ').slice(0, 60);
      return `<div class="chrome-chip-wrapper" draggable="true" data-chrome-id="${esc(item.id)}"><button type="button" class="chrome-chip ${selected === item.id ? 'is-selected' : ''}" data-chrome-action="select" data-chrome-id="${esc(item.id)}" aria-pressed="${selected === item.id}">${esc(name)}<small>${item.visible[device] ? '↕' : t('Ausgeblendet')}</small></button><button type="button" class="chrome-chip-remove" data-chrome-action="remove" data-chrome-id="${esc(item.id)}" aria-label="${t('{name} entfernen', {name: esc(name)})}" title="${t('Element entfernen')}">×</button></div>`;
    };
    return `<section class="chrome-board-row is-current" data-chrome-board-row="main"><button type="button" class="chrome-row-settings" data-chrome-action="row" data-row="main" aria-label="${t('{label} gestalten', {label})}">${label}<small>${r.visible[device] ? t('Sichtbar') : t('Ausgeblendet')} · ⚙</small></button><div class="chrome-board-zones">${zoneOptions().map(([z, name]) => `<div class="chrome-board-zone" data-chrome-drop-row="main" data-chrome-drop-zone="${z}" aria-label="${label}, ${name}"><span>${name}</span>${r.zones[z].map(chip).join('')}<button type="button" class="chrome-add" data-chrome-action="target" data-row="main" data-zone="${z}" aria-label="${t('Element hinzufügen: {area}, {zone}', {area: label, zone: name})}" aria-expanded="${pickerZone === z}">+</button></div>`).join('')}</div>${pickerZone ? `<div class="chrome-element-picker" role="group" aria-label="${t('Elemente einfügen')}"><div><strong>${t('Elemente einfügen · {zone}', {zone: zoneOptions().find(([id]) => id === pickerZone)[1]})}</strong>${button('picker-close', '×', `aria-label="${t('Elementauswahl schließen')}"`)}</div><div class="chrome-element-grid">${addButtons(true)}</div></div>` : ''}</section>`;
  }
  function render(preview = true) {
    const root = shell();
    if (!root) return;
    if (selected && !find(selected)) selected = '';
    const openLinks =
      root.dataset.selectedBlock === selected
        ? [...root.querySelectorAll('[data-chrome-link-index][open]')].map(node => node.dataset.chromeLinkIndex)
        : [];
    root.querySelector('[data-chrome-controls]').innerHTML = controls();
    root.querySelector('[data-chrome-board]').innerHTML = board();
    root.dataset.selectedBlock = selected;
    for (const index of openLinks) root.querySelector(`[data-chrome-link-index="${index}"]`)?.setAttribute('open', '');
    const picker = root.querySelector('.chrome-element-picker');
    if (picker) {
      const anchor = root
          .querySelector(`[data-chrome-action="target"][data-zone="${pickerZone}"]`)
          .getBoundingClientRect(),
        width = Math.min(420, doc.defaultView.innerWidth - 32);
      Object.assign(picker.style, {
        width: width + 'px',
        left: Math.max(16, Math.min(anchor.left - width / 2, doc.defaultView.innerWidth - width - 16)) + 'px',
        top: Math.max(16, anchor.top - Math.min(360, picker.scrollHeight) - 12) + 'px'
      });
    }
    for (const control of root.querySelectorAll('[data-chrome-action="device"]'))
      control.setAttribute('aria-pressed', String(control.dataset.value === device));
    root.querySelector('[data-chrome-save-note]').textContent = api.getProject().settings[enabledKey()]
      ? t('Auf allen Seiten sichtbar')
      : t('Auf der Website ausgeblendet');
    if (preview) updatePreview();
  }
  const add = (type, menuId = '') => {
    if (type === 'menu' && chromeHasMenu(layout())) {
      api.toast(t('Das Menü ist bereits platziert. Ziehe es in den gewünschten Bereich.'));
      return;
    }
    if (
      layout().rows.reduce((sum, r) => sum + Object.values(r.zones).reduce((n, items) => n + items.length, 0), 0) >=
        36 ||
      row().zones[zone].length >= 36
    ) {
      api.toast(t('Dieser Bereich ist voll. Bitte zuerst ein Element entfernen.'));
      return;
    }
    pickerZone = '';
    blockPanel = 'content';
    change(() => {
      const r = row(),
        block = newChromeBlock(type, api.uid());
      if (type === 'extra-menu') block.menuId = menuId || api.getProject().menus?.[0]?.id || '';
      selected = block.id;
      r.zones[zone].push(block);
      r.visible[device] = true;
      api.getProject().settings[enabledKey()] = true;
    });
  };
  const move = (id, targetRow, targetZone, beforeID = '') =>
    change(() => {
      const source = find(id),
        r = layout().rows.find(item => item.id === targetRow);
      if (!source || !r || !r.zones[targetZone] || beforeID === id) return;
      if (source.items !== r.zones[targetZone] && r.zones[targetZone].length >= 36) return;
      source.items.splice(source.items.indexOf(source.block), 1);
      const items = r.zones[targetZone],
        index = items.findIndex(item => item.id === beforeID);
      items.splice(index < 0 ? items.length : index, 0, source.block);
      rowID = targetRow;
      zone = targetZone;
      selected = id;
      r.visible[device] = true;
      api.getProject().settings[enabledKey()] = true;
    });
  const update = input => {
    const path = input.dataset.chromeField;
    if (!path) return;
    let value = input.type === 'checkbox' ? input.checked : input.type === 'number' ? Number(input.value) : input.value;
    if (input.matches('[data-color-value]')) {
      const valid = value === '' || Boolean(parseColor(value));
      input.setCustomValidity(valid ? '' : t('Bitte eine gültige HEX- oder RGBA-Farbe eingeben.'));
      if (!valid) return;
      if (value) value = hexColor(value);
    }
    if (path === 'target.zone') {
      zone = value;
      render(false);
      return;
    }
    if (path === 'target.icon') {
      addIcon = value;
      return;
    }
    if (path === 'position.zone') {
      const located = find(selected);
      if (located) move(selected, located.row.id, value);
      return;
    }
    begin();
    const [scope, name] = path.split('.');
    if (path === 'enabled') api.getProject().settings[enabledKey()] = value;
    else {
      api.getProject().settings[enabledKey()] = true;
      if (scope === 'layout') layout()[name] = value;
      if (scope === 'row') {
        const r = row(),
          own = device === 'desktop' ? r : (r.responsive[device] ??= {});
        if (name === 'visible') r.visible[device] = value;
        else if (name === 'backgroundPaint') {
          const view = chromeRowView(r, device);
          if ((value === 'gradient' || view.backgroundPaint === 'gradient') && !view.backgroundGradientStops?.length)
            own.backgroundGradientStops = gradientStops(
              {
                backgroundGradientStart: view.background || 'transparent',
                backgroundGradientEnd: view.background2 || '#df62be'
              },
              'background'
            );
          own.backgroundPaint = value;
          if (value === 'gradient' && !view.background2) own.background2 = '#df62be';
        } else own[name] = value;
      }
      if (scope === 'block') {
        const block = find(selected)?.block;
        if (block) {
          if (name === 'visible') block.visible[device] = value;
          else block[name] = value;
        }
      }
      if (scope === 'style') {
        const block = find(selected)?.block;
        if (block) {
          const styles = device === 'desktop' ? block.style : (block.responsive[device] ??= {});
          if (input.value === '') delete styles[name];
          else styles[name] = input.type === 'number' || name === 'fontWeight' ? Number(value) : value;
        }
      }
      if (scope === 'link') {
        const entry =
          find(selected)?.block.links[Number(input.closest('[data-chrome-link-index]').dataset.chromeLinkIndex)];
        if (entry) entry[name] = value;
      }
    }
    normalize();
    api.renderCanvas();
    updatePreview();
    if (scope === 'link') {
      const card = input.closest('[data-chrome-link-index]'),
        entry = find(selected)?.block.links[Number(card.dataset.chromeLinkIndex)];
      if (entry) {
        card.querySelector('[data-chrome-link-title]').textContent = entry.text || t('Neuer Link');
        card.querySelector('[data-chrome-link-symbol]').innerHTML = renderChromeIcon(chromeLinkIcon(entry));
        if (name === 'href') {
          const error = value && !chromeLink(value) ? t('Bitte eine gültige Linkadresse eingeben.') : '';
          input.setAttribute('aria-invalid', String(Boolean(error)));
          card.querySelector('[data-chrome-link-error]').textContent = error;
        }
      }
    }
  };
  doc.addEventListener('input', event => {
    if (
      event.target.closest('[data-chrome-editor]') &&
      event.target.matches('[data-chrome-field]:not(select):not([type=checkbox])')
    )
      update(event.target);
  });
  doc.addEventListener('change', event => {
    const input = event.target;
    if (!input.closest('[data-chrome-editor]') || !input.matches('[data-chrome-field]')) return;
    update(input);
    finish();
    if (input.matches('select,[type=checkbox]')) render();
    else {
      shell().querySelector('[data-chrome-board]').innerHTML = board();
      shell().querySelector('[data-chrome-save-note]').textContent = api.getProject().settings[enabledKey()]
        ? t('Auf allen Seiten sichtbar')
        : t('Auf der Website ausgeblendet');
    }
  });
  doc.addEventListener('click', event => {
    const control = event.target.closest('[data-chrome-action]');
    if (!control || control.disabled || !control.closest('[data-chrome-editor]')) return;
    finish();
    const action = control.dataset.chromeAction;
    if (action === 'panel') {
      blockPanel = control.dataset.panel;
      render(false);
      shell().querySelector(`[data-panel="${blockPanel}"]`)?.focus();
    }
    if (action === 'device') {
      device = control.dataset.value;
      previewScroll = null;
      render();
    }
    if (action === 'row') {
      rowID = control.dataset.row;
      selected = '';
      pickerZone = '';
      render(false);
    }
    if (action === 'target') {
      rowID = control.dataset.row;
      zone = control.dataset.zone;
      pickerZone = pickerZone === zone ? '' : zone;
      selected = '';
      render(false);
      shell().querySelector('.chrome-element-grid button:not(:disabled)')?.focus();
    }
    if (action === 'picker-close') {
      pickerZone = '';
      render(false);
      shell().querySelector(`[data-chrome-action="target"][data-zone="${zone}"]`)?.focus();
    }
    if (action === 'select') {
      const located = find(control.dataset.chromeId);
      if (located) {
        pickerZone = '';
        if (selected !== located.block.id) blockPanel = 'content';
        selected = located.block.id;
        rowID = located.row.id;
        zone = located.zone;
        render(false);
      }
    }
    if (action === 'add') add(control.dataset.chromeType, control.dataset.chromeMenu);
    if (action === 'remove')
      change(() => {
        const id = control.dataset.chromeId || selected,
          located = find(id);
        if (located) located.items.splice(located.items.indexOf(located.block), 1);
        if (selected === id) selected = '';
      });
    if (action === 'up' || action === 'down')
      change(() => {
        const located = find(selected);
        if (!located) return;
        const index = located.items.indexOf(located.block),
          next = index + (action === 'up' ? -1 : 1);
        if (next >= 0 && next < located.items.length) {
          located.items.splice(index, 1);
          located.items.splice(next, 0, located.block);
        }
      });
    if (action === 'reset-device')
      change(() => {
        delete row().responsive[device];
      });
    if (action === 'reset-color')
      change(() => {
        const r = row();
        (device === 'desktop' ? r : (r.responsive[device] ??= {}))[control.dataset.colorKey] = '';
      });
    if (action === 'reset-block-color')
      change(() => {
        const block = find(selected)?.block;
        if (block)
          delete (device === 'desktop' ? block.style : (block.responsive[device] ??= {}))[control.dataset.colorKey];
      });
    if (action === 'reset-block-style')
      change(() => {
        const block = find(selected)?.block;
        if (block) {
          if (device === 'desktop') block.style = {};
          else delete block.responsive[device];
        }
      });
    if (action === 'link-add') {
      const block = find(selected)?.block;
      if (!block || block.links.length >= 12) return;
      const icon = shell().querySelector('[data-chrome-field="target.icon"]').value,
        label = chromeLinkIcons.find(([id]) => id === icon)?.[1] || 'Link';
      change(() => {
        find(selected).block.links.push({
          text: icon === 'auto' ? 'Link' : label.split(' · ')[0],
          href: '',
          icon,
          visible: true
        });
      });
      const card = shell().querySelector('[data-chrome-link-index]:last-child');
      card.open = true;
      card.querySelector('[data-chrome-field="link.href"]').focus();
    }
    if (['link-remove', 'link-up', 'link-down'].includes(action))
      change(() => {
        const links = find(selected)?.block.links,
          index = Number(control.dataset.index);
        if (!links?.[index]) return;
        if (action === 'link-remove') links.splice(index, 1);
        else {
          const next = index + (action === 'link-up' ? -1 : 1);
          if (next >= 0 && next < links.length) [links[index], links[next]] = [links[next], links[index]];
        }
      });
    if (action === 'undo' || action === 'redo') api.undo(action === 'redo');
    if (action === 'done') api.closeModal();
    if (action === 'identity' || action === 'navigation' || action === 'menu-panel') {
      api.closeModal();
      api.navigate(action, device);
    }
  });
  doc.addEventListener(
    'keydown',
    event => {
      if (!active) return;
      if (event.key === 'Escape' && pickerZone) {
        event.preventDefault();
        event.stopImmediatePropagation();
        pickerZone = '';
        render(false);
        shell().querySelector(`[data-chrome-action="target"][data-zone="${zone}"]`)?.focus();
        return;
      }
      const tab = event.target.closest('[data-chrome-action="panel"]');
      if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        blockPanel =
          event.key === 'Home'
            ? 'content'
            : event.key === 'End'
              ? 'design'
              : blockPanel === 'content'
                ? 'design'
                : 'content';
        render(false);
        shell().querySelector(`[data-panel="${blockPanel}"]`).focus();
      }
    },
    true
  );
  doc.addEventListener('dragstart', event => {
    const target = event.target.closest('[draggable=true]');
    if (!target?.closest('[data-chrome-editor]')) return;
    drag = target.dataset.chromeId ? {id: target.dataset.chromeId} : {type: target.dataset.chromeType, menuId: target.dataset.chromeMenu};
    event.dataTransfer?.setData('text/plain', drag.id || drag.type);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  });
  doc.addEventListener('dragover', event => {
    if (drag && event.target.closest('[data-chrome-drop-row]')) {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    }
  });
  doc.addEventListener('drop', event => {
    const target = event.target.closest('[data-chrome-drop-row]');
    if (!drag || !target) return;
    event.preventDefault();
    const payload = drag;
    drag = null;
    finish();
    if (payload.id)
      move(
        payload.id,
        target.dataset.chromeDropRow,
        target.dataset.chromeDropZone,
        event.target.closest('[data-chrome-id]')?.dataset.chromeId || ''
      );
    else {
      rowID = target.dataset.chromeDropRow;
      zone = target.dataset.chromeDropZone;
      add(payload.type, payload.menuId);
    }
  });
  doc.addEventListener('dragend', () => {
    drag = null;
  });
  const close = () => {
    if (!active) return;
    finish();
    controller?.destroy();
    controller = null;
    observer?.disconnect();
    observer = null;
    active = false;
    drag = null;
  };
  const open = (value, blockID = '') => {
    close();
    api.finish?.();
    kind = value === 'footer' ? 'footer' : 'header';
    device = api.getDevice();
    selected = '';
    rowID = 'main';
    zone = 'left';
    previewScroll = null;
    blockPanel = 'content';
    pickerZone = '';
    const located = find(blockID);
    if (located) {
      selected = located.block.id;
      rowID = located.row.id;
      zone = located.zone;
    }
    api.openModal(
      `<div class="chrome-editor" data-chrome-editor><div class="chrome-toolbar"><div><span class="modal-eyebrow">${t('AUF ALLEN SEITEN')}</span><h2>${kind === 'header' ? t('Deine Kopfzeile') : t('Deine Fußzeile')}</h2></div><div class="chrome-devices" role="group" aria-label="${t('Vorschaugröße')}">${[
        ['desktop', t('Desktop')],
        ['tablet', t('Tablet')],
        ['mobile', t('Mobil')]
      ]
        .map(([id, label]) =>
          button('device', deviceIcon(id) + label, `data-value="${id}" aria-pressed="${device === id}"`)
        )
        .join(
          ''
        )}</div><div class="chrome-history">${button('undo', '↶', `aria-label="${t('Rückgängig')}"`)}${button('redo', '↷', `aria-label="${t('Wiederholen')}"`)}</div>${button('done', t('Fertig'))}</div><div class="chrome-editor-workspace"><aside class="chrome-controls" data-chrome-controls aria-label="${t('Gestaltung')}"></aside><div class="chrome-editor-main"><div class="chrome-preview-label">${t('Website-Vorschau')} <span data-chrome-save-note></span></div><div class="chrome-preview-stage"><iframe title="${t('Vorschau der Kopf- und Fußzeile')}" sandbox="allow-same-origin" data-chrome-preview></iframe></div><div class="chrome-board" data-chrome-board aria-label="${t('Kopf- oder Fußbereich')}"></div></div></div></div>`,
      'site-chrome-modal'
    );
    active = true;
    menuOpen = false;
    render();
    const Resize = doc.defaultView.ResizeObserver;
    if (Resize) {
      observer = new Resize(scale);
      observer.observe(shell().querySelector('.chrome-preview-stage'));
    }
  };
  return {
    open,
    close,
    gradientSettings() {
      const fields = {
        backgroundGradientStart: 'background',
        backgroundGradientEnd: 'background2',
        backgroundGradientStops: 'backgroundGradientStops'
      };
      return new Proxy(
        {},
        {
          get: (_, name) => {
            const view = chromeRowView(row(), device);
            return name === 'backgroundGradientStart'
              ? view.backgroundGradientStops?.[0]?.color || view.background
              : view[fields[name]];
          },
          set: (_, name, value) => {
            if (!fields[name]) return false;
            if (name === 'backgroundGradientStart') return true;
            if (!api.getProject().settings[key()]) api.getProject().settings[key()] = newChromeLayout(kind);
            const r = row();
            (device === 'desktop' ? r : (r.responsive[device] ??= {}))[fields[name]] = value;
            return true;
          }
        }
      );
    },
    gradientChanged() {
      api.getProject().settings[enabledKey()] = true;
      normalize();
      api.renderCanvas();
      updatePreview();
    },
    refresh: () => {
      if (active) render();
    },
    finish,
    spacingUnit(path) {
      const [scope, name] = path.split('.'),
        block = find(selected)?.block;
      return (
        scope === 'row'
          ? chromeRowView(row(), device)
          : scope === 'style' && block
            ? chromeBlockView(block, device)
            : scope === 'block'
              ? block
              : null
      )?.[name + 'Unit'];
    }
  };
}
