// Collects every studio text written as t('…') into builder/lang/de.json (the German source, one entry
// per text) and updates the other language files: new texts are added with an empty translation (the
// studio then shows English or German), texts no longer used are removed, existing translations stay.
// node scripts/i18n-extract.mjs          update the files and list what is missing
// node scripts/i18n-extract.mjs --check  only check that de.json is up to date (used by the tests)
import {readdir, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url)),
  builder = path.join(root, 'builder'),
  langDir = path.join(builder, 'lang');

// t('…'), t("…") and t(`…`) without ${…}: the text must be written out so it can be translated.
const call = /(?<![\w$.])t\(\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|`((?:\\.|[^`\\$])*)`)\s*[,)]/g;
const unescape = text => text.replace(/\\(u\{?[\da-f]+\}?|.)/gi, (_, c) => ({n: '\n', t: '\t', "'": "'", '"': '"', '`': '`', '\\': '\\'})[c] ?? (c[0].toLowerCase() === 'u' ? String.fromCodePoint(parseInt(c.replace(/[u{}]/gi, ''), 16)) : c));

export async function studioTexts() {
  const texts = new Set();
  const files = [];
  // scripts/online holds the few parts that replace local features in the online studio.
  for (const dir of [builder, path.join(root, 'scripts', 'online')])
    for (const name of (await readdir(dir)).filter(name => name.endsWith('.mjs')).sort()) files.push(path.join(dir, name));
  for (const file of files) {
    // Comment lines (examples in explanations) are not studio texts.
    const source = (await readFile(file, 'utf8'))
      .split('\n')
      .filter(line => !/^\s*(\/\/|\*|\/\*)/.test(line))
      .join('\n');
    for (const match of source.matchAll(call)) texts.add(unescape(match[1] ?? match[2] ?? match[3]));
  }
  return [...texts].sort((a, b) => a.localeCompare(b, 'de'));
}
// Texts also end up inside '…' in styles, so apostrophes are always typographic: visitor’s, l’image.
const typographic = (text, key) => (key.includes("'") ? text : text.replace(/(?<=\p{L})'/gu, '’'));
const sorted = entries => Object.fromEntries([...entries].sort(([a], [b]) => a.localeCompare(b, 'de')));
const json = value => JSON.stringify(value, null, 2) + '\n';

export async function extract({check = false} = {}) {
  const texts = await studioTexts(),
    german = json(Object.fromEntries(texts.map(text => [text, text.split('##')[0]]))),
    current = await readFile(path.join(langDir, 'de.json'), 'utf8').catch(() => '');
  if (check) return {upToDate: current === german, count: texts.length};
  await writeFile(path.join(langDir, 'de.json'), german);
  const report = [];
  for (const file of (await readdir(langDir)).filter(name => name.endsWith('.json') && name !== 'de.json')) {
    const target = path.join(langDir, file),
      old = JSON.parse(await readFile(target, 'utf8')),
      next = sorted(texts.map(text => [text, typeof old[text] === 'string' ? typographic(old[text], text) : ''])),
      missing = texts.filter(text => !next[text]);
    await writeFile(target, json(next));
    report.push(`${file}: ${texts.length - missing.length} von ${texts.length} übersetzt${missing.length ? `, offen u. a.: ${missing.slice(0, 5).map(text => `„${text}“`).join(', ')}` : ''}`);
  }
  return {count: texts.length, report};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check'),
    result = await extract({check});
  if (check) {
    console.log(result.upToDate ? `Sprachdatei aktuell (${result.count} Texte).` : 'builder/lang/de.json ist veraltet: npm run i18n:extract');
    process.exit(result.upToDate ? 0 : 1);
  }
  console.log(`${result.count} Studio-Texte in builder/lang/de.json.`);
  for (const line of result.report) console.log(line);
}
