import {t} from './i18n.mjs';
export function bindSidebarResize(doc, {onResize = () => {}, storage = doc.defaultView.localStorage} = {}) {
  const workspace = doc.querySelector('.studio-workspace');
  if (!workspace) return;
  const defaults = {left: 242, right: 268},
    widths = {...defaults};
  try {
    const saved = JSON.parse(storage.getItem('webdoodle-sidebar-widths'));
    for (const key of ['left', 'right']) if (Number.isFinite(saved?.[key])) widths[key] = saved[key];
  } catch {}
  const limits = side => {
    const viewport = workspace.clientWidth || doc.defaultView.innerWidth || 1400,
      rail = workspace.querySelector('.rail')?.getBoundingClientRect().width || 112,
      other = side === 'left' ? 'right' : 'left',
      min = side === 'left' ? 190 : 240;
    return [min, Math.max(min, Math.min(540, viewport - rail - widths[other] - 320))];
  };
  const handles = {};
  const apply = (side, value, save = true) => {
    const [min, max] = limits(side);
    widths[side] = Math.round(Math.max(min, Math.min(max, value)));
    workspace.style.setProperty(`--sidebar-${side}`, widths[side] + 'px');
    const handle = handles[side];
    if (handle) {
      handle.setAttribute('aria-valuemin', min);
      handle.setAttribute('aria-valuemax', max);
      handle.setAttribute('aria-valuenow', widths[side]);
      handle.setAttribute('aria-valuetext', t('{value} Pixel', {value: widths[side]}));
    }
    if (save)
      try {
        storage.setItem('webdoodle-sidebar-widths', JSON.stringify(widths));
      } catch {}
    onResize();
  };
  for (const side of ['left', 'right']) {
    const handle = doc.createElement('button');
    handles[side] = handle;
    handle.type = 'button';
    handle.className = `sidebar-resize sidebar-resize-${side}`;
    handle.dataset.sidebarResize = side;
    handle.setAttribute('role', 'separator');
    handle.setAttribute('aria-orientation', 'vertical');
    handle.setAttribute('aria-controls', side === 'left' ? 'left-panel' : 'inspector');
    handle.setAttribute(
      'aria-label',
      side === 'left' ? t('Linke Seitenleiste verbreitern oder verkleinern') : t('Rechte Seitenleiste verbreitern oder verkleinern')
    );
    handle.title = t('Ziehen: Breite ändern · Pfeiltasten · Doppelklick: zurücksetzen');
    workspace.append(handle);
    let drag;
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      drag = {x: event.clientX, width: widths[side]};
      handle.setPointerCapture?.(event.pointerId);
      workspace.classList.add('is-resizing-sidebar');
    });
    handle.addEventListener('pointermove', event => {
      if (drag) apply(side, drag.width + (event.clientX - drag.x) * (side === 'left' ? 1 : -1));
    });
    const finish = () => {
      drag = null;
      workspace.classList.remove('is-resizing-sidebar');
    };
    handle.addEventListener('pointerup', finish);
    handle.addEventListener('pointercancel', finish);
    handle.addEventListener('dblclick', () => apply(side, defaults[side]));
    handle.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const [min, max] = limits(side);
      apply(
        side,
        event.key === 'Home'
          ? min
          : event.key === 'End'
            ? max
            : widths[side] +
              (event.key === 'ArrowRight' ? 1 : -1) * (side === 'left' ? 1 : -1) * (event.shiftKey ? 20 : 10)
      );
    });
    apply(side, widths[side], false);
  }
  doc.defaultView.addEventListener('resize', () => {
    apply('left', widths.left, false);
    apply('right', widths.right, false);
  });
}
