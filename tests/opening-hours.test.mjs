import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {makeElement, makeSection, newProject, normalizeProject, renderPage, websiteFiles, catalog} from '../builder/core.mjs';
import {germanHolidays, summerTime, hoursEngine, normalizeOpeningHours, openingStatus, upcomingExceptions, dayInfo, renderOpeningHours, bindOpeningHours} from '../builder/opening-hours.mjs';
import {applyOpeningHoursEdit, openingHoursControls} from '../builder/opening-hours-ui.mjs';
import {paletteMarkup} from '../builder/palette.mjs';

const esc = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const at = (y, m, d, hh = 12, mm = 0) => ({y, m, d, minutes: hh * 60 + mm});

test('German public holidays are computed per federal state, including the moving feasts', () => {
  const bavaria = germanHolidays(2026, 'BY');
  assert.equal(bavaria.get('2026-04-03'), 'Karfreitag');
  assert.equal(bavaria.get('2026-04-06'), 'Ostermontag');
  assert.equal(bavaria.get('2026-05-14'), 'Christi Himmelfahrt');
  assert.equal(bavaria.get('2026-05-25'), 'Pfingstmontag');
  assert.equal(bavaria.get('2026-06-04'), 'Fronleichnam');
  assert.equal(bavaria.get('2026-01-06'), 'Heilige Drei Könige');
  assert.equal(bavaria.get('2026-11-01'), 'Allerheiligen');
  assert.equal(bavaria.has('2026-10-31'), false, 'no Reformation Day in Bavaria');
  const hamburg = germanHolidays(2026, 'HH');
  assert.equal(hamburg.get('2026-10-31'), 'Reformationstag');
  assert.equal(hamburg.has('2026-06-04'), false);
  assert.equal(germanHolidays(2026, 'SN').get('2026-11-18'), 'Buß- und Bettag');
  assert.equal(germanHolidays(2027, 'SN').get('2027-11-17'), 'Buß- und Bettag');
  assert.equal(germanHolidays(2026, 'BE').get('2026-03-08'), 'Internationaler Frauentag');
  assert.equal(germanHolidays(2026, 'TH').get('2026-09-20'), 'Weltkindertag');
  assert.equal(germanHolidays(2026, 'BB').get('2026-04-05'), 'Ostersonntag');
  assert.deepEqual(hoursEngine().easter(2027), {y: 2027, m: 3, d: 28});
  assert.deepEqual(hoursEngine().easter(2030), {y: 2030, m: 4, d: 21});
});

test('daylight saving time follows the last Sundays of March and October', () => {
  assert.equal(summerTime(2026, 3, 28), false);
  assert.equal(summerTime(2026, 3, 29), true);
  assert.equal(summerTime(2026, 10, 24), true);
  assert.equal(summerTime(2026, 10, 25), false);
  assert.equal(summerTime(2027, 3, 28), true);
  // "Now" is read in German time, also in another time zone.
  const now = hoursEngine().berlinNow(new Date('2026-07-01T22:30:00Z'));
  assert.deepEqual(now, {y: 2026, m: 7, d: 2, minutes: 30}, 'summer: UTC+2');
  assert.deepEqual(hoursEngine().berlinNow(new Date('2026-12-01T22:30:00Z')), {y: 2026, m: 12, d: 1, minutes: 23 * 60 + 30}, 'winter: UTC+1');
});

test('the day plan uses special periods, holidays, 24/31 December and summer hours in that order', () => {
  const cfg = normalizeOpeningHours({
    hoursState: 'NW',
    hoursSummerEnabled: true,
    hoursChristmasEveClosed: true,
    hoursSpecial: [{from: '2026-08-03', to: '2026-08-14', label: 'Betriebsferien', closed: true}, {from: '2026-12-23', to: '2026-12-23', label: 'Kurz geöffnet', closed: false, ranges: [{from: '10:00', to: '13:00'}]}]
  });
  assert.equal(dayInfo(cfg, 2026, 7, 1).ranges[0].to, '19:00', 'summer hours during DST');
  assert.equal(dayInfo(cfg, 2026, 12, 1).ranges[0].to, '18:00');
  assert.equal(dayInfo(cfg, 2026, 8, 5).reason, 'Betriebsferien');
  assert.equal(dayInfo(cfg, 2026, 6, 4).reason, 'Fronleichnam');
  assert.equal(dayInfo(cfg, 2026, 12, 24).reason, 'Heiligabend');
  assert.deepEqual(dayInfo(cfg, 2026, 12, 23).ranges, [{from: '10:00', to: '13:00'}]);
  const range = normalizeOpeningHours({hoursSummerEnabled: true, hoursSummerMode: 'range', hoursSummerFrom: '11-15', hoursSummerTo: '02-15'});
  assert.equal(hoursEngine().summerActive(range, 2027, 1, 10), true, 'a range over the turn of the year');
  assert.equal(hoursEngine().summerActive(range, 2027, 3, 10), false);
});

