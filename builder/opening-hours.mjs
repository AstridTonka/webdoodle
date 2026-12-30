import {t} from './i18n.mjs';
// Opening hours: a weekly plan, optional summer hours (during daylight saving time or a date range),
// German public holidays per federal state, special periods (company holidays …) and a live
// "open now" line. Everything is computed in German time (Europe/Berlin), so the clock change and
// visitors in other time zones are handled correctly.

// Names shown in the studio; the finished website has its own texts (see hoursEngine).
export const weekdayNames = [t('Montag'), t('Dienstag'), t('Mittwoch'), t('Donnerstag'), t('Freitag'), t('Samstag'), t('Sonntag')];
export const weekdayShort = [t('Mo'), t('Di'), t('Mi'), t('Do'), t('Fr'), t('Sa'), t('So')];
export const federalStates = [
  ['', t('Keine Feiertage berücksichtigen')],
  ['BW', t('Baden-Württemberg')],
  ['BY', t('Bayern')],
  ['BE', t('Berlin')],
  ['BB', t('Brandenburg')],
  ['HB', t('Bremen')],
  ['HH', t('Hamburg')],
  ['HE', t('Hessen')],
  ['MV', t('Mecklenburg-Vorpommern')],
  ['NI', t('Niedersachsen')],
  ['NW', t('Nordrhein-Westfalen')],
  ['RP', t('Rheinland-Pfalz')],
  ['SL', t('Saarland')],
  ['SN', t('Sachsen')],
  ['ST', t('Sachsen-Anhalt')],
  ['SH', t('Schleswig-Holstein')],
  ['TH', t('Thüringen')]
];
// Studio lists (federal states, time zones, colour labels) are translated; the runtime below is website code.
// Where the business is: its clock (incl. the automatic summer/winter time change) comes from here.
export const timeZones = [
  ['Europe/Berlin', t('Deutschland')],
  ['Europe/Vienna', t('Österreich')],
  ['Europe/Zurich', t('Schweiz')],
  ['Europe/Luxembourg', t('Luxemburg')],
  ['Europe/Amsterdam', t('Niederlande')],
  ['Europe/Brussels', t('Belgien')],
  ['Europe/Paris', t('Frankreich')],
  ['Europe/Rome', t('Italien')],
  ['Europe/Madrid', t('Spanien (Festland und Balearen)')],
  ['Atlantic/Canary', t('Kanarische Inseln')],
  ['Europe/Lisbon', t('Portugal')],
  ['Europe/London', t('Großbritannien')],
  ['Europe/Copenhagen', t('Dänemark')],
  ['Europe/Warsaw', t('Polen')],
  ['Europe/Prague', t('Tschechien')],
  ['Europe/Athens', t('Griechenland')]
];
export const hoursColorKeys = [
  ['hoursTitleColor', t('Titel'), '--hours-title-color'],
  ['hoursDayColor', t('Wochentage'), '--hours-day-color'],
  ['hoursTimeColor', t('Uhrzeiten'), '--hours-time-color'],
  ['hoursOpenColor', t('Jetzt geöffnet'), '--hours-open-color'],
  ['hoursClosedColor', t('Geschlossen'), '--hours-closed-color'],
  ['hoursTodayColor', t('Heute'), '--hours-today-color']
];
const day = (from, to) => ({closed: false, ranges: [{from, to}]});
const closedDay = () => ({closed: true, ranges: [{from: '09:00', to: '18:00'}]});
export const openingHoursDefaults = () => ({
  hoursTitle: t('Öffnungszeiten'),
  hoursWeek: [day('09:00', '18:00'), day('09:00', '18:00'), day('09:00', '18:00'), day('09:00', '18:00'), day('09:00', '18:00'), day('10:00', '14:00'), closedDay()],
  hoursSummerEnabled: false,
  hoursSummerMode: 'dst',
  hoursSummerFrom: '06-15',
  hoursSummerTo: '08-31',
  hoursSummerWeek: [day('09:00', '19:00'), day('09:00', '19:00'), day('09:00', '19:00'), day('09:00', '19:00'), day('09:00', '19:00'), day('10:00', '16:00'), closedDay()],
  hoursState: '',
  hoursHolidaysClosed: true,
  hoursTimeZone: 'Europe/Berlin',
  hoursChristmasEve: {mode: 'normal', ranges: [{from: '09:00', to: '14:00'}]},
  hoursNewYearsEve: {mode: 'normal', ranges: [{from: '09:00', to: '14:00'}]},
  ...Object.fromEntries(hoursColorKeys.map(([key]) => [key, ''])),
  hoursSpecial: [],
  hoursShowStatus: true,
  hoursShowUpcoming: true,
  hoursCompact: true
});

