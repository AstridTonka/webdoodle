import {t} from './i18n.mjs';
// Whole sentences per kind, so every language can phrase the tooltips naturally.
const actionTitles = {
  Abschnitt: () => [t('Abschnitt duplizieren'), t('Abschnitt löschen (Entf)')],
  Spalte: () => [t('Spalte duplizieren'), t('Spalte löschen (Entf)')],
  Element: () => [t('Element duplizieren'), t('Element löschen (Entf)')]
};
export const elementActionButtons = (subject = 'Element', {transfer = false} = {}) => {
  const [duplicate, remove] = (actionTitles[subject] || actionTitles.Element)();
  return `<span class="canvas-action-divider" aria-hidden="true"></span><button type="button" data-canvas-action="duplicate" title="${duplicate}">${t('Duplizieren')}</button>${transfer ? `<button type="button" data-canvas-action="transfer" title="${t('Auf eine andere Seite kopieren oder verschieben')}">${t('Auf andere Seite …')}</button>` : ''}<button type="button" data-canvas-action="delete" class="canvas-action-delete" title="${remove}">${t('Löschen')}</button>`;
};

export function positionElementToolbar(toolbar, anchor) {
  const doc = toolbar.ownerDocument,
    win = doc.defaultView;
  // Column actions belong above their container, away from content and resize grips.
  const owner =
    toolbar.dataset.selectionKind === 'cell'
      ? anchor.closest('[data-container-layout]')?.closest('[data-element]')
      : null;
  const rect = (owner || anchor).getBoundingClientRect(),
    // The visible width without the scrollbar, otherwise the toolbar just misses fitting and wraps.
    width = doc.documentElement.clientWidth || win.innerWidth,
    height = doc.documentElement.clientHeight || win.innerHeight;
  toolbar.style.maxWidth = `${Math.max(160, width - 16)}px`;
  // Measure the natural width at the left edge, where nothing squeezes it.
  toolbar.style.left = `${win.scrollX}px`;
  const box = toolbar.getBoundingClientRect(),
    left = Math.max(8, Math.min(rect.left, width - (box.width || 460) - 8));
  toolbar.style.left = `${left + win.scrollX}px`;
  // Measure the height again at the final place: a toolbar that still wraps there is taller.
  const tall = toolbar.getBoundingClientRect().height || box.height || 44;
  let top = rect.top - tall - 8;
  // Without room above, the toolbar goes below the element rather than over its content.
  if (top < 8) top = rect.bottom + 8 + tall <= height ? rect.bottom + 8 : 8;
  toolbar.style.top = `${top + win.scrollY}px`;
}

