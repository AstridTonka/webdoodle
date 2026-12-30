import {t} from './i18n.mjs';
import {weekdayNames, weekdayShort, federalStates, timeZones, normalizeOpeningHours, germanHolidays} from './opening-hours.mjs';

const esc = value =>
  String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const check = (label, path, checked) =>
  `<label class="config-check"><input type="checkbox" data-hours="${path}" ${checked ? 'checked' : ''}> ${label}</label>`;

// One week plan: per day open/closed, one or two time ranges (e.g. with a lunch break).
function weekEditor(week, target) {
  return `<div class="hours-week" data-hours-week="${target}">${week
    .map((entry, index) => {
      const ranges = entry.ranges
        .map(
          (range, r) =>
            `<span class="hours-range"><input type="time" step="900" value="${range.from}" data-hours="${target}.${index}.ranges.${r}.from" aria-label="${t('{label}: von', {label: weekdayNames[index]})}"><span aria-hidden="true">–</span><input type="time" step="900" value="${range.to}" data-hours="${target}.${index}.ranges.${r}.to" aria-label="${t('{label}: bis', {label: weekdayNames[index]})}">${r ? `<button type="button" class="icon-button" data-hours-action="remove-range" data-hours-target="${target}" data-day="${index}" aria-label="${t('{label}: zweiten Zeitraum entfernen', {label: weekdayNames[index]})}">×</button>` : ''}</span>`
        )
        .join('');
      return `<div class="hours-day${entry.closed ? ' is-closed' : ''}"><label class="hours-day-name"><input type="checkbox" data-hours="${target}.${index}.open" ${entry.closed ? '' : 'checked'}> ${weekdayShort[index]}</label>${
        entry.closed
          ? `<span class="hours-closed">${t('geschlossen')}</span>`
          : `<div class="hours-ranges">${ranges}${entry.ranges.length < 2 ? `<button type="button" class="hours-add" data-hours-action="add-range" data-hours-target="${target}" data-day="${index}" title="${t('Zweiter Zeitraum, z. B. nach der Mittagspause')}">${t('+ Pause')}</button>` : ''}</div>`
      }</div>`;
    })
    .join(
      ''
    )}<div class="hours-copy"><button type="button" class="btn btn-outline" data-hours-action="copy-weekdays" data-hours-target="${target}">${t('Montag auf Mo–Fr übernehmen')}</button><button type="button" class="btn btn-outline" data-hours-action="copy-all" data-hours-target="${target}">${t('Montag auf alle Tage')}</button></div></div>`;
}
const dayMonthInput = value => `${value.slice(3, 5)}.${value.slice(0, 2)}.`;
// 24/31 December: normal hours, closed, or own hours.
function eveEditor(label, key, eve) {
  return `<div class="hours-eve"><label class="field"><span>${label}</span><select data-hours="${key}.mode">${[
    ['normal', t('Normale Öffnungszeiten')],
    ['closed', t('Geschlossen')],
    ['custom', t('Eigene Zeiten')]
  ]
    .map(([value, text]) => `<option value="${value}" ${eve.mode === value ? 'selected' : ''}>${text}</option>`)
    .join('')}</select></label>${
    eve.mode === 'custom'
      ? `<div class="hours-ranges">${eve.ranges
          .map(
            (range, r) =>
              `<span class="hours-range"><input type="time" step="900" value="${range.from}" data-hours="${key}.ranges.${r}.from" aria-label="${t('{label}: von', {label})}"><span aria-hidden="true">–</span><input type="time" step="900" value="${range.to}" data-hours="${key}.ranges.${r}.to" aria-label="${t('{label}: bis', {label})}"></span>`
          )
          .join('')}</div>`
      : ''
  }</div>`;
}

