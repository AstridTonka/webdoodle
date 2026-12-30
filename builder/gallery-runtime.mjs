import {bindLightboxZoom} from './image-lightbox.mjs';
// Serialized into exported websites together with bindLightboxZoom.
export function bindGalleries(doc, {editing = false, startIndex = () => 0, onChange = () => {}, resolveAsset} = {}) {
  const win = doc.defaultView || window,
    cleanups = [],
    controllers = [],
    motion = win.matchMedia?.('(prefers-reduced-motion: reduce)'),
    reduced = () => motion?.matches === true;
  const listen = (node, type, fn) => {
    if (!node?.addEventListener) return;
    node.addEventListener(type, fn);
    cleanups.push(() => node.removeEventListener(type, fn));
  };
  // "Bei jedem Seitenaufruf zufällig": the pictures change places, the layout of the places (tile and
  // mosaic sizes) stays where it is. Numbers, ids and thumbnails follow the new order.
  const shuffle = gallery => {
    const items = [...gallery.querySelectorAll('[data-gallery-item]')],
      single = ['slider', 'thumbnails'].includes(gallery.dataset.gallery);
    if (items.length < 2) return;
    const order = items.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const place = item =>
      Array.from({length: item.style.length}, (_, i) => item.style.item(i)).filter(name => /^--gallery-(desktop|tablet|mobile)-/.test(name)).map(name => [name, item.style.getPropertyValue(name)]);
    const places = items.map(place),
      thumbs = [...gallery.querySelectorAll('.gallery-thumbnail')],
      marker = doc.createComment('gallery');
    items[0].parentNode.insertBefore(marker, items[0]);
    order.forEach((from, position) => {
      const item = items[from];
      for (const [name] of places[from]) item.style.removeProperty(name);
      for (const [name, value] of places[position]) item.style.setProperty(name, value);
      item.dataset.galleryItem = String(position);
      item.id = item.id.replace(/-\d+$/, '-' + position);
      item.querySelector('[data-gallery-open]')?.setAttribute('data-gallery-open', String(position));
      item.classList.toggle('is-current', position === 0);
      if (single) {
        item.hidden = position !== 0;
        if (position) {
          item.setAttribute('aria-hidden', 'true');
          item.setAttribute('inert', '');
        } else {
          item.removeAttribute('aria-hidden');
          item.removeAttribute('inert');
        }
      }
      marker.parentNode.insertBefore(item, marker);
    });
    marker.remove();
    if (thumbs.length === items.length)
      order.forEach((from, position) => {
        const thumb = thumbs[from];
        thumb.dataset.galleryTo = String(position);
        thumb.setAttribute('aria-controls', items[from].id);
        thumb.setAttribute('aria-current', String(position === 0));
        thumb.parentNode.append(thumb);
      });
  };
  for (const gallery of doc.querySelectorAll('[data-gallery]')) {
    if (!editing && gallery.hasAttribute('data-gallery-random')) shuffle(gallery);
    const items = [...gallery.querySelectorAll('[data-gallery-item]')],
      track = gallery.querySelector('[data-gallery-track]'),
      buttons = [...gallery.querySelectorAll('[data-gallery-to]')],
      count = gallery.querySelector('[data-gallery-count]'),
      play = gallery.querySelector('[data-gallery-play]'),
      dialog = gallery.querySelector('[data-gallery-dialog]'),
      single = ['slider', 'thumbnails'].includes(gallery.dataset.gallery),
      stationary = gallery.hasAttribute('data-gallery-static');
    if (!items.length) continue;
    const resetZoom = dialog && bindLightboxZoom(dialog, listen),
      largeVideo = dialog?.querySelector('[data-gallery-large-video]'),
      videos = [...gallery.querySelectorAll('[data-gallery-video]'), ...(largeVideo ? [largeVideo] : [])];
    let index = Math.max(0, Math.min(items.length - 1, Number(startIndex(gallery)) || 0)),
      timer,
      hover = false,
      focus = false,
      paused = false,
      pointer,
      animations = [],
      generation = 0,
      boxOpen = false,
      previousFocus,
      dialogPlaceholder,
      oldOverflow = '',
      destroyed = false;
    let videoRequest = 0,
      starting = false;
    const pauseVideo = video => {
      if (video && !video.paused)
        try {
          video.pause();
        } catch {}
    };
    const pauseVideos = () => {
      videoRequest++;
      starting = false;
      videos.forEach(pauseVideo);
    };
    const videoStatus = (video, text) => {
      const status =
        video === largeVideo
          ? dialog?.querySelector('[data-gallery-large-error]')
          : video.closest('[data-gallery-video-shell]')?.querySelector('[data-gallery-video-status]');
      if (status) {
        status.textContent = text;
        status.hidden = !text;
      }
    };
    const sourceURL = async source => {
      if (source.hasAttribute('data-consent-blocked'))
        throw Error('Externe Medien sind deaktiviert. Bitte die Cookie-Einstellungen öffnen.');
      const url = source.currentSrc || source.getAttribute('src');
      if (url) return url;
      if (source.dataset.localAsset && resolveAsset) return resolveAsset(source.dataset.localAsset);
      throw Error('Die Videodatei ist nicht verfügbar. Bitte erneut hochladen.');
    };
    const lastPosition = () => {
      if (single || stationary || !track.clientWidth || !track.scrollWidth) return items.length - 1;
      const end = Math.max(0, track.scrollWidth - track.clientWidth);
      let last = 0;
      while (last < items.length - 1 && items[last].offsetLeft - track.offsetLeft < end - 2) last++;
      return last;
    };
    const stop = () => {
      win.clearTimeout(timer);
      timer = undefined;
    };
    const schedule = () => {
      stop();
      if (
        !destroyed &&
        !editing &&
        !stationary &&
        gallery.dataset.galleryAutoplay === 'true' &&
        lastPosition() > 0 &&
        !reduced() &&
        !hover &&
        !focus &&
        !paused &&
        !boxOpen &&
        !starting &&
        !videos.some(video => !video.paused && !video.ended) &&
        !doc.hidden
      )
        timer = win.setTimeout(
          () => go(index + 1),
          Math.max(1000, Number(gallery.dataset.galleryInterval) * 1000 || 5000)
        );
    };
    const startVideo = async (video, source = video) => {
      const request = ++videoRequest;
      starting = true;
      stop();
      videoStatus(video, '');
      try {
        const url = await sourceURL(source);
        if (destroyed || request !== videoRequest || source.hasAttribute('data-consent-blocked')) return;
        if (video.getAttribute('src') !== url) video.src = url;
        await video.play();
      } catch (error) {
        if (!destroyed && request === videoRequest) {
          video.controls = true;
          videoStatus(
            video,
            error.name === 'NotAllowedError'
              ? 'Bitte das Video über die Videosteuerung starten.'
              : 'Das Video konnte nicht abgespielt werden. Bitte Dateiformat und Browser-Unterstützung prüfen.'
          );
          const button = video.closest('[data-gallery-video-shell]')?.querySelector('[data-gallery-video-play]');
          if (button) button.hidden = false;
        }
      } finally {
        if (request === videoRequest) {
          starting = false;
          schedule();
        }
      }
    };
    const settle = () =>
      items.forEach((item, i) => {
        item.hidden = single && i !== index;
        item.setAttribute('aria-hidden', String(single && i !== index));
        item.inert = single && i !== index;
        item.style.zIndex = '';
      });
    const update = () => {
      items.forEach((item, i) => item.classList.toggle('is-current', i === index));
      buttons.forEach(button =>
        button.setAttribute('aria-current', String(Number(button.dataset.galleryTo) === index))
      );
      if (count) count.textContent = `${index + 1} / ${items.length}`;
      if (single)
        for (const item of [items[index], items[(index + 1) % items.length]]) {
          const image = item.querySelector('img');
          if (image) image.loading = 'eager';
        }
      if (!single && !stationary) {
        const max = lastPosition(),
          navigation = gallery.querySelector('.gallery-navigation'),
          dots = gallery.querySelector('.gallery-dots');
        if (navigation) navigation.hidden = max === 0;
        if (dots) dots.hidden = max === 0;
        buttons.forEach(button => (button.hidden = Number(button.dataset.galleryTo) > max));
      }
      const thumb = gallery.querySelector(`.gallery-thumbnail[data-gallery-to="${index}"]`),
        strip = thumb?.parentElement;
      if (strip && strip.clientWidth) {
        const left = thumb.offsetLeft - strip.offsetLeft;
        if (left < strip.scrollLeft || left + thumb.offsetWidth > strip.scrollLeft + strip.clientWidth)
          strip.scrollLeft = Math.max(0, left - strip.clientWidth / 2 + thumb.offsetWidth / 2);
      }
    };
    const showLarge = () => {
      if (!dialog) return;
      const item = items[index],
        source = item.querySelector('img'),
        movie = item.querySelector('[data-gallery-video]'),
        large = dialog.querySelector('[data-gallery-large]');
      large.hidden = Boolean(movie);
      resetZoom(Boolean(movie));
      if (largeVideo) {
        pauseVideo(largeVideo);
        largeVideo.hidden = !movie;
        videoStatus(largeVideo, '');
      }
      if (movie && largeVideo) {
        large.removeAttribute('src');
        largeVideo.setAttribute('aria-label', movie.getAttribute('aria-label') || 'Video');
        const poster = movie.getAttribute('poster');
        if (poster) largeVideo.setAttribute('poster', poster);
        else largeVideo.removeAttribute('poster');
        if (movie.hasAttribute('data-consent-blocked')) {
          largeVideo.removeAttribute('src');
          largeVideo.removeAttribute('poster');
          return;
        }
        const url = movie.currentSrc || movie.getAttribute('src'),
          request = videoRequest,
          current = index;
        if (url) largeVideo.src = url;
        else {
          largeVideo.removeAttribute('src');
          sourceURL(movie)
            .then(url => {
              if (!destroyed && boxOpen && current === index && request === videoRequest) largeVideo.src = url;
            })
            .catch(() => {
              if (boxOpen && current === index) videoStatus(largeVideo, 'Die Videodatei ist nicht verfügbar.');
            });
        }
      } else {
        if (largeVideo?.hasAttribute('src')) {
          largeVideo.removeAttribute('src');
          largeVideo.load();
        }
        large.src = source?.currentSrc || source?.getAttribute('src') || '';
        large.alt = source?.alt || '';
        large.style.filter = source ? win.getComputedStyle(source).filter || 'none' : 'none';
      }
      dialog.querySelector('[data-gallery-large-title]').textContent =
        item.querySelector('.slider-caption-title')?.textContent || '';
      dialog.querySelector('[data-gallery-large-text]').textContent =
        item.querySelector('.slider-caption-text')?.textContent || '';
      dialog.querySelector('[data-gallery-large-count]').textContent = `${index + 1} / ${items.length}`;
    };
    const go = (next, animate = true) => {
      const positions = boxOpen ? items.length : lastPosition() + 1,
        target = ((next % positions) + positions) % positions,
        previous = index;
      index = target;
      const stamp = ++generation;
      animations.forEach(animation => animation.cancel());
      animations = [];
      settle();
      update();
      if (target !== previous) pauseVideos();
      if (
        single &&
        target !== previous &&
        animate &&
        !reduced() &&
        items[index].animate &&
        gallery.dataset.galleryTransition !== 'none'
      ) {
        const duration = Math.max(0, Math.min(5000, Number(gallery.dataset.galleryDuration) || 0)),
          kind = gallery.dataset.galleryTransition,
          direction = next >= previous ? 1 : -1;
        if (duration) {
          const from = items[previous],
            to = items[index];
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
                      {opacity: 0, transform: 'scale(1.05)'}
                    ],
                    [
                      {opacity: 0, transform: 'scale(.95)'},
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
          Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
            if (stamp !== generation) return;
            animations.forEach(animation => animation.cancel());
            animations = [];
            settle();
          });
        }
      }
      if (!single && !stationary && !boxOpen) {
        const left = items[index].offsetLeft - track.offsetLeft;
        if (track.scrollTo) track.scrollTo({left, behavior: animate && !reduced() ? 'smooth' : 'auto'});
        else track.scrollLeft = left;
      }
      if (boxOpen) showLarge();
      onChange(gallery, index);
      schedule();
    };
    const afterClose = () => {
      if (!boxOpen) return;
      boxOpen = false;
      resetZoom();
      pauseVideos();
      if (largeVideo?.hasAttribute('src')) {
        largeVideo.removeAttribute('src');
        largeVideo.load();
      }
      dialogPlaceholder?.replaceWith(dialog);
      dialogPlaceholder = null;
      doc.body.style.overflow = oldOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
      go(Math.min(index, lastPosition()), false);
    };
    const close = () => {
      if (!dialog || !boxOpen) return;
      if (dialog.close) dialog.close();
      else dialog.removeAttribute('open');
      afterClose();
    };
    listen(doc, 'webdoodle-consent-change', () => {
      if (items.some(item => item.querySelector('[data-consent-blocked]'))) {
        pauseVideos();
        close();
        if (largeVideo) {
          largeVideo.removeAttribute('src');
          largeVideo.removeAttribute('poster');
          largeVideo.load();
        }
      }
    });
    const open = (next, trigger) => {
      if (!dialog || editing) return;
      if (boxOpen) {
        go(next, false);
        return;
      }
      pauseVideos();
      previousFocus = trigger || doc.activeElement;
      oldOverflow = doc.body.style.overflow;
      boxOpen = true;
      go(next, false);
      stop();
      dialogPlaceholder = doc.createComment('gallery-lightbox');
      dialog.before(dialogPlaceholder);
      (gallery.closest('.site-root') || doc.body).append(dialog);
      doc.body.style.overflow = 'hidden';
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute('open', '');
      dialog.querySelector('[data-gallery-close]').focus();
    };
    const action = (node, fn) =>
      listen(node, 'click', event => {
        event.preventDefault();
        event.stopPropagation();
        fn(event);
      });
    action(gallery.querySelector('[data-gallery-prev]'), () => go(index - 1));
    action(gallery.querySelector('[data-gallery-next]'), () => go(index + 1));
    buttons.forEach(button => action(button, () => go(Number(button.dataset.galleryTo))));
    gallery
      .querySelectorAll('[data-gallery-open]')
      .forEach(button => action(button, () => open(Number(button.dataset.galleryOpen), button)));
    if (!editing)
      items.forEach((item, i) => {
        const button = item.querySelector('[data-gallery-video-play]'),
          video = item.querySelector('[data-gallery-video]');
        if (!button || !video) return;
        action(button, () => {
          go(i, false);
          if (dialog && gallery.dataset.galleryLightbox === 'true') {
            open(i, button);
            startVideo(largeVideo, video);
          } else startVideo(video);
        });
      });
    videos.forEach(video => {
      if (video !== largeVideo && !editing) video.controls = false;
      listen(video, 'play', () => {
        if (
          doc.hidden ||
          (video === largeVideo && !boxOpen) ||
          (single && video !== largeVideo && video.closest('[data-gallery-item]') !== items[index])
        ) {
          pauseVideo(video);
          return;
        }
        doc.querySelectorAll('[data-gallery-video],[data-gallery-large-video]').forEach(other => {
          if (other !== video) pauseVideo(other);
        });
        video.controls = true;
        const shell = video.closest('[data-gallery-video-shell]');
        shell?.setAttribute('data-gallery-playing', '');
        const button = shell?.querySelector('[data-gallery-video-play]');
        if (button) button.hidden = true;
        videoStatus(video, '');
        stop();
      });
      const stopped = () => {
        video.closest('[data-gallery-video-shell]')?.removeAttribute('data-gallery-playing');
        schedule();
      };
      listen(video, 'pause', stopped);
      listen(video, 'ended', () => {
        stopped();
        const button = video.closest('[data-gallery-video-shell]')?.querySelector('[data-gallery-video-play]');
        if (button) {
          button.hidden = false;
          video.controls = false;
        }
      });
      listen(video, 'error', () => {
        videoStatus(video, 'Das Video konnte nicht geladen werden. Bitte Datei und Browser-Unterstützung prüfen.');
        const button = video.closest('[data-gallery-video-shell]')?.querySelector('[data-gallery-video-play]');
        if (button) button.hidden = false;
        schedule();
      });
    });
    action(play, () => {
      paused = !paused;
      play.setAttribute('aria-pressed', String(paused));
      play.setAttribute('aria-label', paused ? 'Diashow starten' : 'Diashow pausieren');
      play.textContent = paused ? '▶' : 'Ⅱ';
      schedule();
    });
    action(dialog?.querySelector('[data-gallery-close]'), close);
    action(dialog?.querySelector('[data-gallery-lightbox-prev]'), () => go(index - 1, false));
    action(dialog?.querySelector('[data-gallery-lightbox-next]'), () => go(index + 1, false));
    listen(dialog, 'close', () => {
      if (!dialog.open) afterClose();
    });
    listen(dialog, 'cancel', event => {
      event.preventDefault();
      close();
    });
    listen(dialog, 'click', event => {
      if (event.target === dialog || event.target.matches('.gallery-lightbox-panel,.gallery-lightbox-stage')) close();
    });
    listen(dialog, 'keydown', event => {
      if (event.defaultPrevented) return;
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) && !event.target.closest('video')) {
        event.preventDefault();
        go(
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : index + (event.key === 'ArrowRight' ? 1 : -1),
          false
        );
      } else if (event.key === 'Tab') {
        const focusable = [...dialog.querySelectorAll('button:not([disabled]):not([hidden]),video[controls]:not([hidden])')],
          first = focusable[0],
          last = focusable.at(-1);
        if (event.shiftKey && doc.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && doc.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
    listen(gallery, 'keydown', event => {
      if (event.target.closest('video,dialog,input,textarea,select,[contenteditable],[data-resize-height]')) return;
      if (stationary) return;
      const next = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      go(next);
    });
    if (editing)
      listen(gallery, 'click', event => {
        const item = event.target.closest('[data-gallery-item]');
        if (item) {
          index = Number(item.dataset.galleryItem);
          update();
          onChange(gallery, index);
        }
      });
    listen(gallery, 'pointerenter', () => {
      hover = true;
      stop();
    });
    listen(gallery, 'pointerleave', () => {
      hover = false;
      schedule();
    });
    listen(gallery, 'focusin', () => {
      focus = true;
      stop();
    });
    listen(gallery, 'focusout', event => {
      if (!gallery.contains(event.relatedTarget)) {
        focus = false;
        schedule();
      }
    });
    listen(track, 'pointerdown', event => {
      if (
        !editing &&
        !stationary &&
        event.pointerType === 'touch' &&
        !event.target.closest('video,button,.slider-caption')
      )
        pointer = {x: event.clientX, y: event.clientY};
    });
    listen(track, 'pointerup', event => {
      if (!pointer) return;
      const dx = event.clientX - pointer.x,
        dy = event.clientY - pointer.y;
      pointer = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) go(index + (dx < 0 ? 1 : -1));
    });
    listen(track, 'pointercancel', () => {
      pointer = null;
    });
    const layout = () => {
      if (gallery.dataset.gallery === 'fluid')
        items.forEach(item => {
          const image = item.querySelector('img'),
            video = item.querySelector('[data-gallery-video]'),
            width = video?.videoWidth || image?.naturalWidth,
            height = video?.videoHeight || image?.naturalHeight;
          if (width && height) {
            const rowHeight = parseFloat(win.getComputedStyle(gallery).getPropertyValue('--gallery-row-height')) || 240;
            item.style.setProperty('--gallery-fluid-width', `${Math.round((rowHeight * width) / height)}px`);
          }
        });
      if (!boxOpen && index > lastPosition()) go(lastPosition(), false);
      update();
      schedule();
    };
    items.forEach(item => {
      listen(item.querySelector('img'), 'load', layout);
      listen(item.querySelector('video'), 'loadedmetadata', layout);
    });
    listen(win, 'resize', layout);
    listen(doc, 'visibilitychange', () => {
      if (doc.hidden) pauseVideos();
      schedule();
    });
    listen(motion, 'change', () => {
      if (reduced()) {
        generation++;
        animations.forEach(animation => animation.cancel());
        animations = [];
        settle();
      }
      schedule();
    });
    settle();
    update();
    layout();
    schedule();
    controllers.push({
      gallery,
      go,
      open,
      close,
      select(next) {
        pauseVideos();
        index = Math.max(0, Math.min(items.length - 1, Number(next) || 0));
        update();
        onChange(gallery, index);
      },
      get index() {
        return index;
      }
    });
    cleanups.push(() => {
      destroyed = true;
      generation++;
      pauseVideos();
      stop();
      animations.forEach(animation => animation.cancel());
      close();
    });
  }
  return {
    controllers,
    destroy() {
      cleanups.forEach(cleanup => cleanup());
    }
  };
}