test('the status line says whether it is open now and when it opens next', () => {
  const cfg = normalizeOpeningHours({hoursState: 'BY', hoursWeek: [{ranges: [{from: '08:00', to: '12:00'}, {from: '14:00', to: '18:00'}]}, {}, {}, {}, {}, {}, {closed: true}]});
  // 30 November 2026 is a Monday (with a lunch break), Tuesday has the default hours.
  assert.equal(openingStatus(cfg, at(2026, 11, 30, 9)).text, 'Jetzt geöffnet · bis 12:00 Uhr');
  assert.equal(openingStatus(cfg, at(2026, 11, 30, 13)).text, 'Jetzt geschlossen · öffnet heute um 14:00 Uhr');
  assert.equal(openingStatus(cfg, at(2026, 11, 30, 19)).text, 'Jetzt geschlossen · öffnet morgen um 9:00 Uhr');
  assert.equal(openingStatus(cfg, at(2026, 12, 25, 10)).text, 'Heute geschlossen (1. Weihnachtstag) · öffnet am Montag um 8:00 Uhr');
  assert.equal(openingStatus(cfg, at(2026, 11, 30, 9)).open, true);
  const items = upcomingExceptions(normalizeOpeningHours({hoursState: 'BY', hoursSummerEnabled: true}), at(2026, 3, 10));
  assert.ok(items.some(item => item.text === 'Ab 29.03. gelten die Sommeröffnungszeiten'), 'the season switch is announced');
});

test('opening hours are stored safely and render as a compact table with the configuration for the live part', () => {
  const clean = normalizeOpeningHours({hoursWeek: [{ranges: [{from: '25:00', to: 'x'}]}], hoursState: 'XX', hoursSpecial: [{from: 'gestern', label: '<b>'}], hoursSummerFrom: '13-40'});
  assert.deepEqual(clean.hoursWeek[0].ranges, [{from: '09:00', to: '18:00'}]);
  assert.equal(clean.hoursState, '');
  assert.equal(clean.hoursSpecial.length, 0);
  assert.equal(clean.hoursSummerFrom, '06-15');
  const e = makeElement('hours', {hoursTitle: 'Zeiten </script><b>', hoursState: 'HE'}),
    doc = new JSDOM(renderOpeningHours(e, {esc})).window.document;
  assert.deepEqual([...doc.querySelectorAll('tbody th')].map(th => th.textContent), ['Mo – Fr', 'Samstag', 'Sonntag']);
  assert.match(doc.querySelector('.opening-hours-note').textContent, /Hessen/);
  assert.equal(JSON.parse(doc.querySelector('[data-hours-config]').textContent).hoursTitle, 'Zeiten </script><b>', 'the configuration survives inside the script tag');
  assert.doesNotMatch(renderOpeningHours(e, {esc}), /<\/script><b>/);
  const p = newProject();
  p.pages[0].sections = [makeSection('H', {elements: [e]})];
  assert.deepEqual(normalizeProject(p), p);
  const files = websiteFiles(p, readFileSync(new URL('../builder/site.css', import.meta.url), 'utf8'), '');
  assert.match(files['js/site.js'], /data-opening-hours/);
  assert.match(files['css/site.css'], /\.opening-hours-table/);
  const palette = new JSDOM(paletteMarkup(catalog)).window.document;
  assert.ok(palette.querySelector('[data-palette-group="components"] [data-type="hours"]'));
});

test('the live part marks today, the active season and the upcoming exceptions', () => {
  const e = makeElement('hours', {hoursState: 'BY', hoursSummerEnabled: true}),
    p = newProject();
  p.pages[0].sections = [makeSection('H', {elements: [e]})];
  const dom = new JSDOM(renderPage(p, p.pages[0])),
    doc = dom.window.document;
  const controller = bindOpeningHours(doc, hoursEngine(), {now: () => new Date('2026-12-21T09:00:00Z')});
  assert.equal(doc.querySelector('[data-hours-status]').textContent, 'Jetzt geöffnet · bis 18:00 Uhr');
  assert.equal(doc.querySelector('.opening-hours-table.is-active').dataset.hoursTable, 'regular');
  assert.equal(doc.querySelector('.is-today th').textContent, 'Mo – Fr');
  assert.match(doc.querySelector('[data-hours-upcoming]').textContent, /1\. Weihnachtstag/);
  controller.destroy();
  dom.window.close();
});

