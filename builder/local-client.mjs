import {t} from './i18n.mjs';
export function createLocalClient({
  location = globalThis.location,
  fetcher = (...args) => globalThis.fetch(...args)
} = {}) {
  let configuration;
  const base = new URL(location.href);
  const config = () =>
    (configuration ??= fetcher(new URL('/__local/config', base), {credentials: 'same-origin', cache: 'no-store'})
      .then(async response => {
        if (!response.ok) throw Error(t('Bitte das Studio mit npm run dev starten.'));
        const value = await response.json(),
          origin = new URL(value.previewOrigin);
        if (
          origin.protocol !== 'http:' ||
          origin.hostname !== '127.0.0.1' ||
          origin.origin === base.origin ||
          !/^\d+$/.test(origin.port) ||
          !/^[a-f\d]{64}$/.test(value.token)
        )
          throw Error(t('Die lokale Vorschau-Konfiguration ist ungültig.'));
        return {...value, previewOrigin: origin.origin};
      })
      .catch(error => {
        configuration = null;
        throw error;
      }));
  const request = async (path, options = {}) => {
    const value = await config(),
      response = await fetcher(new URL(path, base), {
        ...options,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {...options.headers, Authorization: 'Bearer ' + value.token}
      });
    if (!response.ok) {
      let message;
      try {
        message = (await response.json()).error;
      } catch {}
      throw Error(message || t('Der lokale Dienst antwortet nicht. Bitte das Studio neu starten.'));
    }
    return response;
  };
  return {
    async assetOptions() {
      const {previewOrigin} = await config();
      return {
        iconBaseURL: previewOrigin + '/builder/icons.mjs',
        modelViewer: {
          viewerURL: previewOrigin + '/builder/vendor/model-viewer/model-viewer.min.js',
          decoderBase: previewOrigin + '/builder/vendor/model-viewer/'
        }
      };
    },
    async publish(html) {
      const value = await config(),
        result = await (
          await request('/__local/preview', {
            method: 'POST',
            headers: {'Content-Type': 'text/html; charset=utf-8'},
            body: html
          })
        ).json(),
        url = new URL(result.url);
      if (url.origin !== value.previewOrigin || !/^\/p\/[a-f\d]{48}$/.test(url.pathname) || url.search || url.hash)
        throw Error(t('Die lokale Vorschau-Adresse ist ungültig.'));
      return url.href;
    },
    async acceptsMessage(event, frame) {
      if (event.source !== frame?.contentWindow) return false;
      const value = await config();
      return event.origin === value.previewOrigin;
    },
    async hydrateEmbeds(doc) {
      const frames = [...doc.querySelectorAll('iframe[srcdoc]:not([data-local-embed])')];
      let next = 0;
      const worker = async () => {
        while (next < frames.length) {
          const frame = frames[next++],
            html = frame.getAttribute('srcdoc');
          frame.dataset.localEmbed = 'loading';
          try {
            const url = await this.publish(html);
            if (frame.isConnected && frame.getAttribute('srcdoc') === html) {
              frame.src = url;
              frame.removeAttribute('srcdoc');
              frame.dataset.localEmbed = 'ready';
            }
          } catch (error) {
            if (frame.isConnected) {
              const status = doc.createElement('p');
              status.className = 'media-load-error';
              status.textContent = error.message;
              frame.after(status);
            }
          }
        }
      };
      await Promise.all(Array.from({length: Math.min(4, frames.length)}, worker));
    },
    async backup(content, {id, name}) {
      return (
        await request('/__local/backups', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Webdoodle-Project': id,
            'X-Webdoodle-Name': encodeURIComponent(name || t('Mein Projekt'))
          },
          body: content
        })
      ).json();
    },
    async listBackups() {
      return (await request('/__local/backups')).json();
    },
    async readBackup(file) {
      if (!/^backup-[a-f\d-]{36}\.json$/.test(file)) throw Error(t('Ungültige Sicherung.'));
      return (await request('/__local/backups/' + file)).blob();
    }
  };
}
