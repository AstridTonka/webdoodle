import {t} from './i18n.mjs';
import {frameControls} from './box-model-ui.mjs';
import {spacingUnits} from './box-model.mjs';
import {cornerGrid} from './corners.mjs';
import {gradientEditorMarkup} from './gradient-editor.mjs';
import {colorControl} from './color-picker.mjs';
const navigationFrames = (nav, prefix, title) =>
  frameControls(nav, {scope: 'navigation', prefix, title}).replaceAll('data-field="navigation.', 'data-nav-field="');
import {esc} from './core.mjs';
import {buttonIcons} from './button-icons.mjs';
import {navigationIconPicker} from './navigation-icons.mjs';
import {navParent, navDescendants} from './navigation-tree.mjs';
import {navigationView, navigationItems, resolveNavItem, sectionAnchor} from './navigation.mjs';
import {navigationFontOptions, headerMenuFontNote} from './navigation-fonts.mjs';
const option = (value, label, current) =>
  `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(label)}</option>`;
const field = (label, key, value, type = 'text', extra = '') =>
  `<label class="field"><span>${label}</span><input type="${type}" data-nav-field="${key}" value="${esc(value)}" ${extra}></label>`;
const range = (label, key, value, min, max) =>
  `<label class="field nav-range"><span><span>${label}</span><output for="nav-range-${key}" aria-hidden="true">${value} %</output></span><input id="nav-range-${key}" type="range" data-nav-field="${key}" min="${min}" max="${max}" step="1" value="${value}" aria-valuetext="${value} %"></label>`;
const select = (label, key, value, options) =>
  `<label class="field"><span>${label}</span><select data-nav-field="${key}">${options.map(([v, l]) => option(v, l, value)).join('')}</select></label>`;
const color = (label, key, value) =>
  colorControl(label, key, value, false, '#ffffff', {
    scope: 'navigation',
    idPrefix: 'navigation',
    automatic: true,
    resetAction: 'nav-clear',
    compact: true
  }).replaceAll('data-field="navigation.', 'data-nav-field="');
const button = (action, label, extra = '') =>
  `<button type="button" class="btn btn-wide btn-outline" data-action="${action}" ${extra}>${label}</button>`;
const check = (label, key, value) =>
  `<label class="nav-check"><input type="checkbox" data-nav-field="${key}" ${value ? 'checked' : ''}>${label}</label>`;