// Buttons that appear later (e.g. for a text selection) can make the toolbar wrap and grow; then it is
// placed again so it never covers the element. The frame delay keeps resize observer loops away.
export function followToolbarSize(toolbar, position) {
  const win = toolbar.ownerDocument.defaultView;
  if (!win.ResizeObserver) return () => {};
  let frame = 0,
    size = '';
  const observer = new win.ResizeObserver(([entry]) => {
    const next = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`;
    if (next === size) return;
    size = next;
    win.cancelAnimationFrame(frame);
    frame = win.requestAnimationFrame(position);
  });
  observer.observe(toolbar);
  return () => {
    win.cancelAnimationFrame(frame);
    observer.disconnect();
  };
}

// Both selection and text editing use the same actions. In the mobile preview they
// live in the editor, outside the website iframe, even while the canvas scrolls.
export function mountToolbar(toolbar, anchor, dock) {
  const doc = anchor.ownerDocument;
  if (!dock) {
    doc.body.append(toolbar);
    const position = () => positionElementToolbar(toolbar, anchor);
    doc.defaultView.addEventListener('resize', position);
    doc.defaultView.addEventListener('scroll', position);
    position();
    const unfollow = followToolbarSize(toolbar, position);
    return {
      position,
      destroy() {
        unfollow();
        doc.defaultView.removeEventListener('resize', position);
        doc.defaultView.removeEventListener('scroll', position);
        toolbar.remove();
      }
    };
  }
  const row = toolbar.querySelector('.inline-text-tools');
  row.classList.add('canvas-actions');
  const more = doc.createElement('button');
  more.type = 'button';
  more.className = 'canvas-more';
  more.title = t('Weitere Aktionen');
  more.setAttribute('aria-label', more.title);
  more.setAttribute('aria-expanded', 'false');
  more.textContent = '•••';
  const menu = doc.createElement('div');
  menu.className = 'canvas-more-actions';
  menu.hidden = true;
  row.querySelector('[data-rich-hint]')?.classList.add('visually-hidden');
  menu.append(...row.querySelectorAll('[data-rich-clear],[data-canvas-action="transfer"],[data-canvas-action="delete"]'));
  if (menu.childElementCount) row.append(more, menu);
  dock.append(toolbar);

  const open = value => {
    menu.hidden = !value;
    more.setAttribute('aria-expanded', String(value));
  };
  menu.addEventListener('click', () => open(false));
  more.addEventListener('click', event => {
    open(menu.hidden);
    if (!menu.hidden && event.detail === 0) menu.querySelector('button:enabled')?.focus();
  });
  const outside = event => {
    if (!menu.hidden && !menu.contains(event.target) && !more.contains(event.target)) open(false);
  };
  const escape = event => {
    if (menu.hidden || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    open(false);
    more.focus({preventScroll: true});
  };
  const documents = [doc, dock.ownerDocument];
  for (const target of documents) {
    target.addEventListener('pointerdown', outside, true);
    target.addEventListener('focusin', outside, true);
    target.addEventListener('keydown', escape, true);
  }
  return {
    position() {},
    destroy() {
      for (const target of documents) {
        target.removeEventListener('pointerdown', outside, true);
        target.removeEventListener('focusin', outside, true);
        target.removeEventListener('keydown', escape, true);
      }
      toolbar.remove();
    }
  };
}

export function createElementToolbar(doc, {anchor, label, onAction, kind, dock}) {
  const toolbar = doc.createElement('div');
  toolbar.className = 'inline-text-toolbar';
  toolbar.dataset.elementToolbar = '';
  toolbar.dataset.selectionKind = kind || 'element';
  if (kind === 'section') toolbar.dataset.sectionToolbar = '';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', t('{label}: Aktionen', {label}));
  toolbar.innerHTML =
    '<div class="inline-text-tools"><span data-element-action-label></span>' +
    (kind === 'section'
      ? `<button type="button" data-canvas-action="insert-section" title="${t('Neuen Abschnitt direkt unter diesem einfügen')}">${t('+ Abschnitt darunter')}</button>`
      : `<button type="button" data-canvas-action="parent" title="${t('Übergeordnete Ebene auswählen')}">${t('↑ Übergeordnet')}</button>`) +
    elementActionButtons(kind === 'section' ? 'Abschnitt' : kind === 'cell' ? 'Spalte' : 'Element', {transfer: kind !== 'cell'}) +
    '</div>';
  toolbar.querySelector('[data-element-action-label]').textContent = label;
  // Flex and grid containers keep their handle in the container bar next to “+ Spalte”.
  const source = anchor.querySelector(':scope > [data-drag-element], :scope > .container-editor-bar > [data-drag-element]');
  if (source) {
    const drag = source.cloneNode(true);
    drag.className = 'canvas-drag-handle';
    toolbar.querySelector('[data-element-action-label]').replaceWith(drag);
    anchor.classList.add('has-floating-actions');
  }
  const mounted = mountToolbar(toolbar, anchor, dock);
  const keepFocus = event => {
    if (event.target.closest('button') && !event.target.closest('[data-drag-element]')) event.preventDefault();
  };
  toolbar.addEventListener('pointerdown', keepFocus);
  toolbar.addEventListener('mousedown', keepFocus);
  toolbar.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    const button = event.target.closest('[data-canvas-action]');
    if (button) onAction(button.dataset.canvasAction);
  });
  return {
    contains: node => Boolean(node && toolbar.contains(node)),
    position: mounted.position,
    destroy() {
      mounted.destroy();
      // A text toolbar opened meanwhile carries the grip now and keeps the label hidden.
      if (!(dock || doc).querySelector('[data-inline-toolbar]')) anchor.classList.remove('has-floating-actions');
    }
  };
}
