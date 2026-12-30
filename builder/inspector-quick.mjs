import {t} from './i18n.mjs';
import {palette, basePaletteColors, esc} from './core.mjs';
import {paletteValue} from './palette-swatches.mjs';
import {normalizeCustomColors} from './custom-colors.mjs';
import {elementStyleCapabilities} from './element-style.mjs';
import {supportsMediaFit} from './visual-effects.mjs';
import {supportsImageFilters} from './image-filters.mjs';
import {sameColor} from './palette-swatches.mjs';
import {galleryColumnKeys, galleryFields, galleryHasColumns} from './gallery.mjs';
import {hoursColorKeys} from './opening-hours.mjs';
import {stackAnchorGrid} from './stack-ui.mjs';
import {normalizeStack} from './stack-layout.mjs';

// "Schnell" bar at the top of the style tab: the few settings a designer changes all the time, as
// one-click chips. Each chip sets one or more values (data-quick, JSON) for the current device; the
// detailed controls below stay available for everything else.
const chip = (label, values, active, title = '') =>
  `<button type="button" class="quick-chip" data-action="quick-set" data-quick='${esc(JSON.stringify(values))}' aria-pressed="${active}"${title ? ` title="${esc(title)}"` : ''}>${label}</button>`;
// A row may adopt the detailed control for exact values (`custom`: data-field of that control). It
// is moved here from the groups below, behind "…", so nothing is shown twice.
const row = (label, chips, custom = '') =>
  `<div class="quick-row"><span class="quick-label">${label}</span><div class="quick-chips" role="group" aria-label="${esc(label)}">${chips}${custom ? `<button type="button" class="quick-chip quick-more" data-quick-more aria-expanded="false" title="${t('Eigener Wert')}" aria-label="${esc(label)} · ${t('Eigener Wert')}">…</button>` : ''}</div>${custom ? `<div class="quick-custom" data-quick-custom="${esc(custom)}" hidden></div>` : ''}</div>`;
const swatch = (key, value, current, name) =>
  `<button type="button" class="quick-swatch" data-action="quick-set" data-quick='${esc(JSON.stringify({[key]: value}))}' aria-pressed="${value ? sameColor(current, value) : !current}" title="${esc(name)}${value ? ' · ' + t('Übernimmt den aktuellen Farbwert') : ''}" aria-label="${esc(name)}"><i style="${value ? `background:${esc(value)}` : ''}" class="${value ? '' : 'is-auto'}"></i></button>`;

export function paletteSwatches(settings = {}) {
  const labels = Object.fromEntries(palette);
  return [
    ...basePaletteColors.map(key => ({name: labels[key] || key, color: paletteValue(settings, key)})),
    ...normalizeCustomColors(settings.customColors).map(entry => ({name: entry.name, color: entry.color}))
  ].filter((entry, index, list) => entry.color && list.findIndex(other => sameColor(other.color, entry.color)) === index);
}

const px = (value, unit) => (unit || 'px') === 'px' ? Number(value) || 0 : null;

