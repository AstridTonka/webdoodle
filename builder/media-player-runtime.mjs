// This function is also serialized into standalone websites.
export function bindMediaPlayers(doc) {
  const cleanups = [],
    listen = (node, type, fn) => {
      node.addEventListener(type, fn);
      cleanups.push(() => node.removeEventListener(type, fn));
    };
  const time = value => {
    const seconds = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0)),
      h = Math.floor(seconds / 3600),
      m = Math.floor(seconds / 60) % 60,
      s = String(seconds % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  };
  for (const root of doc.querySelectorAll('[data-media-player][data-media-custom]')) {
    const media = root.querySelector('audio,video'),
      controls = root.querySelector('[data-media-controls]'),
      play = root.querySelector('[data-media-play]'),
      seek = root.querySelector('[data-media-seek]'),
      clock = root.querySelector('[data-media-time]'),
      mute = root.querySelector('[data-media-mute]'),
      volumeToggle = root.querySelector('[data-volume-toggle]'),
      volume = root.querySelector('[data-media-volume]'),
      fullscreen = root.querySelector('[data-media-fullscreen]'),
      status = root.querySelector('[data-media-status]');
    if (!media || !controls || !play) continue;
    const nativeControls = media.controls;
    let disposed = false;
    media.muted = media.hasAttribute('muted');
    media.controls = false;
    controls.hidden = false;
    root.dataset.mediaEnhanced = '';
    const update = () => {
      const duration = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 0,
        position = Math.max(0, media.currentTime || 0),
        silent = media.muted || media.volume === 0,
        playing = !media.paused && !media.ended;
      play.disabled = !media.hasAttribute('src');
      play.setAttribute('aria-label', playing ? 'Pausieren' : 'Abspielen');
      play.setAttribute('aria-pressed', String(playing));
      root.classList.toggle('is-playing', playing);
      root.classList.toggle('is-muted', silent);
      if (seek) {
        seek.disabled = !duration;
        seek.value = duration ? Math.round(Math.min(1, position / duration) * 1000) : 0;
        seek.style.setProperty('--player-progress', `${Number(seek.value) / 10}%`);
        seek.setAttribute('aria-valuetext', `${time(position)} von ${time(duration)}`);
      }
      if (clock) clock.textContent = `${time(position)} / ${time(duration)}`;
      if (mute) {
        mute.setAttribute('aria-label', silent ? 'Ton einschalten' : 'Stummschalten');
        mute.setAttribute('aria-pressed', String(silent));
      }
      if (volume) {
        volume.value = Math.round(media.volume * 100);
        volume.style.setProperty('--player-progress', `${volume.value}%`);
        volume.setAttribute('aria-valuetext', `${Math.round(media.volume * 100)} %`);
      }
    };
    listen(play, 'click', async () => {
      if (!media.paused && !media.ended) media.pause();
      else
        try {
          status.textContent = '';
          await media.play();
        } catch {
          if (!disposed) status.textContent = 'Wiedergabe konnte nicht gestartet werden. Bitte die Mediendatei prüfen.';
        }
      if (!disposed) update();
    });
    if (seek)
      listen(seek, 'input', () => {
        if (Number.isFinite(media.duration) && media.duration > 0)
          media.currentTime = Math.max(0, Math.min(1, Number(seek.value) / 1000)) * media.duration;
        update();
      });
    if (mute)
      listen(mute, 'click', () => {
        if (media.volume === 0) {
          media.volume = 1;
          media.muted = false;
        } else media.muted = !media.muted;
        update();
      });
    if (volumeToggle && volume) {
      const expand = open => volumeToggle.setAttribute('aria-expanded', String(open));
      listen(volumeToggle, 'click', () => expand(volumeToggle.getAttribute('aria-expanded') !== 'true'));
      listen(controls, 'focusout', event => {
        if (![volumeToggle, volume].includes(event.relatedTarget)) expand(false);
      });
      listen(controls, 'keydown', event => {
        if (event.key !== 'Escape' || volumeToggle.getAttribute('aria-expanded') !== 'true') return;
        event.stopPropagation();
        expand(false);
        volumeToggle.focus();
      });
    }
    if (volume)
      listen(volume, 'input', () => {
        media.volume = Math.max(0, Math.min(1, Number(volume.value) / 100));
        if (media.volume > 0) media.muted = false;
        update();
      });
    if (fullscreen) {
      fullscreen.hidden = !(root.requestFullscreen || media.webkitEnterFullscreen);
      listen(fullscreen, 'click', async () => {
        try {
          if (doc.fullscreenElement === root) await doc.exitFullscreen();
          else if (root.requestFullscreen) await root.requestFullscreen();
          else media.webkitEnterFullscreen?.();
        } catch {
          if (!disposed) status.textContent = 'Vollbild ist hier nicht verfügbar.';
        }
      });
      listen(doc, 'fullscreenchange', () => {
        const active = doc.fullscreenElement === root;
        fullscreen.setAttribute('aria-label', active ? 'Vollbild verlassen' : 'Vollbild');
        fullscreen.setAttribute('aria-pressed', String(active));
      });
    }
    for (const event of [
      'loadedmetadata',
      'durationchange',
      'timeupdate',
      'play',
      'pause',
      'ended',
      'volumechange',
      'emptied',
      'canplay'
    ])
      listen(media, event, update);
    listen(media, 'error', () => {
      status.textContent = 'Die Mediendatei konnte nicht geladen werden.';
    });
    const observer = new doc.defaultView.MutationObserver(update);
    observer.observe(media, {attributes: true, attributeFilter: ['src']});
    update();
    cleanups.push(() => {
      disposed = true;
      observer.disconnect();
      if (!media.paused) media.pause();
      media.controls = nativeControls;
      controls.hidden = true;
      delete root.dataset.mediaEnhanced;
    });
  }
  return {
    destroy() {
      cleanups.splice(0).forEach(fn => fn());
    }
  };
}
export const mediaPlayerRuntime = () => `(${bindMediaPlayers.toString()})(document);\n`;
