import {t} from './i18n.mjs';
import {esc} from './core.mjs';
import {colorControl, syncColorField} from './color-picker.mjs';
import {hexColor, parseColor} from './colors.mjs';
import {gradientStops, setGradientStops, gradientCSS, gradientColorAt, maxGradientStops} from './gradients.mjs';

const marker = (stop, selected) =>
  `<button type="button" class="gradient-stop" data-gradient-stop="${esc(stop.id)}" role="slider" aria-label="${t('Farbstopp verschieben')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${stop.position}" aria-valuetext="${stop.position} %, ${stop.color}" aria-current="${stop.id === selected}" title="${stop.color} · ${stop.position} %" style="left:${stop.position}%;--stop-color:${stop.color}"></button>`;
export function gradientEditorMarkup(prefix, settings, wizard) {
  const stops = gradientStops(settings, prefix),
    selected = stops[0];
  return `<div class="gradient-stop-editor" data-gradient-editor="${prefix}" data-gradient-selected="${selected.id}">
 <div class="gradient-track" data-gradient-track tabindex="0" role="group" aria-label="${t('Verlaufsbalken: Klicken fügt einen Farbstopp hinzu. Enter fügt einen Stopp in der Mitte hinzu.')}"><span class="gradient-preview" data-gradient-preview style="background-image:${gradientCSS({angle: 90, stops})}" aria-hidden="true"></span>${stops.map(stop => marker(stop, selected.id)).join('')}</div>
 <p class="small-note gradient-help">${t('Auf den Balken klicken: Farbe hinzufügen. Griffe ziehen: Position ändern.')}</p>
 <div class="gradient-stop-toolbar"><span data-gradient-selection-label aria-live="polite">${t('Farbstopp {n} von {count}', {n: 1, count: stops.length})}</span><button type="button" class="text-button" data-gradient-add>${t('+ Farbe hinzufügen')}</button></div>
 ${colorControl(t('Farbe des Stopps'), `${prefix}GradientStopColor`, selected.color, wizard, selected.color, {binding: false, ...(settings.id ? {idPrefix: `section-${settings.id}`} : {})})}
 <div class="gradient-stop-position"><label class="field"><span>${t('Position (%)')}</span><input type="number" data-gradient-position min="0" max="100" step="0.1" value="${selected.position}" required></label><button type="button" class="text-button" data-gradient-remove ${stops.length <= 2 ? 'disabled' : ''}>${t('Farbstopp entfernen')}</button></div>
 </div>`;
}
export function syncGradientEditor(editor, settings) {
  const stops = gradientStops(settings, editor.dataset.gradientEditor),
    selected = stops.find(stop => stop.id === editor.dataset.gradientSelected) || stops[0];
  const changed = editor.__selected !== undefined && editor.__selected !== selected.id;
  editor.dataset.gradientSelected = selected.id;
  editor.__selected = selected.id;
  const track = editor.querySelector('[data-gradient-track]');
  track.querySelector('[data-gradient-preview]').style.backgroundImage = gradientCSS({angle: 90, stops});
  const handles = new Map(
    [...track.querySelectorAll('[data-gradient-stop]')].map(handle => [handle.dataset.gradientStop, handle])
  );
  for (const stop of stops) {
    let handle = handles.get(stop.id);
    if (!handle) {
      track.insertAdjacentHTML('beforeend', marker(stop, selected.id));
      handle = track.lastElementChild;
    }
    handles.delete(stop.id);
    handle.style.left = `${stop.position}%`;
    handle.style.setProperty('--stop-color', stop.color);
    handle.setAttribute('aria-valuenow', stop.position);
    handle.setAttribute('aria-valuetext', `${stop.position} %, ${stop.color}`);
    handle.setAttribute('aria-current', String(stop.id === selected.id));
    handle.title = `${stop.color} · ${stop.position} %`;
  }
  for (const handle of handles.values()) handle.remove();
  const control = editor.querySelector('[data-color-field]');
  control.dataset.colorFallback = selected.color;
  if (changed || !control.contains(editor.ownerDocument.activeElement)) {
    syncColorField(control, selected.color, {writeValue: true});
    control.querySelector('[data-color-value]').setCustomValidity('');
  }
  const input = editor.querySelector('[data-gradient-position]');
  if (changed || input !== editor.ownerDocument.activeElement) input.value = selected.position;
  editor.querySelector('[data-gradient-remove]').disabled = stops.length <= 2;
  editor.querySelector('[data-gradient-add]').disabled = stops.length >= maxGradientStops;
  editor.querySelector('[data-gradient-selection-label]').textContent =
    t('Farbstopp {n} von {count}', {n: stops.indexOf(selected) + 1, count: stops.length});
}
const bound = new WeakSet();
export function bindGradientEditors(doc, api) {
  if (bound.has(doc)) return;
  bound.add(doc);
  const transactions = new WeakMap();
  let dragging = null;
  const begin = editor => {
    if (!transactions.has(editor)) transactions.set(editor, api.begin(editor));
  };
  const finish = editor => {
    if (!transactions.has(editor)) return;
    const before = transactions.get(editor);
    transactions.delete(editor);
    api.change(editor, {final: true, before});
  };
  const update = (editor, stops) => {
    begin(editor);
    setGradientStops(api.settings(editor), editor.dataset.gradientEditor, stops);
    syncGradientEditor(editor, api.settings(editor));
    api.change(editor, {final: false});
  };
  const select = (editor, id) => {
    if (editor.dataset.gradientSelected !== id) finish(editor);
    editor.__selected = editor.dataset.gradientSelected;
    editor.dataset.gradientSelected = id;
    syncGradientEditor(editor, api.settings(editor));
  };
  const atPointer = (track, event) => {
    const rect = track.getBoundingClientRect();
    return rect.width
      ? Math.round(Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)) * 10) / 10
      : 50;
  };
  const add = (editor, at) => {
    const stops = gradientStops(api.settings(editor), editor.dataset.gradientEditor);
    if (stops.length >= maxGradientStops) return;
    finish(editor);
    let id = 'stop-1',
      n = 1;
    while (stops.some(stop => stop.id === id)) id = `stop-${++n}`;
    const added = {id, color: gradientColorAt(stops, at), position: at};
    editor.__selected = editor.dataset.gradientSelected;
    editor.dataset.gradientSelected = id;
    update(editor, [...stops, added]);
    finish(editor);
    editor.querySelector(`[data-gradient-stop="${id}"]`)?.focus();
  };
  const remove = editor => {
    const stops = gradientStops(api.settings(editor), editor.dataset.gradientEditor);
    if (stops.length <= 2) return;
    const index = stops.findIndex(stop => stop.id === editor.dataset.gradientSelected);
    finish(editor);
    editor.__selected = editor.dataset.gradientSelected;
    editor.dataset.gradientSelected = stops[index === 0 ? 1 : index - 1].id;
    update(
      editor,
      stops.filter((_, i) => i !== index)
    );
    finish(editor);
    editor.querySelector(`[data-gradient-stop="${editor.dataset.gradientSelected}"]`)?.focus();
  };
  doc.addEventListener('click', event => {
    const editor = event.target.closest('[data-gradient-editor]');
    if (!editor) return;
    const handle = event.target.closest('[data-gradient-stop]');
    if (handle) {
      select(editor, handle.dataset.gradientStop);
      return;
    }
    if (event.target.closest('[data-gradient-remove]')) {
      remove(editor);
      return;
    }
    if (event.target.closest('[data-gradient-add]')) {
      const stops = gradientStops(api.settings(editor), editor.dataset.gradientEditor),
        edges = [0, ...stops.map(stop => stop.position), 100];
      let at = 50,
        gap = -1;
      for (let i = 1; i < edges.length; i++)
        if (edges[i] - edges[i - 1] > gap) {
          gap = edges[i] - edges[i - 1];
          at = (edges[i] + edges[i - 1]) / 2;
        }
      add(editor, Math.round(at * 10) / 10);
      return;
    }
    const track = event.target.closest('[data-gradient-track]');
    if (track) add(editor, atPointer(track, event));
  });
  const edit = event => {
    const editor = event.target.closest('[data-gradient-editor]');
    if (!editor) return;
    const color = event.target.matches('[data-color-value]'),
      position = event.target.matches('[data-gradient-position]');
    if (!color && !position) return;
    if (!event.target.checkValidity() || (color && !parseColor(event.target.value))) return;
    const stops = gradientStops(api.settings(editor), editor.dataset.gradientEditor),
      id = editor.dataset.gradientSelected;
    update(
      editor,
      stops.map(stop =>
        stop.id === id
          ? {...stop, ...(color ? {color: hexColor(event.target.value)} : {position: Number(event.target.value)})}
          : stop
      )
    );
    if (event.type === 'change') finish(editor);
  };
  doc.addEventListener('input', edit);
  doc.addEventListener('change', edit);
  doc.addEventListener('focusout', event => {
    const editor = event.target.closest('[data-gradient-editor]');
    if (editor && !editor.contains(event.relatedTarget)) finish(editor);
  });
  doc.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-gradient-stop]');
    if (!handle || event.button !== 0) return;
    event.preventDefault();
    const editor = handle.closest('[data-gradient-editor]');
    select(editor, handle.dataset.gradientStop);
    handle.focus();
    handle.setPointerCapture?.(event.pointerId);
    dragging = {editor, id: handle.dataset.gradientStop, x: event.clientX, pointerId: event.pointerId, moved: false};
  });
  doc.addEventListener('pointermove', event => {
    if (
      !dragging ||
      event.pointerId !== dragging.pointerId ||
      (!dragging.moved && Math.abs(event.clientX - dragging.x) < 2)
    )
      return;
    dragging.moved = true;
    const {editor, id} = dragging;
    if (!editor.isConnected) {
      dragging = null;
      return;
    }
    const stops = gradientStops(api.settings(editor), editor.dataset.gradientEditor),
      at = atPointer(editor.querySelector('[data-gradient-track]'), event);
    update(
      editor,
      stops.map(stop => (stop.id === id ? {...stop, position: at} : stop))
    );
  });
  const endDrag = event => {
    if (dragging && event.pointerId === dragging.pointerId) {
      finish(dragging.editor);
      dragging = null;
    }
  };
  doc.addEventListener('pointerup', endDrag);
  doc.addEventListener('pointercancel', endDrag);
  doc.addEventListener('keydown', event => {
    const editor = event.target.closest('[data-gradient-editor]');
    if (!editor) return;
    const handle = event.target.closest('[data-gradient-stop]');
    if (
      handle &&
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Delete', 'Backspace'].includes(event.key)
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      select(editor, handle.dataset.gradientStop);
      if (['Delete', 'Backspace'].includes(event.key)) {
        remove(editor);
        return;
      }
      const stops = gradientStops(api.settings(editor), editor.dataset.gradientEditor),
        current = stops.find(stop => stop.id === handle.dataset.gradientStop),
        delta = (event.shiftKey ? 10 : 1) * (['ArrowLeft', 'ArrowDown'].includes(event.key) ? -1 : 1);
      const at =
        event.key === 'Home' ? 0 : event.key === 'End' ? 100 : Math.min(100, Math.max(0, current.position + delta));
      update(
        editor,
        stops.map(stop => (stop.id === current.id ? {...stop, position: at} : stop))
      );
      finish(editor);
    } else if (event.target.matches('[data-gradient-track]') && ['Enter', ' '].includes(event.key)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      add(editor, 50);
    }
  });
}
