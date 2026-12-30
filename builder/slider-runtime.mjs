// Shared by the editor and standalone export; keep all runtime dependencies inside this function.
import {bindGalleries} from './gallery-runtime.mjs';
import {bindImageLightboxes, lightboxRuntime} from './image-lightbox.mjs';
import {panelsRuntime} from './content-panels.mjs';
export function bindSliders(doc, {editing = false, startIndex = () => 0, onChange = () => {}} = {}) {
  const win = doc.defaultView || window,
    cleanups = [],
    controllers = [];
  const media = win.matchMedia?.('(prefers-reduced-motion: reduce)'),
    reduced = () => media?.matches === true;
  const listen = (node, type, fn) => {
    node.addEventListener(type, fn);
    cleanups.push(() => node.removeEventListener(type, fn));
  };
  const shuffle = slider => {
    const slides = [...slider.querySelectorAll(':scope > .slider-viewport > .slide')];
    if (slides.length < 2) return;
    const order = slides.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const viewport = slides[0].parentNode;
    order.forEach((from, position) => {
      const slide = slides[from];
      slide.id = slide.id.replace(/-\d+$/, '-' + position);
      slide.setAttribute('aria-label', `${position + 1} von ${slides.length}`);
      slide.hidden = position !== 0;
      slide.setAttribute('aria-hidden', String(position !== 0));
      if (position) slide.setAttribute('inert', '');
      else slide.removeAttribute('inert');
      viewport.append(slide);
    });
  };
  for (const slider of doc.querySelectorAll('[data-slider]')) {
    if (!editing && slider.hasAttribute('data-gallery-random')) shuffle(slider);
    const own = selector =>
      [...slider.querySelectorAll(selector)].filter(node => node.closest('[data-slider]') === slider);
    const slides = [...slider.querySelectorAll(':scope > .slider-viewport > .slide')],
      dots = own('[data-slide-to]'),
      counter = own('[data-slide-count]')[0],
      play = own('[data-slider-playback]')[0];
    if (!slides.length) continue;
    let index = Math.max(0, Math.min(slides.length - 1, Number(startIndex(slider)) || 0)),
      animations = [],
      generation = 0,
      timer,
      hover = false,
      focus = false,
      paused = false,
      pointer;
    const autoplay = !editing && slider.dataset.sliderAutoplay === 'true' && slides.length > 1;
    const stop = () => {
      win.clearTimeout(timer);
      timer = undefined;
    };
    const schedule = () => {
      stop();
      if (autoplay && !reduced() && !hover && !focus && !paused && !doc.hidden)
        timer = win.setTimeout(
          () => go(index + 1, 1),
          Math.max(1000, Number(slider.dataset.sliderInterval) * 1000 || 5000)
        );
    };
    const settle = () =>
      slides.forEach((slide, i) => {
        slide.hidden = i !== index;
        slide.setAttribute('aria-hidden', String(i !== index));
        slide.inert = i !== index;
        slide.style.zIndex = '';
      });
    const update = () => {
      dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
      if (counter) counter.textContent = `${index + 1} / ${slides.length}`;
    };
    const go = (next, direction = next >= index ? 1 : -1, animate = true) => {
      const target = ((next % slides.length) + slides.length) % slides.length;
      if (target === index) {
        schedule();
        return;
      }
      const previous = index;
      index = target;
      const stamp = ++generation;
      animations.forEach(a => a.cancel());
      animations = [];
      settle();
      update();
      const kind = slider.dataset.sliderTransition,
        duration = Math.max(0, Math.min(5000, Number(slider.dataset.sliderDuration) || 0));
      if (animate && !reduced() && kind !== 'none' && duration && slides[index].animate) {
        const from = slides[previous],
          to = slides[index];
        from.hidden = false;
        from.style.zIndex = '1';
        to.style.zIndex = '2';
        const frames =
          kind === 'slide'
            ? [
                [{transform: 'translateX(0)'}, {transform: `translateX(${-direction * 100}%)`}],
                [{transform: `translateX(${direction * 100}%)`}, {transform: 'translateX(0)'}]
              ]
            : kind === 'zoom'
              ? [
                  [
                    {opacity: 1, transform: 'scale(1)'},
                    {opacity: 0, transform: 'scale(1.08)'}
                  ],
                  [
                    {opacity: 0, transform: 'scale(.92)'},
                    {opacity: 1, transform: 'scale(1)'}
                  ]
                ]
              : [
                  [{opacity: 1}, {opacity: 0}],
                  [{opacity: 0}, {opacity: 1}]
                ];
        animations = [
          from.animate(frames[0], {duration, easing: 'ease-in-out', fill: 'both'}),
          to.animate(frames[1], {duration, easing: 'ease-in-out', fill: 'both'})
        ];
        Promise.allSettled(animations.map(a => a.finished)).then(() => {
          if (stamp !== generation) return;
          animations.forEach(a => a.cancel());
          animations = [];
          settle();
        });
      }
      onChange(slider, index);
      schedule();
    };
    const action = (node, fn) => {
      if (node)
        listen(node, 'click', event => {
          event.preventDefault();
          event.stopPropagation();
          fn();
        });
    };
    action(own('[data-prev]')[0], () => go(index - 1, -1));
    action(own('[data-next]')[0], () => go(index + 1, 1));
    dots.forEach(dot => action(dot, () => go(Number(dot.dataset.slideTo))));
    action(play, () => {
      paused = !paused;
      play.setAttribute('aria-pressed', String(paused));
      play.setAttribute('aria-label', paused ? 'Diashow starten' : 'Diashow pausieren');
      play.textContent = paused ? '▶' : 'Ⅱ';
      schedule();
    });
    listen(slider, 'keydown', event => {
      if (
        event.target.closest('[data-slider]') !== slider ||
        event.target.closest('input,textarea,select,[contenteditable],[role="slider"],video,audio')
      )
        return;
      const next = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: slides.length - 1}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      go(next, event.key === 'ArrowLeft' ? -1 : 1);
    });
    listen(slider, 'pointerenter', () => {
      hover = true;
      stop();
    });
    listen(slider, 'pointerleave', () => {
      hover = false;
      schedule();
    });
    listen(slider, 'focusin', () => {
      focus = true;
      stop();
    });
    listen(slider, 'focusout', event => {
      if (!slider.contains(event.relatedTarget)) {
        focus = false;
        schedule();
      }
    });
    listen(slider, 'pointerdown', event => {
      if (
        event.target.closest('[data-slider]') === slider &&
        event.pointerType === 'touch' &&
        !event.target.closest(
          'button,a,input,textarea,select,[contenteditable],[role="slider"],video,audio,.slider-caption'
        )
      )
        pointer = {x: event.clientX, y: event.clientY};
    });
    listen(slider, 'pointerup', event => {
      if (!pointer) return;
      const dx = event.clientX - pointer.x,
        dy = event.clientY - pointer.y;
      pointer = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) go(index + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });
    listen(slider, 'pointercancel', () => {
      pointer = null;
    });
    listen(doc, 'visibilitychange', schedule);
    if (media?.addEventListener)
      listen(media, 'change', () => {
        if (reduced()) {
          generation++;
          animations.forEach(a => a.cancel());
          animations = [];
          settle();
        }
        schedule();
      });
    settle();
    update();
    schedule();
    controllers.push({
      slider,
      go,
      get index() {
        return index;
      }
    });
    cleanups.push(() => {
      generation++;
      stop();
      animations.forEach(a => a.cancel());
    });
  }
  return {
    controllers,
    destroy() {
      cleanups.forEach(fn => fn());
    }
  };
}
export const sliderRuntime = (includeImages = false) =>
  `(${bindSliders.toString()})(document);\n` +
  lightboxRuntime(bindGalleries, ...(includeImages ? [bindImageLightboxes] : [])) + panelsRuntime();
