import {t} from './i18n.mjs';
import {deviceIcon} from './device-icons.mjs';
import {esc, rootStyle, fontCSS} from './core.mjs';
import {colorControl} from './color-picker.mjs';
import {gradientEditorMarkup} from './gradient-editor.mjs';
import {navigationView, renderNavigation} from './navigation.mjs';
import {spacingUnits} from './box-model.mjs';
import {iconFontCSS} from './icons.mjs';
import {navigationFontOptions, headerMenuFontNote} from './navigation-fonts.mjs';
import {googleFontLink} from './google-fonts.mjs';

const field = (label, key, value, min = 0, max = 100) =>
  `<label class="field"><span>${label}</span><input type="number" data-structure-nav-field="${key}" value="${value}" min="${min}" max="${max}" step="1"></label>`;
const select = (label, key, value, options) =>
  `<label class="field"><span>${label}</span><select data-structure-nav-field="${key}">${options.map(([id, label]) => `<option value="${esc(id)}" ${String(value) === String(id) ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>`;
export function structureColorControl(
  label,
  key,
  value,
  fallback = '#ffffff',
  {automatic = true, item = false, id = 'navigation'} = {}
) {
  return colorControl(label, key, value, false, fallback, {
    binding: false,
    automatic,
    idPrefix: `structure-${id}`,
    resetAction: 'structure-color-reset'
  })
    .replace(
      'data-color-value ',
      `data-color-value ${item ? 'data-structure-item-field' : 'data-structure-nav-field'}="${key}" `
    )
    .replace('data-action="structure-color-reset"', 'data-structure-action="nav-color-reset"');
}
const row = (...controls) => `<div class="field-row">${controls.join('')}</div>`;
const length = (label, key, nav) =>
  row(
    field(label, key, nav[key], 0, 240),
    select(
      t('Einheit'),
      key + 'Unit',
      nav[key + 'Unit'],
      spacingUnits.map(unit => [unit, unit])
    )
  );
const group = (key, title, content, open) =>
  `<details class="structure-style-group" data-structure-style-group="${key}" ${open ? 'open' : ''}><summary>${title}</summary><div>${content}</div></details>`;
function backgroundControls(key, nav, device) {
  const bg = nav[key],
    color = (label, property) =>
      structureColorControl(label, key + '.' + property, bg[property], property === 'color2' ? '#e8e3fa' : '#ffffff', {
        automatic: false,
        id: device
      });
  return (
    select(t('Hintergrund'), key + '.type', bg.type, [
      ...(key === 'submenuBackground' ? [['inherit', t('Wie die Menüfläche')]] : []),
      ['solid', t('Farbe mit Deckkraft')],
      ['gradient', t('Farbverlauf')],
      ['image', t('Bild')],
      ['transparent', t('Vollständig transparent')]
    ]) +
    (bg.type === 'solid'
      ? color(t('Hintergrundfarbe'), 'color')
      : bg.type === 'gradient'
        ? `<div data-structure-background="${key}">${select(t('Verlaufsart'), key + '.gradientMode', bg.gradientMode, [
            ['linear', t('Linear')],
            ['radial', t('Radial')]
          ])}${gradientEditorMarkup('background', {id: `structure-${device}-${key}`, backgroundGradientStart: bg.color, backgroundGradientEnd: bg.color2, backgroundGradientStops: bg.stops}, false)}${bg.gradientMode === 'linear' ? field(t('Verlaufswinkel (°)'), key + '.angle', bg.angle, 0, 360) : ''}<p class="small-note">${t('Jeder Farbstopp hat eine eigene Deckkraft. So lassen sich auch Verläufe ins Transparente gestalten.')}</p></div>`
        : bg.type === 'image'
          ? `<label class="upload-button">${t('Hintergrundbild wählen')}<input type="file" data-structure-nav-upload="${key}.image" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" hidden></label>${bg.image ? `<img class="nav-upload-preview" src="${esc(bg.image)}" alt="${t('Hintergrund-Vorschau')}"><button type="button" class="text-button" data-structure-action="nav-image-remove" data-key="${key}.image">${t('Bild entfernen')}</button>` : ''}${select(
              t('Bildposition'),
              key + '.position',
              bg.position,
              [
                ['center', t('Mitte')],
                ['top', t('Oben')],
                ['bottom', t('Unten')]
              ]
            )}${color(t('Überlagerung'), 'overlay')}${field(t('Deckkraft der Überlagerung (%)'), key + '.opacity', bg.opacity, 0, 95)}`
          : '')
  );
}
export function structureNavigationDesign(project, device, {openGroups = ['header']} = {}) {
  const base = project.navigation,
    nav = navigationView(base, device),
    color = (label, key, fallback) => structureColorControl(label, key, nav[key], fallback, {id: device});
  const devices = `<div class="structure-design-devices" role="group" aria-label="${t('Menügestaltung für Gerät')}">${[
    ['desktop', t('Desktop')],
    ['tablet', t('Tablet')],
    ['mobile', t('Mobil')]
  ]
    .map(
      ([id, label]) =>
        `<button type="button" class="btn btn-outline" data-structure-action="design-device" data-preview-device="${id}" aria-pressed="${id === device}">${deviceIcon(id)}${label}</button>`
    )
    .join(
      ''
    )}</div><p class="small-note">${device === 'desktop' ? t('Desktop ist das Grunddesign. Tablet und Mobil können eigene Einstellungen erhalten.') : t('Du bearbeitest die Gestaltung für {device}.', {device: device === 'tablet' ? t('Tablet') : t('Mobil')})}</p>${device === 'desktop' ? '' : `<button type="button" class="text-button" data-structure-action="nav-reset-device">${t('Desktop-Gestaltung übernehmen')}</button>`}`;
  const header =
    select(t('Anzeige'), device + 'Display', base[device + 'Display'], [
      ['links', t('Menüeinträge in der Kopfzeile')],
      ['toggle', t('Menüschalter')]
    ]) +
    backgroundControls('background', nav, device) +
    select(t('Schriftfamilie'), 'fontFamily', nav.fontFamily, navigationFontOptions(project.settings, nav.fontFamily)) +
    headerMenuFontNote(project.settings, device) +
    color(t('Textfarbe'), 'textColor', project.settings.text) +
    color(t('Textfarbe bei Hover / aktiv'), 'hoverColor', project.settings.primary) +
    color(t('Hintergrund bei Hover / aktiv'), 'linkHoverBackground', '#ffffff00') +
    row(
      field(t('Schriftgröße (px)'), 'fontSize', nav.fontSize, 10, 40),
      select(t('Schriftstärke'), 'fontWeight', nav.fontWeight, [
        ['400', t('Normal')],
        ['500', t('Medium')],
        ['600', t('Semibold')],
        ['700', t('Fett')]
      ])
    ) +
    color(t('Icon-Farbe'), 'iconColor', nav.textColor || project.settings.text) +
    color(t('Icon-Farbe bei Hover / aktiv'), 'iconHoverColor', nav.iconColor || project.settings.primary) +
    row(
      field(t('Icongröße (px, 0 = automatisch)'), 'iconSize', nav.iconSize, 0, 96),
      field(t('Abstand der Einträge (px)'), 'gap', nav.gap, 0, 80)
    ) +
    select(t('Ausrichtung'), 'align', nav.align, [
      ['left', t('Links')],
      ['center', t('Mittig')],
      ['right', t('Rechts')]
    ]) +
    length(t('Abstand seitlich'), 'paddingX', nav) +
    length(t('Abstand oben / unten'), 'paddingY', nav) +
    row(
      field(t('Logohöhe (px)'), 'logoHeight', nav.logoHeight, 8, 300),
      field(t('Max. Logobreite (px)'), 'logoWidth', nav.logoWidth, 32, 800)
    ) +
    field(t('Logogröße (%)'), 'logoScale', nav.logoScale, 25, 300) +
    select(t('Beim Scrollen'), 'scrollBehavior', base.sticky ? (base.hideOnScroll ? 'smart' : 'sticky') : 'static', [
      ['static', t('Mit der Seite scrollen')],
      ['sticky', t('Feststehend')],
      ['smart', t('Nach unten aus-, nach oben einblenden')]
    ]);
  const submenu =
    `<p class="small-note">${t('Gestaltet die Untermenüs deiner Hierarchie. Die Vorschau öffnet den ausgewählten Menüpunkt mit seinen Unterseiten.')}</p>` +
    backgroundControls('submenuBackground', nav, device) +
    color(t('Flyout-Textfarbe'), 'submenuTextColor', nav.menuTextColor || project.settings.text) +
    color(t('Flyout-Text bei Hover / aktiv'), 'submenuHoverColor', nav.menuHoverColor || project.settings.primary) +
    color(t('Flyout-Icon-Farbe'), 'submenuIconColor', nav.iconColor || project.settings.text) +
    color(t('Flyout-Icon bei Hover / aktiv'), 'submenuIconHoverColor', nav.submenuIconColor || project.settings.primary) +
    color(t('Eintrag bei Hover / aktiv'), 'submenuHoverBackground', '#ffffff00') +
    row(
      field(
        t('Schriftgröße (px)'),
        'submenuFontSize',
        nav.submenuFontSize || (base[device + 'Display'] === 'toggle' ? nav.menuFontSize : nav.fontSize),
        8,
        96
      ),
      field(t('Icongröße (px, 0 = automatisch)'), 'submenuIconSize', nav.submenuIconSize, 0, 96)
    ) +
    field(t('Flyout-Breite (px)'), 'submenuWidth', nav.submenuWidth, 160, 800) +
    row(
      field(t('Innenabstand Flyout (px)'), 'submenuPadding', nav.submenuPadding),
      field(t('Innenabstand Mega-Menü (px)'), 'submenuMegaPadding', nav.submenuMegaPadding)
    ) +
    field(t('Abstand der Einträge (px)'), 'submenuGap', nav.submenuGap, 0, 80) +
    row(
      field(t('Einträge: seitlich (px)'), 'submenuItemPaddingX', nav.submenuItemPaddingX, 0, 60),
      field(t('Einträge: oben / unten (px)'), 'submenuItemPaddingY', nav.submenuItemPaddingY, 0, 60)
    ) +
    field(t('Rundung der Einträge (px)'), 'submenuItemRadius', nav.submenuItemRadius, 0, 60) +
    row(
      field(t('Rahmenbreite (px)'), 'submenuBorderWidth', nav.submenuBorderWidth, 0, 20),
      select(t('Schatten'), 'submenuShadow', nav.submenuShadow, [
        ['none', t('Keiner')],
        ['soft', t('Dezent')],
        ['strong', t('Kräftig')]
      ])
    ) +
    color(t('Rahmenfarbe'), 'submenuBorderColor', project.settings.border);
  const panel =
    `<p class="small-note">${t('Diese Fläche erscheint bei der Anzeige mit Menüschalter. Das stellst du oben unter Kopfzeile ein.')}</p>` +
    select(t('Öffnungsart'), 'openStyle', nav.openStyle, [
      ['fullscreen', t('Bildschirmfüllend')],
      ['dropdown', t('Nach unten aufklappen')],
      ['left', t('Von links')],
      ['right', t('Von rechts')]
    ]) +
    backgroundControls('menuBackground', nav, device) +
    color(t('Textfarbe der Menüfläche'), 'menuTextColor', project.settings.text) +
    color(t('Textfarbe bei Hover'), 'menuHoverColor', project.settings.primary) +
    row(
      field(t('Schriftgröße (px)'), 'menuFontSize', nav.menuFontSize, 12, 96),
      field(t('Linkabstand (px)'), 'menuGap', nav.menuGap, 0, 80)
    ) +
    length(t('Innenabstand'), 'menuPadding', nav) +
    row(
      field(t('Breite Seitenmenü (px)'), 'menuWidth', nav.menuWidth, 220, 800),
      field(t('Rundung Aufklappmenü (px)'), 'menuRadius', nav.menuRadius, 0, 80)
    ) +
    select(t('Horizontal ausrichten'), 'menuAlign', nav.menuAlign, [
      ['left', t('Links')],
      ['center', t('Mittig')],
      ['right', t('Rechts')]
    ]) +
    select(t('Vertikal ausrichten'), 'menuVerticalAlign', nav.menuVerticalAlign, [
      ['top', t('Oben')],
      ['center', t('Mittig')],
      ['bottom', t('Unten')]
    ]) +
    color(t('Abdunklung hinter dem Menü'), 'backdropColor', '#171321') +
    field(t('Deckkraft der Abdunklung (%)'), 'backdropOpacity', nav.backdropOpacity, 0, 95);
  const switches =
    select(t('Menüschalter'), 'toggleStyle', nav.toggleStyle, [
      ['hamburger', t('Drei Linien')],
      ['dots', t('Drei Punkte')],
      ['plus', t('Plus')],
      ['text', t('Text')],
      ['image', t('Eigenes Bild')]
    ]) +
    (nav.toggleStyle === 'image'
      ? `<label class="upload-button">${t('Schalterbild wählen')}<input type="file" data-structure-nav-upload="toggleImage" accept="image/png,image/svg+xml,image/webp,image/jpeg" hidden></label>`
      : '') +
    `<label class="field"><span>${t('Schalter-Beschriftung')}</span><input type="text" data-structure-nav-field="toggleLabel" value="${esc(nav.toggleLabel)}" maxlength="50"></label><label class="config-check"><input type="checkbox" data-structure-nav-field="toggleShowLabel" ${nav.toggleShowLabel ? 'checked' : ''}> ${t('Beschriftung neben dem Symbol anzeigen')}</label>` +
    color(t('Schaltersymbol'), 'toggleColor', project.settings.text) +
    color(t('Schalterhintergrund'), 'toggleBackground', '#ffffff00') +
    color(t('Schalterhintergrund bei Hover'), 'toggleHoverBackground', '#ffffff00') +
    row(
      field(t('Schaltergröße (px)'), 'toggleSize', nav.toggleSize, 28, 100),
      field(t('Rundung (px)'), 'toggleRadius', nav.toggleRadius, 0, 300)
    ) +
    color(t('Schließen-Symbol'), 'closeColor', project.settings.text) +
    color(t('Schließen-Hintergrund'), 'closeBackground', '#ffffff00') +
    color(t('Schließen-Hintergrund bei Hover'), 'closeHoverBackground', '#ffffff00') +
    row(
      field(t('Schließen-Größe (px)'), 'closeSize', nav.closeSize, 28, 160),
      field(t('Symbolgröße (px)'), 'closeFontSize', nav.closeFontSize, 12, 96)
    );
  return `<section class="structure-navigation-design" aria-label="${t('Farben und Abstände der Navigation')}">${devices}${group('header', t('Kopfzeile · Farben, Schrift & Icons'), header, openGroups.includes('header'))}${group('submenu', t('Flyout & Mega-Menü gestalten'), submenu, openGroups.includes('submenu'))}${group('panel', t('Aufklappbare Menüfläche'), panel, openGroups.includes('panel'))}${group('switch', t('Menüschalter & Schließen'), switches, openGroups.includes('switch'))}</section>`;
}
export function structureItemAppearanceControls(item) {
  return `<details class="structure-style-group" open><summary>${t('Schrift & Icon dieses Eintrags')}</summary><div>${structureColorControl(t('Eigene Icon-Farbe'), 'iconColor', item.iconColor || '', '#7764df', {item: true, id: item.id})}${structureColorControl(t('Icon bei Hover / aktiv'), 'iconHoverColor', item.iconHoverColor || '', '#7764df', {item: true, id: item.id})}<div class="field-row">${[
    ['fontSize', t('Schriftgröße')],
    ['iconSize', t('Icongröße')]
  ]
    .map(
      ([key, label]) =>
        `<label class="field"><span>${t('{label} (px, 0 = gemeinsam)', {label})}</span><input type="number" data-structure-item-field="${key}" value="${item[key] || 0}" min="0" max="96"></label>`
    )
    .join('')}</div></div></details>`;
}
export function navigationPreviewBody(project, page, device) {
  const header = renderNavigation(project, page, {device}).replace(
    'data-navigation ',
    `data-navigation data-nav-device="${device}" `
  );
  return `<div id="website-root" class="site-root" style="${esc(rootStyle(project.settings))}">${header}<main class="navigation-preview-context"><strong>${t('Deine Website')}</strong><p>${t('Die Fläche dahinter macht transparente Farben und Verläufe sichtbar.')}</p></main></div>`;
}
export function navigationPreviewDocument(project, page, device, css = '') {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${googleFontLink(project.settings)}<style>${css}\n${fontCSS(project.settings)}\n${iconFontCSS()}\nhtml,body{margin:0;min-height:100%}.site-root{min-height:100vh;background:repeating-conic-gradient(#e7e4ed 0% 25%,#faf9fc 0% 50%) 0 0/32px 32px}.navigation-preview-context{padding:36px;color:#554b63;font:16px/1.6 system-ui,sans-serif}.navigation-preview-context p{max-width:460px}.site-navigation .site-brand{pointer-events:none}</style></head><body>${navigationPreviewBody(project, page, device)}</body></html>`;
}
