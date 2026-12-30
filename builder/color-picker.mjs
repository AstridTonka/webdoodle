import {t} from './i18n.mjs';
import {esc} from './core.mjs';
import {parseColor, hexColor, rgbHex, formatColor, readColorInput, withAlpha, toHSV, fromHSV} from './colors.mjs';

// HEX or RGBA as last chosen per colour field. Forms re-render often (e.g. after adding a colour),
// so the choice lives here instead of in the select. Only the display changes, not the stored value.
const chosenFormats = new Map();
const colorCodes = [
  ['hex', 'HEX'],
  ['rgba', 'RGBA'],
  ['hsla', 'HSLA']
];
const formatOptions = format =>
  `<option value="hex">HEX</option><option value="rgba" ${format === 'rgba' ? 'selected' : ''}>RGBA</option>`;

export function colorControl(
  label,
  key,
  value,
  wizard,
  fallback,
  {
    automatic = false,
    binding = true,
    scope = 'settings',
    idPrefix = wizard ? 'wizard' : 'design',
    resetAction = 'theme-reset',
    resetField = '',
    compact = false,
    // Value for “Zurücksetzen” in the popup; automatic fields reset to automatic.
    resetValue,
    resetTitle = ''
  } = {}
) {
  const reset = automatic ? '' : resetValue,
    resetButton =
      reset === undefined
        ? ''
        : `<button type="button" class="color-popup-reset" data-color-reset title="${esc(resetTitle || (automatic ? t('Automatisch verwenden') : t('Standardfarbe verwenden')))}">${t('Zurücksetzen')}</button>`;
  const id = `${idPrefix}-color-${key}`,
    effective = value || fallback,
    rgba = parseColor(effective),
    hsv = toHSV(effective),
    formatKey = `${scope}.${key}`,
    format = chosenFormats.get(formatKey) || 'hex';
  return `<div class="theme-color" data-color-field="${key}" data-color-format-key="${esc(formatKey)}" data-color-fallback="${fallback}" data-color-auto="${automatic}" ${reset !== undefined && !automatic ? `data-color-reset-value="${esc(reset)}"` : ''} role="group" aria-labelledby="${id}-label">
 <div class="theme-color-heading"><span id="${id}-label">${label}</span>${compact ? '' : `<select data-color-format aria-label="${label}: ${t('Farbformat')}">${formatOptions(format)}</select>`}</div>
 <div class="theme-color-entry"><button type="button" class="theme-color-swatch" data-color-toggle aria-label="${label}: ${t('Farbe auswählen')}" aria-expanded="false" aria-controls="${id}-popup"><i style="background:${effective}"></i></button><input type="color" data-theme-picker="${key}" value="${rgbHex(effective)}" hidden aria-hidden="true" tabindex="-1"><input type="text" class="theme-hex" data-color-value ${binding ? (wizard ? `name="${key}"` : `data-field="${scope}.${key}"`) : ''} value="${esc(value ? formatColor(value, format) : '')}" placeholder="${fallback}" aria-label="${label}: ${t('Farbwert')}" maxlength="64" ${automatic ? '' : 'required'} autocomplete="off" spellcheck="false">${automatic ? `<button type="button" ${resetField ? `data-clear="${esc(resetField)}"` : `data-action="${resetAction}" data-key="${key}"`} title="${t('Automatisch verwenden')}" aria-label="${t('{label}: automatisch', {label})}">↺</button>` : ''}</div>
 ${compact ? '' : `<label class="theme-color-opacity"><span>${t('Deckkraft')}</span><input type="range" data-color-alpha min="0" max="100" step="1" value="${Math.round(rgba.a * 100)}" aria-label="${label}: ${t('Deckkraft')}"><output data-color-alpha-label>${Math.round(rgba.a * 100)} %</output></label>`}${automatic && !compact ? `<small data-color-auto-note ${value ? 'hidden' : ''}>${t('Automatisch')}</small>` : ''}
 <div id="${id}-popup" class="theme-color-popup" data-color-popup role="dialog" aria-label="${label}: ${t('Farbe auswählen')}" hidden>
 <div class="color-popup-heading"><strong>${label}</strong>${resetButton}<button type="button" data-color-close aria-label="${t('Farbauswahl schließen')}">×</button></div>
 ${compact ? `<label class="field"><span>${t('Farbformat')}</span><select data-color-format aria-label="${label}: ${t('Farbformat')}">${formatOptions(format)}</select></label>` : ''}
 <div class="color-picker-layout"><div class="color-plane" data-color-plane aria-hidden="true"><i data-color-point></i></div><label class="color-alpha-control" title="${t('Deckkraft')}"><span class="color-alpha-gradient" data-color-alpha-gradient aria-hidden="true"></span><input type="range" data-color-alpha data-color-alpha-popup min="0" max="100" step="1" value="${Math.round(rgba.a * 100)}" aria-label="${label}: ${t('Deckkraft in der Farbauswahl')}"></label></div>
 <div class="color-alpha-readout"><span>${t('Deckkraft')}</span><output data-color-alpha-label>${Math.round(rgba.a * 100)} %</output></div>
 <label class="color-hue-control"><span>${t('Farbton')}</span><input type="range" data-color-hsv="h" min="0" max="360" step="1" value="${Math.round(hsv.h)}" aria-label="${label}: ${t('Farbton')}"></label>
 <div class="color-codes" role="group" aria-label="${label}: ${t('Farbwert')}">${colorCodes
   .map(
     ([key, title]) =>
       `<label><span>${title}</span><input type="text" data-color-code="${key}" value="${formatColor(effective, key)}" aria-label="${label}: ${title}" maxlength="64" autocomplete="off" spellcheck="false"></label>`
   )
   .join('')}</div>
 <details class="color-fine-controls"><summary>${t('Fein einstellen')}</summary>${[
   ['s', t('Sättigung'), hsv.s * 100],
   ['v', t('Helligkeit'), hsv.v * 100]
 ]
   .map(
     ([key, title, value]) =>
       `<label><span>${title}</span><input type="range" data-color-hsv="${key}" min="0" max="100" step="1" value="${Math.round(value)}" aria-label="${label}: ${title}"></label>`
   )
   .join('')}</details>
 </div></div>`;
}
export function syncColorField(control, value, {writeValue = false} = {}) {
  const input = control.querySelector('[data-color-value]'),
    effective = parseColor(value) ? value : control.dataset.colorFallback,
    rgba = parseColor(effective);
  if (!rgba) return;
  if (writeValue) input.value = value ? formatColor(value, control.querySelector('[data-color-format]').value) : '';
  input.placeholder = formatColor(control.dataset.colorFallback, control.querySelector('[data-color-format]').value);
  const hsv = toHSV(effective),
    prior = control.__hsv;
  if (prior && (hsv.s === 0 || hsv.v === 0)) hsv.h = prior.h;
  if (prior && hsv.v === 0) hsv.s = prior.s;
  control.__hsv = hsv;
  control.querySelector('.theme-color-swatch i').style.background = effective;
  control.querySelector('[data-theme-picker]').value = rgbHex(effective);
  for (const slider of control.querySelectorAll('[data-color-alpha]')) slider.value = Math.round(rgba.a * 100);
  for (const output of control.querySelectorAll('[data-color-alpha-label]'))
    output.textContent = `${Math.round(rgba.a * 100)} %`;
  control.querySelector('[data-color-alpha-gradient]').style.backgroundImage =
    `linear-gradient(to top, ${withAlpha(effective, 0)}, ${rgbHex(effective)})`;
  // The code being typed stays as it is; the others follow.
  for (const code of control.querySelectorAll('[data-color-code]')) {
    if (code === control.ownerDocument.activeElement && code.dataset.typing) continue;
    code.value = formatColor(effective, code.dataset.colorCode);
    code.removeAttribute('aria-invalid');
  }
  const note = control.querySelector('[data-color-auto-note]');
  if (note) note.hidden = Boolean(value);
  const plane = control.querySelector('[data-color-plane]');
  plane.style.backgroundColor = `hsl(${hsv.h}, 100%, 50%)`;
  Object.assign(control.querySelector('[data-color-point]').style, {
    left: `${hsv.s * 100}%`,
    top: `${(1 - hsv.v) * 100}%`
  });
  for (const slider of control.querySelectorAll('[data-color-hsv]'))
    slider.value = Math.round(slider.dataset.colorHsv === 'h' ? hsv.h : hsv[slider.dataset.colorHsv] * 100);
}
const bound = new WeakSet();
export function bindColorPickers(doc) {
  if (bound.has(doc)) return;
  bound.add(doc);
  const write = (control, value, final = false) => {
    const input = control.querySelector('[data-color-value]');
    input.value = formatColor(value, control.querySelector('[data-color-format]').value);
    input.setCustomValidity('');
    syncColorField(control, value);
    input.dispatchEvent(new doc.defaultView.Event('input', {bubbles: true}));
    if (final) input.dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
  };
  const close = (control, focus = false) => {
    control.querySelector('[data-color-popup]').hidden = true;
    const toggle = control.querySelector('[data-color-toggle]');
    toggle.setAttribute('aria-expanded', 'false');
    if (focus) toggle.focus();
  };
  const closeAll = except =>
    doc.querySelectorAll('[data-color-field]').forEach(control => {
      if (control !== except) close(control);
    });
  doc.addEventListener('click', event => {
    const control = event.target.closest('[data-color-field]');
    closeAll(control);
    if (!control) return;
    if (event.target.closest('[data-color-close]')) {
      close(control, true);
      return;
    }
    if (event.target.closest('[data-color-reset]')) {
      // Automatic fields use their ↺ action; fixed fields take their reset colour.
      const automatic = control.querySelector('.theme-color-entry :is([data-action],[data-clear])');
      if (control.dataset.colorAuto === 'true' && automatic) automatic.click();
      else if (parseColor(control.dataset.colorResetValue)) write(control, control.dataset.colorResetValue, true);
      close(control);
      return;
    }
    if (!event.target.closest('[data-color-toggle]')) return;
    const popup = control.querySelector('[data-color-popup]'),
      toggle = control.querySelector('[data-color-toggle]');
    if (!popup.hidden) {
      close(control, true);
      return;
    }
    syncColorField(control, control.querySelector('[data-color-value]').value);
    popup.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    const rect = toggle.getBoundingClientRect(),
      width = Math.min(300, doc.defaultView.innerWidth - 24);
    Object.assign(popup.style, {
      width: `${width}px`,
      left: `${Math.max(12, Math.min(rect.left, doc.defaultView.innerWidth - width - 12))}px`,
      top: '12px',
      bottom: 'auto',
      maxHeight: `${doc.defaultView.innerHeight - 24}px`
    });
    const height = popup.getBoundingClientRect().height || 310,
      below = doc.defaultView.innerHeight - rect.bottom - 12;
    popup.style.top = `${below >= height ? rect.bottom + 7 : Math.max(12, Math.min(rect.top - height - 7, doc.defaultView.innerHeight - height - 12))}px`;
    popup.style.maxHeight = `${doc.defaultView.innerHeight - parseFloat(popup.style.top) - 12}px`;
    popup.querySelector('[data-color-hsv="h"]').focus({preventScroll: true});
  });
  doc.addEventListener(
    'keydown',
    event => {
      if (event.key === 'Enter' && event.target.matches('[data-color-code]')) {
        // Take over the value instead of submitting the surrounding form.
        event.preventDefault();
        event.target.dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
        return;
      }
      if (event.key === 'Escape') {
        const control = event.target.closest('[data-color-field]');
        if (control && !control.querySelector('[data-color-popup]').hidden) {
          event.preventDefault();
          event.stopPropagation();
          close(control, true);
        }
      }
    },
    true
  );
  doc.addEventListener('input', event => {
    const input = event.target,
      control = input.closest('[data-color-field]');
    if (!control) return;
    if (input.matches('[data-color-value]')) {
      const valid = Boolean(parseColor(input.value)) || (input.value === '' && control.dataset.colorAuto === 'true');
      input.setCustomValidity(
        valid ? '' : t('Bitte HEX (z. B. #7764df80) oder RGBA (z. B. rgba(119, 100, 223, 0.5)) eingeben.')
      );
      if (valid) syncColorField(control, input.value);
      return;
    }
    if (input.matches('[data-color-format]')) {
      chosenFormats.set(control.dataset.colorFormatKey, input.value);
      syncColorField(control, control.querySelector('[data-color-value]').value, {writeValue: true});
      return;
    }
    if (input.matches('[data-color-code]')) {
      const typed = readColorInput(input.value);
      input.dataset.typing = 'true';
      if (typed) {
        input.removeAttribute('aria-invalid');
        write(control, typed);
      } else input.setAttribute('aria-invalid', 'true');
      return;
    }
    const raw = control.querySelector('[data-color-value]').value,
      value = parseColor(raw) ? raw : control.dataset.colorFallback;
    if (input.matches('[data-theme-picker]'))
      write(control, hexColor({...parseColor(input.value), a: parseColor(value).a}));
    if (input.matches('[data-color-alpha]')) write(control, withAlpha(value, Number(input.value) / 100));
    if (input.matches('[data-color-hsv]')) {
      const hsv = {
        ...control.__hsv,
        [input.dataset.colorHsv]: Number(input.value) / (input.dataset.colorHsv === 'h' ? 1 : 100)
      };
      control.__hsv = hsv;
      write(control, fromHSV(hsv));
    }
  });
  doc.addEventListener('change', event => {
    const input = event.target,
      control = input.closest('[data-color-field]');
    if (!control) return;
    if (input.matches('[data-color-code]')) {
      // An unreadable entry falls back to the colour in use.
      const edited = input.dataset.typing;
      delete input.dataset.typing;
      const value = control.querySelector('[data-color-value]');
      syncColorField(control, value.value);
      if (edited) value.dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
      return;
    }
    if (input.matches('[data-color-alpha],[data-color-hsv],[data-theme-picker]'))
      control.querySelector('[data-color-value]').dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
    if (input.matches('[data-color-value]') && input.checkValidity())
      syncColorField(control, input.value, {writeValue: true});
  });
  let dragging = null;
  const paint = event => {
    const control = dragging;
    if (!control) return;
    const rect = control.querySelector('[data-color-plane]').getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const hsv = {
      ...control.__hsv,
      s: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      v: 1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    };
    control.__hsv = hsv;
    write(control, fromHSV(hsv));
  };
  doc.addEventListener('pointerdown', event => {
    const plane = event.target.closest('[data-color-plane]');
    if (!plane || event.button !== 0) return;
    event.preventDefault();
    dragging = plane.closest('[data-color-field]');
    plane.setPointerCapture?.(event.pointerId);
    paint(event);
  });
  doc.addEventListener('pointermove', paint);
  doc.addEventListener('pointerup', () => {
    if (dragging) {
      dragging.querySelector('[data-color-value]').dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
      dragging = null;
    }
  });
  doc.addEventListener('pointercancel', () => {
    dragging = null;
  });
  doc.addEventListener('focusout', event => {
    const control = event.target.closest('[data-color-field]');
    if (control && event.relatedTarget && !control.contains(event.relatedTarget)) close(control);
  });
  doc.addEventListener(
    'scroll',
    event =>
      doc.querySelectorAll('[data-color-popup]:not([hidden])').forEach(popup => {
        if (!popup.contains(event.target)) close(popup.closest('[data-color-field]'));
      }),
    true
  );
  doc.defaultView.addEventListener('resize', () => closeAll());
}
