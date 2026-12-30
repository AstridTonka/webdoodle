export function bindModels(
  doc,
  {viewerURL = 'Medien/3D/model-viewer.min.js', decoderBase = 'Medien/3D/', resolveAsset = async value => value} = {}
) {
  const nodes = [...doc.querySelectorAll('model-viewer[data-model-src],model-viewer[data-consent-model-src]')],
    win = doc.defaultView || window,
    listeners = [];
  let destroyed = false;
  const listen = (node, type, fn) => {
    node.addEventListener(type, fn);
    listeners.push(() => node.removeEventListener(type, fn));
  };
  const media = win.matchMedia?.('(prefers-reduced-motion: reduce)'),
    reduced = () => media?.matches === true;
  const load = () => {
    if (win.customElements?.get('model-viewer')) return Promise.resolve(win.customElements.get('model-viewer'));
    return (doc.__modelViewerReady ??= new Promise((resolve, reject) => {
      const script = doc.createElement('script');
      script.src = viewerURL;
      script.onload = () => resolve(win.customElements.get('model-viewer'));
      script.onerror = () => {
        delete doc.__modelViewerReady;
        script.remove();
        reject(Error('Die 3D-Anzeige konnte nicht geladen werden.'));
      };
      doc.head.append(script);
    }));
  };
  if (nodes.length)
    load()
      .then(async Viewer => {
        if (destroyed) return;
        const base = new URL(decoderBase, doc.baseURI);
        Viewer.dracoDecoderLocation = new URL('draco/', base).href;
        Viewer.ktx2TranscoderLocation = new URL('basis/', base).href;
        Viewer.meshoptDecoderLocation = new URL('meshopt_decoder.js', base).href;
        await Promise.all(
          nodes.map(async node => {
            const container = node.closest('[data-model-container]'),
              status = container.querySelector('.model-load-status'),
              button = container.querySelector('[data-model-playback]');
            const label = () => {
              button.textContent = node.paused ? 'Animation starten' : 'Animation pausieren';
              button.setAttribute('aria-pressed', String(!node.paused));
            };
            const motion = () => {
              node.toggleAttribute('auto-rotate', node.dataset.modelRotate === 'true' && !reduced());
              if (reduced()) node.pause();
              label();
            };
            listen(node, 'load', () => {
              if (node.hasAttribute('data-consent-blocked')) return;
              status.hidden = true;
              node.timeScale = (Number(node.dataset.modelSpeed) || 100) / 100;
              if (node.dataset.modelClip) node.animationName = node.dataset.modelClip;
              button.hidden = node.dataset.modelAnimation !== 'true' || !node.availableAnimations?.length;
              if (!button.hidden && !reduced())
                node.play({repetitions: node.dataset.modelLoop === 'true' ? Infinity : 1});
              motion();
            });
            listen(node, 'error', () => {
              status.hidden = false;
              status.textContent =
                'Das 3D-Modell konnte nicht dargestellt werden. Bitte eine gültige GLB- oder eingebettete glTF-Datei verwenden.';
            });
            listen(node, 'play', label);
            listen(node, 'pause', label);
            listen(node, 'finished', label);
            listen(button, 'click', event => {
              event.preventDefault();
              event.stopPropagation();
              if (node.paused) node.play({repetitions: node.dataset.modelLoop === 'true' ? Infinity : 1});
              else node.pause();
              label();
            });
            if (media?.addEventListener) listen(media, 'change', motion);
            let request = 0;
            const attach = async () => {
              const current = ++request,
                source = node.dataset.modelSrc;
              if (node.hasAttribute('data-consent-blocked') || !source) {
                node.pause?.();
                if (node.src) node.src = null;
                node.removeAttribute('src');
                node.removeAttribute('auto-rotate');
                button.hidden = true;
                status.hidden = false;
                status.textContent =
                  'Externes 3D-Modell ist deaktiviert. Über die Cookie-Einstellungen kannst du es freigeben.';
                return;
              }
              status.textContent = '3D-Modell wird geladen …';
              try {
                const src = await resolveAsset(source);
                if (!destroyed && node.isConnected && current === request && !node.hasAttribute('data-consent-blocked'))
                  node.src = src;
              } catch (error) {
                if (!destroyed && current === request) status.textContent = error.message;
              }
            };
            listen(doc, 'webdoodle-consent-change', attach);
            await attach();
          })
        );
      })
      .catch(error => {
        if (!destroyed)
          for (const node of nodes)
            node.closest('[data-model-container]').querySelector('.model-load-status').textContent = error.message;
      });
  return {
    destroy() {
      destroyed = true;
      listeners.forEach(fn => fn());
      for (const node of nodes) node.pause?.();
    }
  };
}
export const modelRuntime = (options = {}) => `(${bindModels.toString()})(document,${JSON.stringify(options)});\n`;
