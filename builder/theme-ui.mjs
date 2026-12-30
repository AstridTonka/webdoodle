import {pageMetadata} from './page-seo.mjs';
import {seoOrigin} from './page-seo-ui.mjs';
import {t} from './i18n.mjs';
import {deviceIcon} from './device-icons.mjs';
import {typographySizeRoles, typographyForDevice, responsiveTypographyStyle} from './responsive-typography.mjs';
import {contentWidthUnits} from './section-width.mjs';
import {textCaseOptions, textCaseValues} from './typography.mjs';
import {customFontOptions, findCustomFont} from './custom-fonts.mjs';
import {headingSharedProps, headingCustomKey} from './heading-defaults.mjs';
import {frameControls} from './box-model-ui.mjs';
import {backgroundOverlayColor} from './section-background.mjs';
import {parseColor} from './colors.mjs';
import {linkedPaletteKeys, paletteValue, roleForSwatch, swatchKey} from './palette-swatches.mjs';
import {
  esc,
  color,
  fonts,
  palette,
  basePaletteColors,
  buttonColorKeys,
  rootStyle,
  normalizeSettings,
  contrastText,
  fontCSS,
  fontStack,
  buttonTheme,
  logoFilename
} from './core.mjs';
import {colorControl, syncColorField} from './color-picker.mjs';
import {customColorKey, customNameKey, maxCustomColors} from './custom-colors.mjs';
import {gradientPresets, gradientCSS} from './gradients.mjs';
import {gradientEditorMarkup, syncGradientEditor} from './gradient-editor.mjs';
import {cornerGrid} from './corners.mjs';
import {pageBackgroundDevices} from './page-background.mjs';
import {googleFontLink, availableFontWeights, headingFontKey} from './google-fonts.mjs';
import {
  headingLevels,
  headingSizeKey as sizeKey,
  lengthCSS,
  lengthBounds,
  previewParentCSS,
  lengthUnitsFor
} from './typography.mjs';
import {fontPicker, fontCatalogBlurb} from './font-picker.mjs';

