import {t} from './i18n.mjs';
import {elementActionButtons, mountToolbar} from './element-toolbar.mjs';
import {formatRuns, selectedRuns, runsFromDOM, renderRuns, inlineLink} from './rich-text.mjs';
import {parseColor, hexColor, rgbHex} from './colors.mjs';

function pointAt(root, offset) {
  let remaining = offset,
    found;
  const walk = node => {
    if (found) return;
    if (node.nodeType === 3) {
      if (remaining <= node.textContent.length) {
        found = [node, remaining];
        return;
      }
      remaining -= node.textContent.length;
    } else if (node.nodeName === 'BR') {
      const index = [...node.parentNode.childNodes].indexOf(node);
      if (remaining <= 1) {
        found = [node.parentNode, index + remaining];
        return;
      }
      remaining--;
    } else for (const child of node.childNodes) walk(child);
  };
  for (const child of root.childNodes) walk(child);
  return found || [root, root.childNodes.length];
}
export function createInlineToolbar(doc, {node, save, onAction, dock}) {
  const toolbar = doc.createElement('div');
  toolbar.className = 'inline-text-toolbar';
  toolbar.dataset.inlineToolbar = '';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', t('Text formatieren'));
  toolbar.innerHTML = `<div class="inline-text-tools"><button type="button" data-rich-format="bold" aria-label="${t('Fett')}" aria-pressed="false" title="${t('Fett (Strg+B)')}"><b>B</b></button><button type="button" data-rich-format="italic" aria-label="${t('Kursiv')}" aria-pressed="false" title="${t('Kursiv (Strg+I)')}"><i>I</i></button><button type="button" data-rich-format="underline" aria-label="${t('Unterstreichen')}" aria-pressed="false" title="${t('Unterstreichen (Strg+U)')}"><u>U</u></button><button type="button" data-rich-panel="color" aria-label="${t('Textfarbe')}" aria-expanded="false">${t('Textfarbe')}</button><button type="button" data-rich-panel="link" aria-label="${t('Link einfügen oder ändern')}" aria-expanded="false">${t('Link')}</button><button type="button" data-rich-clear title="${t('Formatierung der markierten Wörter entfernen')}">${t('Format zurücksetzen')}</button><span data-rich-hint>${t('Text markieren')}</span>${onAction && (dock || node.closest('[data-element]')?.parentElement?.closest('[data-element]')) ? `<button type="button" data-canvas-action="parent" title="${t('Übergeordnete Ebene auswählen')}">${t('↑ Übergeordnet')}</button>` : ''}${onAction ? elementActionButtons('Element', {transfer: Boolean(dock)}) : ''}</div><div class="inline-text-panel" data-rich-color-panel hidden><label>${t('Textfarbe')} <input type="color" data-rich-color aria-label="${t('Textfarbe auswählen')}" value="#7764df"></label><input type="text" data-rich-color-value aria-label="${t('Textfarbe als HEX oder RGBA')}" placeholder="#7764df" value="#7764df" maxlength="64"><button type="button" data-rich-color-reset>${t('Standardfarbe')}</button></div><div class="inline-text-panel" data-rich-link-panel hidden><input type="text" data-rich-url aria-label="${t('Link-Adresse')}" placeholder="${t('https://… oder #kontakt')}" maxlength="2000"><label><input type="checkbox" data-rich-new-tab> ${t('In neuem Tab öffnen')}</label><button type="button" data-rich-link-apply>${t('Übernehmen')}</button><button type="button" data-rich-unlink>${t('Link entfernen')}</button><small data-rich-error role="status"></small></div>`;
  // Like the element toolbar, the active element's grip (⠿ name) comes first, so the label at the top
  // left always belongs to what is being edited and it can still be dragged.
  const owner = node.closest('[data-element]'),
    grip = owner?.querySelector(':scope > [data-drag-element], :scope > .container-editor-bar > [data-drag-element]');
  if (onAction && grip) {
    const handle = grip.cloneNode(true);
    handle.className = 'canvas-drag-handle';
    toolbar.querySelector('.inline-text-tools').prepend(handle);
    // The grip now sits in the toolbar; the one inside the element would cover the text being edited.
    owner.classList.add('has-floating-actions');
  }
  let selection = null,
    destroyed = false;
  const listeners = [];
  const on = (target, type, fn) => {
    target.addEventListener(type, fn);
    listeners.push([target, type, fn]);
  };
  const {position, destroy} = mountToolbar(toolbar, owner || node, dock);
  const remember = () => {
    const native = doc.defaultView.getSelection();
    if (native?.rangeCount && !toolbar.contains(toolbar.ownerDocument.activeElement)) {
      const range = native.getRangeAt(0);
      if (node.contains(range.startContainer) && node.contains(range.endContainer)) {
        const before = doc.createRange();
        before.selectNodeContents(node);
        before.setEnd(range.startContainer, range.startOffset);
        const start = runsFromDOM(before.cloneContents())
            .map(run => run.text)
            .join('').length,
          length = runsFromDOM(range.cloneContents())
            .map(run => run.text)
            .join('').length;
        selection = {start, end: start + length};
      }
    }
    const selected = selection && selection.end > selection.start,
      runs = selected ? selectedRuns(runsFromDOM(node), selection.start, selection.end) : [];
    for (const button of toolbar.querySelectorAll('[data-rich-format]')) {
      button.disabled = !selected;
      button.setAttribute('aria-pressed', String(runs.length > 0 && runs.every(run => run[button.dataset.richFormat])));
    }
    for (const button of toolbar.querySelectorAll('[data-rich-panel],[data-rich-clear]')) button.disabled = !selected;
    toolbar.querySelector('[data-rich-hint]').textContent = selected ? t('Markierte Wörter') : t('Text markieren');
  };
  const restore = () => {
    if (!selection) return;
    node.focus();
    const range = doc.createRange(),
      start = pointAt(node, selection.start),
      end = pointAt(node, selection.end);
    range.setStart(...start);
    range.setEnd(...end);
    const native = doc.defaultView.getSelection();
    native.removeAllRanges();
    native.addRange(range);
  };
  const apply = (patch, focus = true) => {
    if (!selection || selection.start === selection.end) return;
    node.innerHTML = renderRuns(formatRuns(runsFromDOM(node), selection.start, selection.end, patch));
    if (focus) restore();
    save();
    remember();
    position();
  };
  const toggle = key => {
    remember();
    if (!selection) return;
    const runs = selectedRuns(runsFromDOM(node), selection.start, selection.end);
    apply({[key]: !runs.every(run => run[key])});
  };
  const closePanels = () => {
    for (const panel of toolbar.querySelectorAll('.inline-text-panel')) panel.hidden = true;
    for (const button of toolbar.querySelectorAll('[data-rich-panel]')) button.setAttribute('aria-expanded', 'false');
  };
  const link = () => {
    const input = toolbar.querySelector('[data-rich-url]'),
      href = inlineLink(input.value);
    if (!href) {
      input.setCustomValidity(t('Bitte https://…, mailto:…, tel:… oder einen Seitenanker eingeben.'));
      toolbar.querySelector('[data-rich-error]').textContent = input.validationMessage;
      return;
    }
    apply({href, newTab: toolbar.querySelector('[data-rich-new-tab]').checked});
    closePanels();
    position();
  };
  // A picked colour applies at once. A swatch also closes the panel and lifts the selection, so the new
  // colour is visible right away (the selection highlight of the website would cover it).
  const pickColor = value => {
    if (!parseColor(value) || !selection) return;
    const end = selection.end;
    apply({color: hexColor(value)});
    closePanels();
    const native = doc.defaultView.getSelection();
    if (native?.rangeCount && node.contains(native.anchorNode)) native.collapseToEnd();
    selection = {start: end, end};
    position();
  };
  on(toolbar, 'pointerdown', event => {
    if (event.target.closest('button') && !event.target.closest('[data-drag-element]')) {
      remember();
      event.preventDefault();
    }
  });
  // Only its fields may take the focus: a press on a label or an empty spot would end the editing.
  on(toolbar, 'mousedown', event => {
    if (!event.target.closest('input,textarea,select,[data-drag-element]')) event.preventDefault();
  });
  on(toolbar, 'click', event => {
    event.stopPropagation();
    const action = event.target.closest('[data-canvas-action]');
    if (action) {
      onAction?.(action.dataset.canvasAction);
      return;
    }
    const format = event.target.closest('[data-rich-format]');
    if (format) {
      toggle(format.dataset.richFormat);
      return;
    }
    const panelButton = event.target.closest('[data-rich-panel]');
    if (panelButton) {
      remember();
      const panel = toolbar.querySelector(`[data-rich-${panelButton.dataset.richPanel}-panel]`),
        open = panel.hidden;
      closePanels();
      panel.hidden = !open;
      panelButton.setAttribute('aria-expanded', String(open));
      if (open) {
        const runs = selectedRuns(runsFromDOM(node), selection.start, selection.end);
        if (panelButton.dataset.richPanel === 'link') {
          const input = panel.querySelector('[data-rich-url]');
          const current = runs.find(run => run.href);
          input.value = current?.href || '';
          panel.querySelector('[data-rich-new-tab]').checked = current?.newTab === true;
          input.setCustomValidity('');
          toolbar.querySelector('[data-rich-error]').textContent = '';
          input.focus();
        } else {
          const value = runs.find(run => run.color)?.color || '#7764df';
          panel.querySelector('[data-rich-color-value]').value = value;
          panel.querySelector('[data-rich-color]').value = rgbHex(value);
        }
      }
      position();
      return;
    }
    if (event.target.closest('[data-rich-clear]'))
      apply({bold: false, italic: false, underline: false, color: null, href: null, newTab: false});
    if (event.target.closest('[data-rich-color-reset]')) apply({color: null});
    if (event.target.closest('[data-rich-link-apply]')) link();
    if (event.target.closest('[data-rich-unlink]')) {
      apply({href: null, newTab: false});
      closePanels();
      position();
    }
  });
  on(toolbar, 'input', event => {
    event.target.setCustomValidity?.('');
    if (event.target.matches('[data-rich-color]')) {
      toolbar.querySelector('[data-rich-color-value]').value = event.target.value;
      apply({color: event.target.value}, false);
    }
    // Typing a HEX/RGBA value: it applies as soon as it is a valid colour.
    if (event.target.matches('[data-rich-color-value]') && parseColor(event.target.value)) {
      toolbar.querySelector('[data-rich-color]').value = rgbHex(event.target.value);
      apply({color: hexColor(event.target.value)}, false);
    }
  });
  on(toolbar, 'rich-color-pick', event => pickColor(event.detail));
  on(toolbar, 'keydown', event => {
    if (event.key === 'Enter' && event.target.matches('input')) {
      event.preventDefault();
      event.stopPropagation();
      if (event.target.closest('[data-rich-link-panel]')) link();
      else {
        // Enter in the colour field: finish (the valid colour is already applied), invalid input says so.
        const input = toolbar.querySelector('[data-rich-color-value]');
        if (!parseColor(input.value)) {
          input.setCustomValidity(t('Bitte eine gültige HEX- oder RGBA-Farbe eingeben.'));
          input.reportValidity?.();
          return;
        }
        pickColor(input.value);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closePanels();
      restore();
      position();
    }
  });
  on(doc, 'selectionchange', remember);
  on(node, 'keyup', remember);
  on(node, 'mouseup', remember);
  on(node, 'input', remember);
  remember();
  position();
  return {
    contains: target => Boolean(target && toolbar.contains(target)),
    keydown(event) {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && ['b', 'i', 'u'].includes(event.key.toLowerCase())) {
        event.preventDefault();
        toggle({b: 'bold', i: 'italic', u: 'underline'}[event.key.toLowerCase()]);
        return true;
      }
      return false;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      destroy();
      for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
      // An element toolbar that is still open keeps the grip hidden.
      if (owner && !(dock || doc).querySelector('[data-element-toolbar]')) owner.classList.remove('has-floating-actions');
    }
  };
}