const time = value => (/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(String(value)) ? String(value) : '');
const isoDate = value => (/^\d{4}-\d{2}-\d{2}$/.test(String(value)) && !Number.isNaN(Date.parse(value)) ? String(value) : '');
const monthDay = (value, fallback) => {
  const match = /^(\d{2})-(\d{2})$/.exec(String(value));
  return match && Number(match[1]) >= 1 && Number(match[1]) <= 12 && Number(match[2]) >= 1 && Number(match[2]) <= 31 ? String(value) : fallback;
};
function normalizeDay(input, fallback) {
  const source = input && typeof input === 'object' ? input : fallback;
  const ranges = (Array.isArray(source.ranges) ? source.ranges : [])
    .slice(0, 2)
    .map(range => ({from: time(range?.from) || '09:00', to: time(range?.to) || '18:00'}));
  return {closed: source.closed === true, ranges: ranges.length ? ranges : [{from: '09:00', to: '18:00'}]};
}
function normalizeEve(input, legacyClosed) {
  const mode = ['normal', 'closed', 'custom'].includes(input?.mode) ? input.mode : legacyClosed === true ? 'closed' : 'normal';
  return {mode, ranges: normalizeDay(input, {ranges: [{from: '09:00', to: '14:00'}]}).ranges};
}
const hoursColor = value => (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(String(value ?? '').trim()) ? String(value).trim().toLowerCase() : '');
function normalizeWeek(input, fallback) {
  return fallback.map((entry, index) => normalizeDay(Array.isArray(input) ? input[index] : null, entry));
}
export function normalizeOpeningHours(input = {}) {
  const d = openingHoursDefaults();
  return {
    hoursTitle: String(input.hoursTitle ?? d.hoursTitle).slice(0, 120),
    hoursWeek: normalizeWeek(input.hoursWeek, d.hoursWeek),
    hoursSummerEnabled: input.hoursSummerEnabled === true,
    hoursSummerMode: input.hoursSummerMode === 'range' ? 'range' : 'dst',
    hoursSummerFrom: monthDay(input.hoursSummerFrom, d.hoursSummerFrom),
    hoursSummerTo: monthDay(input.hoursSummerTo, d.hoursSummerTo),
    hoursSummerWeek: normalizeWeek(input.hoursSummerWeek, d.hoursSummerWeek),
    hoursState: federalStates.some(([code]) => code === input.hoursState) ? input.hoursState : '',
    hoursHolidaysClosed: input.hoursHolidaysClosed !== false,
    hoursTimeZone: timeZones.some(([zone]) => zone === input.hoursTimeZone) ? input.hoursTimeZone : 'Europe/Berlin',
    // Older projects stored only "closed" (true/false) for 24 and 31 December.
    hoursChristmasEve: normalizeEve(input.hoursChristmasEve, input.hoursChristmasEveClosed),
    hoursNewYearsEve: normalizeEve(input.hoursNewYearsEve, input.hoursNewYearsEveClosed),
    ...Object.fromEntries(hoursColorKeys.map(([key]) => [key, hoursColor(input[key])])),
    hoursSpecial: (Array.isArray(input.hoursSpecial) ? input.hoursSpecial : [])
      .slice(0, 30)
      .map(entry => {
        const from = isoDate(entry?.from),
          to = isoDate(entry?.to) || from;
        return {
          from,
          to: to < from ? from : to,
          label: String(entry?.label ?? '').slice(0, 80),
          closed: entry?.closed !== false,
          ranges: normalizeDay(entry, {ranges: [{from: '10:00', to: '14:00'}]}).ranges
        };
      })
      .filter(entry => entry.from),
    hoursShowStatus: input.hoursShowStatus !== false,
    hoursShowUpcoming: input.hoursShowUpcoming !== false,
    hoursCompact: input.hoursCompact !== false
  };
}

