import {t} from './i18n.mjs';
import {localAssetPattern} from './file-media.mjs';
import {assertProjectBudget, validateEmbeddedFiles} from './project-import.mjs';

export function createAssetStore({
  indexedDB = globalThis.indexedDB,
  URL = globalThis.URL,
  Blob = globalThis.Blob,
  readData
} = {}) {
  const memory = new Map(),
    urls = new Map(),
    pendingURLs = new Map(),
    imports = new WeakMap();
  let database;
  const db = () =>
    (database ??= indexedDB
      ? new Promise((resolve, reject) => {
          const request = indexedDB.open('raster-studio-media-v1', 1);
          request.onupgradeneeded = () => request.result.createObjectStore('files');
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
          request.onblocked = () => reject(Error(t('Der Medienspeicher ist durch ein anderes Fenster blockiert.')));
        })
      : Promise.resolve(null));
  const operation = async (mode, key, value, remove = false) => {
    const database = await db();
    if (!database) {
      if (remove) memory.delete(key);
      else if (mode === 'readwrite') memory.set(key, value);
      return memory.get(key);
    }
    return new Promise((resolve, reject) => {
      const tx = database.transaction('files', mode),
        store = tx.objectStore('files'),
        request = remove ? store.delete(key) : mode === 'readwrite' ? store.put(value, key) : store.get(key);
      let result;
      request.onsuccess = () => {
        result = request.result;
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || Error(t('Die Mediendatei konnte nicht gespeichert werden.')));
    });
  };
  const get = async ref => {
    const file = await operation('readonly', ref);
    if (!file) throw Error(t('Lokale Mediendatei fehlt. Bitte erneut hochladen.'));
    return file;
  };
  const store = {
    async put(file, mime) {
      const ref =
          'asset:' + (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`),
        blob = new Blob([await file.arrayBuffer()], {type: mime});
      await operation('readwrite', ref, {blob, name: file.name || 'Medium'});
      return ref;
    },
    async data(ref) {
      if (!localAssetPattern.test(ref)) return ref;
      return readData((await get(ref)).blob);
    },
    async url(ref) {
      if (!localAssetPattern.test(ref)) return ref;
      if (urls.has(ref)) return urls.get(ref);
      if (!pendingURLs.has(ref))
        pendingURLs.set(
          ref,
          (async () => {
            const file = await get(ref);
            let url;
            try {
              url = URL.createObjectURL(file.blob);
            } catch {
              url = await readData(file.blob);
            }
            urls.set(ref, url);
            return url;
          })().finally(() => pendingURLs.delete(ref))
        );
      return pendingURLs.get(ref);
    },
    async hydrate(doc) {
      await Promise.all(
        [...doc.querySelectorAll('[data-local-asset]')].map(async node => {
          try {
            const url = await store.url(node.dataset.localAsset);
            if (node.isConnected) node.setAttribute(node.dataset.localAttribute === 'href' ? 'href' : 'src', url);
          } catch (error) {
            if (node.isConnected) {
              const status = doc.createElement('p');
              status.className = 'media-load-error';
              status.textContent = error.message;
              node.after(status);
            }
          }
        })
      );
    },
    async ingest(project) {
      assertProjectBudget(project);
      const entries = await validateEmbeddedFiles(project),
        refs = new Map();
      try {
        for (const {data, mime, name} of entries)
          if (!refs.has(data)) {
            const binary = atob(data.slice(data.indexOf(',') + 1)),
              bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
            refs.set(data, await store.put({arrayBuffer: async () => bytes.buffer, name}, mime));
          }
      } catch (error) {
        const cleanup = await Promise.allSettled(
          [...refs.values()].map(ref => operation('readwrite', ref, undefined, true))
        );
        if (cleanup.some(result => result.status === 'rejected'))
          throw Error(error.message + ' ' + t('Einige importierte Dateien konnten nicht aufgeräumt werden.'));
        throw error;
      }
      for (const {owner, key, data, size, kind} of entries) {
        owner[key] = refs.get(data);
        if (!Array.isArray(owner))
          owner[
            kind === 'model'
              ? 'modelFileSize'
              : kind === 'document'
                ? 'documentFileSize'
                : kind === 'download'
                  ? 'downloadFileSize'
                  : 'mediaFileSize'
          ] = size;
      }
      imports.set(project, [...refs.values()]);
      return project;
    },
    async discardImport(project) {
      const refs = imports.get(project) || [];
      await Promise.all(refs.map(ref => operation('readwrite', ref, undefined, true)));
      imports.delete(project);
    },
    destroy() {
      for (const url of urls.values()) if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      urls.clear();
    }
  };
  return store;
}
