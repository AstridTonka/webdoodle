(() => {
  document.querySelectorAll('.content-download[download]').forEach(link => {
    let busy = false;
    let status;
    link.removeAttribute('target');
    link.addEventListener('click', async event => {
      if (event.defaultPrevented || event.button > 0) return;
      const href = link.getAttribute('href');
      if (!href || href === '#') {
        event.preventDefault();
        return;
      }
      const url = new URL(href, document.baseURI);
      // Local attachments can stream directly through the browser's download handler.
      if (!/^https?:$/.test(url.protocol) || url.origin === window.location.origin) return;
      event.preventDefault();
      if (busy) return;
      busy = true;
      link.setAttribute('aria-busy', 'true');
      if (!status) {
        status = document.createElement('span');
        status.className = 'small-note';
        status.setAttribute('role', 'status');
        link.after(status);
      }
      status.textContent = 'Download wird vorbereitet …';
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000);
      try {
        const response = await fetch(url.href, {mode: 'cors', credentials: 'omit', signal: controller.signal});
        if (!response.ok) throw Error('Download fehlgeschlagen');
        const limit = 100 * 1024 * 1024;
        const declared = Number(response.headers?.get('content-length'));
        if (Number.isFinite(declared) && declared > limit) {
          await response.body?.cancel?.();
          throw Error('Die Datei überschreitet 100 MB.');
        }
        let blob;
        if (response.body?.getReader) {
          const reader = response.body.getReader(),
            chunks = [];
          let size = 0;
          try {
            while (true) {
              const {done, value} = await reader.read();
              if (done) break;
              size += value.byteLength;
              if (size > limit) {
                await reader.cancel();
                throw Error('Die Datei überschreitet 100 MB.');
              }
              chunks.push(value);
            }
          } finally {
            reader.releaseLock();
          }
          blob = new Blob(chunks, {type: response.headers?.get('content-type') || 'application/octet-stream'});
        } else {
          // Browsers without streaming support keep the native download path.
          await response.body?.cancel?.();
          throw Error('Dieser Browser unterstützt keinen begrenzten direkten Download.');
        }
        if (!blob.size) throw Error('Datei ist leer');
        let name = link.getAttribute('download');
        if (!name) {
          try {
            name = decodeURIComponent(url.pathname.split('/').pop());
          } catch {}
        }
        const objectURL = URL.createObjectURL(blob);
        const download = document.createElement('a');
        download.href = objectURL;
        download.download = (name || 'Download').replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').slice(0, 250);
        document.body.append(download);
        try {
          download.click();
        } finally {
          download.remove();
          setTimeout(() => URL.revokeObjectURL(objectURL), 60000);
        }
        status.textContent = '';
      } catch {
        status.textContent = 'Der direkte Download ist gerade nicht möglich. ';
        const fallback = document.createElement('a');
        fallback.href = url.href;
        fallback.rel = 'noopener noreferrer';
        fallback.textContent = 'Datei direkt öffnen';
        status.append(fallback);
      } finally {
        clearTimeout(timeout);
        busy = false;
        link.removeAttribute('aria-busy');
      }
    });
  });

  document.querySelectorAll('[data-open-dialog]').forEach(button => {
    button.addEventListener('click', () => {
      const dialog = document.getElementById(button.dataset.openDialog);
      if (dialog && !dialog.open) dialog.showModal();
    });
  });
  // Formulare senden an ihren Endpunkt oder öffnen eine vorbereitete E-Mail.
  document.querySelectorAll('[data-contact]').forEach(form => {
    form.addEventListener('submit', event => {
      const status = form.querySelector('.form-status');
      if (window.webdoodlePreview === true) {
        event.preventDefault();
        status.textContent = form.getAttribute('action') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.dataset.recipient)
          ? 'Formular ausgefüllt. In der Vorschau wird keine Nachricht verschickt.'
          : 'Der Versand ist noch nicht eingerichtet.';
        return;
      }
      if (form.hasAttribute('action')) return;
      event.preventDefault();

      const recipient = form.dataset.recipient;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
        status.textContent = 'Dieses Formular ist noch nicht verbunden. Bitte nutze eine andere Kontaktmöglichkeit.';
        return;
      }

      const values = new FormData(form);
      const name = values.get('name') || 'Newsletter-Anmeldung';
      const body = `Name: ${name}\nE-Mail: ${values.get('email')}\n\n${values.get('message') || 'Bitte melde mich für den Newsletter an.'}\n\nEinwilligung zur Verarbeitung der Angaben erteilt.`;
      window.location.href = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent('Anfrage: ' + name)}&body=${encodeURIComponent(body)}`;
      status.textContent = 'Dein E-Mail-Programm wird geöffnet. Sende dort die vorbereitete Nachricht ab.';
    });
  });

  // Interaktive CSS-3D-Objekte respektieren reduzierte Bewegung.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-scene]').forEach(scene => {
    const object = scene.querySelector('.cube,.scene-orb');
    const interactive = scene.dataset?.sceneInteractive !== 'false';
    let pointer;
    let rx = -24;
    let ry = -32;

    const rotate = () => {
      if (reduceMotion || !interactive) return;
      object.style.animation = 'none';
      object.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    };

    scene.addEventListener('pointerdown', event => {
      if (!interactive || reduceMotion || event.pointerType !== 'touch') return;
      pointer = {x: event.clientX, y: event.clientY, rx, ry};
      scene.setPointerCapture?.(event.pointerId);
    });
    scene.addEventListener('pointerup', () => {
      pointer = null;
    });
    scene.addEventListener('pointercancel', () => {
      pointer = null;
    });
    scene.addEventListener('pointermove', event => {
      if (!interactive || reduceMotion) return;
      if (event.pointerType === 'touch') {
        if (!pointer) return;
        rx = pointer.rx - (event.clientY - pointer.y) / 3;
        ry = pointer.ry + (event.clientX - pointer.x) / 3;
        rotate();
        return;
      }
      const bounds = scene.getBoundingClientRect();
      rx = -24 - (event.clientY - bounds.top - bounds.height / 2) / 8;
      ry = -32 + (event.clientX - bounds.left - bounds.width / 2) / 8;
      rotate();
    });
    scene.addEventListener('pointerleave', () => {
      object.style.transform = '';
      object.style.animation = '';
    });
    scene.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      rx += event.key === 'ArrowUp' ? -10 : event.key === 'ArrowDown' ? 10 : 0;
      ry += event.key === 'ArrowLeft' ? -10 : event.key === 'ArrowRight' ? 10 : 0;
      rotate();
    });
  });
})();