// The calculation is one self-contained function: the editor imports it, and the exported website
// receives it as plain script text (no dependencies).
export function hoursEngine() {
  // Website texts in German and English; every other website language shows English.
  const words = {
    de: {
      days: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
      short: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
      closed: 'geschlossen',
      closedLabel: 'Geschlossen',
      specialHours: 'Sonderöffnungszeiten',
      christmasEve: 'Heiligabend',
      newYearsEve: 'Silvester',
      openUntil: 'Jetzt geöffnet · bis {time}',
      opensToday: 'Jetzt geschlossen · öffnet heute um {time}',
      opensLater: '{prefix} · öffnet {when} um {time}',
      tomorrow: 'morgen',
      on: 'am {day}',
      closedToday: 'Heute geschlossen ({reason})',
      closedNow: 'Jetzt geschlossen',
      closedForNow: 'Derzeit geschlossen',
      summerFrom: 'Ab {date} gelten die Sommeröffnungszeiten',
      regularFrom: 'Ab {date} gelten die regulären Öffnungszeiten',
      clock: '{time} Uhr',
      regular: 'Reguläre Öffnungszeiten',
      summerRange: 'Sommeröffnungszeiten ({from} – {to})',
      summerTime: 'Sommeröffnungszeiten (während der Sommerzeit, Ende März bis Ende Oktober)',
      holidaysClosed: 'An gesetzlichen Feiertagen ({state}) geschlossen.'
    },
    en: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      short: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      closed: 'closed',
      closedLabel: 'Closed',
      specialHours: 'Special opening hours',
      christmasEve: 'Christmas Eve',
      newYearsEve: 'New Year’s Eve',
      openUntil: 'Open now · until {time}',
      opensToday: 'Closed now · opens today at {time}',
      opensLater: '{prefix} · opens {when} at {time}',
      tomorrow: 'tomorrow',
      on: 'on {day}',
      closedToday: 'Closed today ({reason})',
      closedNow: 'Closed now',
      closedForNow: 'Currently closed',
      summerFrom: 'Summer opening hours apply from {date}',
      regularFrom: 'Regular opening hours apply from {date}',
      clock: '{time}',
      regular: 'Regular opening hours',
      summerRange: 'Summer opening hours ({from} – {to})',
      summerTime: 'Summer opening hours (during daylight saving time, late March to late October)',
      holidaysClosed: 'Closed on public holidays ({state}).'
    }
  };
  const holidayNames = {
    Neujahr: 'New Year’s Day',
    'Heilige Drei Könige': 'Epiphany',
    'Internationaler Frauentag': 'International Women’s Day',
    Karfreitag: 'Good Friday',
    Ostersonntag: 'Easter Sunday',
    Ostermontag: 'Easter Monday',
    'Tag der Arbeit': 'Labour Day',
    'Christi Himmelfahrt': 'Ascension Day',
    Pfingstsonntag: 'Whit Sunday',
    Pfingstmontag: 'Whit Monday',
    Fronleichnam: 'Corpus Christi',
    'Mariä Himmelfahrt': 'Assumption Day',
    Weltkindertag: 'World Children’s Day',
    'Tag der Deutschen Einheit': 'German Unity Day',
    Reformationstag: 'Reformation Day',
    Allerheiligen: 'All Saints’ Day',
    'Buß- und Bettag': 'Day of Repentance and Prayer',
    '1. Weihnachtstag': 'Christmas Day',
    '2. Weihnachtstag': 'Boxing Day'
  };
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const isGerman = lang => /^de(?:-|$)/i.test(String(lang || 'de'));
  const wordsFor = lang => (isGerman(lang) ? words.de : words.en);
  const say = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
  // 24 December: “24.12.” in German, “24 December” in English.
  const dayText = (day, month, lang) => (isGerman(lang) ? `${day}.${month}.` : `${Number(day)} ${months[Number(month) - 1]}`);
  const pad = n => String(n).padStart(2, '0'),
    iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`,
    utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d)),
    parts = date => ({y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate()}),
    shift = (y, m, d, n) => parts(utc(y, m, d + n)),
    weekday = (y, m, d) => (utc(y, m, d).getUTCDay() + 6) % 7,
    minutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
  // Gauss/Meeus: Easter Sunday in the Gregorian calendar.
  function easter(y) {
    const a = y % 19,
      b = Math.floor(y / 100),
      c = y % 100,
      d = Math.floor(b / 4),
      e = b % 4,
      f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30,
      i = Math.floor(c / 4),
      k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7,
      m = Math.floor((a + 11 * h + 22 * l) / 451),
      month = Math.floor((h + l - 7 * m + 114) / 31),
      dayOfMonth = ((h + l - 7 * m + 114) % 31) + 1;
    return {y, m: month, d: dayOfMonth};
  }
  // Public holidays in Germany for one federal state (statewide holidays only).
  function holidays(y, state) {
    const list = new Map(),
      add = (date, name, states) => {
        if (!states || states.includes(state)) list.set(iso(date.y, date.m, date.d), name);
      },
      e = easter(y),
      fromEaster = n => shift(e.y, e.m, e.d, n);
    add({y, m: 1, d: 1}, 'Neujahr');
    add({y, m: 1, d: 6}, 'Heilige Drei Könige', ['BW', 'BY', 'ST']);
    add({y, m: 3, d: 8}, 'Internationaler Frauentag', ['BE', 'MV']);
    add(fromEaster(-2), 'Karfreitag');
    add(e, 'Ostersonntag', ['BB']);
    add(fromEaster(1), 'Ostermontag');
    add({y, m: 5, d: 1}, 'Tag der Arbeit');
    add(fromEaster(39), 'Christi Himmelfahrt');
    add(fromEaster(49), 'Pfingstsonntag', ['BB']);
    add(fromEaster(50), 'Pfingstmontag');
    add(fromEaster(60), 'Fronleichnam', ['BW', 'BY', 'HE', 'NW', 'RP', 'SL']);
    add({y, m: 8, d: 15}, 'Mariä Himmelfahrt', ['SL']);
    add({y, m: 9, d: 20}, 'Weltkindertag', ['TH']);
    add({y, m: 10, d: 3}, 'Tag der Deutschen Einheit');
    add({y, m: 10, d: 31}, 'Reformationstag', ['BB', 'MV', 'SN', 'ST', 'TH', 'HB', 'HH', 'NI', 'SH']);
    add({y, m: 11, d: 1}, 'Allerheiligen', ['BW', 'BY', 'NW', 'RP', 'SL']);
    // Buß- und Bettag: the Wednesday before 23 November.
    const before = (weekday(y, 11, 23) - 2 + 7) % 7 || 7;
    add(shift(y, 11, 23, -before), 'Buß- und Bettag', ['SN']);
    add({y, m: 12, d: 25}, '1. Weihnachtstag');
    add({y, m: 12, d: 26}, '2. Weihnachtstag');
    return list;
  }
  const lastSunday = (y, m) => {
    const last = parts(utc(y, m + 1, 0));
    return last.d - ((weekday(last.y, last.m, last.d) + 1) % 7);
  };
  // Daylight saving time (Sommerzeit) in Germany: last Sunday of March to last Sunday of October.
  function summerTime(y, m, d) {
    const date = iso(y, m, d);
    return date >= iso(y, 3, lastSunday(y, 3)) && date < iso(y, 10, lastSunday(y, 10));
  }
  function summerActive(cfg, y, m, d) {
    if (!cfg.hoursSummerEnabled) return false;
    if (cfg.hoursSummerMode !== 'range') return summerTime(y, m, d);
    const md = `${pad(m)}-${pad(d)}`,
      from = cfg.hoursSummerFrom,
      to = cfg.hoursSummerTo;
    return from <= to ? md >= from && md <= to : md >= from || md <= to;
  }
  // What applies on one day, in order of priority: special period, holiday, 24/31 Dec, summer, week.
  function dayInfo(cfg, y, m, d) {
    const w = wordsFor(cfg.lang),
      date = iso(y, m, d),
      wd = weekday(y, m, d),
      summer = summerActive(cfg, y, m, d),
      base = (summer ? cfg.hoursSummerWeek : cfg.hoursWeek)[wd],
      special = cfg.hoursSpecial.find(entry => date >= entry.from && date <= entry.to);
    if (special)
      return {date, weekday: wd, summer, closed: special.closed, ranges: special.closed ? [] : special.ranges, reason: special.label || (special.closed ? w.closedLabel : w.specialHours), special: true};
    const holiday = cfg.hoursState && cfg.hoursHolidaysClosed ? holidays(y, cfg.hoursState).get(date) : '';
    if (holiday) return {date, weekday: wd, summer, closed: true, ranges: [], reason: isGerman(cfg.lang) ? holiday : holidayNames[holiday] || holiday, special: true};
    // 24 and 31 December: normal hours, closed, or own hours (a strong day for many shops).
    const eve = m === 12 && d === 24 ? [cfg.hoursChristmasEve, w.christmasEve] : m === 12 && d === 31 ? [cfg.hoursNewYearsEve, w.newYearsEve] : null;
    if (eve && eve[0] && eve[0].mode !== 'normal')
      return {date, weekday: wd, summer, closed: eve[0].mode === 'closed', ranges: eve[0].mode === 'closed' ? [] : eve[0].ranges, reason: eve[1], special: true};
    return {date, weekday: wd, summer, closed: base.closed, ranges: base.closed ? [] : base.ranges, reason: '', special: false};
  }
  // "Now" at the business's location (German time by default), whatever the visitor's time zone;
  // the summer/winter time change comes with the time zone.
  function berlinNow(now = new Date(), timeZone = 'Europe/Berlin') {
    const values = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'})
        .formatToParts(now)
        .map(part => [part.type, part.value])
    );
    return {y: Number(values.year), m: Number(values.month), d: Number(values.day), minutes: Number(values.hour) * 60 + Number(values.minute)};
  }
  const dateText = (date, lang) => dayText(date.slice(8, 10), date.slice(5, 7), lang);
  function status(cfg, now = berlinNow()) {
    const w = wordsFor(cfg.lang),
      clock = value => say(w.clock, {time: `${Number(value.slice(0, 2))}:${value.slice(3, 5)}`});
    const today = dayInfo(cfg, now.y, now.m, now.d);
    for (const range of today.ranges) {
      const from = minutes(range.from),
        to = range.to === '24:00' ? 1440 : minutes(range.to);
      if (now.minutes >= from && now.minutes < to) return {open: true, text: say(w.openUntil, {time: clock(range.to)}), today};
    }
    const later = today.ranges.find(range => minutes(range.from) > now.minutes);
    if (later) return {open: false, text: say(w.opensToday, {time: clock(later.from)}), today};
    for (let n = 1; n <= 45; n++) {
      const date = shift(now.y, now.m, now.d, n),
        info = dayInfo(cfg, date.y, date.m, date.d);
      if (!info.ranges.length) continue;
      const when = n === 1 ? w.tomorrow : say(w.on, {day: n < 7 ? w.days[info.weekday] : dateText(info.date, cfg.lang)});
      const prefix = today.special && today.closed ? say(w.closedToday, {reason: today.reason}) : w.closedNow;
      return {open: false, text: say(w.opensLater, {prefix, when, time: clock(info.ranges[0].from)}), today};
    }
    return {open: false, text: w.closedForNow, today};
  }
  // Upcoming exceptions (holidays, special periods, 24/31 Dec, switch to/from summer hours).
  function upcoming(cfg, now = berlinNow(), days = 30, limit = 5) {
    const list = [],
      w = wordsFor(cfg.lang);
    let previous = dayInfo(cfg, now.y, now.m, now.d);
    for (let n = 1; n <= days && list.length < limit; n++) {
      const date = shift(now.y, now.m, now.d, n),
        info = dayInfo(cfg, date.y, date.m, date.d);
      if (info.summer !== previous.summer && cfg.hoursSummerEnabled)
        list.push({date: info.date, text: say(info.summer ? w.summerFrom : w.regularFrom, {date: dateText(info.date, cfg.lang)})});
      if (info.special && !(previous.special && previous.reason === info.reason))
        list.push({
          date: info.date,
          text: `${w.short[info.weekday]} ${dateText(info.date, cfg.lang)} ${info.closed ? w.closed : info.ranges.map(range => `${range.from}–${range.to}`).join(', ')} · ${info.reason}`
        });
      previous = info;
    }
    return list.slice(0, limit);
  }
  return {easter, holidays, summerTime, summerActive, dayInfo, berlinNow, status, upcoming, lastSunday, wordsFor, say, dayText, isGerman};
}

const engine = hoursEngine();
export const {holidays: germanHolidays, summerTime, dayInfo, status: openingStatus, upcoming: upcomingExceptions} = engine;
const {wordsFor, say, dayText, isGerman} = engine;
// Federal states as the website names them (the studio list above follows the studio language).
const stateNames = {
  BW: ['Baden-Württemberg'],
  BY: ['Bayern', 'Bavaria'],
  BE: ['Berlin'],
  BB: ['Brandenburg'],
  HB: ['Bremen'],
  HH: ['Hamburg'],
  HE: ['Hessen', 'Hesse'],
  MV: ['Mecklenburg-Vorpommern', 'Mecklenburg-Western Pomerania'],
  NI: ['Niedersachsen', 'Lower Saxony'],
  NW: ['Nordrhein-Westfalen', 'North Rhine-Westphalia'],
  RP: ['Rheinland-Pfalz', 'Rhineland-Palatinate'],
  SL: ['Saarland'],
  SN: ['Sachsen', 'Saxony'],
  ST: ['Sachsen-Anhalt', 'Saxony-Anhalt'],
  SH: ['Schleswig-Holstein'],
  TH: ['Thüringen', 'Thuringia']
};

const rangeText = ranges => ranges.map(range => `${range.from} – ${range.to}`).join(', ');
function weekRows(week, compact, w) {
  const rows = [];
  week.forEach((entry, index) => {
    const text = entry.closed ? w.closed : rangeText(entry.ranges),
      last = rows.at(-1);
    if (compact && last && last.text === text && last.days.at(-1) === index - 1) last.days.push(index);
    else rows.push({days: [index], text});
  });
  return rows;
}
function weekTable(week, {compact, label = '', kind = 'regular', esc, w}) {
  return `<table class="opening-hours-table" data-hours-table="${kind}">${label ? `<caption>${esc(label)}</caption>` : ''}<tbody>${weekRows(week, compact, w)
    .map(row => {
      const first = w.short[row.days[0]],
        last = w.short[row.days.at(-1)],
        name = row.days.length > 1 ? `${first} – ${last}` : w.days[row.days[0]];
      return `<tr data-hours-days="${row.days.join(',')}"><th scope="row">${name}</th><td>${esc(row.text)}</td></tr>`;
    })
    .join('')}</tbody></table>`;
}
const dateLabel = (value, lang) =>
  value ? dayText(value.slice(8, 10), value.slice(5, 7), lang) + (isGerman(lang) ? '' : ' ') + value.slice(0, 4) : '';
export function summerLabel(e, lang = 'de') {
  const w = wordsFor(lang),
    dayMonth = value => dayText(value.slice(3, 5), value.slice(0, 2), lang);
  return e.hoursSummerMode === 'range'
    ? say(w.summerRange, {from: dayMonth(e.hoursSummerFrom), to: dayMonth(e.hoursSummerTo)})
    : w.summerTime;
}
export function renderOpeningHours(input, {esc, lang = 'de'}) {
  const e = {...input, ...normalizeOpeningHours(input)},
    w = wordsFor(lang),
    state = isGerman(lang) ? stateNames[e.hoursState]?.[0] : stateNames[e.hoursState]?.at(-1);
  const config = JSON.stringify({...normalizeOpeningHours(e), ...(isGerman(lang) ? {} : {lang})}).replace(/</g, '\\u003c'),
    colors = hoursColorKeys
      .filter(([key]) => e[key])
      .map(([key, , variable]) => `${variable}:${e[key]};`)
      .join(''),
    eveNote = [
      [e.hoursChristmasEve, w.christmasEve],
      [e.hoursNewYearsEve, w.newYearsEve]
    ]
      .filter(([eve]) => eve.mode !== 'normal')
      .map(([eve, name]) => `${name}: ${eve.mode === 'closed' ? w.closed : rangeText(eve.ranges)}`)
      .join(' · ');
  const special = e.hoursSpecial.length
    ? `<ul class="opening-hours-special">${e.hoursSpecial
        .map(entry => `<li><strong>${esc(entry.label || (entry.closed ? w.closedLabel : w.specialHours))}</strong> ${dateLabel(entry.from, lang)}${entry.to !== entry.from ? ` – ${dateLabel(entry.to, lang)}` : ''}${entry.closed ? ` · ${w.closed}` : ` · ${esc(rangeText(entry.ranges))}`}</li>`)
        .join('')}</ul>`
    : '';
  return `<div class="opening-hours" data-opening-hours${colors ? ` style="${colors}"` : ''}>${e.hoursTitle ? `<h3 class="opening-hours-title">${esc(e.hoursTitle)}</h3>` : ''}${e.hoursShowStatus ? '<p class="opening-hours-status" data-hours-status hidden></p>' : ''}${weekTable(e.hoursWeek, {compact: e.hoursCompact, kind: 'regular', label: e.hoursSummerEnabled ? w.regular : '', esc, w})}${e.hoursSummerEnabled ? weekTable(e.hoursSummerWeek, {compact: e.hoursCompact, kind: 'summer', label: summerLabel(e, lang), esc, w}) : ''}${state && e.hoursHolidaysClosed ? `<p class="opening-hours-note">${esc(say(w.holidaysClosed, {state}))}</p>` : ''}${eveNote ? `<p class="opening-hours-note">${esc(eveNote)}</p>` : ''}${special}${e.hoursShowUpcoming ? '<ul class="opening-hours-upcoming" data-hours-upcoming hidden></ul>' : ''}<script type="application/json" data-hours-config>${config}</script></div>`;
}

// Live part (editor and website): status line, today's row, active season, upcoming exceptions.
export function bindOpeningHours(doc, engine, {now} = {}) {
  const timers = [];
  for (const root of doc.querySelectorAll('[data-opening-hours]')) {
    let cfg;
    try {
      cfg = JSON.parse(root.querySelector('[data-hours-config]')?.textContent || '{}');
    } catch {
      continue;
    }
    if (!Array.isArray(cfg.hoursWeek)) continue;
    const update = () => {
      const current = engine.berlinNow(now ? now() : new Date(), cfg.hoursTimeZone || 'Europe/Berlin'),
        result = engine.status(cfg, current),
        today = result.today;
      const line = root.querySelector('[data-hours-status]');
      if (line) {
        line.hidden = false;
        line.textContent = result.text;
        line.classList.toggle('is-open', result.open);
      }
      for (const table of root.querySelectorAll('[data-hours-table]')) {
        const active = (table.dataset.hoursTable === 'summer') === today.summer;
        table.classList.toggle('is-active', active || !cfg.hoursSummerEnabled);
        for (const row of table.querySelectorAll('[data-hours-days]'))
          row.classList.toggle('is-today', active && row.dataset.hoursDays.split(',').map(Number).includes(today.weekday));
      }
      const list = root.querySelector('[data-hours-upcoming]');
      if (list) {
        const items = engine.upcoming(cfg, current);
        list.hidden = !items.length;
        list.innerHTML = '';
        for (const item of items) {
          const li = doc.createElement('li');
          li.textContent = item.text;
          list.append(li);
        }
      }
    };
    update();
    // Refresh every minute so "open now" stays right over midnight and at closing time.
    const timer = doc.defaultView?.setInterval?.(update, 60000);
    if (timer) timers.push(timer);
  }
  return {destroy: () => timers.splice(0).forEach(timer => doc.defaultView?.clearInterval?.(timer))};
}
export const hoursRuntime = () => `(${bindOpeningHours.toString()})(document,(${hoursEngine.toString()})());\n`;
export const hasOpeningHours = project =>
  project.pages.some(page => page.sections.some(section => section.elements.some(e => e.type === 'hours')));
