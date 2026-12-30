import {bounceForPeak, curveFrame, curveLimits} from './motion-effects.mjs';

// Dragging the motion curve writes into its fields (curve or bounce) and sends the usual
// input/change events, so saving, undo and the live update work like for any other field.
export function bindMotionCurveEditor(doc) {
  const win = doc.defaultView,
    clamp = (value, [min, max]) => Math.min(max, Math.max(min, value)),
    round = value => Math.round(value * 100) / 100;
  let drag = null;
  const scope = figure => figure.closest('#inspector, [data-theme-group]') || doc;
  const fieldOf = (figure, handle) =>
    scope(figure).querySelector(
      `[data-field="${handle === 'peak' ? figure.dataset.bounceField : figure.dataset.curveField}"]`
    );
  const send = (input, value, type) => {
    if (!input) return;
    input.value = String(value);
    input.dispatchEvent(new win.Event(type, {bubbles: true}));
  };
  // Pointer position in curve values: t from start (0) to end (1), v from start (0) to target (1).
  const pointAt = (figure, event) => {
    const box = figure.querySelector('svg').getBoundingClientRect(),
      x = ((event.clientX - box.left) / (box.width || 1)) * curveFrame.width,
      y = ((event.clientY - box.top) / (box.height || 1)) * curveFrame.height;
    return {
      t: (x - curveFrame.left) / (curveFrame.right - curveFrame.left),
      v:
        curveFrame.max -
        ((y - curveFrame.top) / (curveFrame.bottom - curveFrame.top)) * (curveFrame.max - curveFrame.min)
    };
  };
  const valueFor = (figure, handle, {t, v}) => {
    if (handle === 'peak') return bounceForPeak(v);
    const curve = figure.dataset.curve.split(',').map(Number),
      index = handle === '1' ? 0 : 2;
    curve[index] = round(clamp(t, curveLimits.x));
    curve[index + 1] = round(clamp(v, curveLimits.y));
    return curve.join(',');
  };
  const nearestHandle = (figure, event) => {
    let best = null;
    for (const handle of figure.querySelectorAll('[data-curve-handle]')) {
      const box = handle.getBoundingClientRect(),
        distance = Math.hypot(event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2));
      if (!best || distance < best.distance) best = {id: handle.dataset.curveHandle, distance};
    }
    return best?.id;
  };
  const onDown = event => {
    const figure = event.target.closest?.('[data-motion-curve-editor]');
    if (!figure || event.button > 0) return;
    const handle = event.target.closest('[data-curve-handle]')?.dataset.curveHandle || nearestHandle(figure, event);
    if (!handle) return;
    event.preventDefault();
    drag = {figure, handle, pointer: event.pointerId};
    figure.classList.add('is-dragging');
    figure.setPointerCapture?.(event.pointerId);
    send(fieldOf(figure, handle), valueFor(figure, handle, pointAt(figure, event)), 'input');
  };
  const onMove = event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    event.preventDefault();
    send(fieldOf(drag.figure, drag.handle), valueFor(drag.figure, drag.handle, pointAt(drag.figure, event)), 'input');
  };
  const onUp = event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const {figure, handle} = drag,
      input = fieldOf(figure, handle);
    drag = null;
    figure.classList.remove('is-dragging');
    if (input) input.dispatchEvent(new win.Event('change', {bubbles: true}));
  };
  // Arrow keys move the focused handle; the figure is redrawn, so focus moves to the new handle.
  const onKey = event => {
    const node = event.target.closest?.('[data-curve-handle]'),
      figure = node?.closest('[data-motion-curve-editor]');
    if (!figure || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const handle = node.dataset.curveHandle,
      input = fieldOf(figure, handle),
      step = event.shiftKey ? 0.1 : 0.02;
    if (!input) return;
    let value;
    if (handle === 'peak') {
      if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      value = Math.min(
        80,
        Math.max(0, Number(input.value) + (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1))
      );
    } else {
      const curve = figure.dataset.curve.split(',').map(Number),
        index = handle === '1' ? 0 : 2,
        horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight',
        direction = event.key === 'ArrowUp' || event.key === 'ArrowRight' ? 1 : -1;
      if (horizontal) curve[index] = round(clamp(curve[index] + direction * step, curveLimits.x));
      else curve[index + 1] = round(clamp(curve[index + 1] + direction * step, curveLimits.y));
      value = curve.join(',');
    }
    send(input, value, 'input');
    input.dispatchEvent(new win.Event('change', {bubbles: true}));
    figure.querySelector(`[data-curve-handle="${handle}"]`)?.focus();
  };
  doc.addEventListener('pointerdown', onDown);
  doc.addEventListener('pointermove', onMove);
  doc.addEventListener('pointerup', onUp);
  doc.addEventListener('pointercancel', onUp);
  doc.addEventListener('keydown', onKey);
  return () => {
    doc.removeEventListener('pointerdown', onDown);
    doc.removeEventListener('pointermove', onMove);
    doc.removeEventListener('pointerup', onUp);
    doc.removeEventListener('pointercancel', onUp);
    doc.removeEventListener('keydown', onKey);
  };
}
