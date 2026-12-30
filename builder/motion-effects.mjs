import {t} from './i18n.mjs';
import {motionSource} from './motion-source.mjs';

// Grouped for the inspector; motionPresets stays the flat list of valid values.
export const motionPresetGroups = [
  ['', [['none', t('Keine Animation')]]],
  [
    'Erscheinen',
    [
      ['fade', t('Sanft einblenden')],
      ['rise', t('Von unten')],
      ['slide-left', t('Von links')],
      ['slide-right', t('Von rechts')],
      ['zoom', t('Sanft vergrößern')],
      ['spring', t('Federnd erscheinen')],
      ['flip', t('Aufklappen')],
      ['blur', t('Aus Unschärfe')],
      ['spin', 'Eindrehen']
    ]
  ],
  [
    'Dauerhaft',
    [
      ['pulse', 'Pulsieren'],
      ['float', 'Schweben']
    ]
  ],
  [t('Beim Scrollen'), [['parallax', t('Parallax (verschiebt sich beim Scrollen)')]]]
];
export const motionPresets = motionPresetGroups.flatMap(([, presets]) => presets);
export const loopingMotion = name => name === 'pulse' || name === 'float';
export const motionDefaults = {
  motionTrigger: 'view',
  motionDuration: 800,
  motionDelay: 0,
  motionDistance: 32,
  motionBounce: 25,
  motionRepeat: 0,
  motionOnce: true,
  motionEase: 'easeOut',
  motionSplit: 'none',
  motionStagger: 80,
  // Cubic-bezier control points of an own curve (motionEase 'custom').
  motionCurve: [0.25, 0.1, 0.25, 1]
};
export const motionFieldRanges = {
  motionDuration: [0, 10000],
  motionDelay: [0, 10000],
  motionDistance: [0, 300],
  motionBounce: [0, 80],
  motionRepeat: [0, 20],
  motionStagger: [0, 2000]
};
export const motionTriggers = [
  ['view', t('Beim Sichtbarwerden')],
  ['load', t('Beim Laden')],
  ['hover', t('Beim Darüberfahren')],
  ['click', t('Beim Anklicken')],
  ['scroll', t('Folgt dem Scrollen')]
];
export const motionEases = [
  ['spring', t('Federnd')],
  ['easeOut', t('Sanft auslaufen')],
  ['easeInOut', t('Sanft starten und enden')],
  ['easeIn', t('Sanft starten')],
  ['linear', t('Gleichmäßig')],
  ['backOut', t('Leicht überschwingen')],
  ['custom', t('Eigene Kurve')]
];
// The curves Motion uses for these names (cubic-bezier control points).
const easeCurves = {
  linear: [0, 0, 1, 1],
  easeIn: [0.42, 0, 1, 1],
  easeOut: [0, 0, 0.58, 1],
  easeInOut: [0.42, 0, 0.58, 1],
  backOut: [0.33, 1.53, 0.69, 0.99]
};
const textSplitTypes = ['heading', 'text', 'html-p', 'html-blockquote'];
export const supportsTextSplit = e =>
  (textSplitTypes.includes(e?.type) && !(e.type === 'text' && e.textMode === 'html')) ||
  /^html-h[1-6]$/.test(e?.type || '');
export const supportsChildSplit = e => ['flex-container', 'grid-container', 'stack-container'].includes(e?.type);
export function motionSplitOptions(e) {
  return [
    ['none', t('Alles zusammen')],
    ...(supportsTextSplit(e)
      ? [
          ['words', t('Wörter nacheinander')],
          ['letters', t('Buchstaben nacheinander')]
        ]
      : []),
    ...(supportsChildSplit(e) ? [['children', t('Inhalte nacheinander')]] : [])
  ];
}
const springy = (animation, p) => animation === 'spring' || p.motionEase === 'spring';
// Handles may leave the box upwards or downwards (overshoot), never sideways.
export const curveLimits = {x: [0, 1], y: [-0.5, 1.6]};
export function parseMotionCurve(value) {
  const numbers = (Array.isArray(value) ? value : String(value ?? '').split(',')).map(Number);
  if (numbers.length !== 4 || !numbers.every(Number.isFinite)) return [...motionDefaults.motionCurve];
  return numbers.map((number, i) => {
    const [min, max] = i % 2 ? curveLimits.y : curveLimits.x;
    return Math.round(Math.min(max, Math.max(min, number)) * 100) / 100;
  });
}
export const motionEaseCurve = p =>
  p.motionEase === 'custom' ? p.motionCurve : easeCurves[p.motionEase] || easeCurves.easeOut;
