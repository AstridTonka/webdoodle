// Studio language (not the language of the exported website).
// The German text in the code is the key: t('Projekt speichern'). Translations live in one text file per
// language, builder/lang/<code>.json, as {"German text": "Translation"}. A missing or empty translation
// shows the English text (in the English file itself: German), so nothing breaks while a language is
// incomplete. `npm run i18n:new -- fr "Français"` creates a new language. `npm run i18n:extract`
// collects every t('…') text into builder/lang/de.json and lists what each language still needs.
// One German word with two meanings gets a note behind ##, which is never shown: t('Links##Verweise').
// Only studio texts belong here: text that ends up on the website follows the website's own language.
export const studioLanguages = [
  ['de', 'Deutsch'],
  ['en', 'English']
];
export const studioLanguageKey = 'webdoodle-studio-language';
let language = 'de',
  dictionary = {},
  sources = new Map();

export function setStudioLanguage(code, entries = {}, fallback = {}) {
  language = studioLanguages.some(([id]) => id === code) ? code : 'de';
  const usable = map => Object.entries(map && typeof map === 'object' ? map : {}).filter(([, own]) => typeof own === 'string' && own);
  dictionary = language === 'de' ? {} : Object.fromEntries([...usable(fallback), ...usable(entries)]);
  sources = new Map();
  for (const [source, own] of Object.entries(dictionary)) if (!sources.has(own)) sources.set(own, source);
  return language;
}
export const studioLanguage = () => language;
const plain = text => (text.includes('##') ? text.slice(0, text.indexOf('##')) : text);
// {name} placeholders are filled from `values`: t('{count} Elemente', {count: 4}).
export function t(text, values) {
  const own = Object.hasOwn(dictionary, text) ? dictionary[text] : plain(text);
  return values ? own.replace(/\{(\w+)\}/g, (match, key) => (Object.hasOwn(values, key) ? String(values[key]) : match)) : own;
}
// The German key behind a translated text (or the text itself): lets code that recognises studio labels by
// their German wording, such as the context help, work in every language.
export const sourceText = text => plain(sources.get(text) || text);
export function saveStudioLanguage(code, storage = globalThis.localStorage) {
  try {
    storage?.setItem(studioLanguageKey, code);
  } catch {
    // Private mode: the studio simply starts in the browser's language next time.
  }
}
const known = code => studioLanguages.some(([id]) => id === code);
// Until somebody chooses a language: the first one the browser asks for that the studio speaks, otherwise English.
export function firstStudioLanguage(wanted = []) {
  for (const entry of wanted) {
    const code = String(entry || '').toLowerCase().split('-')[0];
    if (known(code)) return code;
  }
  return wanted.length ? 'en' : 'de';
}
// `linked` comes from a link such as studio/index.html?lang=en. An own choice in the studio always wins.
export async function loadStudioLanguage({storage = globalThis.localStorage, fetcher = globalThis.fetch, wanted = [], linked = ''} = {}) {
  let code = '';
  try {
    code = storage?.getItem(studioLanguageKey) || '';
  } catch {
    code = '';
  }
  if (!known(code) && known(linked)) saveStudioLanguage((code = linked), storage);
  if (!known(code)) code = firstStudioLanguage(wanted);
  if (code === 'de' || typeof fetcher !== 'function') return setStudioLanguage('de');
  const read = async id => {
    const response = await fetcher(new URL(`./lang/${id}.json`, import.meta.url));
    if (!response.ok) throw Error('missing');
    return response.json();
  };
  try {
    const [own, english] = await Promise.all([read(code), code === 'en' ? {} : read('en').catch(() => ({}))]);
    return setStudioLanguage(code, own, english);
  } catch {
    return setStudioLanguage('de');
  }
}
// In the browser studio the language is ready before any module that imports t() builds its texts
// (top-level await). In Node (tests, export scripts) there is no stored language: German.
if (globalThis.document && globalThis.localStorage) {
  const {navigator, location, document} = globalThis;
  await loadStudioLanguage({
    wanted: navigator?.languages?.length ? navigator.languages : [navigator?.language].filter(Boolean),
    linked: new URLSearchParams(location?.search || '').get('lang') || ''
  });
  document.documentElement.lang = language;
  // The online version has its own title and keeps it.
  if (document.title === 'webdoodle · Deine Website. Deine Regeln.') document.title = t('webdoodle · Deine Website. Deine Regeln.');
}
