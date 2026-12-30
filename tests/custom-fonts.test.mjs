import test from 'node:test';
import assert from 'node:assert/strict';
import {customFontsCSS, isVariableFont, normalizeCustomFonts} from '../builder/custom-fonts.mjs';
import {availableFontWeights} from '../builder/google-fonts.mjs';

// Minimal sfnt header with a table directory: version, numTables, then 16-byte records.
const sfnt = (...tags) => {
  const bytes = new Uint8Array(12 + tags.length * 16);
  bytes.set([0, 1, 0, 0], 0);
  new DataView(bytes.buffer).setUint16(4, tags.length);
  tags.forEach((tag, i) =>
    bytes.set(
      [...tag].map(char => char.charCodeAt(0)),
      12 + i * 16
    )
  );
  return bytes;
};

test('variable fonts are recognised and offer every weight', () => {
  assert.equal(isVariableFont(sfnt('cmap', 'fvar', 'glyf')), true);
  assert.equal(isVariableFont(sfnt('cmap', 'glyf')), false);
  assert.equal(isVariableFont(new Uint8Array(4)), false);
  const data = 'data:font/ttf;base64,AAEAAA==';
  const settings = {
    customFonts: [
      {id: 'var1', name: 'Outfit', data, variable: true},
      {id: 'stat1', name: 'Bold', data}
    ]
  };
  assert.deepEqual(availableFontWeights('custom-var1', settings), [100, 200, 300, 400, 500, 600, 700, 800, 900]);
  assert.deepEqual(availableFontWeights('custom-stat1', settings), [400]);
  const css = customFontsCSS(settings, ['custom-var1', 'custom-stat1']);
  assert.match(css, /RasterFont_var1";src:url\("data:font\/ttf;base64,AAEAAA=="\);font-weight:100 900;/);
  assert.doesNotMatch(css.split('RasterFont_stat1')[1], /font-weight/);
  // Only a real boolean survives normalisation.
  assert.equal(normalizeCustomFonts([{id: 'x1', data, variable: 'yes'}])[0].variable, undefined);
});

test('uploaded fonts are named after their family, static files after their full name', async () => {
  const {fontFamilyName} = await import('../builder/custom-fonts.mjs');
  // name table with family (1), full name (4) and typographic family (16) as UTF-16BE records.
  const names = [
    [1, 'Demo'],
    [4, 'Demo Bold'],
    [16, 'Demo Family']
  ];
  const strings = names.map(([, text]) => [...text].flatMap(char => [0, char.charCodeAt(0)]));
  const tableStart = 12 + 16,
    headerSize = 6 + names.length * 12;
  const bytes = new Uint8Array(tableStart + headerSize + strings.reduce((sum, s) => sum + s.length, 0));
  const view = new DataView(bytes.buffer);
  bytes.set([0, 1, 0, 0]);
  view.setUint16(4, 1);
  bytes.set(
    [...'name'].map(char => char.charCodeAt(0)),
    12
  );
  view.setUint32(12 + 8, tableStart);
  view.setUint16(tableStart + 2, names.length);
  view.setUint16(tableStart + 4, headerSize);
  let offset = 0;
  names.forEach(([id], i) => {
    const record = tableStart + 6 + i * 12;
    view.setUint16(record, 3);
    view.setUint16(record + 6, id);
    view.setUint16(record + 8, strings[i].length);
    view.setUint16(record + 10, offset);
    bytes.set(strings[i], tableStart + headerSize + offset);
    offset += strings[i].length;
  });
  assert.equal(fontFamilyName(bytes, {variable: true}), 'Demo Family');
  assert.equal(fontFamilyName(bytes), 'Demo Bold');
  assert.equal(fontFamilyName(new Uint8Array(8)), '');
});
