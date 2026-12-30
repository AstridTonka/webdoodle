export function bindSectionBackgrounds(doc) {
  const win = doc.defaultView || window,
    media = win.matchMedia?.('(prefers-reduced-motion: reduce)'),
    // Phones and data saver show the poster only; the video is then not even downloaded.
    small = win.matchMedia?.('(max-width: 760px)'),
    saveData = Boolean(win.navigator?.connection?.saveData),
    cleanups = [];
  for (const section of doc.querySelectorAll('.site-section,.layout-wrapper')) {
    const background = section.querySelector(':scope > .section-background') || section,
      belongs = node => node.closest('.site-section,.layout-wrapper') === section;
    const video = [...background.querySelectorAll('[data-background-video]')].find(belongs),
      slideshow = background.matches('[data-background-slideshow]')
        ? background
        : [...background.querySelectorAll('[data-background-slideshow]')].find(belongs),
      slides = [...background.querySelectorAll('.section-background-slide')].filter(belongs),
      button = section.querySelector(':scope > [data-background-toggle]');
    if (!video && slides.length < 2) continue;
    let paused = false,
      override = false,
      index = 0,
      timer = null,
      destroyed = false;
    const stop = () => {
      if (timer !== null) {
        win.clearTimeout(timer);
        timer = null;
      }
    };
    const running = () => !destroyed && !paused && !doc.hidden && (!media?.matches || override);
    const stillImage = () => Boolean(video?.getAttribute('poster')) && (Boolean(small?.matches) || saveData);
    const fail = () => {
      if (destroyed) return;
      paused = true;
      video?.classList.remove('is-playing');
      if (button) {
        button.textContent = '▶';
        button.setAttribute('aria-label', 'Hintergrund abspielen');
        button.setAttribute('aria-pressed', 'true');
      }
    };
    const update = () => {
      stop();
      const play = running();
      if (button) {
        button.textContent = play ? 'Ⅱ' : '▶';
        button.setAttribute('aria-label', play ? 'Hintergrund pausieren' : 'Hintergrund abspielen');
        button.setAttribute('aria-pressed', String(!play));
      }
      if (button) button.hidden = stillImage() && slides.length < 2;
      if (video) {
        video.muted = true;
        if (play && !stillImage()) {
          video.classList.add('is-playing');
          try {
            const promise = video.play();
            promise?.catch(fail);
          } catch {
            fail();
          }
        } else {
          video.classList.remove('is-playing');
          video.pause();
        }
      }
      if (slides.length > 1 && play)
        timer = win.setTimeout(
          () => {
            slides[index].classList.remove('is-active');
            index = (index + 1) % slides.length;
            slides[index].classList.add('is-active');
            update();
          },
          Math.max(2000, Number(slideshow.dataset.interval) || 6000)
        );
    };
    const toggle = event => {
      event.stopPropagation();
      if (!running()) {
        paused = false;
        override = true;
      } else paused = true;
      update();
    };
    button?.addEventListener('click', toggle);
    video?.addEventListener('error', fail);
    doc.addEventListener('visibilitychange', update);
    media?.addEventListener?.('change', update);
    small?.addEventListener?.('change', update);
    update();
    cleanups.push(() => {
      destroyed = true;
      stop();
      button?.removeEventListener('click', toggle);
      video?.removeEventListener('error', fail);
      doc.removeEventListener('visibilitychange', update);
      media?.removeEventListener?.('change', update);
      small?.removeEventListener?.('change', update);
      if (video) video.pause();
    });
  }
  return {
    destroy() {
      for (const cleanup of cleanups) cleanup();
    }
  };
}
export const backgroundRuntime = () =>
  `/* Abschnittshintergründe: Video und Slideshow */\n(${bindSectionBackgrounds.toString()})(document);\n`;