export function quickControls(e, {settings = {}, layer = false, device = 'desktop'} = {}) {
  // A spacer only has a height (grip or content tab); quick styling has nothing to offer.
  if (!e || e.type === 'spacer') return '';
  const flags = elementStyleCapabilities(e),
    colors = paletteSwatches(settings),
    rows = [];
  // A layer in an Ebenen container: where it sits comes first (nine places or free).
  if (layer) {
    const free = normalizeStack(e).stackAnchor === 'free',
      {rank = 1, count = 1} = typeof layer === 'object' ? layer : {};
    rows.push(
      `<div class="quick-row quick-row-position"><span class="quick-label">${t('Position')}</span><div class="quick-chips">${stackAnchorGrid(e)}<button type="button" class="quick-chip" data-action="stack-anchor" data-anchor="free" aria-pressed="${free}" title="${t('Über „Von links“ und „Von oben“ unter Position')}">${t('Frei')}</button></div></div>`
    );
    // Stacking order among the layers of the same Ebenen container (1 = frontmost).
    const order = (key, symbol, title, disabled) =>
      `<button type="button" class="quick-chip" data-action="stack-order" data-order="${key}" title="${title}" aria-label="${title}"${disabled ? ' disabled' : ''}>${symbol}</button>`;
    rows.push(
      `<div class="quick-row quick-row-order"><span class="quick-label">${t('Ebene')} <small>${count > 1 ? t('{rank} von {count}, von vorne gezählt', {rank, count}) : t('einzige Ebene')}</small></span><div class="quick-chips" role="group" aria-label="${t('Stapelreihenfolge')}">${order('front', t('⤒ Ganz vorne'), t('Ganz nach vorne'), rank <= 1)}${order('forward', t('↑ Vor'), t('Eine Ebene nach vorne'), rank <= 1)}${order('backward', t('↓ Zurück'), t('Eine Ebene nach hinten'), rank >= count)}${order('back', t('⤓ Ganz hinten'), t('Ganz nach hinten'), rank >= count)}</div></div>`
    );
  }
  // Galleries in columns: the number for the device being edited.
  if (e.type === 'slider' && galleryHasColumns(e)) {
    const key = galleryColumnKeys[device],
      count = galleryFields[key][1],
      name = {tablet: t('Tablet'), mobile: t('Mobil')}[device];
    rows.push(
      row(
        t('Spalten') + (name ? ` · ${name}` : ''),
        Array.from({length: count}, (_, index) => chip(String(index + 1), {[key]: index + 1}, Number(e[key]) === index + 1)).join('')
      )
    );
  }
  // Text size: the global size or a few clear steps.
  if (flags.fontSize && !flags.button) {
    const size = px(e.fontSize, e.fontSizeUnit);
    rows.push(
      row(
        t('Größe'),
        chip(t('Design'), {fontSize: 0, fontSizeUnit: 'px'}, !e.fontSize, t('Größe aus dem Design')) +
          [
            ['S', 14],
            ['M', 18],
            ['L', 28],
            ['XL', 44],
            ['XXL', 64]
          ]
            .map(([label, value]) => chip(label, {fontSize: value, fontSizeUnit: 'px'}, size === value, `${value} px`))
            .join(''),
        'element.fontSize'
      )
    );
  }
  if (flags.button) {
    const size = px(e.fontSize, e.fontSizeUnit);
    rows.push(
      row(
        t('Größe'),
        [
          [t('Design'), 0],
          ['S', 13],
          ['M', 16],
          ['L', 20]
        ]
          .map(([label, value]) => chip(label, {fontSize: value, fontSizeUnit: 'px'}, value ? size === value : !e.fontSize))
          .join(''),
        'element.fontSize'
      ) +
        row(
          t('Breite'),
          chip(t('Passend'), {buttonFullWidth: false}, !e.buttonFullWidth) + chip(t('Volle Breite'), {buttonFullWidth: true}, e.buttonFullWidth === true)
        )
    );
  }
  if (flags.align)
    rows.push(
      row(
        t('Ausrichtung'),
        [
          ['left', '⇤', t('Links')],
          ['center', '↔', t('Mitte')],
          ['right', '⇥', t('Rechts')]
        ]
          .map(([value, icon, title]) => chip(`<span aria-hidden="true">${icon}</span><span class="quick-sr">${title}</span>`, {align: value}, (e.align || 'left') === value, title))
          .join('')
      )
    );
  if (flags.color && colors.length)
    rows.push(
      row(
        flags.button ? t('Textfarbe') : e.type === 'icon' ? t('Farbe') : flags.container ? t('Textfarbe') : t('Farbe'),
        swatch('color', '', e.color, t('Automatisch')) + colors.map(entry => swatch('color', entry.color, e.color, entry.name)).join(''),
        'element.color'
      )
    );
  if (flags.background && colors.length) {
    const key = 'background',
      extra = flags.container ? {backgroundType: 'color'} : {};
    rows.push(
      row(
        flags.button ? t('Buttonfarbe') : t('Hintergrund'),
        swatch(key, '', e.background, t('Kein Hintergrund')) +
          colors
            .map(entry =>
              swatch(key, entry.color, e.background, entry.name).replace(
                /data-quick='[^']*'/,
                `data-quick='${esc(JSON.stringify({background: entry.color, ...extra}))}'`
              )
            )
            .join(''),
        // Containers keep their color inside the background group (color, gradient, image, video).
        flags.container ? '' : 'element.background'
      )
    );
  }
  // Accordion and tabs: headers/tabs and content in their own colors.
  if (e.type === 'content-slider' && ['accordion', 'tabs'].includes(e.panelMode) && colors.length) {
    const tabs = e.panelMode === 'tabs',
      colorRow = (label, key) =>
        row(label, swatch(key, '', e[key], t('Automatisch')) + colors.map(entry => swatch(key, entry.color, e[key], entry.name)).join(''), `element.${key}`);
    rows.push(
      colorRow(tabs ? t('Reiter') : t('Kopfzeile'), 'panelHeaderBackground'),
      colorRow(tabs ? t('Reiter · Text') : t('Kopfzeile · Text'), 'panelHeaderColor'),
      colorRow(tabs ? t('Aktiver Reiter') : t('Geöffnet'), 'panelActiveBackground'),
      colorRow(tabs ? t('Aktiver Reiter · Text') : t('Geöffnet · Text'), 'panelActiveColor'),
      colorRow(t('Inhalt'), 'panelContentBackground'),
      colorRow(t('Inhalt · Text'), 'panelContentColor'),
      row(
        tabs ? t('Abstand der Reiter') : t('Abstand der Einträge'),
        [
          ['0', 0],
          ['S', 4],
          ['M', 8],
          ['L', 16]
        ]
          .map(([label, value]) => chip(label, {panelGap: value}, (Number(e.panelGap) || 0) === value, `${value} px`))
          .join('')
      ),
      row(
        tabs ? t('Ecken des Inhalts') : t('Ecken'),
        [
          ['0', 0],
          ['S', 6],
          ['M', 12],
          ['L', 20]
        ]
          .map(([label, value]) => chip(label, {panelRadius: value}, (Number(e.panelRadius) || 0) === value, `${value} px`))
          .join('')
      )
    );
    if (tabs) {
      const tabRadius = Number(e.panelTabRadius) || 0,
        all = e.panelTabCorners === 'all' || tabRadius >= 999;
      rows.push(
        row(
          t('Ecken der Reiter'),
          [
            ['0', 0],
            ['S', 6],
            ['M', 12],
            ['L', 20],
            [t('Pille'), 999]
          ]
            .map(([label, value]) =>
              chip(label, value === 999 ? {panelTabRadius: 999, panelTabCorners: 'all'} : {panelTabRadius: value}, tabRadius === value, value === 999 ? t('Ganz rund') : `${value} px`)
            )
            .join('')
        ),
        row(
          t('Form der Reiter'),
          chip(t('Oben gerundet'), {panelTabCorners: 'top', ...(tabRadius >= 999 ? {panelTabRadius: 12} : {})}, !all, t('Reiter sitzen auf dem Inhalt')) +
            chip(t('Rundum'), {panelTabCorners: 'all'}, all, t('Reiter als einzelne Buttons über dem Inhalt'))
        )
      );
    }
  }
  if (e.type === 'hours' && colors.length)
    for (const [key, label] of hoursColorKeys)
      rows.push(row(label, swatch(key, '', e[key], t('Automatisch')) + colors.map(entry => swatch(key, entry.color, e[key], entry.name)).join(''), `element.${key}`));
  // Images: format and fit.
  if (supportsMediaFit(e) && e.type === 'image') {
    // "Automatisch" shows the whole picture at its own shape, in a column-filling frame or at a set height.
    const autoFit = !e.objectFit || e.objectFit === 'auto',
      wholeByDefault = ['auto', 'container'].includes(e.mediaFrame || 'auto') || Number(e.mediaHeight) > 0;
    rows.push(
      row(
        t('Format'),
        [
          ['auto', t('Original')],
          ['container', t('Spalte füllen')],
          ['1/1', '1:1'],
          ['4/3', '4:3'],
          ['16/9', '16:9'],
          ['9/16', '9:16']
        ]
          .map(([value, label]) => chip(label, {mediaFrame: value}, (e.mediaFrame || 'auto') === value))
          .join('')
      ) +
        row(
          t('Einpassen'),
          chip(t('Ganzes Bild'), {objectFit: 'contain'}, e.objectFit === 'contain' || (wholeByDefault && autoFit)) +
            chip(t('Füllen'), {objectFit: 'cover'}, e.objectFit === 'cover' || (!wholeByDefault && autoFit), t('Füllt die Fläche, Ränder werden abgeschnitten'))
        )
    );
    const tilt = Number(e.mediaRotation) || 0,
      turn = (degrees, label, title) =>
        `<button type="button" class="quick-chip" data-action="image-turn" data-turn="${degrees}" title="${title}" aria-label="${title}">${label}</button>`;
    rows.push(
      (e.src ? row(t('Drehen'), turn(-90, '↺ 90°', t('Bild um 90° nach links drehen')) + turn(90, '↻ 90°', t('Bild um 90° nach rechts drehen'))) : '') +
        row(
          t('Neigung'),
          [-6, -3, 0, 3, 6]
            .map(value => chip(value ? `${value > 0 ? '+' : '−'}${Math.abs(value)}°` : t('Gerade'), {mediaRotation: value}, tilt === value))
            .join('')
        )
    );
  }
  // The gap between columns is set in the Layout tab ("Schnell einrichten").
  if (flags.padding || flags.container) {
    const all = (e.paddingMode || 'all') === 'all' && (e.paddingUnit || 'px') === 'px' ? Number(e.padding) || 0 : null;
    rows.push(
      row(
        t('Innenabstand'),
        [
          ['0', 0],
          ['S', 8],
          ['M', 16],
          ['L', 32],
          ['XL', 56]
        ]
          .map(([label, value]) => chip(label, {paddingMode: 'all', padding: value, paddingUnit: 'px'}, all === value, t('{value} px rundum', {value})))
          .join('')
      )
    );
  }
  // Accordion and tabs round their entries/tabs ("Ecken"), not the whole container.
  if (flags.corners && !(e.type === 'content-slider' && ['accordion', 'tabs'].includes(e.panelMode))) {
    const radius = (e.radiusMode || 'all') === 'all' ? Number(e.radius) || 0 : null;
    rows.push(
      row(
        t('Rundung'),
        [
          ['0', 0],
          ['S', 6],
          ['M', 12],
          ['L', 24],
          ['XL', 48]
        ]
          .map(([label, value]) => chip(label, {radiusMode: 'all', radius: value}, radius === value, `${value} px`))
          .join(''),
        'element.radius'
      )
    );
  }
  if (flags.background || flags.corners || flags.container) {
    const on = e.shadowEnabled === true,
      soft = {shadowEnabled: true, shadowX: 0, shadowY: 8, shadowBlur: 24, shadowSpread: 0, shadowInset: false, shadowColor: '#0000002e'},
      strong = {shadowEnabled: true, shadowX: 0, shadowY: 18, shadowBlur: 44, shadowSpread: 0, shadowInset: false, shadowColor: '#00000047'};
    rows.push(
      row(
        t('Schatten'),
        chip(t('Aus'), {shadowEnabled: false}, !on) +
          chip(t('Weich'), soft, on && Number(e.shadowBlur) === 24 && Number(e.shadowY) === 8) +
          chip(t('Stark'), strong, on && Number(e.shadowBlur) === 44 && Number(e.shadowY) === 18)
      )
    );
  }
  // Pictures with a white or black background blend into the section with one tap; all modes in "Mischmodus".
  if (supportsImageFilters(e)) {
    const mode = e.blendMode || 'normal';
    rows.push(
      row(
        t('Mischen'),
        chip(t('Normal'), {blendMode: 'normal'}, mode === 'normal') +
          chip(t('Weiß ausblenden'), {blendMode: 'multiply'}, mode === 'multiply', t('Multiplizieren: weiße Flächen verschwinden')) +
          chip(t('Schwarz ausblenden'), {blendMode: 'screen'}, mode === 'screen', t('Negativ multiplizieren: schwarze Flächen verschwinden'))
      )
    );
  }
  // Space below: the most common spacing fix between stacked elements.
  const below = (e.marginBottomUnit || 'px') === 'px' ? Number(e.marginBottom) || 0 : null;
  rows.push(
    row(
      t('Abstand darunter'),
      [
        ['0', 0],
        ['S', 8],
        ['M', 24],
        ['L', 48],
        ['XL', 80]
      ]
        .map(([label, value]) => chip(label, {marginBottom: value, marginBottomUnit: 'px'}, below === value, `${value} px`))
        .join('')
    )
  );
  return `<section class="inspector-quick" aria-label="${t('Schnell gestalten')}"><h3 class="panel-section-label">${t('SCHNELL GESTALTEN')}</h3>${rows.join('')}</section>`;
}

