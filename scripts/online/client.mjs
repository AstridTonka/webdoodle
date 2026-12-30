// The static site has no local HTTP services. Only the sandbox receives a page's rendered HTML.
// A fresh port belongs to the requesting document even if the frame later navigates elsewhere.
import {t} from '../../builder/i18n.mjs';
function mount(frame, html) {
  const nonce = crypto.randomUUID();
  const host = new URL('../preview.html', import.meta.url);
  host.searchParams.set('view', String(frame.previewRequest || 0));
  host.hash = nonce;
  const parent = frame.ownerDocument.defaultView;
  return new Promise((resolve, reject) => {
    function cleanup() {
      parent.removeEventListener('message', ready);
      clearTimeout(timer);
    }
    function ready(event) {
      if (event.source !== frame.contentWindow || event.origin !== 'null' ||
          event.data !== nonce || event.ports.length !== 1) return;
      cleanup();
      event.ports[0].postMessage(html);
      event.ports[0].close();
      resolve();
    }
    const timer = setTimeout(() => {
      cleanup();
      reject(Error(t('Vorschau nicht verfügbar.')));
    }, 15000);
    parent.addEventListener('message', ready);
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.loading = 'eager';
    frame.referrerPolicy = 'no-referrer';
    frame.src = host.href;
    frame.removeAttribute('srcdoc');
  });
}

export function createLocalClient() {
  return {
    online: true,
    mount,
    assetOptions: () => ({
      iconBaseURL: import.meta.url,
      modelViewer: {
        viewerURL: new URL('./vendor/model-viewer/model-viewer.min.js', import.meta.url).href,
        decoderBase: new URL('./vendor/model-viewer/', import.meta.url).href
      }
    }),
    acceptsMessage: (event, frame) => Boolean(frame?.contentWindow && event.source === frame.contentWindow &&
      event.origin === 'null' && frame.getAttribute('sandbox') === 'allow-scripts'),
    hydrateEmbeds(doc) {
      for (const frame of doc.querySelectorAll('iframe[srcdoc]:not([data-local-embed])')) {
        frame.dataset.localEmbed = 'loading';
        mount(frame, frame.srcdoc).then(
          () => { frame.dataset.localEmbed = 'ready'; },
          () => { frame.dataset.localEmbed = 'failed'; }
        );
      }
    }
  };
}