test('the editor changes days, copies Monday, adds breaks and special periods', () => {
  const e = makeElement('hours');
  applyOpeningHoursEdit(e, {path: 'week.0.ranges.0.from', value: '08:00'});
  applyOpeningHoursEdit(e, {action: 'add-range', target: 'week', day: 0});
  applyOpeningHoursEdit(e, {action: 'copy-weekdays', target: 'week'});
  assert.deepEqual(e.hoursWeek[4].ranges, [{from: '08:00', to: '18:00'}, {from: '14:00', to: '18:00'}]);
  assert.equal(e.hoursWeek[5].ranges[0].from, '10:00', 'Saturday stays');
  applyOpeningHoursEdit(e, {path: 'week.6.open', checked: true});
  assert.equal(e.hoursWeek[6].closed, false);
  applyOpeningHoursEdit(e, {path: 'summerEnabled', checked: true});
  applyOpeningHoursEdit(e, {path: 'summerMode', value: 'range'});
  applyOpeningHoursEdit(e, {path: 'summerFrom', value: '1.7.'});
  assert.equal(e.hoursSummerFrom, '07-01');
  applyOpeningHoursEdit(e, {action: 'add-special'});
  applyOpeningHoursEdit(e, {path: 'special.0.label', value: 'Inventur'});
  applyOpeningHoursEdit(e, {path: 'special.0.closed', checked: false});
  assert.equal(e.hoursSpecial[0].label, 'Inventur');
  assert.equal(e.hoursSpecial[0].closed, false);
  applyOpeningHoursEdit(e, {action: 'remove-special', index: 0});
  assert.equal(e.hoursSpecial.length, 0);
  const html = openingHoursControls({...e, hoursState: 'BY'}, {field: (label, key) => `<label><input data-field="${key}"></label>`, today: new Date('2026-12-01T12:00:00Z')});
  assert.match(html, /Nächste Feiertage: 25\.12\. 1\. Weihnachtstag/);
  assert.match(html, /data-hours-action="copy-weekdays"/);
});

test('location, 24/31 December with own hours and separate colors for title, days, times and status', async () => {
  const london = normalizeOpeningHours({hoursTimeZone: 'Europe/London'});
  assert.equal(london.hoursTimeZone, 'Europe/London');
  assert.equal(normalizeOpeningHours({hoursTimeZone: 'Mars/Olympus'}).hoursTimeZone, 'Europe/Berlin');
  assert.deepEqual(hoursEngine().berlinNow(new Date('2026-07-01T08:30:00Z'), 'Europe/London'), {y: 2026, m: 7, d: 1, minutes: 9 * 60 + 30}, 'British summer time');
  assert.deepEqual(hoursEngine().berlinNow(new Date('2026-07-01T08:30:00Z'), 'Europe/Berlin'), {y: 2026, m: 7, d: 1, minutes: 10 * 60 + 30});
  // Older projects: "closed" becomes the closed mode.
  assert.equal(normalizeOpeningHours({hoursChristmasEveClosed: true}).hoursChristmasEve.mode, 'closed');
  const cfg = normalizeOpeningHours({hoursChristmasEve: {mode: 'custom', ranges: [{from: '08:00', to: '14:00'}]}, hoursNewYearsEve: {mode: 'closed'}});
  assert.deepEqual(dayInfo(cfg, 2026, 12, 24).ranges, [{from: '08:00', to: '14:00'}]);
  assert.equal(dayInfo(cfg, 2026, 12, 24).reason, 'Heiligabend');
  assert.equal(dayInfo(cfg, 2026, 12, 31).closed, true);
  assert.equal(openingStatus(cfg, at(2026, 12, 24, 13)).text, 'Jetzt geöffnet · bis 14:00 Uhr');
  const e = makeElement('hours', {hoursChristmasEve: {mode: 'custom', ranges: [{from: '08:00', to: '14:00'}]}, hoursTitleColor: '#F28C28', hoursOpenColor: '#2e9e57', hoursDayColor: 'red; x'}),
    html = renderOpeningHours(e, {esc}),
    root = new JSDOM(html).window.document.querySelector('[data-opening-hours]');
  assert.equal(root.getAttribute('style'), '--hours-title-color:#f28c28;--hours-open-color:#2e9e57;', 'only valid colors become variables');
  assert.match(root.textContent, /Heiligabend: 08:00 – 14:00/);
  applyOpeningHoursEdit(e, {path: 'newYearsEve.mode', value: 'custom'});
  applyOpeningHoursEdit(e, {path: 'newYearsEve.ranges.0.to', value: '15:00'});
  assert.deepEqual(e.hoursNewYearsEve, {mode: 'custom', ranges: [{from: '09:00', to: '15:00'}]});
  applyOpeningHoursEdit(e, {path: 'timeZone', value: 'Europe/Vienna'});
  assert.equal(e.hoursTimeZone, 'Europe/Vienna');
  const {quickControls} = await import('../builder/inspector-quick.mjs');
  const labels = [...new JSDOM(quickControls(e, {settings: newProject().settings})).window.document.querySelectorAll('.quick-label')].map(l => l.textContent);
  for (const label of ['Titel', 'Wochentage', 'Uhrzeiten', 'Jetzt geöffnet', 'Geschlossen', 'Heute']) assert.ok(labels.includes(label), label);
  const css = readFileSync(new URL('../builder/site.css', import.meta.url), 'utf8');
  assert.match(css, /var\(--hours-open-color/);
  assert.match(css, /var\(--hours-day-color/);
});
