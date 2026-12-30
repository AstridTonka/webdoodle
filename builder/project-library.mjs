import {t} from './i18n.mjs';
import {assertProjectBudget} from './project-import.mjs';
const copy = value => JSON.parse(JSON.stringify(value));
export function createProjectLibrary({
  indexedDB = globalThis.indexedDB,
  storage = globalThis.localStorage,
  now = () => Date.now(),
  databaseName = 'webdoodle-projects'
} = {}) {
  const fallbackKey = databaseName + '-v1';
  let connection,
    queue = Promise.resolve(),
    memory = [];
  const db = () =>
    (connection ??= indexedDB
      ? new Promise((resolve, reject) => {
          const request = indexedDB.open(databaseName, 1);
          request.onupgradeneeded = () => request.result.createObjectStore('projects', {keyPath: 'id'});
          request.onsuccess = () => {
            request.result.onversionchange = () => request.result.close();
            resolve(request.result);
          };
          request.onerror = () => reject(request.error);
          request.onblocked = () => reject(Error(t('Die Projektablage ist in einem anderen Fenster blockiert.')));
        })
      : Promise.resolve(null));
  const operation = async (mode, callback, id) => {
    const database = await db();
    if (!database) {
      const records = storage ? JSON.parse(storage.getItem(fallbackKey) || '[]') : copy(memory),
        result = callback(records);
      if (mode === 'readwrite') {
        if (storage) storage.setItem(fallbackKey, JSON.stringify(records));
        else memory = copy(records);
      }
      return copy(result);
    }
    return new Promise((resolve, reject) => {
      const tx = database.transaction('projects', mode),
        store = tx.objectStore('projects'),
        request = id ? store.get(id) : store.getAll();
      let result;
      request.onsuccess = () => {
        const records = id ? (request.result ? [request.result] : []) : request.result;
        result = callback(records);
        if (mode === 'readwrite') for (const record of records) store.put(record);
      };
      tx.oncomplete = () => resolve(copy(result));
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || Error(t('Projekt konnte nicht lokal gespeichert werden.')));
    });
  };
  const run = (mode, callback, id) => {
    const task = queue.catch(() => {}).then(() => operation(mode, callback, id));
    queue = task;
    return task;
  };
  return {
    save({id, name, project, updatedAt}) {
      assertProjectBudget(project);
      const snapshot = copy(project),
        revision = Number.isSafeInteger(updatedAt) && updatedAt > 0 ? updatedAt : now();
      return run(
        'readwrite',
        records => {
          const old = records.find(record => record.id === id),
            entry = {
              id,
              name:
                String(name ?? old?.name ?? snapshot.settings?.brand ?? t('Mein Projekt'))
                  .trim()
                  .slice(0, 100) || t('Mein Projekt'),
              createdAt: old?.createdAt || revision,
              updatedAt: revision,
              project: snapshot
            };
          if (old) records.splice(records.indexOf(old), 1, entry);
          else records.push(entry);
          return {id: entry.id, name: entry.name, updatedAt: entry.updatedAt};
        },
        id
      );
    },
    list: () =>
      run('readonly', records =>
        records
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .map(({project, ...metadata}) => ({...metadata, pages: project.pages.length}))
      ),
    get: id => run('readonly', records => records.find(record => record.id === id) || null, id),
    flush: () => queue,
    async close() {
      await queue.catch(() => {});
      (await db())?.close();
    }
  };
}
