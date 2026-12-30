import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {t, sourceText, setStudioLanguage, studioLanguage, loadStudioLanguage, firstStudioLanguage, saveStudioLanguage, studioLanguageKey, studioLanguages} from '../builder/i18n.mjs';
import {extract} from '../scripts/i18n-extract.mjs';
import {registerLanguage} from '../scripts/i18n-new.mjs';

const read = file => JSON.parse(readFileSync(new URL(`../builder/lang/${file}`, import.meta.url), 'utf8'));

test('studio texts come from the language file and fall back to German', () => {
  assert.equal(studioLanguage(), 'de', 'tests and export scripts run in German');
  assert.equal(t('Projekt speichern'), 'Projekt speichern');
  setStudioLanguage('en', {'Projekt speichern': 'Save project', Leer: ''});
  try {
    assert.equal(t('Projekt speichern'), 'Save project');
    assert.equal(t('Leer'), 'Leer', 'an empty translation shows German if there is no English either');
    assert.equal(t('Noch nicht übersetzt'), 'Noch nicht übersetzt', 'a missing translation shows German');
    assert.equal(sourceText('Save project'), 'Projekt speichern', 'a translated label leads back to its German key');
    assert.equal(sourceText('Eigener Text'), 'Eigener Text', 'unknown texts stay as they are');
  } finally {
    setStudioLanguage('de');
  }
  assert.equal(t('{count} Elemente', {count: 4}), '4 Elemente', 'placeholders are filled');
  assert.equal(t('Links##Verweise'), 'Links', 'the note behind ## is never shown');
  assert.equal(setStudioLanguage('xx', {}), 'de', 'unknown languages fall back to German');
});

test('the chosen studio language is stored and loaded from its text file', async () => {
  const storage = new Map(),
    store = {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)};
  saveStudioLanguage('en', store);
  assert.equal(storage.get(studioLanguageKey), 'en');
  const requested = [];
  const fetcher = async url => {
    requested.push(String(url));
    return {ok: true, json: async () => ({Vorschau: 'Preview'})};
  };
  try {
    assert.equal(await loadStudioLanguage({storage: store, fetcher}), 'en');
    assert.match(requested[0], /builder\/lang\/en\.json$/);
    assert.equal(t('Vorschau'), 'Preview');
    assert.equal(await loadStudioLanguage({storage: store, fetcher: async () => ({ok: false})}), 'de', 'a missing file keeps German');
    assert.equal(t('Vorschau'), 'Vorschau');
  } finally {
    setStudioLanguage('de');
  }
});

test('the language files are complete and up to date', async () => {
  const check = await extract({check: true});
  assert.ok(check.upToDate, 'builder/lang/de.json lists every t(…) text: run npm run i18n:extract');
  const german = read('de.json');
  for (const [code] of studioLanguages.filter(([code]) => code !== 'de')) {
    const other = read(`${code}.json`);
    assert.deepEqual(Object.keys(other).sort(), Object.keys(german).sort(), `${code}.json has the same texts as de.json`);
  }
  assert.ok(Object.values(read('en.json')).every(Boolean), 'every English text is translated');
});

// Translations are inserted into the studio's markup, so a language file must never bring its own markup.
test('translations keep placeholders and never add markup or quotes', () => {
  const marks = text => (text.match(/\{\w+\}|<[^>]*>/g) || []).sort(),
    count = (text, mark) => text.split(mark).length;
  for (const [code] of studioLanguages.filter(([code]) => code !== 'de'))
    for (const [key, value] of Object.entries(read(`${code}.json`)).filter(([, value]) => value)) {
      assert.deepEqual(marks(value), marks(key), `${code}: placeholders and tags stay: ${key}`);
      for (const mark of ['<', '>', '"', '`', "'", '\\']) assert.ok(count(value, mark) <= count(key, mark), `${code}: no additional ${mark} (use “ ” and ’): ${key}`);
    }
});

test('a language in progress shows English first, then German', () => {
  setStudioLanguage('en', {Speichern: '', Vorschau: 'Aperçu'}, {Speichern: 'Save', Vorschau: 'Preview'});
  try {
    assert.equal(t('Vorschau'), 'Aperçu');
    assert.equal(t('Speichern'), 'Save');
    assert.equal(t('Nirgends'), 'Nirgends');
    assert.equal(sourceText('Save'), 'Speichern');
  } finally {
    setStudioLanguage('de');
  }
});

test('the first start follows the browser, a link or the own choice', async () => {
  assert.equal(firstStudioLanguage(['de-AT', 'en']), 'de');
  assert.equal(firstStudioLanguage(['en-GB', 'de']), 'en');
  assert.equal(firstStudioLanguage(['xx-XX', 'de']), 'de');
  assert.equal(firstStudioLanguage(['xx']), 'en', 'unknown languages start in English');
  assert.equal(firstStudioLanguage([]), 'de');
  const storage = new Map(),
    store = {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)},
    fetcher = async () => ({ok: true, json: async () => ({Vorschau: 'Preview'})});
  try {
    assert.equal(await loadStudioLanguage({storage: store, fetcher, wanted: ['en-US']}), 'en');
    assert.equal(storage.size, 0, 'the browser language is not stored as a choice');
    assert.equal(await loadStudioLanguage({storage: store, fetcher, wanted: ['de'], linked: 'en'}), 'en');
    assert.equal(storage.get(studioLanguageKey), 'en');
    storage.set(studioLanguageKey, 'de');
    assert.equal(await loadStudioLanguage({storage: store, fetcher, wanted: ['en'], linked: 'en'}), 'de', 'the own choice wins');
    storage.clear();
    assert.equal(await loadStudioLanguage({storage: store, fetcher, wanted: ['de'], linked: '../evil'}), 'de');
  } finally {
    setStudioLanguage('de');
  }
});

test('a new language is registered with one command', () => {
  const source = readFileSync(new URL('../builder/i18n.mjs', import.meta.url), 'utf8');
  assert.match(registerLanguage(source, 'xx', 'Français'), /\],\r?\n  \['xx', 'Français'\]\r?\n\];/);
  assert.throws(() => registerLanguage(source, 'en', 'English'), /already/);
  assert.throws(() => registerLanguage(source, '../x', 'X'), /code/);
  assert.throws(() => registerLanguage(source, 'xx', "x'];alert(1)//"), /name/);
});
