// Embeds builder/form-mailer/senden.php into a module so the synchronous website export can ship it.
// The English variant is derived from the same source with builder/form-mailer/senden.en.json, so the
// PHP logic exists only once. Every replacement must match exactly as often as listed.
import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

export function translateMailer(source, {replace}) {
  let result = source;
  for (const [german, english, count = 1] of replace) {
    if (english.includes("'") && !german.includes("'"))
      throw Error(`Apostroph in der englischen Fassung würde den PHP-String beenden: ${english}`);
    const found = result.split(german).length - 1;
    if (found !== count) throw Error(`Ersetzung ${found}× statt ${count}× gefunden: ${german.slice(0, 80)}`);
    result = result.split(german).join(english);
  }
  // Single-quoted PHP strings may only hold the quotes the German source already had.
  if (result.split("'").length !== source.split("'").length) throw Error('Die englische Fassung verändert die PHP-Anführungszeichen.');
  return result;
}

const read = file => readFile(new URL(`../builder/form-mailer/${file}`, import.meta.url), 'utf8');
// Run directly (npm run mailer:build); the tests import translateMailer only.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const german = (await read('senden.php')).replace(/\r\n/g, '\n'),
    english = translateMailer(german, JSON.parse(await read('senden.en.json')));
  await writeFile(
    new URL('../builder/form-mailer-source.mjs', import.meta.url),
    `// Generated from builder/form-mailer/senden.php (English: senden.en.json). Run npm run mailer:build after changes.\nexport const senderPHP=${JSON.stringify(german)};\nexport const senderPHPEnglish=${JSON.stringify(english)};\n`
  );
  console.log(`Formular-Mailer eingebettet: ${Buffer.byteLength(german)} Bytes (deutsch), ${Buffer.byteLength(english)} Bytes (englisch).`);
}