export function openingHoursControls(input, {field, today = new Date()} = {}) {
  const e = normalizeOpeningHours(input);
  const year = today.getFullYear(),
    nextHolidays = e.hoursState
      ? [...germanHolidays(year, e.hoursState), ...germanHolidays(year + 1, e.hoursState)]
          .filter(([date]) => date >= today.toISOString().slice(0, 10))
          .slice(0, 4)
          .map(([date, name]) => `${date.slice(8, 10)}.${date.slice(5, 7)}. ${name}`)
          .join(' · ')
      : '';
  const special = e.hoursSpecial
    .map(
      (entry, index) =>
        `<div class="hours-special"><div class="hours-special-dates"><input type="date" value="${entry.from}" data-hours="special.${index}.from" aria-label="${t('Von')}"><span aria-hidden="true">–</span><input type="date" value="${entry.to}" data-hours="special.${index}.to" aria-label="${t('Bis')}"><button type="button" class="icon-button" data-hours-action="remove-special" data-index="${index}" aria-label="${t('Sonderzeit entfernen')}">×</button></div><input type="text" value="${esc(entry.label)}" data-hours="special.${index}.label" placeholder="${t('z. B. Betriebsferien')}" maxlength="80" aria-label="${t('Bezeichnung')}">${check(t('Geschlossen'), `special.${index}.closed`, entry.closed)}${
          entry.closed
            ? ''
            : `<span class="hours-range"><input type="time" step="900" value="${entry.ranges[0].from}" data-hours="special.${index}.ranges.0.from" aria-label="${t('Von')}"><span aria-hidden="true">–</span><input type="time" step="900" value="${entry.ranges[0].to}" data-hours="special.${index}.ranges.0.to" aria-label="${t('Bis')}"></span>`
        }</div>`
    )
    .join('');
  return `${field(t('Überschrift'), 'element.hoursTitle', e.hoursTitle, 'text')}
<div class="panel-section-label">${t('WOCHENPLAN')}</div>${weekEditor(e.hoursWeek, 'week')}
<div class="panel-section-label">${t('STANDORT')}</div><label class="field"><span>${t('Zeitzone der Öffnungszeiten')}</span><select data-hours="timeZone">${timeZones
    .map(([zone, label]) => `<option value="${zone}" ${zone === e.hoursTimeZone ? 'selected' : ''}>${label}</option>`)
    .join('')}</select></label><p class="small-note">${t('Die Uhr stellt sich immer automatisch auf Sommer- und Winterzeit um – auch für Besucher aus anderen Zeitzonen.')}</p>
<div class="panel-section-label">${t('SOMMERÖFFNUNGSZEITEN')}</div>${check(t('Im Sommer andere Öffnungszeiten'), 'summerEnabled', e.hoursSummerEnabled)}${
    e.hoursSummerEnabled
      ? `<div class="hours-season"><span class="quick-label">${t('Gelten')}</span><label class="config-check"><input type="radio" name="hours-summer-mode" data-hours="summerMode" value="dst" ${e.hoursSummerMode === 'dst' ? 'checked' : ''}> ${t('Ende März bis Ende Oktober (wie die Sommerzeit)')}</label><label class="config-check"><input type="radio" name="hours-summer-mode" data-hours="summerMode" value="range" ${e.hoursSummerMode === 'range' ? 'checked' : ''}> ${t('In einem eigenen Zeitraum, jedes Jahr')}</label>${
          e.hoursSummerMode === 'range'
            ? `<div class="hours-special-dates"><input type="text" value="${dayMonthInput(e.hoursSummerFrom)}" data-hours="summerFrom" placeholder="${t('TT.MM.')}" aria-label="${t('Sommer von (TT.MM.)')}" pattern="\\d{1,2}\\.\\d{1,2}\\.?"><span aria-hidden="true">–</span><input type="text" value="${dayMonthInput(e.hoursSummerTo)}" data-hours="summerTo" placeholder="${t('TT.MM.')}" aria-label="${t('Sommer bis (TT.MM.)')}" pattern="\\d{1,2}\\.\\d{1,2}\\.?"></div>`
            : ''
        }${weekEditor(e.hoursSummerWeek, 'summerWeek')}<button type="button" class="btn btn-wide btn-quiet" data-hours-action="summer-copy">${t('Reguläre Zeiten übernehmen')}</button></div>`
      : ''
  }
<div class="panel-section-label">${t('FEIERTAGE')}</div><label class="field"><span>${t('Bundesland (gesetzliche Feiertage in Deutschland)')}</span><select data-hours="state">${federalStates
    .map(([code, label]) => `<option value="${code}" ${code === e.hoursState ? 'selected' : ''}>${label}</option>`)
    .join('')}</select></label>${
    e.hoursState
      ? check(t('An gesetzlichen Feiertagen geschlossen'), 'holidaysClosed', e.hoursHolidaysClosed) + (nextHolidays ? `<p class="small-note">${t('Nächste Feiertage:')} ${esc(nextHolidays)}</p>` : '')
      : `<p class="small-note">${t('Feiertage werden für jedes Jahr automatisch berechnet, auch Ostern, Pfingsten und Fronleichnam.')}</p>`
  }${eveEditor('Heiligabend (24.12.)', 'christmasEve', e.hoursChristmasEve)}${eveEditor('Silvester (31.12.)', 'newYearsEve', e.hoursNewYearsEve)}
<div class="panel-section-label">${t('SONDERZEITEN')}</div><p class="small-note">${t('Betriebsferien, Brückentage, Schulferien mit anderen Zeiten …')}</p>${special}<button type="button" class="btn btn-wide btn-soft" data-hours-action="add-special" ${e.hoursSpecial.length >= 30 ? 'disabled' : ''}>${t('+ Sonderzeit hinzufügen')}</button>
<div class="panel-section-label">${t('ANZEIGE')}</div>${check(t('„Jetzt geöffnet / geschlossen“ anzeigen'), 'showStatus', e.hoursShowStatus)}${check(t('Kommende Feiertage und Sonderzeiten anzeigen'), 'showUpcoming', e.hoursShowUpcoming)}${check(t('Gleiche Tage zusammenfassen (Mo – Fr)'), 'compact', e.hoursCompact)}<p class="small-note">${t('Alle Zeiten gelten in deutscher Zeit; die Umstellung auf Sommer- und Winterzeit geschieht automatisch.')}</p>`;
}

