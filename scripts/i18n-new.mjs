// Starts a new studio language: creates builder/lang/<code>.json with every text still empty and
// registers the language in builder/i18n.mjs. Untranslated texts show English until they are filled in.
// npm run i18n:new -- fr "Français"
import {access, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));

export function registerLanguage(source, code, name) {
  if (!/^[a-z]{2,3}$/.test(code || '')) throw Error('Language code missing: two or three lower-case letters, e.g. fr. / Sprachkürzel fehlt, z. B. fr.');
  if (!name?.trim() || /[<>"'\\`]/.test(name)) throw Error('Language name missing, e.g. "Français". / Name der Sprache fehlt, z. B. "Français".');
  const list = /(export const studioLanguages = \[\r?\n)([\s\S]*?)(\r?\n\];)/.exec(source);
  if (!list) throw Error('studioLanguages not found in builder/i18n.mjs.');
  if (list[2].includes(`['${code}',`)) throw Error(`${code} is already registered. / ${code} ist bereits eingetragen.`);
  return source.replace(list[0], () => `${list[1]}${list[2]},${list[1].endsWith('\r\n') ? '\r\n' : '\n'}  ['${code}', '${name.trim()}']${list[3]}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  try {
    const [code, name] = process.argv.slice(2),
      registry = path.join(root, 'builder', 'i18n.mjs'),
      next = registerLanguage(await readFile(registry, 'utf8'), code, name),
      target = path.join(root, 'builder', 'lang', `${code}.json`);
    if (await access(target).then(() => true, () => false)) throw Error(`${target} already exists. / existiert bereits.`);
    const texts = Object.keys(JSON.parse(await readFile(path.join(root, 'builder', 'lang', 'de.json'), 'utf8')));
    await writeFile(target, JSON.stringify(Object.fromEntries(texts.map(text => [text, ''])), null, 2) + '\n');
    await writeFile(registry, next);
    console.log(`builder/lang/${code}.json: ${texts.length} texts to translate. The left side is German, builder/lang/en.json has the English wording.`);
  } catch (error) {
    process.stderr.write(error.message + '\n');
    process.exitCode = 1;
  }