export function normalizeMotion(e) {
  const out = {...motionDefaults, motionCurve: parseMotionCurve(e.motionCurve)};
  for (const [key, [min, max]] of Object.entries(motionFieldRanges)) {
    const value = typeof e[key] === 'string' && e[key].trim() !== '' ? Number(e[key]) : e[key];
    if (Number.isFinite(value)) out[key] = Math.max(min, Math.min(max, Math.round(value)));
  }
  if (motionTriggers.some(([key]) => key === e.motionTrigger)) out.motionTrigger = e.motionTrigger;
  if (motionEases.some(([key]) => key === e.motionEase)) out.motionEase = e.motionEase;
  if (motionSplitOptions(e).some(([key]) => key === e.motionSplit)) out.motionSplit = e.motionSplit;
  out.motionOnce = e.motionOnce !== false;
  return out;
}
export function motionAttributes(e) {
  if (!e.animation || e.animation === 'none') return '';
  const p = normalizeMotion(e);
  return `data-motion="${e.animation}" ${Object.entries(p)
    .map(([key, value]) => `data-${key.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${value}"`)
    .join(' ')}`;
}
let library;
// The bundled Motion spring, so the curve matches the website exactly.
const motionLibrary = () => {
  if (library === undefined)
    try {
      library = new Function(`${motionSource};return WebdoodleMotion;`)();
    } catch {
      library = null;
    }
  return library;
};
// Fallback if code evaluation is blocked: a damped spring that settles within the duration.
function dampedSpring(duration, bounce) {
  const damping = Math.max(0.05, 1 - bounce),
    frequency = Math.log(1000) / (damping * duration),
    damped = frequency * Math.sqrt(Math.max(0.0001, 1 - damping ** 2));
  return {
    next: time => {
      const t = time / 1000;
      return {
        value:
          1 -
          Math.exp(-damping * frequency * t) *
            (Math.cos(damped * t) + ((damping * frequency) / damped) * Math.sin(damped * t))
      };
    }
  };
}
// Progress values (0 = start, 1 = target) of the movement over its duration.
export function motionCurvePoints(e, count = 48) {
  const p = normalizeMotion(e);
  if (springy(e.animation, p)) {
    const length = Math.max(100, p.motionDuration),
      bounce = p.motionBounce / 100,
      spring =
        motionLibrary()?.spring({keyframes: [0, 1], duration: length, bounce}) || dampedSpring(length / 1000, bounce);
    return Array.from({length: count + 1}, (_, i) => spring.next((i / count) * length).value);
  }
  const [x1, y1, x2, y2] = motionEaseCurve(p),
    bezier = (t, a, b) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
  return Array.from({length: count + 1}, (_, i) => {
    const x = i / count;
    let low = 0,
      high = 1;
    for (let step = 0; step < 30; step++) {
      const mid = (low + high) / 2;
      if (bezier(mid, x1, x2) < x) low = mid;
      else high = mid;
    }
    return bezier((low + high) / 2, y1, y2);
  });
}
// Fixed scale so a handle stays under the pointer while it is dragged.
export const curveFrame = {width: 160, height: 100, left: 6, right: 154, top: 8, bottom: 92, max: 1.6, min: -0.5};
const curveX = t => curveFrame.left + t * (curveFrame.right - curveFrame.left),
  curveY = v =>
    curveFrame.top +
    ((curveFrame.max - Math.min(curveFrame.max, Math.max(curveFrame.min, v))) / (curveFrame.max - curveFrame.min)) *
      (curveFrame.bottom - curveFrame.top),
  fixed = value => value.toFixed(1);
// The bounce whose spring overshoots to the given peak (the overshoot only depends on the bounce).
export function bounceForPeak(peak) {
  // Small bounces barely overshoot; at or below the target line the spring does not bounce at all.
  if (peak <= 1.0005) return 0;
  let low = 0,
    high = 80;
  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2),
      top = Math.max(...motionCurvePoints({animation: 'spring', motionBounce: mid}));
    if (top <= peak) low = mid;
    else high = mid - 1;
  }
  return low;
}
export function motionCurve(e, {curveField = 'element.motionCurve', bounceField = 'element.motionBounce'} = {}) {
  const p = normalizeMotion(e),
    spring = springy(e.animation, p),
    points = motionCurvePoints(e),
    path = points
      .map((value, i) => `${i ? 'L' : 'M'}${fixed(curveX(i / (points.length - 1)))} ${fixed(curveY(value))}`)
      .join(' '),
    peak = Math.max(...points),
    overshoot = Math.round((peak - 1) * 100),
    curve = motionEaseCurve(p),
    handle = (id, t, v, label, extra) =>
      `<circle class="motion-curve-handle" data-curve-handle="${id}" cx="${fixed(curveX(t))}" cy="${fixed(curveY(v))}" r="5" tabindex="0" role="slider" aria-label="${label}" ${extra}/>`;
  const handles = spring
    ? handle(
        'peak',
        points.indexOf(peak) / (points.length - 1),
        peak,
        'Federung',
        `aria-valuemin="0" aria-valuemax="80" aria-valuenow="${p.motionBounce}" aria-valuetext="${p.motionBounce} %"`
      )
    : `<line class="motion-curve-arm" x1="${fixed(curveX(0))}" y1="${fixed(curveY(0))}" x2="${fixed(curveX(curve[0]))}" y2="${fixed(curveY(curve[1]))}"/><line class="motion-curve-arm" x1="${fixed(curveX(1))}" y1="${fixed(curveY(1))}" x2="${fixed(curveX(curve[2]))}" y2="${fixed(curveY(curve[3]))}"/>${handle(1, curve[0], curve[1], t('Anfasser am Start'), `aria-valuetext="${curve[0]}, ${curve[1]}"`)}${handle(2, curve[2], curve[3], t('Anfasser am Ziel'), `aria-valuetext="${curve[2]}, ${curve[3]}"`)}`;
  return `<figure class="motion-curve" data-motion-curve-editor data-curve-mode="${spring ? 'spring' : 'bezier'}" data-curve="${curve.join(',')}" data-curve-field="${curveField}" data-bounce-field="${bounceField}"><svg viewBox="0 0 ${curveFrame.width} ${curveFrame.height}" aria-label="${t('Bewegungsverlauf')}"><line x1="${curveFrame.left}" x2="${curveFrame.right}" y1="${fixed(curveY(1))}" y2="${fixed(curveY(1))}" class="motion-curve-target"/><line x1="${curveFrame.left}" x2="${curveFrame.right}" y1="${fixed(curveY(0))}" y2="${fixed(curveY(0))}" class="motion-curve-start"/><path d="${path}"/>${handles}</svg><figcaption><span>${t('Start')}</span><span>${overshoot > 0 ? t('schwingt {value} % über das Ziel', {value: overshoot}) : t('ohne Überschwingen')}</span><span>${t('Ziel')}</span></figcaption><small class="motion-curve-hint">${spring ? t('Ziehe den Punkt nach oben für mehr Federung.') : t('Ziehe die beiden Punkte, um die Kurve zu formen.')}</small></figure>`;
}
const motionSelect = (label, key, value, groups) =>
  `<label class="field"><span>${label}</span><select data-field="element.${key}">${groups
    .map(([group, options]) => {
      const items = options
        .map(([v, l]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${l}</option>`)
        .join('');
      return group ? `<optgroup label="${group}">${items}</optgroup>` : items;
    })
    .join('')}</select></label>`;
export function motionControls(e, {field, select}) {
  const p = normalizeMotion(e),
    animation = motionPresets.some(([key]) => key === e.animation) ? e.animation : 'none',
    animationSelect = motionSelect('Animation', 'animation', animation, motionPresetGroups);
  if (animation === 'none') return animationSelect;
  const parallax = animation === 'parallax',
    looping = loopingMotion(animation),
    scrolling = parallax || (p.motionTrigger === 'scroll' && !looping),
    splitOptions = motionSplitOptions(e),
    preview = `<div class="motion-preview"><div data-motion-sample>${t('Deine Animation')}</div></div><button type="button" class="btn btn-wide btn-outline" data-action="motion-preview">${t('Animation ausprobieren')}</button>`;
  let html = animationSelect;
  if (!parallax)
    html += select(
      t('Auslösen'),
      'element.motionTrigger',
      looping && p.motionTrigger === 'scroll' ? 'view' : p.motionTrigger,
      looping ? motionTriggers.filter(([key]) => key !== 'scroll') : motionTriggers
    );
  if (scrolling)
    html += `<p class="small-note">${parallax ? t('Das Element verschiebt sich beim Scrollen langsamer oder schneller als die Seite. Die Stärke legt fest, wie weit.') : t('Die Animation läuft im Tempo des Scrollens: hinunter scrollen spielt sie ab, hinauf scrollen spult sie zurück.')}</p>`;
  if (splitOptions.length > 1 && !parallax) {
    html += select(t('Nacheinander'), 'element.motionSplit', p.motionSplit, splitOptions);
    if (p.motionSplit !== 'none')
      html += field(
        t('Abstand nacheinander (Millisekunden)'),
        'element.motionStagger',
        p.motionStagger,
        'number',
        'min="0" max="2000" step="10"'
      );
  }
  if (!scrolling) {
    html += field(
      t('Dauer (Millisekunden)'),
      'element.motionDuration',
      p.motionDuration,
      'number',
      'min="0" max="10000" step="50"'
    );
    html += field(
      t('Verzögerung (Millisekunden)'),
      'element.motionDelay',
      p.motionDelay,
      'number',
      'min="0" max="10000" step="50"'
    );
  }
  html += field(
    parallax ? t('Stärke (px)') : t('Bewegungsweite (px)'),
    'element.motionDistance',
    p.motionDistance,
    'number',
    'min="0" max="300"'
  );
  if (!parallax && !looping) {
    if (animation !== 'spring') html += select(t('Beschleunigung'), 'element.motionEase', p.motionEase, motionEases);
    if (springy(animation, p))
      html += `<label class="field motion-bounce"><span>${t('Federung')} <output data-motion-bounce-value>${p.motionBounce} %</output></span><input type="range" data-field="element.motionBounce" value="${p.motionBounce}" min="0" max="80" step="1"></label><p class="small-note">${t('0 % kommt ohne Nachschwingen an, je höher, desto stärker federt es. Die Dauer bestimmt das Tempo.')}</p>`;
    html += `<input type="hidden" data-field="element.motionCurve" value="${p.motionCurve.join(',')}">${motionCurve({...e, ...p})}`;
  } else if (!parallax)
    html += select(
      t('Beschleunigung'),
      'element.motionEase',
      p.motionEase,
      motionEases.filter(([key]) => key !== 'spring' && key !== 'custom')
    );
  if (!scrolling)
    html += field(t('Zusätzliche Wiederholungen'), 'element.motionRepeat', p.motionRepeat, 'number', 'min="0" max="20"');
  if (!scrolling && p.motionTrigger === 'view')
    html += `<label class="config-check"><input type="checkbox" data-field="element.motionOnce" ${p.motionOnce ? 'checked' : ''}> ${t('Beim Scrollen nur einmal abspielen')}</label>`;
  return `${html}${preview}<p class="small-note">${t('Motion · lokal eingebunden. Die Einstellung „Bewegung reduzieren“ des Besuchers wird berücksichtigt.')}</p>`;
}
// Live update while a value is dragged or typed, without rebuilding the inspector.
// The curve figure stays the same node, so a drag keeps its pointer capture.
function syncCurve(root, e, fields) {
  const figure = root.querySelector('[data-motion-curve-editor]');
  if (!figure) return;
  const holder = (root.ownerDocument || root).createElement('div');
  holder.innerHTML = motionCurve(e, fields);
  const fresh = holder.firstElementChild;
  for (const {name, value} of [...fresh.attributes]) figure.setAttribute(name, value);
  figure.innerHTML = fresh.innerHTML;
}
export function syncMotionControls(root, e) {
  const p = normalizeMotion(e),
    output = root.querySelector('[data-motion-bounce-value]'),
    curveInput = root.querySelector('[data-field="element.motionCurve"]'),
    ease = root.querySelector('[data-field="element.motionEase"]');
  if (output) output.textContent = `${p.motionBounce} %`;
  if (curveInput) curveInput.value = p.motionCurve.join(',');
  if (ease && ease.value !== p.motionEase) ease.value = p.motionEase;
  syncCurve(root, {...e, ...p});
}
// Project-wide starting values: a newly chosen animation takes them over, existing ones stay as they are.
export const motionSettingDefaults = {
  motionDefaultEase: 'easeOut',
  motionDefaultBounce: 25,
  motionDefaultDuration: 800,
  motionDefaultCurve: [...motionDefaults.motionCurve]
};
export function normalizeMotionSettings(s) {
  const motion = normalizeMotion({
    motionEase: s.motionDefaultEase,
    motionBounce: s.motionDefaultBounce,
    motionDuration: s.motionDefaultDuration,
    motionCurve: s.motionDefaultCurve
  });
  return {
    motionDefaultEase: motion.motionEase,
    motionDefaultBounce: motion.motionBounce,
    motionDefaultDuration: motion.motionDuration,
    motionDefaultCurve: motion.motionCurve
  };
}
export function newMotionValues(s) {
  const p = normalizeMotionSettings(s);
  return {
    motionEase: p.motionDefaultEase,
    motionBounce: p.motionDefaultBounce,
    motionDuration: p.motionDefaultDuration,
    motionCurve: p.motionDefaultCurve
  };
}
const settingsSample = s => ({animation: 'rise', ...newMotionValues(s)}),
  settingsFields = {curveField: 'settings.motionDefaultCurve', bounceField: 'settings.motionDefaultBounce'};
export function motionSettingControls(s, {field, open = false}) {
  const p = normalizeMotionSettings(s);
  return `<details class="theme-group" data-theme-group="motion" ${open ? 'open' : ''}><summary><span>${t('Animationen')}<small>${t('Startwerte für neue Animationen')}</small></span><i>⌄</i></summary><div class="theme-group-body"><p class="small-note">${t('Wählst du bei einem Element eine Animation, beginnt sie mit diesen Werten. Danach kannst du sie dort einzeln ändern. Bestehende Animationen bleiben, wie sie sind.')}</p><label class="field"><span>${t('Beschleunigung')}</span><select data-field="settings.motionDefaultEase">${motionEases
    .map(([key, label]) => `<option value="${key}" ${key === p.motionDefaultEase ? 'selected' : ''}>${label}</option>`)
    .join(
      ''
    )}</select></label><label class="field motion-bounce" data-motion-default-bounce ${p.motionDefaultEase === 'spring' ? '' : 'hidden'}><span>${t('Federung')} <output data-motion-bounce-value>${p.motionDefaultBounce} %</output></span><input type="range" data-field="settings.motionDefaultBounce" value="${p.motionDefaultBounce}" min="0" max="80" step="1"></label>${field(
    t('Dauer (Millisekunden)'),
    'settings.motionDefaultDuration',
    p.motionDefaultDuration,
    'number',
    'min="0" max="10000" step="50"'
  )}<input type="hidden" data-field="settings.motionDefaultCurve" value="${p.motionDefaultCurve.join(',')}">${motionCurve(settingsSample(s), settingsFields)}</div></details>`;
}
export function syncMotionSettingControls(root, s) {
  const p = normalizeMotionSettings(s),
    bounce = root.querySelector('[data-motion-default-bounce]'),
    output = root.querySelector('[data-motion-bounce-value]'),
    curveInput = root.querySelector('[data-field="settings.motionDefaultCurve"]'),
    ease = root.querySelector('[data-field="settings.motionDefaultEase"]');
  if (bounce) bounce.hidden = p.motionDefaultEase !== 'spring';
  if (output) output.textContent = `${p.motionDefaultBounce} %`;
  if (curveInput) curveInput.value = p.motionDefaultCurve.join(',');
  if (ease && ease.value !== p.motionDefaultEase) ease.value = p.motionDefaultEase;
  syncCurve(root, settingsSample(s), settingsFields);
}
