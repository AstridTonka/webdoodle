import {galleryImagePosition, dragImagePosition} from './gallery-image-position.mjs';

export function bindGalleryPositionEditor(doc, api) {
  const win = doc.defaultView,
    listeners = [];
  let active,
    suppressClick = false;
  const listen = (target, type, fn, capture = false) => {
    target.addEventListener(type, fn, capture);
    listeners.push(() => target.removeEventListener(type, fn, capture));
  };
  const find = id =>
    api
      .getPage()
      .sections.flatMap(s => s.elements)
      .find(e => e.id === id);
  const target = image => {
    if (!image?.matches('img[data-inline-media]') || !image.closest('[data-gallery-item]')) return;
    const id = image.closest('[data-element]')?.dataset.element,
      index = Number(image.closest('[data-gallery-item]').dataset.galleryItem),
      element = find(id);
    if (element?.type !== 'slider' || !element.slides[index]) return;
    const view = api.viewSection?.(id)?.elements.find(e => e.id === id) || element,
      device = api.getDevice?.() || 'desktop',
      rect = image.getBoundingClientRect(),
      start = galleryImagePosition(element.slideCaptions[index], device, view);
    const geometry = {
      width: rect.width,
      height: rect.height,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
      fit: win.getComputedStyle(image).objectFit || 'cover',
      start
    };
    if (!dragImagePosition(geometry).movable) return;
    return {image, id, index, device, geometry, start, element, item: image.closest('[data-gallery-item]')};
  };
  const select = state => {
    api.finishText();
    api.selectGalleryImage?.(state.id, state.index);
    api.select(state.id);
    state.image
      .closest('[data-gallery]')
      .querySelectorAll('[data-gallery-item]')
      .forEach(item => item.classList.toggle('is-current', Number(item.dataset.galleryItem) === state.index));
  };
  const update = (state, position) => {
    if (position.x === state.start.x && position.y === state.start.y && !state.changed) return;
    const caption = state.element.slideCaptions[state.index];
    caption.imagePositions = {...caption.imagePositions, [state.device]: {x: position.x, y: position.y}};
    state.item.style.setProperty(`--gallery-image-${state.device}-position`, `${position.x}% ${position.y}%`);
    state.changed = true;
    api.saveDraft();
  };
  const finish = (cancel = false) => {
    if (!active) return;
    const state = active;
    active = null;
    doc.body.classList.remove('is-positioning-gallery-image');
    try {
      state.image.releasePointerCapture?.(state.pointerId);
    } catch {}
    if (!state.changed) return;
    suppressClick = true;
    if (cancel) {
      api.restoreDraft(state.before);
      api.refresh();
      api.render();
    } else {
      api.commit(state.before);
      api.refresh();
    }
  };
  listen(doc.body, 'pointerdown', event => {
    if (event.button !== 0 || active) return;
    suppressClick = false;
    const state = target(event.target);
    if (!state) return;
    select(state);
    active = {
      ...state,
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
      before: structuredClone(api.getProject())
    };
    try {
      state.image.setPointerCapture?.(event.pointerId);
    } catch {}
    doc.body.classList.add('is-positioning-gallery-image');
    event.preventDefault();
    event.stopPropagation();
  });
  listen(doc.body, 'pointermove', event => {
    if (!active || event.pointerId !== active.pointerId) return;
    const dx = event.clientX - active.x,
      dy = event.clientY - active.y;
    if (!active.changed && Math.hypot(dx, dy) < 3) return;
    update(active, dragImagePosition({...active.geometry, dx, dy}));
    event.preventDefault();
  });
  listen(doc.body, 'pointerup', event => {
    if (active && event.pointerId === active.pointerId) finish();
  });
  listen(doc.body, 'pointercancel', event => {
    if (active && event.pointerId === active.pointerId) finish(true);
  });
  listen(
    doc.body,
    'click',
    event => {
      if (suppressClick && event.target.closest('[data-gallery-item]')) {
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
  listen(
    doc.body,
    'keydown',
    event => {
      if (active && event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        finish(true);
        return;
      }
      if (!event.altKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      const state = target(event.target);
      if (!state) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      select(state);
      state.before = structuredClone(api.getProject());
      const step = event.shiftKey ? 30 : 5;
      update(
        state,
        dragImagePosition({
          ...state.geometry,
          dx: event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0,
          dy: event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
        })
      );
      if (state.changed) {
        api.commit(state.before);
        api.refresh();
      }
    },
    true
  );
  listen(win, 'blur', () => finish(true));
  return {
    destroy() {
      listeners.forEach(remove => remove());
      doc.body.classList.remove('is-positioning-gallery-image');
    }
  };
}