function previewState(navigation, device, open) {
  const toggle = navigation[`${device}Display`] === 'toggle',
    expanded = toggle && open;
  return {
    toggle,
    expanded,
    label: expanded ? t('Menü im Editor schließen') : t('Menü im Editor öffnen'),
    note: !toggle
      ? t('Die Links stehen direkt in der Kopfzeile. Wähle „Menüschalter“, um ein aufklappbares Menü zu gestalten.')
      : expanded
        ? t('Menü geöffnet. Änderungen an Links und Gestaltung siehst du direkt auf der Leinwand.')
        : t('Menü geschlossen. Öffne es hier oder über den Schalter auf der Leinwand.')
  };
}
export function syncNavigationPreview(root, navigation, device, open) {
  const state = previewState(navigation, device, open),
    control = root.querySelector('[data-action="nav-test-menu"]'),
    note = root.querySelector('[data-nav-preview-status]');
  if (control) {
    control.disabled = !state.toggle;
    control.setAttribute('aria-pressed', String(state.expanded));
    control.textContent = state.label;
  }
  if (note) note.textContent = state.note;
}
function previewControls(navigation, device, open) {
  const state = previewState(navigation, device, open);
  return `<div class="nav-editor-preview"><strong>${t('Menü auf der Leinwand')}</strong>${button('nav-test-menu', state.label, `aria-pressed="${state.expanded}" ${state.toggle ? '' : 'disabled'}`)}<p class="small-note" data-nav-preview-status role="status">${state.note}</p></div>`;
}
function spacingField(label, key, nav) {
  return (
    '<label class="field"><span>' +
    label +
    '</span><div class="spacing-length-input"><input type="number" data-nav-field="' +
    key +
    '" value="' +
    nav[key] +
    '" min="0" max="240" step="any"><select data-nav-field="' +
    key +
    `Unit" aria-label="${t('{label}: Einheit', {label})}">` +
    spacingUnits.map(unit => option(unit, unit, nav[key + 'Unit'] || 'px')).join('') +
    '</select></div></label>'
  );
}
function buttonCornerControls(nav, prefix = 'toggle') {
  const label = prefix === 'close' ? t('Ecken des Schließsymbols') : t('Ecken des Schalters');
  return (
    select(label, prefix + 'RadiusMode', nav[prefix + 'RadiusMode'], [
      ['all', t('Alle Ecken gleich')],
      ['individual', t('Ecken einzeln einstellen')],
      ['round', t('Vollständig rund')]
    ]) +
    (nav[prefix + 'RadiusMode'] === 'round'
      ? `<p class="small-note">${t('Quadratische Schalter werden kreisrund, breitere Schalter erhalten eine Kapselform.')}</p>`
      : nav[prefix + 'RadiusMode'] === 'individual'
        ? '<div class="corner-fields">' +
          cornerGrid
            .map(([corner, label]) =>
              field(
                label + ' (px)',
                prefix + 'Radius' + corner,
                nav[prefix + 'Radius' + corner],
                'number',
                'min="0" max="300"'
              )
            )
            .join('') +
          '</div>'
        : field(t('Rundung (px)'), prefix + 'Radius', nav[prefix + 'Radius'], 'number', 'min="0" max="300"'))
  );
}
function backgroundControls(key, value) {
  return `${select(t('Hintergrund'), `${key}.type`, value.type, [
    ['solid', t('Farbe')],
    ['gradient', t('Farbverlauf')],
    ['image', t('Bild')],
    ['transparent', t('Transparent')]
  ])}${value.type === 'solid' ? color(t('Farbe'), `${key}.color`, value.color) : ''}${
    value.type === 'gradient'
      ? `<div data-nav-background="${key}">${select(t('Verlaufsart'), `${key}.gradientMode`, value.gradientMode, [
          ['linear', t('Linear')],
          ['radial', t('Radial')]
        ])}${gradientEditorMarkup('background', {id: `navigation-${key}`, backgroundGradientStart: value.color, backgroundGradientEnd: value.color2, backgroundGradientStops: value.stops}, false)}${value.gradientMode === 'radial' ? '' : field(t('Winkel (Grad)'), `${key}.angle`, value.angle, 'number', 'min="0" max="360"')}</div>`
      : ''
  }${
    value.type === 'image'
      ? `<label class="upload-button">${t('↑ Hintergrundbild wählen')}<input type="file" data-nav-upload="${key}.image" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" hidden></label>${value.image ? button('nav-clear', t('Bild entfernen'), `data-key="${key}.image"`) : ''}${select(
          t('Bildposition'),
          `${key}.position`,
          value.position,
          [
            ['center', t('Mitte')],
            ['top', t('Oben')],
            ['bottom', t('Unten')]
          ]
        )}${color(t('Überlagerungsfarbe'), `${key}.overlay`, value.overlay)}${field(t('Überlagerung (%)'), `${key}.opacity`, value.opacity, 'number', 'min="0" max="95"')}`
      : ''
  }`;
}
function itemMarkup(project, page, item, index, total) {
  const resolved = resolveNavItem(project, page, item),
    rowField = (label, key, value, type = 'text', extra = '') =>
      `<label class="field"><span>${label}</span><input type="${type}" data-nav-item-field="${key}" value="${esc(value)}" ${extra}></label>`;
  const rowSelect = (label, key, value, options) =>
    `<label class="field"><span>${label}</span><select data-nav-item-field="${key}">${options.map(([v, l]) => option(v, l, value)).join('')}</select></label>`;
  let target = '';
  if (item.type === 'page')
    target = rowSelect(t('Zielseite'), 'pageId', item.pageId, [
      ...(!project.pages.some(p => p.id === item.pageId) ? [['', t('Ziel auswählen …')]] : []),
      ...project.pages.map(p => [p.id, p.name])
    ]);
  if (item.type === 'section')
    target = `<label class="field"><span>${t('Zielabschnitt')}</span><select data-nav-item-field="sectionTarget">${resolved.missing ? `<option value="">${t('Ziel auswählen …')}</option>` : ''}${project.pages.map(p => `<optgroup label="${esc(p.name)}">${p.sections.map(s => option(`${p.id}|${s.id}`, `${s.name} · #${sectionAnchor(p, s)}`, `${item.pageId}|${item.sectionId}`)).join('')}</optgroup>`).join('')}</select></label>`;
  if (item.type === 'post')
    target = rowSelect(t('Blogbeitrag'), 'postId', item.postId || '', [
      ['', t('Beitrag auswählen …')],
      ...project.news.posts.map(post => [post.id, post.title + (post.status === 'draft' ? ' ' + t('(Entwurf)') : '')])
    ]);
  if (item.type === 'external')
    target = rowField(
      t('Webadresse, E-Mail oder Telefon'),
      'href',
      item.href,
      'text',
      `placeholder="${t('https://… / mailto:… / tel:…')}"`
    );
  return `<details class="nav-item-editor" data-nav-item="${esc(item.id)}" open><summary><span>${index + 1}</span><strong>${esc(resolved.label || t('Neuer Link'))}</strong>${resolved.missing ? `<small class="nav-missing">${t('Ziel fehlt')}</small>` : ''}</summary><div class="nav-item-fields">${rowField(t('Beschriftung (leer = Zielname)'), 'label', item.label, 'text', `maxlength="100" placeholder="${esc(resolved.label)}"`)}${rowSelect(
    t('Linktyp'),
    'type',
    item.type,
    [
      ['page', t('Seite')],
      ['section', t('Abschnitt / Anker')],
      ['post', t('Beitrag')],
      ['external', t('Externe Adresse')]
    ]
  )}${target}${navigationIconPicker(item.icon, {field: 'data-nav-item-field', id: item.id})}${rowSelect(
    t('Übergeordneter Menüpunkt'),
    'parentId',
    navParent(item),
    [
      ['', t('Hauptebene')],
      ...navigationItems(project)
        .filter(entry => entry.id !== item.id && !navDescendants(navigationItems(project), item.id).has(entry.id))
        .map(entry => [entry.id, resolveNavItem(project, page, entry).label])
    ]
  )}${rowSelect(t('Darstellung'), 'appearance', item.appearance, [
    ['link', t('Textlink')],
    ['button', t('Button')]
  ])}${
    item.appearance === 'button'
      ? rowSelect('Button-Icon', 'buttonIcon', item.buttonIcon || '', [
          ['', t('Kein Icon')],
          ...buttonIcons.map(([id, label]) => [id, label])
        ]) +
        rowSelect('Icon-Position', 'buttonIconPosition', item.buttonIconPosition || 'after', [
          ['before', t('Vor dem Text')],
          ['after', t('Nach dem Text')]
        ])
      : ''
  }<label class="nav-check"><input type="checkbox" data-nav-item-field="newTab" ${item.newTab ? 'checked' : ''}>${t('In neuem Tab öffnen')}</label><div class="nav-item-actions"><button type="button" data-action="nav-item-up" data-id="${esc(item.id)}" ${index === 0 ? 'disabled' : ''} aria-label="${t('Link nach oben')}">↑</button><button type="button" data-action="nav-item-down" data-id="${esc(item.id)}" ${index === total - 1 ? 'disabled' : ''} aria-label="${t('Link nach unten')}">↓</button><button type="button" data-action="nav-item-delete" data-id="${esc(item.id)}">${t('Entfernen')}</button></div></div></details>`;
}
export function navigationControls(project, page, device, activePanel = 'links', menuOpen = false) {
  const base = project.navigation,
    nav = navigationView(base, device),
    items = navigationItems(project),
    deviceName = {desktop: t('Desktop'), tablet: t('Tablet'), mobile: t('Mobil')}[device];
  const panels = [
    ['links', t('Links##Verweise')],
    ['header', t('Kopfzeile')],
    ['menu', t('Menü')],
    ['close', t('Schließsymbol')]
  ];
  return `${button('manage-structure', t('Seiten, Beiträge & Menü gestalten'))}<div class="nav-panel-tabs" role="tablist" aria-label="${t('Navigation bearbeiten')}">${panels.map(([id, label]) => `<button type="button" role="tab" id="nav-tab-${id}" data-nav-panel="${id}" aria-controls="nav-panel-${id}" aria-selected="${id === activePanel}" tabindex="${id === activePanel ? 0 : -1}">${label}</button>`).join('')}</div><div class="nav-device-note"><strong>${deviceName}</strong><span>${device === 'desktop' ? t('Grunddesign für alle Ansichten') : t('Eigene Gestaltung nur für diese Ansicht')}</span></div>${select(
    t('Anzeige auf {device}', {device: deviceName}),
    `${device}Display`,
    base[`${device}Display`],
    [
      ['links', t('Links in der Kopfzeile')],
      ['toggle', t('Menüschalter (aufklappbares Menü)')]
    ]
  )}${device !== 'desktop' ? button('nav-reset-device', t('Desktop-Gestaltung übernehmen')) : ''}${previewControls(base, device, menuOpen)}${panels
    .map(
      ([id]) =>
        `<div role="tabpanel" id="nav-panel-${id}" aria-labelledby="nav-tab-${id}" ${activePanel === id ? '' : 'hidden'}>${
          id === 'links'
            ? `
 <p class="small-note">${t('Ein gemeinsames Menü für alle Seiten. Seiten und Abschnitte direkt als Ziel wählen – auch über Seitengrenzen hinweg.')}</p>${select(
   t('Menüpunkte'),
   'mode',
   base.mode,
   [
     ['auto', t('Automatisch aus Seiten & Startseiten-Ankern')],
     ['custom', t('Eigene Linkliste')]
   ]
 )}${base.mode === 'auto' ? `<div class="info-note">${t('Beim Bearbeiten oder Sortieren wird die automatische Liste zu deiner eigenen Linkliste.')}</div>` : ''}<div class="nav-items">${items.map((item, index) => itemMarkup(project, page, item, index, items.length)).join('')}</div>${button('nav-item-add', t('+ Link hinzufügen'))}${button('nav-new-page', t('+ Neue Seite anlegen'))}${button('nav-manage-pages', t('Seiten verwalten'))}${!items.length ? `<p class="small-note">${t('Noch keine Menüpunkte. Füge einen Link oder eine Seite hinzu.')}</p>` : ''}`
            : id === 'header'
              ? `
 <div class="panel-section-label">${t('POSITION & SCROLLEN')}</div>${select(
   t('Verhalten beim Scrollen'),
   'scrollBehavior',
   base.sticky ? (base.hideOnScroll ? 'smart' : 'sticky') : 'static',
   [
     ['static', t('Mit der Seite scrollen')],
     ['sticky', t('Feststehend – immer sichtbar')],
     ['smart', t('Nach unten aus-, nach oben einblenden')]
   ]
 )}<p class="small-note">${t('Gilt für alle Ansichten. Scrolle auf der Leinwand oder in der Vorschau, um das Verhalten zu testen.')}</p><div class="panel-section-label">${t('LOGOGRÖSSE')}</div>${range(t('Logogröße'), 'logoScale', nav.logoScale, 25, 300)}<div class="field-row">${field(t('Logohöhe (px)'), 'logoHeight', nav.logoHeight, 'number', 'min="8" max="300"')}${field(t('Max. Breite (px)'), 'logoWidth', nav.logoWidth, 'number', 'min="32" max="800"')}</div><p class="small-note">${t('Der Regler skaliert Höhe und maximale Breite gemeinsam. Die Proportionen bleiben erhalten.')} ${device === 'desktop' ? t('Eigene Tablet- und Mobilgrößen kannst du in der jeweiligen Ansicht einstellen.') : t('Diese Größe gilt nur für die gewählte Ansicht.')}</p><div class="panel-section-label">${t('HINTERGRUND & RAHMEN')}</div>${backgroundControls('background', nav.background)}${navigationFrames(nav, 'frame', t('Kopfzeilenrahmen'))}<div class="panel-section-label">${t('SCHRIFT & ANORDNUNG')}</div>${select(t('Schriftfamilie'), 'fontFamily', nav.fontFamily, navigationFontOptions(project.settings, nav.fontFamily))}${headerMenuFontNote(project.settings, device)}${color(t('Schriftfarbe'), 'textColor', nav.textColor)}${color(t('Hover / aktive Seite'), 'hoverColor', nav.hoverColor)}<div class="field-row">${field(t('Schriftgröße'), 'fontSize', nav.fontSize, 'number', 'min="10" max="40"')}${field(t('Linkabstand'), 'gap', nav.gap, 'number', 'min="0" max="80"')}</div>${select(
   t('Schriftstärke'),
   'fontWeight',
   nav.fontWeight,
   [
     ['400', t('Normal')],
     ['500', t('Medium')],
     ['600', t('Semibold')],
     ['700', t('Fett')]
   ]
 )}${select(t('Linkausrichtung'), 'align', nav.align, [
   ['left', t('Links')],
   ['center', t('Mitte')],
   ['right', t('Rechts')]
 ])}<div class="field-row">${spacingField(t('Abstand seitlich'), 'paddingX', nav)}${spacingField(t('Abstand oben/unten'), 'paddingY', nav)}</div>`
              : id === 'close'
                ? `<p class="small-note">${t('Gestalte das Schließsymbol unabhängig vom Menüschalter.')}</p>${color(t('Symbolfarbe'), 'closeColor', nav.closeColor)}${color(t('Hintergrund'), 'closeBackground', nav.closeBackground)}${navigationFrames(nav, 'closeFrame', t('Schließen-Rahmen'))}${buttonCornerControls(nav, 'close')}<div class="field-row">${field(t('Button-Größe (px)'), 'closeSize', nav.closeSize, 'number', 'min="28" max="160"')}${field(t('X-Größe (px)'), 'closeFontSize', nav.closeFontSize, 'number', 'min="12" max="96"')}</div><div class="panel-section-label">${t('HOVER')}</div>${color(t('Hover-Hintergrund'), 'closeHoverBackground', nav.closeHoverBackground)}${color(t('Hover-Rahmenfarbe'), 'closeHoverBorderColor', nav.closeHoverBorderColor)}`
                : `
 <div class="panel-section-label">${t('UNTERMENÜS')}</div>${select(
   t('Darstellung der Untermenüs'),
   'submenuStyle',
   nav.submenuStyle,
   [
     ['flyout', t('Flyout')],
     ['mega', t('Mega-Menü')]
   ]
 )}${field(t('Mega-Menü: Spalten'), 'megaColumns', nav.megaColumns, 'number', 'min="2" max="6"')}${field(t('Rundung Untermenü (px)'), 'submenuRadius', nav.submenuRadius < 0 ? nav.menuRadius : nav.submenuRadius, 'number', 'min="0" max="80"')}<p class="small-note">${t('Unterpunkte im Strukturplan anlegen. Mobil werden sie als Akkordeon angezeigt.')}</p>${select(
   t('Öffnungsart'),
   'openStyle',
   nav.openStyle,
   [
     ['fullscreen', t('Bildschirmfüllend')],
     ['dropdown', t('Nach unten aufklappen')],
     ['left', t('Seitlich von links')],
     ['right', t('Seitlich von rechts')]
   ]
 )}<div class="panel-section-label">${t('MENÜFLÄCHE')}</div>${backgroundControls('menuBackground', nav.menuBackground)}${navigationFrames(nav, 'menuFrame', t('Menürahmen'))}${color(t('Menü-Schriftfarbe'), 'menuTextColor', nav.menuTextColor)}${color(t('Menü-Hoverfarbe'), 'menuHoverColor', nav.menuHoverColor)}<div class="field-row">${field(t('Schriftgröße'), 'menuFontSize', nav.menuFontSize, 'number', 'min="12" max="96"')}${field(t('Linkabstand'), 'menuGap', nav.menuGap, 'number', 'min="0" max="80"')}</div><div class="field-row">${spacingField(t('Innenabstand'), 'menuPadding', nav)}${['left', 'right'].includes(nav.openStyle) ? field(t('Seitenmenü-Breite'), 'menuWidth', nav.menuWidth, 'number', 'min="220" max="800"') : ''}</div>${nav.openStyle === 'dropdown' ? field(t('Rundung Aufklappmenü'), 'menuRadius', nav.menuRadius, 'number', 'min="0" max="80"') : ''}<div class="field-row">${select(
   t('Horizontal'),
   'menuAlign',
   nav.menuAlign,
   [
     ['left', t('Links')],
     ['center', t('Mittig')],
     ['right', t('Rechts')]
   ]
 )}${select(t('Vertikal'), 'menuVerticalAlign', nav.menuVerticalAlign, [
   ['top', t('Oben')],
   ['center', t('Mittig')],
   ['bottom', t('Unten')]
 ])}</div>${nav.openStyle !== 'dropdown' ? color(t('Abdunklung hinter dem Menü'), 'backdropColor', nav.backdropColor) + field(t('Abdunklung (%)'), 'backdropOpacity', nav.backdropOpacity, 'number', 'min="0" max="95"') : ''}<div class="panel-section-label">${t('MENÜSCHALTER')}</div>${select(
   t('Darstellung'),
   'toggleStyle',
   nav.toggleStyle,
   [
     ['hamburger', t('Drei Linien')],
     ['dots', t('Drei Punkte')],
     ['plus', t('Plus')],
     ['text', t('Text')],
     ['image', t('Eigenes Bild')]
   ]
 )}${nav.toggleStyle === 'image' ? `<label class="upload-button">${t('↑ Schalterbild hochladen')}<input type="file" data-nav-upload="toggleImage" accept="image/png,image/svg+xml,image/webp,image/jpeg" hidden></label>${nav.toggleImage ? `<img class="nav-upload-preview" src="${esc(nav.toggleImage)}" alt="${t('Menüschalter')}">${button('nav-clear', t('Schalterbild entfernen'), 'data-key="toggleImage"')}` : ''}${range(t('Schalterbildgröße'), 'toggleImageScale', nav.toggleImageScale, 25, 500)}` : ''}${field(t('Beschriftung'), 'toggleLabel', nav.toggleLabel, 'text', 'maxlength="50"')}${nav.toggleStyle !== 'text' ? check(t('Beschriftung neben Symbol anzeigen'), 'toggleShowLabel', nav.toggleShowLabel) : ''}${color(t('Symbol / Schrift'), 'toggleColor', nav.toggleColor)}${color(t('Schalter-Hintergrund'), 'toggleBackground', nav.toggleBackground)}${navigationFrames(nav, 'toggleFrame', t('Schalterrahmen'))}${buttonCornerControls(nav)}<div class="panel-section-label">${t('HOVER')}</div>${color(t('Hover-Hintergrund'), 'toggleHoverBackground', nav.toggleHoverBackground)}${color(t('Hover-Rahmenfarbe'), 'toggleHoverBorderColor', nav.toggleHoverBorderColor)}<div class="field-row">${field(t('Größe'), 'toggleSize', nav.toggleSize, 'number', 'min="28" max="100"')}</div>`
        }</div>`
    )
    .join('')}`;
}
