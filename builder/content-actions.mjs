import {t} from './i18n.mjs';
import {tableAction} from './content-blocks-ui.mjs';
import {normalizeIcon} from './icons.mjs';
const bound = new WeakMap();
export function bindContentActions(doc, api) {
  bound.get(doc)?.();
  const click = event => {
    const button = event.target.closest('[data-list-style],[data-table-action],[data-icon-choose],[data-button-add]');
    if (!button) return;
    if (button.hasAttribute('data-button-add')) {
      event.preventDefault();
      event.stopPropagation();
      api.addButton?.(button.dataset.buttonAdd);
      return;
    }
    const owner = button.closest('[data-element]');
    if (owner) api.select(owner.dataset.element);
    const e = api.element();
    if (!e) return;
    event.preventDefault();
    event.stopPropagation();
    api.mutate(() => {
      if (button.hasAttribute('data-list-style') && e.type === 'list') e.listStyle = button.dataset.listStyle;
      if (button.hasAttribute('data-table-action') && e.type === 'table') tableAction(e, button.dataset.tableAction);
      if (button.hasAttribute('data-icon-choose')) {
        const prefix = button.dataset.iconPrefix || 'icon';
        Object.assign(e, normalizeIcon({...e, [prefix + 'Name']: button.dataset.iconChoose}, prefix));
      }
    });
  };
  doc.addEventListener('click', click, true);
  bound.set(doc, () => doc.removeEventListener('click', click, true));
}
export async function contentUploadType(file, kind) {
  const ext = String(file.name || '')
      .split('.')
      .at(-1)
      .toLowerCase(),
    types = {
      pdf: 'application/pdf',
      zip: 'application/zip',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      txt: 'text/plain',
      csv: 'text/csv',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      mp3: 'audio/mpeg',
      mp4: 'video/mp4',
      wav: 'audio/wav',
      webm: 'video/webm'
    };
  if (!file.size || file.size > (kind === 'document' ? 50 : 100) * 1024 * 1024)
    throw Error(t('Bitte eine Datei zwischen 1 Byte und {size} MB wählen.', {size: kind === 'document' ? 50 : 100}));
  if (kind === 'document' && ext !== 'pdf') throw Error(t('Bitte ein PDF-Dokument auswählen.'));
  if (!types[ext]) throw Error(t('Bitte PDF, ZIP, Office, Text, Bild, Audio oder Video auswählen.'));
  if (ext === 'pdf') {
    const bytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    if (String.fromCharCode(...bytes) !== '%PDF-') throw Error(t('Die Datei ist kein gültiges PDF-Dokument.'));
  }
  return types[ext];
}