const keys = {
  summerEnabled: 'hoursSummerEnabled',
  summerMode: 'hoursSummerMode',
  summerFrom: 'hoursSummerFrom',
  summerTo: 'hoursSummerTo',
  state: 'hoursState',
  holidaysClosed: 'hoursHolidaysClosed',
  timeZone: 'hoursTimeZone',
  showStatus: 'hoursShowStatus',
  showUpcoming: 'hoursShowUpcoming',
  compact: 'hoursCompact'
};
const listKey = {week: 'hoursWeek', summerWeek: 'hoursSummerWeek', special: 'hoursSpecial'};
const toMonthDay = value => {
  const match = /^(\d{1,2})\.(\d{1,2})\.?$/.exec(String(value).trim());
  return match ? `${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}` : '';
};

// Applies one edit to an element (pure, for the editor binding and tests).
export function applyOpeningHoursEdit(e, {path, value, checked, action, target, day, index}) {
  const data = normalizeOpeningHours(e);
  if (action) {
    const week = data[listKey[target]];
    if (action === 'add-range' && week?.[day] && week[day].ranges.length < 2) week[day].ranges.push({from: '14:00', to: '18:00'});
    if (action === 'remove-range' && week?.[day]) week[day].ranges = week[day].ranges.slice(0, 1);
    if (action === 'copy-weekdays' && week) for (let i = 1; i < 5; i++) week[i] = structuredClone(week[0]);
    if (action === 'copy-all' && week) for (let i = 1; i < 7; i++) week[i] = structuredClone(week[0]);
    if (action === 'summer-copy') data.hoursSummerWeek = structuredClone(data.hoursWeek);
    if (action === 'add-special') {
      const today = new Date().toISOString().slice(0, 10);
      data.hoursSpecial.push({from: today, to: today, label: '', closed: true, ranges: [{from: '10:00', to: '14:00'}]});
    }
    if (action === 'remove-special') data.hoursSpecial.splice(index, 1);
  } else if (path) {
    const [head, ...rest] = path.split('.');
    if (['christmasEve', 'newYearsEve'].includes(head)) {
      const eve = data[head === 'christmasEve' ? 'hoursChristmasEve' : 'hoursNewYearsEve'],
        [field, rangeIndex, rangeField] = rest;
      if (field === 'mode') eve.mode = value;
      else if (field === 'ranges' && eve.ranges[Number(rangeIndex)]) eve.ranges[Number(rangeIndex)][rangeField] = value;
    } else if (keys[head]) {
      const key = keys[head];
      data[key] = typeof data[key] === 'boolean' ? checked === true : ['summerFrom', 'summerTo'].includes(head) ? toMonthDay(value) || data[key] : value;
    } else if (listKey[head]) {
      const [position, field, rangeIndex, rangeField] = rest,
        entry = data[listKey[head]][Number(position)];
      if (!entry) return Object.assign(e, data);
      if (field === 'open') entry.closed = checked !== true;
      else if (field === 'closed') entry.closed = checked === true;
      else if (field === 'ranges' && entry.ranges[Number(rangeIndex)]) entry.ranges[Number(rangeIndex)][rangeField] = value;
      else if (['from', 'to', 'label'].includes(field)) entry[field] = value;
    }
  }
  return Object.assign(e, normalizeOpeningHours(data));
}

export function bindOpeningHoursEditor(doc, api) {
  const run = details =>
    api.mutate(() => {
      const e = api.element();
      if (e?.type === 'hours') applyOpeningHoursEdit(e, details);
    });
  doc.addEventListener('change', event => {
    const input = event.target.closest?.('#inspector [data-hours]');
    if (!input) return;
    if (input.type === 'radio' && !input.checked) return;
    run({path: input.dataset.hours, value: input.value, checked: input.checked});
  });
  doc.addEventListener('click', event => {
    const button = event.target.closest?.('#inspector [data-hours-action]');
    if (!button) return;
    event.preventDefault();
    run({action: button.dataset.hoursAction, target: button.dataset.hoursTarget, day: Number(button.dataset.day), index: Number(button.dataset.index)});
  });
}
