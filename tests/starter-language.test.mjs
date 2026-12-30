// New content follows the studio language, the finished website follows its own language.
// Many defaults are built while the modules load, so the language is set before the import.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setStudioLanguage} from '../builder/i18n.mjs';

const read = file => readFileSync(new URL('../builder/' + file, import.meta.url), 'utf8');
setStudioLanguage('en', JSON.parse(read('lang/en.json')));
const {newProject, makeElement, makeSection, websiteFiles, normalizeProject} = await import('../builder/core.mjs'),
  {renderIcon} = await import('../builder/icons.mjs'),
  {hoursEngine, renderOpeningHours, openingHoursDefaults} = await import('../builder/opening-hours.mjs'),
  {htmlDefinitions} = await import('../builder/html-elements.mjs');

// Everything a visitor can see, hear or hover.
const visible = html => [
  html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' '),
  ...[...html.matchAll(/\s(?:aria-label|title|placeholder|alt|content)="([^"]*)"/g)].map(match => match[1])
].join(' ');
const german = /[äöüßÄÖÜ„]|\b(?:und|oder|das|dein|deine|wir|mit|Uhr|geschlossen|Startseite|Kontakt|Bild|Schließen|Abspielen|Beitrag|Eintrag|Spalte)\b/;
const esc = value => String(value).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

test('an English studio creates completely English websites', () => {
  const runtime = read('runtime.js'),
    types = ['heading', 'text', 'button', 'image', 'card', 'form', 'hero', 'slider', 'video', 'audio', 'icon', 'list', 'table', 'accordion', 'tabs', 'modal', 'content-slider', 'hours', 'download', 'pdf', 'embed', 'countdown', 'scene', 'news', ...htmlDefinitions.map(definition => definition.type)];
  for (const template of ['studio', 'blank']) {
    const project = newProject(template);
    if (template === 'blank') project.pages[0].sections = [makeSection(undefined, {elements: types.map((type, i) => makeElement(type, {row: i * 10 + 1}))})];
    const site = normalizeProject(project);
    assert.equal(site.settings.lang, 'en');
    const files = websiteFiles(site, '', runtime);
    for (const [name, content] of Object.entries(files).filter(([name]) => name.endsWith('.html')))
      assert.equal(german.exec(visible(content))?.[0], undefined, `${template}/${name}: ${visible(content).replace(/\s+/g, ' ').match(new RegExp('.{0,40}(?:' + german.source + ').{0,40}'))?.[0]}`);
    assert.ok(files['README.txt'] && !files['LIESMICH.txt'], 'the accompanying note is English');
    assert.doesNotMatch(files['README.txt'], /[äöüß„]/);
  }
});

test('a German website stays German in an English studio', () => {
  const project = newProject('studio');
  project.settings.lang = 'de';
  const files = websiteFiles(normalizeProject(project), '', read('runtime.js'));
  assert.ok(files['LIESMICH.txt'] && !files['README.txt']);
  assert.match(files['index.html'], /<html lang="de"/);
});

test('icons are silent for screen readers unless they are described', () => {
  const icon = {iconLibrary: 'material', iconName: 'home'};
  assert.match(renderIcon(icon), /aria-hidden="true"/);
  assert.doesNotMatch(renderIcon(icon), /aria-label/);
  assert.match(renderIcon(icon, {alt: 'To "home"'}), /role="img" aria-label="To &quot;home&quot;"/);
  assert.match(renderIcon(icon, {alt: '  '}), /aria-hidden="true"/);
});

test('opening hours speak the language of the page', () => {
  const plan = {...openingHoursDefaults(), hoursState: 'BY', hoursChristmasEve: {mode: 'closed'}, hoursSummerEnabled: true},
    english = renderOpeningHours(plan, {esc, lang: 'en'}),
    germanPage = renderOpeningHours({...plan, hoursTitle: 'Öffnungszeiten'}, {esc, lang: 'de'});
  assert.match(english, /Bavaria/);
  assert.equal(german.exec(visible(english))?.[0], undefined);
  assert.match(germanPage, /An gesetzlichen Feiertagen \(Bayern\) geschlossen\./);
  assert.match(germanPage, /Heiligabend: geschlossen/);
  const {status, upcoming} = hoursEngine(),
    now = {y: 2026, m: 12, d: 20, minutes: 12 * 60};
  assert.match(status({...plan, lang: 'en'}, now).text, /^Closed now/);
  assert.match(status(plan, now).text, /^Jetzt geschlossen/);
  assert.ok(upcoming({...plan, lang: 'en'}, now).some(entry => /Christmas/.test(entry.text)));
  assert.ok(upcoming(plan, now).some(entry => /Weihnacht/.test(entry.text)));
});

test('without a federal state the website does not mention public holidays', () => {
  for (const lang of ['de', 'en']) assert.doesNotMatch(visible(renderOpeningHours({...openingHoursDefaults(), hoursState: '', hoursHolidaysClosed: true}, {esc, lang})), /Feiertag|holiday/i);
});