// After the groups are folded: move the exact-value controls into their quick row, drop controls the
// chips fully replace, remove groups that end up empty and title the rest "Feintuning".
const adopt = {
  'element.fontSize': input => input.closest('.field-row'),
  'element.color': input => input.closest('.theme-color'),
  'element.background': input => input.closest('.theme-color'),
  'element.radius': input => input.closest('label.field')
};
const replaced = {
  'element.align': input => input.closest('label.field'),
  'element.buttonFullWidth': input => input.closest('label.config-check')
};
export function adoptQuickControls(panel) {
  const quick = panel?.querySelector(':scope > .inspector-quick');
  if (!quick) return;
  const folds = () => [...panel.querySelectorAll(':scope > details.inspector-fold')];
  const source = key => folds().map(fold => fold.querySelector(`[data-field="${key}"]`)).find(Boolean);
  for (const slot of quick.querySelectorAll('[data-quick-custom]')) {
    const key = slot.dataset.quickCustom,
      input = source(key),
      // The radius belongs right below "Alle Ecken gleich"; only groups without that choice give it away.
      stays = key === 'element.radius' && input?.closest('.element-corners'),
      wrapper = input && !stays && (adopt[key]?.(input) || input.closest('.theme-color')),
      more = slot.parentElement.querySelector('[data-quick-more]');
    if (!wrapper) {
      more?.remove();
      slot.remove();
      continue;
    }
    // The explanation below the size field belongs to the old layout.
    if (key === 'element.fontSize' && wrapper.nextElementSibling?.matches('.small-note')) wrapper.nextElementSibling.remove();
    slot.append(wrapper);
    // A value no chip stands for is shown right away.
    if (!slot.parentElement.querySelector('.quick-chip[aria-pressed="true"]:not([data-quick-more]),.quick-swatch[aria-pressed="true"]')) {
      slot.hidden = false;
      more?.setAttribute('aria-expanded', 'true');
    }
  }
  for (const [key, find] of Object.entries(replaced)) {
    const input = source(key),
      name = key.slice('element.'.length);
    if (input && [...quick.querySelectorAll('[data-quick]')].some(node => Object.hasOwn(JSON.parse(node.dataset.quick), name)))
      find(input)?.remove();
  }
  // What stays below is named after what is left in it.
  const renamed = {'Schrift & Ausrichtung': t('Schrift'), Rundungen: t('Ecken')};
  for (const fold of folds()) {
    const body = fold.querySelector('.inspector-fold-body');
    if (body && !body.querySelector('input,select,textarea,button,[data-color-field]')) {
      fold.remove();
      continue;
    }
    const label = fold.querySelector(':scope > summary > span');
    if (label && renamed[fold.dataset.group]) label.textContent = renamed[fold.dataset.group];
  }
  const first = folds()[0];
  if (first && !panel.querySelector(':scope > .finetuning-label'))
    first.insertAdjacentHTML('beforebegin', `<h3 class="panel-section-label finetuning-label">${t('FEINTUNING')}</h3>`);
}
export function bindQuickMore(root) {
  root.addEventListener('click', event => {
    const more = event.target.closest('[data-quick-more]');
    if (!more) return;
    const slot = more.closest('.quick-row')?.querySelector('.quick-custom');
    if (!slot) return;
    slot.hidden = !slot.hidden;
    more.setAttribute('aria-expanded', String(!slot.hidden));
  });
}