const keyAttr = (key, wizard) => (wizard ? `name="${key}"` : `data-field="settings.${key}"`);
function field(label, key, value, wizard, {type = 'number', min, max, step, placeholder = '', extra = ''} = {}) {
  return `<label class="field"><span>${label}</span><input ${keyAttr(key, wizard)} type="${type}" value="${esc(value)}" ${min !== undefined ? `min="${min}"` : ''} ${max !== undefined ? `max="${max}"` : ''} ${step ? `step="${step}"` : ''} placeholder="${esc(placeholder)}" ${extra}></label>`;
}
function select(label, key, value, options, wizard) {
  return `<label class="field"><span>${label}</span><select ${keyAttr(key, wizard)}>${options.map(([v, l]) => `<option value="${v}" ${String(value) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
}
// What “Zurücksetzen” restores: fields linked to the palette take the palette colour again,
// palette entries and other colours their standard value.
let standardSettings;
export function colorResetValue(s, key) {
  standardSettings ??= normalizeSettings({});
  const role = roleForSwatch(key);
  if (role) return standardSettings[role];
  if (linkedPaletteKeys.includes(key)) return paletteValue(normalizeSettings(s), key);
  return parseColor(standardSettings[key]) ? standardSettings[key] : undefined;
}
const resetTitle = key =>
  linkedPaletteKeys.includes(key) ? t('Farbe aus deiner Farbpalette verwenden') : t('Standardfarbe verwenden');
function themeColor(label, key, value, wizard, fallback = '#ffffff', s) {
  return colorControl(label, key, value, wizard, color(fallback, '#ffffff'), {
    automatic: buttonColorKeys.includes(key),
    ...(s ? {resetValue: colorResetValue(s, key), resetTitle: resetTitle(key)} : {})
  });
}
export function syncThemeColors(root, s) {
  const values = normalizeSettings(s),
    t = buttonTheme(values),
    fallbacks = {
      linkHover: values.link,
      buttonColor: values.primary,
      buttonBackground: t.paint,
      buttonText: t.normalText,
      buttonHoverColor: t.hoverPaint,
      buttonHoverText: t.hoverText,
      buttonHoverBorder: t.hoverBorder
    };
  values.backgroundOverlay = backgroundOverlayColor(values);
  // Palette fields show their swatch, which is empty while it equals the colour in use.
  for (const key of linkedPaletteKeys) values[swatchKey(key)] = paletteValue(values, key);
  for (const entry of values.customColors) values[customColorKey(entry.id)] = entry.color;
  for (const panel of root.querySelectorAll('[data-page-width]')) panel.hidden = values.pageLayout !== 'boxed';
  for (const control of root.querySelectorAll('[data-color-field]')) {
    if (control.closest('[data-gradient-editor]')) continue;
    const key = control.dataset.colorField;
    control.dataset.colorFallback = color(fallbacks[key] || values[key], '#ffffff');
    if (linkedPaletteKeys.includes(key) && control.hasAttribute('data-color-reset-value'))
      control.dataset.colorResetValue = paletteValue(values, key);
    const syncValue = !control.contains(control.ownerDocument.activeElement);
    syncColorField(control, syncValue ? values[key] : control.querySelector('[data-color-value]').value, {
      writeValue: syncValue
    });
  }
  for (const panel of root.querySelectorAll('[data-gradient-panel]')) {
    const prefix = panel.dataset.gradientPanel,
      mode = values[`${prefix}GradientMode`];
    panel.hidden = !['linear', 'radial'].includes(mode);
    const angle = panel.querySelector('[data-gradient-angle]');
    if (angle) angle.hidden = mode !== 'linear';
    const editor = panel.querySelector('[data-gradient-editor]');
    if (editor) syncGradientEditor(editor, values);
  }
  for (const panel of root.querySelectorAll('[data-button-corners]')) {
    panel.hidden = values.buttonShape !== 'individual';
    for (const input of panel.querySelectorAll('input,select')) input.disabled = panel.hidden;
  }
  for (const panel of root.querySelectorAll('[data-button-radius]')) {
    panel.hidden = values.buttonShape === 'individual';
    for (const input of panel.querySelectorAll('input,select')) input.disabled = panel.hidden;
  }
}
function gradientControls(prefix, label, s, wizard) {
  const mode = s[`${prefix}GradientMode`],
    active = ['linear', 'radial'].includes(mode);
  return `<section class="gradient-control" aria-label="${label}">${select(label, `${prefix}GradientMode`, mode, [...(prefix === 'buttonHover' ? [['inherit', t('Wie normal / automatisch')]] : []), ['none', ['background', 'surround'].includes(prefix) ? t('Kein Verlauf') : t('Einfarbig / automatisch')], ['linear', t('Linearer Farbverlauf')], ['radial', t('Radialer Farbverlauf')]], wizard)}
 <div data-gradient-panel="${prefix}" ${active ? '' : 'hidden'}>${gradientEditorMarkup(prefix, s, wizard)}
 <div class="gradient-presets" aria-label="${t('Verlaufsvorlagen')}">${Object.entries(gradientPresets)
   .map(
     ([id, preset]) =>
       `<button type="button" data-action="gradient-preset" data-prefix="${prefix}" data-preset="${id}" title="${preset.label}" aria-label="${t('Verlaufsvorlage {name}', {name: preset.label})}" style="background-image:${gradientCSS(preset)}"></button>`
   )
   .join('')}</div>
 <div data-gradient-angle ${mode === 'radial' ? 'hidden' : ''}>${field(t('Richtung (Grad)'), `${prefix}GradientAngle`, s[`${prefix}GradientAngle`], wizard, {min: 0, max: 360})}</div><p class="small-note">${t('Jeder Farbstopp hat eine eigene Deckkraft. Radiale Verläufe beginnen in der Mitte.')}</p></div></section>`;
}
const group = (key, title, description, body, openGroups) =>
  `<details class="theme-group" data-theme-group="${key}" ${openGroups.includes(key) ? 'open' : ''}><summary><span>${title}<small>${description}</small></span><i>⌄</i></summary><div class="theme-group-body">${body}</div></details>`;
export const themePresets = {
  studio: {
    primary: '#7764df',
    secondary: '#38354f',
    accent: '#e5eece',
    background: '#ffffff',
    surface: '#f7f6f2',
    text: '#22232b',
    headingColor: '#22232b',
    muted: '#73727b',
    border: '#dedce5',
    link: '#7764df',
    success: '#287c55',
    danger: '#b74450'
  },
  forest: {
    primary: '#37664f',
    secondary: '#253d32',
    accent: '#dfc68e',
    background: '#fbfaf5',
    surface: '#edf1e7',
    text: '#293c30',
    headingColor: '#203c2b',
    muted: '#6e7c6c',
    border: '#d5dfd1',
    link: '#37664f',
    success: '#287c55',
    danger: '#b74450'
  },
  ocean: {
    primary: '#21688a',
    secondary: '#18364c',
    accent: '#f2c6a4',
    background: '#ffffff',
    surface: '#edf4f7',
    text: '#253645',
    headingColor: '#18364c',
    muted: '#6c8191',
    border: '#d4e1e8',
    link: '#21688a',
    success: '#287c55',
    danger: '#b74450'
  },
  mono: {
    primary: '#292929',
    secondary: '#525252',
    accent: '#e5e5e5',
    background: '#ffffff',
    surface: '#f4f4f4',
    text: '#292929',
    headingColor: '#171717',
    muted: '#737373',
    border: '#dedede',
    link: '#292929',
    success: '#287c55',
    danger: '#b74450'
  }
};
export function assetUpload(
  s,
  key,
  label,
  wizard,
  {hint = '', accept = 'image/png,image/svg+xml,.svg', symbol = '✳', uploadLabel = ''} = {}
) {
  const title = esc(uploadLabel || (s[key] ? t('{name} austauschen', {name: label}) : t('{name} hochladen', {name: label})));
  return `<div class="theme-asset"><label class="upload-button theme-upload">${s[key] ? `<img src="${esc(s[key])}" alt="${t('{name} – Vorschau', {name: esc(label)})}">` : `<span aria-hidden="true">${symbol}</span>`}<span><strong>${title}</strong><small>${hint || t('PNG oder SVG · transparent möglich')}</small></span><input type="file" class="visually-hidden" aria-label="${title}" data-upload="${wizard ? 'wizard-' : ''}${key}" accept="${accept}"></label>${s[key] ? `<button type="button" class="text-button" data-action="theme-remove" data-key="${key}">${t('{name} entfernen', {name: label})}</button>` : ''}</div>`;
}
// Own page picture for tablet and mobile; open as soon as something is set there.
function pageBackgroundDeviceControls(s, wizard) {
  return pageBackgroundDevices
    .map(device => {
      const name = device === 'Tablet' ? t('Tablet') : t('Mobil'),
        keys = ['backgroundImage', 'backgroundMode', 'backgroundPosition'].map(key => key + device);
      return `<details class="page-background-device" data-page-background-device="${device.toLowerCase()}" ${keys.some(key => s[key]) ? 'open' : ''}><summary>${t('Hintergrundbild auf {device} anpassen', {device: name})}</summary>${assetUpload(s, keys[0], t('Hintergrundbild {device}', {device: name}), wizard, {hint: t('Leer lassen, um das Desktop-Bild zu verwenden.'), accept: 'image/png,image/jpeg,image/webp,image/avif,image/gif', symbol: '▧'})}${select(
        t('Darstellung'),
        keys[1],
        s[keys[1]],
        [
          ['', t('Wie Desktop')],
          ['cover', t('Fläche ausfüllen')],
          ['contain', t('Ganzes Bild zeigen')],
          ['tile', t('Als Muster wiederholen')],
          ['none', t('Auf diesem Gerät ausblenden')]
        ],
        wizard
      )}${select(
        t('Bildposition'),
        keys[2],
        s[keys[2]],
        [
          ['', t('Wie Desktop')],
          ['center', t('Mitte')],
          ['top', t('Oben')],
          ['bottom', t('Unten')],
          ['left', t('Links')],
          ['right', t('Rechts')]
        ],
        wizard
      )}</details>`;
    })
    .join('');
}
export function identityControls(s, wizard = false) {
  if (wizard)
    return `<div class="theme-identity">${field(t('Name deiner Website'), 'brand', s.brand, true, {type: 'text', placeholder: t('Mein Fotostudio'), extra: 'required maxlength="80"'})}${assetUpload(s, 'logo', 'Logo', true, {uploadLabel: t('Logo · optional'), hint: t('PNG oder SVG, möglichst ohne Hintergrund.')})}${assetUpload(s, 'favicon', t('Browser-Symbol (Favicon)'), true, {uploadLabel: t('Browser-Symbol (Favicon) · optional'), hint: t('Das kleine Symbol im Browser-Tab. PNG oder SVG.'), symbol: '◈'})}</div>`;
  return `<div class="theme-identity">${field(t('Name deiner Website / Marke'), 'brand', s.brand, wizard, {type: 'text', placeholder: t('Dein Firmenname'), extra: 'required maxlength="80"'})}${assetUpload(s, 'logo', 'Logo', wizard)}${assetUpload(s, 'favicon', t('Website-Icon'), wizard, {hint: t('PNG oder SVG · wird quadratisches 512-px-PNG'), symbol: '◈'})}<p class="small-note">${t('Das Logo steht auf deiner Website. Das Website-Icon erscheint im Browser-Tab und kann in Suchergebnissen angezeigt werden.')}</p></div>`;
}
export function themePalette(s, wizard = false) {
  s = normalizeSettings(s);
  const own = s.customColors
    .map(
      entry =>
        `<div class="theme-custom-color" data-custom-color="${entry.id}"><label class="field theme-custom-name"><span>${t('Name')}</span><input type="text" ${keyAttr(customNameKey(entry.id), wizard)} value="${esc(entry.name)}" maxlength="40" required></label>${colorControl(t('Farbe'), customColorKey(entry.id), entry.color, wizard, entry.color)}<button type="button" class="text-button theme-custom-remove" data-action="custom-color-remove" data-id="${entry.id}" aria-label="${t('{name} entfernen', {name: esc(entry.name)})}">${t('Entfernen')}</button></div>`
    )
    .join('');
  return `<div class="theme-palette" data-theme-palette data-wizard="${wizard}"><div class="theme-presets" aria-label="${t('Farbpaletten')}">${Object.entries(
    themePresets
  )
    .map(
      ([id, p]) =>
        `<button type="button" data-action="theme-preset" data-preset="${id}" title="${{studio: t('Studio'), forest: t('Wald'), ocean: t('Ozean'), mono: t('Monochrom')}[id]}">${[p.primary, p.accent, p.surface].map(c => `<i style="background:${c}"></i>`).join('')}</button>`
    )
    .join(
      ''
    )}</div><div class="theme-color-grid">${basePaletteColors.map(key => themeColor(palette.find(([id]) => id === key)[1], linkedPaletteKeys.includes(key) ? swatchKey(key) : key, paletteValue(s, key), wizard, '#ffffff', s)).join('')}</div><section class="theme-custom-colors" aria-label="${t('Eigene Farben')}">${own ? `<strong class="theme-custom-title">${t('Eigene Farben')}</strong>${own}` : ''}${s.customColors.length < maxCustomColors ? `<button type="button" class="theme-add-custom" data-action="custom-color-add"><span aria-hidden="true">+</span> ${t('Farbe hinzufügen')}</button><p class="small-note">${t('Eigene Farben stehen in jedem Farbwähler unter „Deine Farben“ zur Auswahl.')}</p>` : `<p class="small-note">${t('Es sind bereits {count} eigene Farben angelegt.', {count: maxCustomColors})}</p>`}</section></div>`;
}
function lengthField(label, key, s, wizard) {
  const id = `${wizard ? 'wizard' : 'design'}-${key}`,
    [min, max] = lengthBounds(s, key),
    units = lengthUnitsFor(key);
  // A single unit (letter spacing: px) is shown as text, there is nothing to choose.
  const unit =
    units.length === 1
      ? `<span class="type-length-unit">${units[0]}</span>`
      : `<select ${keyAttr(`${key}Unit`, wizard)} aria-label="${t('{label}: Einheit', {label})}">${units
          .map(unit => `<option value="${unit}" ${s[`${key}Unit`] === unit ? 'selected' : ''}>${unit}</option>`)
          .join('')}</select>`;
  // The label sits in a span like every other field label, so all labels look the same.
  return `<div class="field type-length-field"><span><label for="${id}">${label}</label>${typographySizeRoles.some(([name]) => name === key) ? responsiveSizeControls(typographySizeRoles.find(([name]) => name === key)[1]) : ''}</span><div class="type-length-control"><input id="${id}" ${keyAttr(key, wizard)} type="number" value="${s[key]}" min="${min}" max="${max}" step="any" data-type-length="${key}">${unit}</div>${typographySizeRoles.some(([name]) => name === key) ? '<small class="typography-size-hint" data-typography-size-hint hidden></small>' : ''}</div>`;
}
function responsiveSizeControls(label) {
  return `<span class="typography-device-switch" role="group" aria-label="${esc(label)}: ${t('Geräteansicht')}">${[
    ['desktop', t('Desktop')],
    ['tablet', t('Tablet')],
    ['mobile', t('Mobil')]
  ]
    .map(
      ([id, name]) =>
        `<button type="button" data-typography-device="${id}" aria-label="${name}" aria-pressed="${id === 'desktop'}" title="${esc(t('{label} für {device}', {label, device: name}))}">${deviceIcon(id)}</button>`
    )
    .join('')}</span>`;
}
function typographyControls(s, wizard, intro) {
  const ink = (label, key) =>
    colorControl(label, key, s[key], wizard, key === 'linkHover' ? s.link : s[key], {
      automatic: key === 'linkHover',
      idPrefix: wizard ? 'wizard-font' : 'design-font',
      resetValue: colorResetValue(s, key),
      resetTitle: resetTitle(key)
    });
  // Uploading comes first: uploaded fonts then appear directly in the font pickers below.
  const uploads = `<label class="upload-button">${t('↑ Eigene Schrift hochladen')}<input type="file" data-upload="${wizard ? 'wizard-' : ''}font" accept=".woff,.woff2,.ttf,.otf" multiple hidden></label><p class="small-note">${t('WOFF, WOFF2, TTF oder OTF, auch mehrere auf einmal. Die Schrift erscheint mit ihrem Namen in allen Schriftlisten; variable Schriften im TTF- oder OTF-Format bringen alle Stärken mit.')}</p>${
    customFontOptions(s).length
      ? `<ul class="custom-font-list">${customFontOptions(s)
          .map(([key, name]) => `<li>${esc(name)}</li>`)
          .join('')}</ul>`
      : ''
  }${s.fontData ? `<p class="small-note">${t('✓ Dein bisheriger Upload ist weiterhin als „Eigene Schrift“ verfügbar.')}</p>` : ''}`;
  return `${intro}${uploads}<section class="typography-section" aria-label="${t('Fließtext')}">
 <div class="typography-section-title"><strong>${t('Fließtext')}</strong><small>${t('Für alles, was sich gut lesen soll.')}</small></div>
 ${fontPicker(t('Schriftfamilie · Fließtext'), 'font', s.font, wizard, false, s)}${ink(t('Fließtextfarbe'), 'text')}${select(t('Schreibweise'), 'bodyTextCase', s.bodyTextCase, textCaseOptions, wizard)}
 <div class="field-row">${lengthField(t('Schriftgröße'), 'fontSize', s, wizard)}${field(t('Zeilenhöhe'), 'lineHeight', s.lineHeight, wizard, {min: 1.2, max: 2.2, step: 0.05})}</div>
 <div class="field-row">${weightField('bodyWeight', s.font, s, wizard)}${lengthField(t('Zeichenabstand'), 'bodyLetterSpacing', s, wizard)}</div>
 <p class="small-note" data-weight-hint="body">${weightHint(s.font, s)}</p>${typographySamples(s, 'h2', 'body')}</section>
 <section class="typography-section" aria-label="${t('Überschriften')}">
 <div class="typography-section-title"><strong>${t('Überschriften')}</strong><small>${t('Jede Ebene bekommt ihren eigenen Stil.')}</small></div>
 ${fontPicker(t('Gemeinsame Überschriftenschrift'), 'headingFont', s.headingFont, wizard, true, s)}${ink(t('Überschriftenfarbe'), 'headingColor')}
 <p class="small-note">${t('Diese Schrift gilt als Standard. Unten kannst du für jede Ebene eine eigene Schrift wählen.')}</p>
 <div class="heading-shared" data-heading-shared><div class="typography-section-title"><strong>${t('Alle Überschriften')}</strong><small>${t('Gewicht, Zeichenabstand und Zeilenhöhe gelten für H1 bis H6. Was du hier änderst, übernehmen alle Ebenen. Danach kannst du einzelne Ebenen unten noch anpassen.')}</small></div><div class="field-row">${weightField('headingWeight', s.headingFont, s, wizard)}${lengthField(t('Zeichenabstand'), 'headingLetterSpacing', s, wizard)}</div>${field(t('Zeilenhöhe'), 'headingLineHeight', s.headingLineHeight, wizard, {min: 0.5, max: 2.2, step: 0.01})}</div>
 <label class="field heading-level-picker"><span>${t('Überschrift auswählen')}</span><select data-heading-level>${headingLevels.map(level => `<option value="h${level}" ${level === 2 ? 'selected' : ''}>H${level} · ${[t('Hauptüberschrift'), t('Abschnittsüberschrift'), t('Unterüberschrift'), t('Zwischenüberschrift'), t('Kleine Überschrift'), t('Kleinste Überschrift')][level - 1]}</option>`).join('')}</select></label>
 <div data-heading-font-picker>${fontPicker(t('Schriftfamilie · H2'), 'h2Font', s.h2Font, wizard, 'heading', s)}</div>
 ${headingLevels.map(level => `<div data-heading-panel="h${level}" ${level === 2 ? '' : 'hidden'}>${select(t('Schreibweise'), `h${level}TextCase`, s[`h${level}TextCase`], textCaseOptions, wizard)}<div class="field-row">${lengthField(t('Schriftgröße'), sizeKey(level), s, wizard)}${field(t('Zeilenhöhe'), `h${level}LineHeight`, s[`h${level}LineHeight`], wizard, {min: 0.5, max: 2.2, step: 0.01})}</div><div class="field-row">${weightField(`h${level}Weight`, headingFontKey(s, level), s, wizard)}${lengthField(t('Zeichenabstand'), `h${level}LetterSpacing`, s, wizard)}</div><div data-heading-custom="${level}">${headingCustomNote(s, level)}</div></div>`).join('')}
 <p class="small-note" data-weight-hint="heading">${weightHint(headingFontKey(s, 2), s)}</p>${typographySamples(s)}</section><section class="typography-section" aria-label="${t('Links##Verweise')}"><div class="typography-section-title"><strong>${t('Links##Verweise')}</strong><small>${t('Normal und beim Darüberfahren.')}</small></div>${ink(t('Linkfarbe'), 'link')}${ink(t('Linkfarbe bei Hover'), 'linkHover')}</section>
 <p class="small-note">${t('px: fester Wert · rem: Browser-Grundschrift · em: umgebende Schrift. Beim Einheitenwechsel wird der Wert umgerechnet (Basis 16 px). Die Zeilenhöhe bleibt ein Faktor ohne Einheit, der Zeichenabstand ist immer in px.')}</p>
 <p class="small-note">${t('Echte Kapitälchen verwenden die entsprechenden Zeichen deiner Schrift. Die Schrift muss Kapitälchen unterstützen.')}</p>
 <p class="small-note">${t('Individuell angepasste Schriftgrößen deiner Elemente bleiben erhalten.')}</p>`;
}
function headingCustomNote(s, level) {
  const custom = headingSharedProps.filter(([prop]) => s[headingCustomKey(level, prop)]).map(([, , label]) => label);
  return custom.length
    ? `<p class="small-note">${t('H{level} weicht ab bei: {list}.', {level, list: custom.join(', ')})} <button type="button" class="text-button" data-action="heading-reset" data-level="${level}">${t('Werte von „Alle Überschriften“ übernehmen')}</button></p>`
    : `<p class="small-note">${t('Gewicht, Zeichenabstand und Zeilenhöhe folgen „Alle Überschriften“. Änderst du sie hier, gelten sie nur für diese Ebene.')}</p>`;
}
const weightNames = {
  100: t('Sehr dünn'),
  200: t('Extra leicht'),
  300: t('Leicht'),
  400: t('Normal'),
  500: t('Medium'),
  600: t('Halbfett'),
  700: t('Fett'),
  800: t('Extra fett'),
  900: t('Schwarz')
};
const weightOptions = (key, s) =>
  availableFontWeights(key, s).map(weight => [
    String(weight),
    `${weight} · ${weightNames[weight] || t('Schriftgewicht')}`
  ]);
const weightField = (key, font, s, wizard) => select(t('Schriftgewicht'), key, s[key], weightOptions(font, s), wizard);
function weightHint(font, s) {
  const key = font === 'inherit' ? s.font : font;
  if (!String(key).startsWith('custom')) return t('Es werden die verfügbaren Schriftgewichte der gewählten Schrift angeboten.');
  return findCustomFont(key, s)?.variable
    ? t('Variable Schrift: alle Schriftgewichte von 100 bis 900 stehen zur Verfügung.')
    : t('Diese Schriftdatei enthält ein einzelnes Schriftgewicht (400 · Normal). Variable TTF- oder OTF-Dateien bringen alle Gewichte mit.');
}
export function typographySamples(s, level = 'h2', kind = 'heading', previewDevice = 'desktop') {
  s = typographyForDevice(normalizeSettings(s), previewDevice);
  const body = kind === 'body',
    key = body ? 'fontSize' : sizeKey(Number(level.slice(1))),
    size = lengthCSS(s, key),
    weight = body ? s.bodyWeight : s[`${level}Weight`],
    spacing = lengthCSS(s, body ? 'bodyLetterSpacing' : `${level}LetterSpacing`),
    leading = body ? s.lineHeight : s[`${level}LineHeight`];
  return `<div class="type-size-samples" data-type-samples="${kind}" data-sample-level="${level}"><div style="font-size:${previewParentCSS(s, key)}"><p style="font-family:${esc(fontStack(body ? s.font : headingFontKey(s, Number(level.slice(1))), s))};color:${body ? s.text : s.headingColor};font-size:${size};font-weight:${weight};letter-spacing:${spacing};line-height:${leading};text-transform:${textCaseValues(s[body ? 'bodyTextCase' : `${level}TextCase`]).transform};font-variant-caps:${textCaseValues(s[body ? 'bodyTextCase' : `${level}TextCase`]).caps};font-synthesis:weight style">${body ? t('Gute Gestaltung beginnt mit Worten. So liest sich dein Text – klar, lebendig und ganz in deinem Stil.') : level === 'h1' ? t('Dein Auftritt.') : t('Deine Überschrift.')}</p></div></div>`;
}
export function syncTypographyControls(root, s, previewDevice = 'desktop') {
  const normalized = normalizeSettings(s);
  const level = root.querySelector('[data-heading-level]')?.value || 'h2',
    wizard = Boolean(root.closest('#wizard-form')),
    fontPickerRoot = root.querySelector('[data-heading-font-picker]');
  if (fontPickerRoot && !fontPickerRoot.querySelector(`[name="${level}Font"], [data-field="settings.${level}Font"]`))
    fontPickerRoot.innerHTML = fontPicker(
      `Schriftfamilie · ${level.toUpperCase()}`,
      `${level}Font`,
      s[`${level}Font`],
      wizard,
      'heading',
      s
    );
  const controls = new Map(
    [...root.querySelectorAll('input[data-field],select[data-field],input[name],select[name]')].map(control => [
      control.name || control.dataset.field.replace('settings.', ''),
      control
    ])
  );
  for (const [key, font] of [
    ['bodyWeight', s.font],
    ['headingWeight', s.headingFont],
    ...headingLevels.map(level => [`h${level}Weight`, headingFontKey(s, level)])
  ]) {
    s[key] = normalized[key];
    const control = controls.get(key);
    if (control) {
      const options = weightOptions(font, s);
      if ([...control.options].map(option => option.value).join() !== options.map(([value]) => value).join())
        control.innerHTML = options.map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
      control.value = s[key];
    }
  }
  const suffix = previewDevice === 'tablet' ? 'Tablet' : previewDevice === 'mobile' ? 'Mobile' : '';
  for (const button of root.querySelectorAll('[data-typography-device]'))
    button.setAttribute('aria-pressed', String(button.dataset.typographyDevice === previewDevice));
  for (const input of root.querySelectorAll('[data-type-length]')) {
    const key = input.dataset.typeLength,
      isSize = typographySizeRoles.some(([name]) => name === key),
      binding = isSize && suffix ? key + suffix : key;
    if (isSize) {
      const previous = input.name || input.dataset.field?.replace('settings.', ''),
        unit = input.closest('.type-length-control').querySelector('select');
      if (wizard) input.name = binding;
      else input.dataset.field = 'settings.' + binding;
      if (previous !== binding || input.ownerDocument.activeElement !== input) input.value = normalized[binding];
      const hint = input.closest('.type-length-field').querySelector('[data-typography-size-hint]');
      if (hint) {
        hint.hidden = !suffix;
        hint.textContent = t('0 übernimmt Desktop ({value}).', {value: lengthCSS(normalized, key)});
      }
      // Tablet and mobile sizes have their own unit (px, rem, em …), stored as e.g. fontSizeTabletUnit.
      if (wizard) unit.name = binding + 'Unit';
      else unit.dataset.field = 'settings.' + binding + 'Unit';
      const options = lengthUnitsFor(key);
      if ([...unit.options].map(option => option.value).join() !== options.join())
        unit.innerHTML = options.map(value => `<option value="${value}">${value}</option>`).join('');
      unit.value = normalized[binding + 'Unit'];
    }
    const [min, max] = isSize && suffix ? [0, 300] : lengthBounds(normalized, key);
    input.min = min;
    input.max = max;
  }
  // Shared heading values change the levels that follow them: show the current values.
  for (const key of ['headingLetterSpacing', 'headingLineHeight', ...headingLevels.flatMap(level => [`h${level}LetterSpacing`, `h${level}LineHeight`])]) {
    const input = controls.get(key);
    if (input && input.ownerDocument.activeElement !== input) input.value = normalized[key];
    const unit = controls.get(key + 'Unit');
    if (unit && unit.ownerDocument.activeElement !== unit) unit.value = normalized[key + 'Unit'];
  }
  for (const note of root.querySelectorAll('[data-heading-custom]')) {
    const html = headingCustomNote(normalized, Number(note.dataset.headingCustom));
    if (note.innerHTML !== html) note.innerHTML = html;
  }  for (const hint of root.querySelectorAll('[data-weight-hint]'))
    hint.textContent = weightHint(
      hint.dataset.weightHint === 'body' ? s.font : headingFontKey(s, Number(level.slice(1))),
      s
    );
  for (const panel of root.querySelectorAll('[data-heading-panel]'))
    panel.hidden = panel.dataset.headingPanel !== level;
}
export function themeControls(s, wizard = false, {openGroups = [], section = ''} = {}) {
  s = normalizeSettings(s);
  const button = buttonTheme(s);
  const colors = themePalette(s, wizard);
  const googleFonts = `<div class="font-intro"><strong>${t('Schriften mit Charakter.')}</strong><p>${t('Such dir deine Lieblingsschriften aus. Beim Export packen wir die verwendeten Schriftdateien samt Lizenz direkt in deine Website. Saubere Sache!')}</p><small>${fontCatalogBlurb}</small></div>`;
  const typography = !section || section === 'fonts' ? typographyControls(s, wizard, googleFonts) : '';
  const buttons = `${frameControls(s, {scope: 'settings', prefix: 'buttonFrame', wizard, title: t('Button-Rahmen')})}${select(
    t('Button-Design'),
    'buttonStyle',
    s.buttonStyle,
    [
      ['solid', t('Vollflächig')],
      ['outline', t('Nur Rahmen')],
      ['soft', t('Sanft getönt')],
      ['text', t('Nur Text')]
    ],
    wizard
  )}
  ${select(
    t('Button-Form'),
    'buttonShape',
    s.buttonShape,
    [
      ['square', t('Eckig')],
      ['soft', t('Leicht gerundet')],
      ['pill', t('Pillenform')],
      ['custom', t('Eigene Rundung')],
      ['individual', t('Ecken einzeln einstellen')]
    ],
    wizard
  )}<div data-button-radius ${s.buttonShape === 'individual' ? 'hidden' : ''}>${lengthField(t('Eigene Rundung'), 'buttonRadius', s, wizard)}</div><div class="corner-fields" data-button-corners ${s.buttonShape === 'individual' ? '' : 'hidden'}>${cornerGrid.map(([corner, label]) => lengthField(label, `buttonRadius${corner}`, s, wizard)).join('')}</div>
  <div class="theme-color-grid">${themeColor(t('Button-Farbe'), 'buttonColor', s.buttonColor, wizard, s.primary)}${themeColor(t('Button-Hintergrund'), 'buttonBackground', s.buttonBackground, wizard, button.paint)}${themeColor(t('Button-Text'), 'buttonText', s.buttonText, wizard, button.normalText)}</div>
  ${gradientControls('button', t('Button-Farbverlauf'), s, wizard)}
  <p class="small-note">${t('Leere Farbfelder verwenden das automatische Design. Für einen transparenten Hintergrund die Deckkraft auf 0 % stellen.')}</p>
  ${fontPicker(t('Button-Schrift'), 'buttonFont', s.buttonFont, wizard, true, s)}${select(t('Schreibweise der Button-Texte'), 'buttonTextCase', s.buttonTextCase, textCaseOptions, wizard)}<div class="field-row">${lengthField(t('Schriftgröße'), 'buttonSize', s, wizard)}${select(
    t('Schriftstärke'),
    'buttonWeight',
    s.buttonWeight,
    [
      ['400', t('Normal')],
      ['500', t('Medium')],
      ['600', t('Halbfett')],
      ['700', t('Fett')]
    ],
    wizard
  )}</div>
  <div class="field-row">${lengthField(t('Abstand seitlich'), 'buttonPaddingX', s, wizard)}${lengthField(t('Abstand oben/unten'), 'buttonPaddingY', s, wizard)}</div>${lengthField(t('Rahmenstärke'), 'buttonBorderWidth', s, wizard)}
  ${select(
    t('Beim Darüberfahren'),
    'buttonHover',
    s.buttonHover,
    [
      ['lift', t('Leicht anheben')],
      ['darken', t('Leicht abdunkeln')],
      ['none', t('Keine Bewegung')]
    ],
    wizard
  )}`;
  const background = `<div class="panel-section-label">${t('INHALTSBEREICH')}</div><div class="field-row">${field(t('Maximale Inhaltsbreite'), 'contentWidth', s.contentWidth, wizard, {min: 0.001, max: 100000, step: 'any'})}${select(
    t('Einheit'),
    'contentWidthUnit',
    s.contentWidthUnit,
    contentWidthUnits.map(unit => [unit, unit]),
    wizard
  )}</div><p class="small-note">${t('Gilt für Abschnitte vom Typ Inhaltsbereich und Formularbereich. Inhalte bleiben zentriert und passen sich kleineren Ansichten an. % bezieht sich auf die verfügbare Breite, vw auf die Fensterbreite; rem/em auf die Schriftgröße.')}</p><div class="panel-section-label">${t('SEITENBREITE')}</div>${select(
    t('Seitenbreite'),
    'pageLayout',
    s.pageLayout,
    [
      ['fluid', t('Volle Seitenbreite')],
      ['boxed', t('Zentriert mit maximaler Breite')]
    ],
    wizard
  )}<div data-page-width ${s.pageLayout === 'boxed' ? '' : 'hidden'}>${field(t('Maximale Seitenbreite (px)'), 'pageWidth', s.pageWidth, wizard, {min: 320, max: 3840})}</div><p class="small-note">${t('Volle Seitenbreite nutzt die gesamte verfügbare Browserbreite. Zentrierte Seiten wachsen bis zur maximalen Seitenbreite und passen sich kleineren Fenstern an. Die Vorschau wird automatisch an den verfügbaren Platz angepasst.')}</p><div class="panel-section-label">${t('AUSSERHALB DER SEITE')}</div>${themeColor(t('Hintergrund außerhalb der Seite'), 'surroundColor', s.surroundColor, wizard, '#ffffff', s)}${gradientControls('surround', t('Farbverlauf außerhalb der Seite'), s, wizard)}${assetUpload(s, 'surroundImage', t('Bild außerhalb der Seite'), wizard, {hint: t('Fotos bis 25 MB · werden automatisch optimiert'), accept: 'image/png,image/jpeg,image/webp,image/avif,image/gif'})}${select(
    t('Außenbild: Darstellung'),
    'surroundMode',
    s.surroundMode,
    [
      ['cover', t('Fläche ausfüllen')],
      ['contain', t('Ganzes Bild zeigen')],
      ['tile', t('Muster wiederholen')]
    ],
    wizard
  )}<p class="small-note">${t('Der äußere Hintergrund wird sichtbar, wenn das Browserfenster breiter als die zentrierte Seite ist.')}</p>${frameControls(s, {scope: 'settings', wizard, title: t('Seitenrahmen')})}<div class="panel-section-label">${t('HINTERGRUND DES SEITENINHALTS')}</div><p class="small-note">${t('Die Fläche direkt hinter deinen Inhalten: hinter Texten, Bildern und Abschnitten. Abschnitte mit eigener Hintergrundfarbe liegen darüber.')}</p>${themeColor(t('Hintergrundfarbe des Seiteninhalts'), 'background', s.background, wizard, '#ffffff', s)}${gradientControls('background', t('Farbverlauf des Seiteninhalts'), s, wizard)}<p class="small-note">${t('Der Verlauf liegt über der Hintergrundfarbe und einem optionalen Bild. Mit transparenten Verlaufsfarben scheint das Bild durch.')}</p>${assetUpload(s, 'backgroundImage', t('Hintergrundbild'), wizard, {hint: t('Fotos bis 25 MB · werden automatisch optimiert'), accept: 'image/png,image/jpeg,image/webp,image/avif,image/gif', symbol: '▧'})}${select(
    t('Darstellung'),
    'backgroundMode',
    s.backgroundMode,
    [
      ['cover', t('Fläche ausfüllen')],
      ['contain', t('Ganzes Bild zeigen')],
      ['tile', t('Als Muster wiederholen')]
    ],
    wizard
  )}${select(
    t('Bildposition'),
    'backgroundPosition',
    s.backgroundPosition,
    [
      ['center', t('Mitte')],
      ['top', t('Oben')],
      ['bottom', t('Unten')]
    ],
    wizard
  )}${pageBackgroundDeviceControls(s, wizard)}${themeColor(t('Überlagerungsfarbe'), 'backgroundOverlay', backgroundOverlayColor(s), wizard)}<p class="small-note">${t('Bild, Verlauf und Überlagerung liegen hinter der gesamten Website. Abschnitte mit eigener Hintergrundfarbe liegen darüber.')}</p>`;
  const images = `${select(
    t('Längste Fotokante'),
    'imageMaxWidth',
    s.imageMaxWidth,
    [
      [1280, t('1280 px · besonders klein')],
      [1920, t('1920 px · empfohlen')],
      [2560, t('2560 px · mehr Details')]
    ],
    wizard
  )}${field(t('Fotoqualität (%)'), 'imageQuality', s.imageQuality, wizard, {min: 50, max: 95})}<p class="small-note">${t('Fotos und Hintergrundbilder werden beim Upload und beim Website-Export verkleinert und als WebP komprimiert. Kleinere Bilder werden nicht hochskaliert. PNG-Logos bleiben transparent, SVG bleibt Vektor. Animierte GIFs bleiben unverändert. Deine Originaldateien bleiben auf deinem Rechner erhalten. Externe Bilder können nur bei erlaubtem Zugriff verarbeitet werden.')}</p>${wizard ? '' : `<button type="button" class="btn btn-wide btn-outline" data-action="optimize-images">${t('Alle Projektbilder jetzt optimieren')}</button>`}`;
  const hoverColors = `${frameControls(s, {scope: 'settings', prefix: 'buttonHoverFrame', wizard, title: t('Hover-Rahmen')})}<div class="panel-section-label">${t('HOVERFARBEN')}</div><div class="theme-color-grid">${themeColor(t('Hover-Hintergrund'), 'buttonHoverColor', s.buttonHoverColor, wizard, button.hoverPaint)}${themeColor(t('Hover-Schrift'), 'buttonHoverText', s.buttonHoverText, wizard, button.hoverText)}${s.buttonHoverFrameEnabled ? '' : themeColor(t('Hover-Rahmen'), 'buttonHoverBorder', s.buttonHoverBorder, wizard, button.hoverBorder)}</div>${s.buttonHoverFrameEnabled ? `<p class="small-note">${t('Die Rahmenfarbe beim Darüberfahren stellst du oben unter „Hover-Rahmen“ ein.')}</p>` : ''}${gradientControls('buttonHover', t('Hover-Farbverlauf'), s, wizard)}<p class="small-note">${t('Ein gewählter Verlauf ersetzt die Hintergrundfarbe. Ohne eigenen Hover-Verlauf oder eigene Hover-Farbe bleibt der normale Verlauf erhalten. ↺ setzt eine Farbe zurück.')}</p><p class="small-note">${t('Optionale Button-Icons wählst du später direkt beim jeweiligen Element im Editor.')}</p>`;
  if (section)
    return `<div class="theme-controls wizard-theme-step" data-theme-step="${section}" ${section === 'fonts' ? 'data-font-settings' : ''}>${{colors, fonts: typography, buttons: buttons + hoverColors, background, images}[section] || ''}</div>`;
  return `<div class="theme-controls">${group('colors', t('Farbpalette'), t('{count} Farben für deinen Look', {count: palette.length}), colors, openGroups)}${group('fonts', t('Schriften'), t('Für Lesbarkeit mit Stil'), typography, openGroups).replace('<details', '<details data-font-settings')}${group('buttons', 'Buttons', t('Klickbar und nicht langweilig'), buttons + hoverColors, openGroups)}${group('background', t('Seite & Hintergrund'), t('Inhaltsbreite, Seitenbreite und Hintergrund'), background, openGroups)}${group('images', t('Bilder'), t('Große Bilder automatisch kleiner machen'), images, openGroups)}</div>`;
}
function typographyOverview(s, level) {
  const family = key =>
    customFontOptions(s).find(([value]) => value === (key === 'inherit' ? s.font : key))?.[1] ||
    ((key === 'inherit' ? s.font : key) === 'custom'
      ? t('Eigene Schrift')
      : fontStack(key, s).split(',')[0].replaceAll('"', ''));
  const sample = (key, sizeKey, spacingKey, weight, leading, font, text, ink) =>
    `<div class="preview-type-row" data-preview-type="${key}" style="font-size:${previewParentCSS(s, sizeKey)}" ${key === level ? 'aria-current="true"' : ''}><span class="preview-type-label">${key === 'body' ? t('Fließtext') : key.toUpperCase()} · ${esc(family(font))} · ${lengthCSS(s, sizeKey)} · ${weight} · ${lengthCSS(s, spacingKey)}</span><p style="font-family:${esc(fontStack(font, s))};font-size:${lengthCSS(s, sizeKey)};font-weight:${weight};letter-spacing:${lengthCSS(s, spacingKey)};line-height:${leading};color:${ink};text-transform:${textCaseValues(s[`${key}TextCase`]).transform};font-variant-caps:${textCaseValues(s[`${key}TextCase`]).caps};font-synthesis:weight style;margin:0">${text}</p></div>`;
  return `<section class="preview-typography" aria-label="${t('Typografie-Vorschau')}"><span class="theme-preview-kicker">${t('DEINE SCHRIFTEN IM ZUSAMMENSPIEL')}</span><span class="preview-type-family">${t('Fließtext')}</span>${sample('body', 'fontSize', 'bodyLetterSpacing', s.bodyWeight, s.lineHeight, s.font, t('Gute Ideen verdienen klare Worte. So liest sich dein Text mit deiner gewählten Schrift.'), s.text)}<span class="preview-type-family">${t('Überschriften')}</span>${headingLevels
    .map(number => {
      const key = `h${number}`;
      return sample(
        key,
        sizeKey(number),
        `${key}LetterSpacing`,
        s[`${key}Weight`],
        s[`${key}LineHeight`],
        headingFontKey(s, number),
        // Two lines, so a change of the line height is visible.
        t('Deine Idee.<br>Deine Website.'),
        s.headingColor
      );
    })
    .join(
      ''
    )}<span class="preview-type-family">${t('Links##Verweise')}</span><a href="#" class="theme-preview-link" data-preview-link>${t('Ein Link zum Ausprobieren →')}</a><span class="preview-type-label">${t('Fahre mit der Maus darüber, um die Hoverfarbe zu sehen.')}</span></section>`;
}
function websiteExample(s, statusOpen) {
  return `<span class="theme-preview-kicker">${t('GUCK MAL, DEINE WEBSITE!')}</span><div class="theme-preview-surface"><span class="theme-preview-eyebrow">${esc(s.brand || t('Dein Firmenname'))}</span><h4>${t('Nicht von der Stange.')}<br>${t('Sondern von dir.')}</h4><p>${t('So wirken deine Farben, Schriften und Buttons zusammen.')}</p><button type="button" class="theme-preview-button" aria-label="${t('Button-Design testen')}">${t('Lass uns starten')}</button><a href="#" class="theme-preview-link" data-preview-link>${t('Ein Link zum Ausprobieren →')}</a><details class="theme-preview-status" ${statusOpen ? 'open' : ''}><summary>${t('Beispiele für Statusfarben')}</summary><div class="theme-preview-messages"><span><b>${t('Erfolg')}</b> ${t('Läuft bei dir! ✓')}</span><span><b>${t('Fehler')}</b> ${t('Ups, da klemmt was.')}</span></div><p class="theme-preview-status-note">${t('Nur Farbbeispiele – keine aktuellen Meldungen.')}</p></details></div>`;
}
function stageExamples(s, mode, statusOpen) {
  if (mode === 'colors')
    return `<span class="theme-preview-kicker">${t('DEINE FARBEN IN AKTION')}</span><div class="preview-color-swatches">${[...basePaletteColors.map(key => [palette.find(([id]) => id === key)[1], paletteValue(s, key)]), ...s.customColors.map(entry => [esc(entry.name), entry.color])].map(([label, value]) => `<div><i style="background:${value}"></i><span>${label}<small>${value}</small></span></div>`).join('')}</div><p class="preview-selection-example">${t('Markiere diesen Text, um deine Textauswahl-Farbe auszuprobieren.')}</p>${websiteExample(s, statusOpen)}`;
  if (mode === 'buttons')
    return `<span class="theme-preview-kicker">${t('DEINE BUTTONS IN AKTION')}</span><div class="theme-preview-surface preview-button-examples"><span class="preview-type-label">${t('Normal · zum Ausprobieren')}</span><button type="button" class="theme-preview-button">${t('Lass uns starten')}</button><span class="preview-type-label">${t('Beim Darüberfahren')}</span><button type="button" class="theme-preview-button is-hover is-hover-preview">${t('Lass uns starten')}</button><p>${t('Fahre mit der Maus über den ersten Button oder wähle ihn mit der Tab-Taste aus.')}</p></div>`;
  if (mode === 'background')
    return `<span class="theme-preview-kicker">${t('DEIN HINTERGRUND IN AKTION')}</span><div class="preview-background-scene"><div class="theme-preview-surface"><h4>${t('Raum für deine Ideen.')}</h4><p>${t('So wirken Text und Flächen vor deinem Hintergrund.')}</p><button type="button" class="theme-preview-button">${t('Mehr entdecken')}</button></div></div><p class="preview-example-note">${[s.backgroundImage ? t('Dein Hintergrundbild') : t('Deine Hintergrundfarbe'), s.backgroundGradientMode !== 'none' ? (s.backgroundGradientMode === 'radial' ? t('Radialer Farbverlauf') : t('Linearer Farbverlauf')) : '', t('{value} % Überlagerung', {value: Math.round(parseColor(backgroundOverlayColor(s)).a * 100)})].filter(Boolean).join(' · ')}</p>`;
  if (mode === 'images')
    return `<span class="theme-preview-kicker">${t('DEINE BILDEINSTELLUNGEN')}</span><figure class="preview-image-example"><img src="${esc(s.backgroundImage || 'img/eule.webp')}" ${s.backgroundImage ? '' : 'class="is-example"'} alt="${t('Beispielmotiv für deine Bild-Uploads')}"><figcaption><strong>${s.imageMaxWidth} px</strong> ${t('längste Kante')}<br><strong>${s.imageQuality} %</strong> ${t('Fotoqualität')}</figcaption></figure><p class="preview-example-note">${t('Beispielmotiv zur Orientierung. Die gewählte Verkleinerung und Komprimierung wird bei deinen nächsten Uploads angewendet.')}</p>`;
  if (mode === 'identity')
    return `<span class="theme-preview-kicker">${t('DEINE WEBSITE')}</span><div class="preview-brand-example">${s.logo ? `<img src="${esc(s.logo)}" alt="${t('Dein Logo')}">` : '<span class="preview-brand-symbol" aria-hidden="true">✳</span>'}<strong>${esc(s.brand || t('Deine Website'))}</strong></div><div class="preview-browser-example">${s.favicon ? `<img src="${esc(s.favicon)}" alt="${t('Browser-Symbol (Favicon)')}">` : '<span aria-hidden="true">◈</span>'}${esc(s.brand || t('Deine Website'))} · ${t('Browser-Tab')}</div>`;
  return websiteExample(s, statusOpen);
}
export function themePreview(
  s,
  {statusOpen = false, typography = false, headingLevel = 'h2', mode = 'website', previewDevice = 'desktop'} = {}
) {
  s = normalizeSettings(s);
  const view = typographyForDevice(s, previewDevice),
    examples =
      mode === 'fonts'
        ? typographyOverview(view, headingLevel)
        : `${typography ? typographyOverview(view, headingLevel) : ''}${stageExamples(view, mode, statusOpen)}`;
  return `<div class="theme-preview" id="theme-preview" data-preview-mode="${esc(mode)}" ${typography ? 'data-typography-preview' : ''} style="${esc(rootStyle(s) + ';' + responsiveTypographyStyle(s, previewDevice))}">${googleFontLink(s)}<style>${fontCSS(s)}</style>${examples}</div>`;
}
export function searchPreview(s, home) {
  const values = home ? pageMetadata(s, home) : s;
  const source = home ? `<p class="seo-sources">${t('Titel')} · ${seoOrigin(s, home, 'title')}<br>${t('Beschreibung')} · ${seoOrigin(s, home, 'description')}</p>` : '';
  let host = t('deine-website.de');
  try {
    host = new URL(s.siteUrl).hostname;
  } catch {}
  return `<div class="search-preview" id="search-preview"><span>${t('VORSCHAU DER STARTSEITE')}</span><div class="search-identity">${s.favicon || s.logo ? `<img src="${esc(s.favicon || s.logo)}" alt="${t('Website-Icon')}">` : '<i>◈</i>'}<div><b>${esc(s.brand)}</b><small>${esc(values.canonical || host)}</small></div></div><strong>${esc(values.title)}</strong><p>${esc(values.description)}</p>${source}${values.noIndex ? `<p>${t('Für Suchmaschinen ausgeblendet · über die Adresse erreichbar')}</p>` : ''}<small class="search-note">${t('Die tatsächliche Darstellung legt die Suchmaschine fest.')}</small></div>`;
}
// The public address matters most: it gives every page a fixed URL and enables sitemap and robots.txt.
export function siteAddressControl(s, wizard = false) {
  return `${field(t('Adresse deiner Website'), 'siteUrl', s.siteUrl, wizard, {type: 'url', placeholder: t('https://www.deine-website.de/')})}<p class="small-note">${t('Wichtig für Google: Mit der Adresse entstehen beim Export eine Sitemap und feste Adressen für jede Seite. Leer lassen, solange die Adresse noch nicht feststeht.')}</p>`;
}
export function publicAssetControls(s, wizard = false) {
  const urls = publicAssetURLs(s);
  return `${field(t('Öffentliche Logo-URL (optional)'), 'logoUrl', s.logoUrl || urls.logoUrl, wizard, {type: 'url', placeholder: t('https://www.deine-website.de/') + 'assets/logo.svg', extra: `data-public-asset-url data-auto-public-url="${esc(urls.logoUrl)}"`})}${field(t('Öffentliche Icon-URL (optional)'), 'faviconUrl', s.faviconUrl || urls.faviconUrl, wizard, {type: 'url', placeholder: t('https://www.deine-website.de/') + 'assets/site-icon.png', extra: `data-public-asset-url data-auto-public-url="${esc(urls.faviconUrl)}"`})}<p class="small-note">${t('Bei hochgeladenem Logo oder Icon werden die URLs aus deiner Website-Adresse automatisch vorbelegt. Du kannst eigene URLs eintragen. Die vorgeschlagenen Adressen passen zu den Dateien im ZIP-Export und sind nach dessen Veröffentlichung erreichbar.')}</p>`;
}
export const seoControls = (s, wizard = false) => siteAddressControl(s, wizard) + publicAssetControls(s, wizard);

function publicAssetURLs(settings) {
  const s = normalizeSettings(settings);
  return {
    logoUrl: s.siteUrl && s.logo ? new URL(logoFilename(s.logo), s.siteUrl).href : '',
    faviconUrl: s.siteUrl && s.favicon ? new URL('assets/site-icon.png', s.siteUrl).href : ''
  };
}

export function syncPublicAssetURLFields(root, settings) {
  const urls = publicAssetURLs(settings);
  for (const key of ['logoUrl', 'faviconUrl']) {
    const input = root.querySelector(
      `[data-public-asset-url][name="${key}"],[data-public-asset-url][data-field="settings.${key}"]`
    );
    if (!input) continue;
    input.value = settings[key] || urls[key];
    input.dataset.autoPublicUrl = urls[key];
  }
}
