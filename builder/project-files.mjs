import {t} from './i18n.mjs';
const types = [{description: t('webdoodle-Projekt mit eingebetteten Dateien'), accept: {'application/json': ['.json']}}];
export function websiteBasename(brand) {
  const name = String(brand || '')
    .trim()
    .toLowerCase()
    .replace(/[äöüß]/g, char => ({ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss'})[char])
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z\d]+/g, '-')
    .slice(0, 100)
    .replace(/^-+|-+$/g, '');
  return `${name || 'firmenname'}-website`;
}
export function createProjectFiles({window, download}) {
  const handles = new Map();
  let database;
  const ready = (async () => {
    if (!window.indexedDB) return;
    database = await new Promise((resolve, reject) => {
      const request = window.indexedDB.open('webdoodle-project-file-handles', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('handles', {keyPath: 'id'});
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close();
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(Error(t('Dateiablage blockiert.')));
    });
    const entries = await new Promise((resolve, reject) => {
      const tx = database.transaction('handles'),
        request = tx.objectStore('handles').getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    for (const entry of entries) if (entry.handle?.kind === 'file') handles.set(entry.id, entry.handle);
  })().catch(() => {
    database = null;
  });
  async function remember(id, handle) {
    handles.set(id, handle);
    await ready;
    if (database)
      try {
        await new Promise((resolve, reject) => {
          const tx = database.transaction('handles', 'readwrite');
          tx.objectStore('handles').put({id, handle});
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        });
      } catch {}
  }
  return {
    ready,
    attach: remember,
    async save({id, name, serialize, saveAs = false}) {
      await ready;
      const previous = handles.get(id);
      let handle = saveAs ? null : previous;
      // Querying permission is silent. If it has expired, let the user choose the
      // target in the save picker instead of explicitly requesting access again.
      if (handle?.queryPermission)
        try {
          if ((await handle.queryPermission({mode: 'readwrite'})) !== 'granted') handle = null;
        } catch {
          handle = null;
        }
      if (!handle && window.showSaveFilePicker)
        handle = await window.showSaveFilePicker({
          id: 'webdoodle-project-file',
          types,
          suggestedName: (!saveAs && previous?.name) || name,
          ...(previous ? {startIn: previous} : {})
        });
      const content = await serialize();
      if (!handle) {
        download(content, name, 'application/json');
        return {kind: 'download', name};
      }
      const writable = await handle.createWritable();
      try {
        await writable.write(content);
        await writable.close();
      } catch (error) {
        try {
          await writable.abort();
        } catch {}
        throw error;
      }
      await remember(id, handle);
      return {kind: 'file', name: handle.name || name};
    }
  };
}
