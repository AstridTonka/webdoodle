export const lightboxCloseIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5 19 19M19 5 5 19"/></svg>';
export const lightboxZoomButton =
  '<button type="button" class="gallery-lightbox-zoom" aria-label="Bild vergrößern" aria-pressed="false" title="Bild vergrößern"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6"/><path d="M10 7v6"/></svg></button>';

// Keep the controls outside the scrollable image so they stay reachable at any zoom.
export function bindLightboxZoom(dialog, listen) {
  const button = dialog.querySelector('.gallery-lightbox-zoom'),
    viewport = dialog.querySelector('.gallery-lightbox-viewport'),
    image = viewport.querySelector('img');
  let zoomed = false, drag = null, moved = false;
  const setZoom = (value, x = 0.5, y = 0.5) => {
    zoomed = value;
    drag = null;
    const width = viewport.clientWidth, height = viewport.clientHeight;
    const fittedWidth = image.naturalHeight ? Math.min(width, height * image.naturalWidth / image.naturalHeight) : width;
    image.style.width = value ? fittedWidth * 3 + 'px' : '';
    viewport.classList.toggle('is-zoomed', value);
    button.setAttribute('aria-pressed', String(value));
    button.title = value ? 'Ganzes Bild anzeigen' : 'Bild vergrößern';
    button.setAttribute('aria-label', button.title);
    viewport.scrollLeft = value ? x * viewport.scrollWidth - viewport.clientWidth / 2 : 0;
    viewport.scrollTop = value ? y * viewport.scrollHeight - viewport.clientHeight / 2 : 0;
  };
  listen(button, 'click', () => setZoom(!zoomed));
  listen(image, 'click', event => {
    if (moved) return;
    const r = image.getBoundingClientRect();
    const scale = Math.min(r.width / image.naturalWidth, r.height / image.naturalHeight);
    const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    setZoom(!zoomed, w ? 0.5 + (event.clientX - r.left - r.width / 2) / w : 0.5,
      h ? 0.5 + (event.clientY - r.top - r.height / 2) / h : 0.5);
  });
  // Touch and trackpad use native scrolling. Mouse users can also drag the image.
  listen(image, 'pointerdown', event => {
    moved = false;
    if (!zoomed || event.pointerType !== 'mouse' || event.button !== 0) return;
    image.setPointerCapture(event.pointerId);
    drag = {x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop};
  });
  listen(image, 'pointermove', event => {
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    viewport.scrollLeft = drag.left - dx;
    viewport.scrollTop = drag.top - dy;
  });
  listen(image, 'lostpointercapture', () => { drag = null; });
  listen(dialog, 'keydown', event => {
    if (!zoomed || !event.key.startsWith('Arrow')) return;
    event.preventDefault();
    event.stopPropagation();
    viewport.scrollLeft += ({ArrowLeft: -64, ArrowRight: 64})[event.key] || 0;
    viewport.scrollTop += ({ArrowUp: -64, ArrowDown: 64})[event.key] || 0;
  });
  return (video = false) => {
    moved = false;
    setZoom(false);
    if (video && dialog.ownerDocument.activeElement === button) dialog.querySelector('[data-gallery-close]').focus();
    button.hidden = viewport.hidden = video;
  };
}
export function renderImageLightbox(e, {editing = false, esc}) {
  if (editing || e.imageLightbox !== true || !e.src) return '';
  return `<button type="button" class="image-lightbox-trigger" data-image-lightbox-open aria-label="${esc(e.alt || 'Bild')} vergrößern"></button><dialog class="gallery-lightbox" data-image-lightbox-dialog aria-label="Bild vergrößert"><div class="gallery-lightbox-panel"><button type="button" class="gallery-lightbox-close" data-image-lightbox-close aria-label="Vergrößerte Ansicht schließen">${lightboxCloseIcon}</button>${lightboxZoomButton}<div class="gallery-lightbox-stage"><div class="gallery-lightbox-viewport"><img data-image-lightbox-large draggable="false" alt=""></div></div><div class="gallery-lightbox-caption"><p data-image-lightbox-caption></p></div></div></dialog>`;
}

// Serialized into previews and exported websites; keep browser behavior self-contained.
export function bindImageLightboxes(doc) {
  const cleanups = [],
    listen = (node, type, fn) => {
      node.addEventListener(type, fn);
      cleanups.push(() => node.removeEventListener(type, fn));
    };
  for (const trigger of doc.querySelectorAll('[data-image-lightbox-open]')) {
    const root = trigger.closest('.element-image') || trigger.parentElement,
      dialog = root.querySelector('[data-image-lightbox-dialog]'),
      sources = [...root.querySelectorAll('img[src]')];
    if (!dialog || !sources.length) continue;
    const closeButton = dialog.querySelector('[data-image-lightbox-close]'),
      zoomButton = dialog.querySelector('.gallery-lightbox-zoom'),
      resetZoom = bindLightboxZoom(dialog, listen);
    let active = false,
      placeholder,
      previousFocus,
      overflow = '';
    const afterClose = () => {
      if (!active) return;
      active = false;
      resetZoom();
      placeholder?.replaceWith(dialog);
      placeholder = null;
      doc.body.style.overflow = overflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
    const close = () => {
      if (!active) return;
      if (dialog.close) dialog.close();
      else dialog.removeAttribute('open');
      afterClose();
    };
    listen(trigger, 'click', event => {
      event.preventDefault();
      event.stopPropagation();
      if (active) return;
      const large = dialog.querySelector('[data-image-lightbox-large]');
      const source = sources.find(item => item.getClientRects().length) || sources[0];
      large.src = source.currentSrc || source.getAttribute('src');
      large.alt = source.alt;
      large.style.filter = doc.defaultView?.getComputedStyle?.(source)?.filter || 'none';
      dialog.querySelector('[data-image-lightbox-caption]').textContent =
        root.querySelector('figcaption')?.textContent || '';
      previousFocus = doc.activeElement;
      overflow = doc.body.style.overflow;
      placeholder = doc.createComment('image-lightbox');
      dialog.before(placeholder);
      (root.closest('.site-root') || doc.body).append(dialog);
      active = true;
      doc.body.style.overflow = 'hidden';
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute('open', '');
      closeButton.focus();
    });
    listen(closeButton, 'click', close);
    listen(dialog, 'cancel', event => {
      event.preventDefault();
      close();
    });
    listen(dialog, 'close', () => {
      if (!dialog.open) afterClose();
    });
    listen(dialog, 'click', event => {
      if (event.target === dialog || event.target.matches('.gallery-lightbox-panel,.gallery-lightbox-stage')) close();
    });
    listen(dialog, 'keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        (doc.activeElement === closeButton ? zoomButton : closeButton).focus();
      }
    });
    cleanups.push(close);
  }
  return {
    destroy() {
      cleanups.forEach(cleanup => cleanup());
    }
  };
}
// Bind both kinds of lightbox in one scope, sharing the zoom code in standalone exports.
export const lightboxRuntime = (...bindings) =>
  `((bindLightboxZoom)=>{${bindings.map(fn => `(${fn.toString()})(document);`).join('\n')}})(${bindLightboxZoom.toString()});\n`;
export const imageLightboxRuntime = () => lightboxRuntime(bindImageLightboxes);
