import {t} from './i18n.mjs';
import {clone, clamp, reflowSection, sectionRowCount} from './core.mjs';
import {richTextKeys, runsFromDOM, normalizeRichText, renderRichText, runLines, setRunLines, sliceRuns, renderRuns} from './rich-text.mjs';
import {createInlineToolbar} from './inline-toolbar.mjs';
import {bindColorPalettes} from './color-palette.mjs';
import {createElementToolbar} from './element-toolbar.mjs';
import {stackStyle} from './stack-layout.mjs';
import {setElementHeight} from './element-resize.mjs';
import {elementBoxStyle} from './element-style.mjs';
import {elementHeightValue, elementHeightContentStyles} from './element-height.mjs';
import {gridRowTemplate} from './layout-containers.mjs';
import {bindGalleryPositionEditor} from './gallery-position-editor.mjs';

const textKeys = new Set([
  'title',
  'eyebrow',
  'text',
  'label',
  'quoteSource',
  'imageCaption',
  'formNameLabel',
  'formEmailLabel',
  'formMessageLabel',
  'formConsentLabel',
  'formSubmitLabel'
]);
const bindings = new WeakMap();
export const canvasEditorCSS = `
.site-root .editable-element>.element-handle{top:auto;bottom:100%;left:-1px;max-width:calc(100% + 2px);min-height:22px;padding:3px 8px;border-radius:5px 5px 0 0;font:11px/1.3 system-ui;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 8px #32204433;z-index:20}
.site-root .layout-container:has(.nested-element:hover),.site-root .layout-cell>.nested-element:hover{z-index:22}
.site-root .editable-element.has-floating-actions>.element-handle,.site-root .editable-element.has-floating-actions>.container-editor-bar>.element-handle{display:none!important}.site-root .editable-element:has([contenteditable]:focus)>:is(.element-handle,.element-resize-handle){display:none!important}.site-root .editable-element.has-floating-actions>.container-editor-bar{justify-content:flex-end}
.editable-element .site-gallery .gallery-item.is-current{outline:2px solid #7764df;outline-offset:-2px}
.site-root .editable-element .site-gallery .gallery-item img[data-inline-media]{cursor:grab;touch-action:none;user-select:none;-webkit-user-drag:none;transform:none!important;transition:none}
.is-positioning-gallery-image,.is-positioning-gallery-image *{cursor:grabbing!important;user-select:none}
.site-root :is(.element-table,.element-list)>.element-handle{top:-32px;left:0}
.inline-text-toolbar .canvas-drag-handle{background:#7764df;color:white;cursor:grab}.inline-text-toolbar .canvas-drag-handle:active{cursor:grabbing}
.button-add-beside{position:absolute;top:calc(100% + 4px);left:0;z-index:8;align-self:flex-start;border:1px dashed #b6a5d8;border-radius:5px;background:#faf7ff;color:#6250a4;font:11px/1.4 system-ui;padding:5px 9px;margin:0;cursor:pointer}.editable-element:not(:hover):not(.is-selected)>.button-add-beside{display:none}
.site-root .editable-element:has(>[data-replace-media])>.element-handle{max-width:max(28px,calc(100% - 144px))}
.site-root .editable-element:has(>.media-player){padding-top:38px}
.content-edit-toolbar{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px;padding:6px;background:#f7f4fc;border:1px solid #e5dfef;border-radius:6px}.content-edit-toolbar>button{font:12px/1.5 system-ui;padding:5px 8px;color:#493c5d;background:white;border:1px solid #c4b6dc;border-radius:4px;cursor:pointer}.content-edit-toolbar>button[aria-pressed=true]{background:#7764df;color:white}
.site-root .media-replace-button{position:absolute;top:6px;right:6px;z-index:20;max-width:calc(100% - 44px);min-height:28px;padding:4px 8px;border:1px solid #c4b6dc;border-radius:5px;background:#fff;color:#6250a4;font:600 11px/1.3 system-ui;box-shadow:0 2px 8px #32204433;cursor:pointer;opacity:0;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.editable-element:hover>.media-replace-button,.editable-element.is-selected>.media-replace-button,.media-replace-button:focus-visible{opacity:1;pointer-events:auto}
.site-root .media-replace-button:focus-visible{outline:2px solid #7764df;outline-offset:2px}
.html-embed-edit{position:absolute;inset:0;z-index:2;display:flex;align-items:flex-start;justify-content:flex-end;padding:8px;border:0;background:transparent;cursor:pointer}.html-embed-edit>span,.media-settings-button{padding:5px 8px;background:#fff;color:#6250a4;border:1px solid #c4b6dc;border-radius:5px;font:600 11px/1.4 system-ui}.media-settings-button{position:absolute;right:6px;top:6px;z-index:3;cursor:pointer}
.element-handle:focus-visible{display:block}
.element-handle,.element-resize-handle,.grid-area-toolbar,.grid-area-resize,.grid-area-size,.flex-cell-select,.container-divider{ text-shadow:none }
.editable-element:has(.editable-element:hover)>.element-handle:not(:focus-visible){display:none}
.editable-element.is-hidden-in-editor{opacity:.55;outline:1px dashed #9476cf}
.editable-element.is-hidden-in-editor:after{content:'${t('Ausgeblendet')}';position:absolute;right:4px;top:4px;border-radius:4px;padding:2px 5px;background:#ede7f7;color:#62546f;font:9px/1.5 system-ui,sans-serif;pointer-events:none}
.nav-edit-button{position:absolute;left:0;top:-17px;z-index:10;border:0;border-radius:4px;padding:3px 8px;background:#7764df;color:#fff;font:10px system-ui;opacity:0;cursor:pointer}.site-navigation:hover .nav-edit-button,.nav-edit-button:focus-visible{opacity:1}
[data-inline-field],[data-inline-setting]{cursor:text;min-width:8px;white-space:pre-wrap;border-radius:2px}
[data-inline-field]:hover,[data-inline-setting]:hover{outline:1px dashed #9d85d3;outline-offset:3px}
[data-inline-field].is-editing,[data-inline-setting].is-editing{outline:2px solid #9476cf!important;outline-offset:4px;background:#9476cf0a}
[data-inline-media],[data-inline-logo],[data-media-settings]{cursor:pointer}
.element-resize-handle{display:none;position:absolute;right:1px;bottom:1px;width:23px;height:23px;border:1px solid #fff;background:#7764df;color:white;border-radius:5px;font:16px/1 system-ui;cursor:ew-resize!important;padding:0;z-index:15;touch-action:none}
.editable-element:hover:not(:has(.editable-element:hover))>.element-resize-handle,.editable-element.is-selected>.element-resize-handle,.element-resize-handle:focus-visible{display:block}
.is-resizing,.is-resizing *{cursor:ew-resize!important;user-select:none}
.element-height-handle{left:50%;right:auto;bottom:0;transform:translate(-50%,50%);width:calc(34px * var(--editor-ui-scale,1));height:calc(23px * var(--editor-ui-scale,1));font-size:calc(16px * var(--editor-ui-scale,1));cursor:ns-resize!important}
.layout-container .nested-element>.element-height-handle{left:calc(50% + 46px * var(--editor-ui-scale,1));z-index:16}
body.is-resizing-height,body.is-resizing-height *{cursor:ns-resize!important}
.site-root [data-inline-field]:empty:before{content:'${t('Text eingeben …')}';opacity:.45}
.inline-text-toolbar{position:absolute;z-index:1100;box-sizing:border-box;padding:7px;background:#fff;border:1px solid #c4b6dc;border-radius:9px;box-shadow:0 5px 24px #32204426;color:#493c5d;font:12px/1.5 ui-sans-serif,system-ui,sans-serif;letter-spacing:0;text-align:left}
.inline-text-tools,.inline-text-panel{display:flex;align-items:center;flex-wrap:wrap;gap:5px}.inline-text-toolbar [hidden]{display:none!important}
.inline-text-toolbar button{font:inherit;letter-spacing:0;line-height:1.5;color:#493c5d;background:#f7f4fc;border:1px solid #e5dfef;border-radius:5px;padding:5px 8px;min-height:30px;cursor:pointer}.inline-text-toolbar button[aria-pressed=true]{background:#7764df;color:#fff;border-color:#7764df}.inline-text-toolbar button:disabled{opacity:.4;cursor:default}.inline-text-toolbar button:focus-visible,.inline-text-toolbar input:focus-visible{outline:2px solid #7764df;outline-offset:2px}
.inline-text-toolbar input{box-sizing:border-box;min-width:0;max-width:100%;font:inherit;color:#493c5d;background:#fff;border:1px solid #c4b6dc;border-radius:4px;padding:5px 7px}.inline-text-toolbar input[type=color]{width:34px;height:30px;padding:2px}.inline-text-toolbar [data-rich-color-value]{width:120px}.inline-text-toolbar [data-rich-url]{flex:1;min-width:150px}.inline-text-toolbar label{display:flex;align-items:center;gap:6px;margin:0;font:inherit}.inline-text-toolbar [data-rich-hint]{font-size:10px;color:#8c7c9c;margin-left:4px}.inline-text-panel{border-top:1px solid #e5dfef;margin-top:7px;padding-top:7px}.inline-text-panel small{flex-basis:100%;color:#a32e56}
.inline-text-toolbar input[type=checkbox]{width:14px;height:14px;margin:0;padding:0;accent-color:#7764df}
.canvas-action-divider{align-self:stretch;border-left:1px solid #e5dfef;margin:2px 3px}.inline-text-toolbar .canvas-action-delete{color:#a32e56}.inline-text-toolbar .canvas-action-delete:hover{background:#fff0f4;border-color:#d9a2b5}
`;
export function canvasText(node) {
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeName === 'BR') return '\n';
  return [...node.childNodes]
    .map(
      (child, index) =>
        `${index && ['DIV', 'P', 'LI', 'DT', 'DD'].includes(child.nodeName) ? '\n' : ''}${canvasText(child)}`
    )
    .join('')
    .replace(/\u00a0/g, ' ');
}
export function updateInlineValue(target, key, value, cell, listIndex) {
  value = String(value)
    .replace(/\r\n?/g, '\n')
    .slice(0, key === 'brand' ? 80 : 12000);
  if (listIndex !== undefined) {
    const index = Number(listIndex),
      lines = target.text.split('\n');
    if (!Number.isInteger(index) || index < 0 || index >= lines.length) return;
    lines[index] = value.replace(/[\n\t]/g, ' ');
    target.text = lines.join('\n');
  } else if (cell) {
    const [row, col] = cell.split(':').map(Number);
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row > 100 || col > 100) return;
    const rows = target.text.split('\n').map(line => line.split('\t'));
    if (!rows[row]) return;
    rows[row][col] = value.replace(/[\n\t]/g, ' ');
    target.text = rows.map(line => line.join('\t')).join('\n');
  } else {
    target[key] = value;
    const fieldName = {
        formNameLabel: 'name',
        formEmailLabel: 'email',
        formMessageLabel: 'message',
        formConsentLabel: 'consent'
      }[key],
      field = fieldName && target.formFields?.find(field => field.name === fieldName);
    if (field) field.label = value;
  }
}
export function bindCanvasEditing(doc, api) {
  bindings.get(doc.body)?.();
  const listeners = [];
  const colorPalettes = bindColorPalettes(doc, () => api.getProject().settings);
  const listen = (type, handler) => {
    doc.body.addEventListener(type, handler);
    listeners.push([type, handler]);
  };
  bindings.set(doc.body, () => {
    positionEditor.destroy();
    colorPalettes.destroy();
    active?.toolbar?.destroy();
    actionToolbar?.destroy();
    api.toolbarDock?.removeEventListener('focusout', onFocusOut);
    listeners.forEach(([type, handler]) => doc.body.removeEventListener(type, handler));
    releaseLink();
    doc.removeEventListener('pointerdown', onPress, true);
    for (const type of ['pointerup', 'pointercancel']) doc.removeEventListener(type, releaseLink, true);
    doc.removeEventListener('click', onReleasedOutside, true);
  });
  let active = null,
    resizing = null,
    actionToolbar = null;
  const find = id =>
    api
      .getPage()
      .sections.flatMap(section => section.elements)
      .find(element => element.id === id);
  const containing = id => api.getPage().sections.find(section => section.elements.some(element => element.id === id));
  const performAction = (action, target) => {
    finish();
    api.elementAction?.(action, target);
  };
  const syncSelection = () => {
    actionToolbar?.destroy();
    actionToolbar = null;
    if (active?.rich || !api.elementAction) return;
    const target = api.selection?.();
    if (!target) return;
    const anchor =
      target.kind === 'section'
        ? doc.querySelector(`[data-section="${target.id}"]`)
        : target.slot == null
          ? doc.querySelector(`[data-element="${target.id}"]`)
          : doc.querySelector(`[data-container-layout="${target.id}"] > [data-container-cell="${target.slot}"]`);
    if (anchor)
      actionToolbar = createElementToolbar(doc, {
        anchor,
        dock: api.toolbarDock,
        label: target.label || 'Element',
        kind: target.kind,
        onAction: action => performAction(action, target)
      });
  };
  const save = () => {
    if (!active) return;
    const target = active.setting ? api.getProject().settings : find(active.id);
    const list = active.node.dataset.inlineList;
    if (target && active.rich && list !== undefined) {
      // One entry changed: the others keep their text and formatting.
      const lines = runLines(target, 'text'),
        index = Number(list);
      if (index >= 0 && index < lines.length) {
        lines[index] = runsFromDOM(active.node);
        setRunLines(target, 'text', lines);
        target.richText = normalizeRichText(target.richText, target);
      }
    } else if (target) {
      updateInlineValue(
        target,
        active.key,
        canvasText(active.node),
        active.node.dataset.inlineCell,
        active.node.dataset.inlineList
      );
      if (active.rich) {
        target.richText ??= {};
        target.richText[active.key] = runsFromDOM(active.node);
        target.richText = normalizeRichText(target.richText, target);
      }
    }
    api.saveDraft();
    api.resize();
  };
  const finish = (cancel = false) => {
    if (!active) return;
    if (!cancel) save();
    const edit = active;
    active = null;
    edit.toolbar?.destroy();
    edit.node.removeAttribute('contenteditable');
    edit.node.removeAttribute('role');
    edit.node.classList.remove('is-editing');
    if (cancel) {
      api.restoreDraft(edit.before);
      api.refresh();
      api.render();
      return;
    }
    if (edit.rich) {
      const target = find(edit.id),
        list = edit.node.dataset.inlineList;
      // A list entry shows only its own line, not the whole list text.
      if (target)
        edit.node.innerHTML =
          list === undefined ? renderRichText(target, edit.key) : renderRuns(runLines(target, 'text')[Number(list)] || []);
    }
    api.commit(edit.before);
    api.refresh();
    if (['UL', 'OL', 'MENU'].includes(edit.node.nodeName)) {
      const target = find(edit.id);
      edit.node.replaceChildren(
        ...target.text.split('\n').map(text => {
          const item = doc.createElement('li');
          item.textContent = text;
          return item;
        })
      );
    }
    if (edit.setting) api.render();
    syncSelection();
  };
  // The marked part of this text, cut off at its edges; null without a marking.
  const markedRange = node => {
    const selection = doc.defaultView.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return null;
    const range = selection.getRangeAt(0).cloneRange();
    if (!range.intersectsNode(node)) return null;
    const all = doc.createRange();
    all.selectNodeContents(node);
    if (!node.contains(range.startContainer)) range.setStart(all.startContainer, all.startOffset);
    if (!node.contains(range.endContainer)) range.setEnd(all.endContainer, all.endOffset);
    return range.collapsed ? null : range;
  };
  // Marking text often ends beside it. The browser then reports a click on whatever surrounds the text,
  // which must neither select that nor end the editing.
  let pressed = null,
    heldLink = null;
  const releaseLink = () => {
    heldLink?.link.setAttribute('href', heldLink.href);
    heldLink = null;
  };
  const onPress = event => {
    pressed = active?.toolbar?.contains(event.target)
      ? {toolbar: active.toolbar}
      : {field: event.target.closest?.('[data-inline-field],[data-inline-setting]')};
    // Browsers drag a link instead of marking its words. Without its address it counts as plain text, so it
    // goes without one while the button is down (a text being edited does not need this).
    releaseLink();
    const link = pressed.field && pressed.field !== active?.node && event.target.closest('a[href]');
    if (link) {
      heldLink = {link, href: link.getAttribute('href')};
      link.removeAttribute('href');
    }
  };
  const onReleasedOutside = event => {
    const {field, toolbar} = pressed || {};
    pressed = null;
    // Keyboard clicks have no press before them.
    if (!event.detail) return;
    const editing = toolbar ? active?.toolbar === toolbar : Boolean(field) && active?.node === field;
    if (toolbar ? !editing || toolbar.contains(event.target) : !field?.isConnected || field.contains(event.target)) return;
    if (!editing && !markedRange(field)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!editing) begin(field, event);
  };
  doc.addEventListener('pointerdown', onPress, true);
  for (const type of ['pointerup', 'pointercancel']) doc.addEventListener(type, releaseLink, true);
  doc.addEventListener('click', onReleasedOutside, true);
  const begin = (node, event) => {
    const setting = node.dataset.inlineSetting,
      key = setting || node.dataset.inlineField,
      id = node.closest('[data-element]')?.dataset.element;
    if ((!setting && !textKeys.has(key)) || (setting && setting !== 'brand')) return false;
    if (active?.node === node) {
      event?.preventDefault();
      return true;
    }
    finish();
    if (id) api.select(id);
    const rich =
      !setting &&
      richTextKeys.includes(key) &&
      !node.dataset.inlineCell &&
      /^(H[1-6]|P|SPAN|DIV|BLOCKQUOTE|Q|FIGCAPTION|SUMMARY)$/.test(node.nodeName) &&
      !node.closest('a,button,label');
    // Words marked with the mouse before the text was being edited stay marked.
    const marked = event && markedRange(node);
    active = {id, key, setting, rich, before: clone(api.getProject()), node};
    node.setAttribute('contenteditable', rich ? 'true' : 'plaintext-only');
    node.setAttribute('role', 'textbox');
    node.setAttribute('aria-multiline', node.dataset.inlineList === undefined ? 'true' : 'false');
    node.classList.add('is-editing');
    node.focus();
    const selection = doc.defaultView.getSelection();
    let range = marked || (event && doc.caretRangeFromPoint?.(event.clientX, event.clientY));
    if (!range || !node.contains(range.startContainer)) {
      range = doc.createRange();
      range.selectNodeContents(node);
      range.collapse(false);
    }
    selection?.removeAllRanges();
    selection?.addRange(range);
    if (rich)
      active.toolbar = createInlineToolbar(doc, {
        node,
        dock: api.toolbarDock,
        save,
        resize: api.resize,
        ...(api.elementAction ? {onAction: action => performAction(action, {id})} : {})
      });
    syncSelection();
    event?.preventDefault();
    return true;
  };
  const insertListText = value => {
    const edit = active,
      node = edit.node,
      list = node.closest('ul,ol'),
      target = find(edit.id),
      index = Number(node.dataset.inlineList),
      selection = doc.defaultView.getSelection(),
      text = canvasText(node);
    let start = text.length,
      end = start;
    if (selection?.rangeCount) {
      const selected = selection.getRangeAt(0);
      if (node.contains(selected.startContainer) && node.contains(selected.endContainer)) {
        const before = doc.createRange();
        before.selectNodeContents(node);
        before.setEnd(selected.startContainer, selected.startOffset);
        start = before.toString().length;
        end = start + selected.toString().length;
      }
    }
    // Split the entry at the caret: the formatting before and after it stays with its words.
    const current = runsFromDOM(node),
      parts = value.replace(/\r\n?/g, '\n').split('\n'),
      rows = parts.map((part, i) => [
        ...(i === 0 ? sliceRuns(current, 0, start) : []),
        ...(part ? [{text: part}] : []),
        ...(i === parts.length - 1 ? sliceRuns(current, end) : [])
      ]),
      lines = runLines(target, 'text');
    lines.splice(index, 1, ...rows);
    setRunLines(target, 'text', lines);
    target.richText = normalizeRichText(target.richText, target);
    node.innerHTML = renderRuns(rows[0]);
    let item = node.closest('li'),
      last = node;
    for (const row of rows.slice(1)) {
      const next = item.cloneNode(true),
        span = next.querySelector('[data-inline-list]');
      span.innerHTML = renderRuns(row);
      span.removeAttribute('contenteditable');
      span.removeAttribute('role');
      span.classList.remove('is-editing');
      item.after(next);
      item = next;
      last = span;
    }
    list.querySelectorAll('[data-inline-list]').forEach((span, i) => {
      span.dataset.inlineList = i;
      span.setAttribute('aria-label', t('Listenpunkt {n} bearbeiten', {n: i + 1}));
    });
    finish();
    begin(last);
  };
  const removeEmptyListItem = () => {
    const node = active.node,
      list = node.closest('ul,ol'),
      index = Number(node.dataset.inlineList),
      id = active.id;
    if (canvasText(node) || list.children.length < 2) return false;
    finish();
    const before = clone(api.getProject()),
      target = find(id),
      lines = runLines(target, 'text');
    lines.splice(index, 1);
    setRunLines(target, 'text', lines);
    target.richText = normalizeRichText(target.richText, target);
    node.closest('li').remove();
    list.querySelectorAll('[data-inline-list]').forEach((span, i) => {
      span.dataset.inlineList = i;
      span.setAttribute('aria-label', t('Listenpunkt {n} bearbeiten', {n: i + 1}));
    });
    api.commit(before);
    api.refresh();
    begin(list.querySelectorAll('[data-inline-list]')[Math.max(0, index - 1)]);
    return true;
  };
  const moveTableCell = (key, backward) => {
    const node = active.node,
      cells = [...node.closest('table').querySelectorAll('[data-inline-cell]')];
    let next;
    if (key === 'Tab') next = cells[cells.indexOf(node) + (backward ? -1 : 1)];
    else {
      const [row, col] = node.dataset.inlineCell.split(':').map(Number);
      next = cells.find(cell => cell.dataset.inlineCell === `${row + (backward ? -1 : 1)}:${col}`);
    }
    if (!next && key === 'Tab') return false;
    finish();
    if (next) begin(next);
    return true;
  };
  const syncGrid = section => {
    const grid = doc.querySelector(`[data-grid="${section.id}"]`);
    grid?.style.setProperty('--rows', sectionRowCount(section));
    if (api.changeSize) grid?.closest('.site-section')?.classList.add('responsive-grid');
    for (const element of section.elements) {
      if (element.parentId) continue;
      const node = doc.querySelector(`[data-element="${element.id}"]`);
      if (!node) continue;
      node.style.gridColumn = `${element.col}/span ${element.span}`;
      node.style.gridRow = `${element.row}/span ${element.rows}`;
      node.querySelector('[data-resize-element]')?.setAttribute('aria-valuenow', element.span);
    }
  };
  const ownLayout = node =>
    [...node.querySelectorAll('[data-container-layout]')].find(child => child.closest('[data-element]') === node);
  // Where a grid drag starts: its height and the sum of its row tracks as the browser laid them out.
  const gridBase = (node, element) => {
    const layout = node.matches('.element-grid-container') ? ownLayout(node) : null;
    if (!layout) return undefined;
    const style = doc.defaultView.getComputedStyle(layout),
      list = style.gridTemplateRows.split(/\s+/).map(parseFloat).filter(Number.isFinite),
      tracks = list.reduce((sum, value) => sum + value, 0),
      height = node.getBoundingClientRect().height,
      box = layout.getBoundingClientRect().height,
      px = key => parseFloat(style[key]) || 0,
      inner = px('paddingTop') + px('paddingBottom') + px('borderTopWidth') + px('borderBottomWidth'),
      gaps = Math.max(0, list.length - 1) * px('rowGap');
    if (!tracks || !box) return {height, tracks, row: element?.containerMinRow};
    return {height, tracks, row: element?.containerMinRow, overhead: height - box + inner + gaps};
  };
  const resizeHeight = (id, height, stageHeight, grid) => {
    const options = grid ? {stageHeight, grid} : {stageHeight};
    const section = api.changeHeight
      ? api.changeHeight(id, height, options)
      : setElementHeight(containing(id), id, height, 'desktop', options);
    syncGrid(section);
    const element = section.elements.find(element => element.id === id),
      node = doc.querySelector(`[data-element="${id}"]`);
    if (!node) return;
    node.style.cssText += elementBoxStyle(element, api.getProject().settings) + stackStyle(element, section.elements);
    // Flex containers grow through their own minimum height (Stil → Größe), not the element box.
    if (element.type === 'flex-container')
      ownLayout(node)?.style.setProperty('--container-min-height', `${element.containerMinHeight}${element.containerMinHeightUnit}`);
    // Grid containers scale their rows.
    if (element.type === 'grid-container') {
      const layout = ownLayout(node);
      layout?.style.setProperty('--container-min-row', `${element.containerMinRow}px`);
      layout?.style.setProperty('--container-row-template', gridRowTemplate(element));
    }
    for (const {selector, style} of elementHeightContentStyles(element))
      for (const child of node.querySelectorAll(selector)) child.style.cssText += style;
    const pixels =
        element.parentId && stageHeight
          ? element.stackHeight
            ? Math.round((stageHeight * element.stackHeight) / 100)
            : node.offsetHeight
          : elementHeightValue(element),
      handle = node.querySelector(':scope > [data-resize-height]');
    handle?.setAttribute('aria-valuenow', pixels);
    handle?.setAttribute('aria-valuetext', t('{value} Pixel', {value: pixels}));
  };
  const endResize = (cancel = false) => {
    if (!resizing) return;
    const resize = resizing;
    resizing = null;
    doc.body.classList.remove('is-resizing', 'is-resizing-height');
    if (cancel) api.restoreDraft(resize.before);
    else api.commit(resize.before);
    api.refresh();
    api.render();
  };
  listen('input', event => {
    if (active?.node.contains(event.target)) save();
  });
  const onFocusOut = event => {
    if (!active || (active.node !== event.target && !active.toolbar?.contains(event.target))) return;
    const edit = active;
    const inside = target => edit.node.contains(target) || edit.toolbar?.contains(target) || actionToolbar?.contains(target);
    if (inside(event.relatedTarget)) return;
    // Another browser tab or window (e.g. to copy an address): the focus comes back to the same place.
    const top = api.toolbarDock?.ownerDocument || doc.defaultView.parent.document;
    if (!event.relatedTarget && event.target.ownerDocument.activeElement === event.target && !top.hasFocus()) return;
    if (api.toolbarDock && edit.toolbar && !event.relatedTarget) {
      // Crossing the iframe boundary hides relatedTarget. Wait for the new focus
      // before deciding whether the user left the text and its formatting controls.
      const parent = api.toolbarDock.ownerDocument;
      doc.defaultView.setTimeout(() => {
        if (active !== edit || !edit.node.isConnected) return;
        const target = parent.activeElement === doc.defaultView.frameElement ? doc.activeElement : parent.activeElement;
        if (!inside(target)) finish();
      }, 0);
    } else finish();
  };
  listen('focusout', onFocusOut);
  api.toolbarDock?.addEventListener('focusout', onFocusOut);
  listen('paste', event => {
    if (!active || !active.node.contains(event.target)) return;
    event.preventDefault();
    const value = event.clipboardData?.getData('text/plain') || '',
      selection = doc.defaultView.getSelection();
    if (active.node.dataset.inlineList !== undefined && /[\r\n]/.test(value)) {
      insertListText(value);
      return;
    }
    if (selection?.rangeCount && active.node.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const text = doc.createTextNode(value);
      range.insertNode(text);
      range.setStartAfter(text);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
    } else active.node.append(doc.createTextNode(value));
    save();
  });
  listen('pointerdown', event => {
    const handle = event.target.closest('[data-resize-element],[data-resize-height]');
    if (!handle || event.button !== 0) return;
    if (handle.hasAttribute('data-resize-height')) {
      finish();
      const id = handle.dataset.resizeHeight,
        node = handle.closest('[data-element]'),
        rect = node.getBoundingClientRect(),
        section = api.viewSection?.(id) || containing(id),
        element = section.elements.find(element => element.id === id),
        stageHeight = node.parentElement.matches('.stack-stage')
          ? node.parentElement.getBoundingClientRect().height
          : 0;
      resizing = {
        axis: 'height',
        id,
        start: event.clientY,
        // A tilted picture has a larger outline than its own height.
        height: (node.matches('.media-tilted') && node.offsetHeight) || rect.height || elementHeightValue(element) || 200,
        grid: gridBase(node, element),
        stageHeight,
        before: clone(api.getProject()),
        section
      };
      api.select(id);
      handle.setPointerCapture?.(event.pointerId);
      doc.body.classList.add('is-resizing', 'is-resizing-height');
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    finish();
    const id = handle.dataset.resizeElement,
      section = api.viewSection?.(id) || containing(id),
      element = section.elements.find(e => e.id === id),
      rect = handle.closest('[data-grid]').getBoundingClientRect();
    api.select(element.id);
    resizing = {
      id: element.id,
      start: event.clientX,
      span: element.span,
      unit: (rect.width + section.gap) / 12,
      before: clone(api.getProject()),
      section
    };
    handle.setPointerCapture?.(event.pointerId);
    doc.body.classList.add('is-resizing');
    event.preventDefault();
    event.stopPropagation();
  });
  // Section grip: whole grid rows, measured from the start of the drag.
  const sectionRowUnit = id => {
    const grid = doc.querySelector(`[data-grid="${id}"]`),
      gap = grid ? parseFloat(doc.defaultView.getComputedStyle(grid).rowGap) || 0 : 16;
    return 26 + gap;
  };
  const resizeSection = (id, rows) => {
    const section = api.changeSectionRows?.(id, rows);
    if (!section) return;
    syncGrid(section);
    const handle = doc.querySelector(`[data-resize-section="${id}"]`),
      count = sectionRowCount(section);
    handle?.setAttribute('aria-valuenow', count);
    handle?.setAttribute('aria-valuetext', t('{count} Rasterzeilen', {count}));
  };
  listen('pointerdown', event => {
    const handle = event.target.closest('[data-resize-section]');
    if (!handle || event.button !== 0 || !api.changeSectionRows) return;
    finish();
    const id = handle.dataset.resizeSection,
      grid = doc.querySelector(`[data-grid="${id}"]`);
    resizing = {
      axis: 'section',
      id,
      start: event.clientY,
      rows: Number(grid?.style.getPropertyValue('--rows')) || Number(handle.getAttribute('aria-valuenow')) || 4,
      unit: sectionRowUnit(id),
      before: clone(api.getProject())
    };
    handle.setPointerCapture?.(event.pointerId);
    doc.body.classList.add('is-resizing', 'is-resizing-height');
    event.preventDefault();
    event.stopPropagation();
  });
  listen('pointermove', event => {
    if (!resizing) return;
    if (resizing.axis === 'section') {
      resizeSection(resizing.id, resizing.rows + Math.round((event.clientY - resizing.start) / resizing.unit));
      api.resize();
      event.preventDefault();
      return;
    }
    const element = find(resizing.id);
    if (!element) return;
    if (resizing.axis === 'height') {
      resizeHeight(element.id, resizing.height + event.clientY - resizing.start, resizing.stageHeight, resizing.grid);
      api.resize();
      event.preventDefault();
      return;
    }
    const width = resizing.span + Math.round((event.clientX - resizing.start) / Math.max(1, resizing.unit));
    if (api.changeSize) {
      syncGrid(api.changeSize(element.id, width));
    } else {
      if (element.type === 'card') resizing.section.layout = 'flow';
      const max = resizing.section.layout === 'flow' ? 12 : 13 - element.col;
      element.span = clamp(width, 1, max);
      reflowSection(resizing.section);
      syncGrid(resizing.section);
    }
    api.resize();
    event.preventDefault();
  });
  listen('pointerup', () => endResize());
  listen('pointercancel', () => endResize(true));
  const positionEditor = bindGalleryPositionEditor(doc, {...api, finishText: finish});
  return {
    syncSelection,
    finishText: finish,
    click(event) {
      if (actionToolbar?.contains(event.target)) return true;
      if (active?.toolbar?.contains(event.target)) return true;
      if (event.target.closest('[data-resize-element],[data-resize-height]')) {
        event.preventDefault();
        return true;
      }
      const insert = event.target.closest('[data-section-insert]');
      if (insert) {
        event.preventDefault();
        performAction('insert-section', {kind: 'section', id: insert.dataset.sectionInsert});
        return true;
      }
      const replace = event.target.closest('[data-replace-media]');
      if (replace) {
        finish();
        event.preventDefault();
        const wrapper = replace.closest('[data-element]');
        if (wrapper) {
          api.select(wrapper.dataset.element);
          const media =
            wrapper.querySelector('.gallery-item.is-current [data-inline-media]') ||
            wrapper.querySelector('.slide[aria-hidden="false"] [data-inline-media]') ||
            wrapper.querySelector('.slide:not([hidden]) [data-inline-media]') ||
            wrapper.querySelector('[data-inline-media]');
          api.media(media || replace);
        }
        return true;
      }
      const field = event.target.closest('[data-inline-field],[data-inline-setting]');
      if (field) return begin(field, event);
      const media = event.target.closest('[data-inline-media],[data-inline-logo],[data-media-settings]');
      if (media) {
        finish();
        event.preventDefault();
        const id = media.closest('[data-element]')?.dataset.element;
        if (id) api.select(id);
        if (media.matches('.image-placeholder,[data-inline-logo],[data-media-settings]')) api.media(media);
        syncSelection();
        return true;
      }
      const wrapper = event.target.closest('[data-element]');
      if (
        event.target.matches('input,textarea,select,progress,meter') &&
        wrapper &&
        /element-(input-|html-)/.test(wrapper.className)
      ) {
        event.preventDefault();
        api.select(wrapper.dataset.element);
        api.media(event.target);
        return true;
      }
      if (active) finish();
      return false;
    },
    keydown(event) {
      if (['Enter', ' '].includes(event.key) && event.target.closest('[data-replace-media]')) {
        event.preventDefault();
        return this.click(event);
      }
      if (active) {
        if (active.toolbar?.keydown(event)) return true;
        if (event.key === 'Escape') {
          event.preventDefault();
          finish(true);
        } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          finish();
        } else if (!event.isComposing && active.node.dataset.inlineCell && ['Tab', 'Enter'].includes(event.key)) {
          if (moveTableCell(event.key, event.shiftKey)) event.preventDefault();
        } else if (event.key === 'Enter' && !event.isComposing && active.node.dataset.inlineList !== undefined) {
          event.preventDefault();
          insertListText('\n');
        } else if (event.key === 'Backspace' && active.node.dataset.inlineList !== undefined && removeEmptyListItem())
          event.preventDefault();
        return true;
      }
      if (resizing && event.key === 'Escape') {
        event.preventDefault();
        endResize(true);
        return true;
      }
      const sectionHandle = event.target.closest('[data-resize-section]');
      if (sectionHandle && ['ArrowUp', 'ArrowDown'].includes(event.key) && api.changeSectionRows) {
        event.preventDefault();
        finish();
        const id = sectionHandle.dataset.resizeSection,
          before = clone(api.getProject()),
          rows = Number(sectionHandle.getAttribute('aria-valuenow')) || 4;
        resizeSection(id, rows + (event.key === 'ArrowDown' ? 1 : -1) * (event.shiftKey ? 5 : 1));
        api.commit(before);
        api.refresh();
        api.render();
        return true;
      }
      const heightHandle = event.target.closest('[data-resize-height]');
      if (heightHandle && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
        event.preventDefault();
        finish();
        const id = heightHandle.dataset.resizeHeight,
          node = heightHandle.closest('[data-element]'),
          element = (api.viewSection?.(id) || containing(id)).elements.find(element => element.id === id),
          before = clone(api.getProject()),
          height = node.getBoundingClientRect().height || elementHeightValue(element) || 200,
          stageHeight = node.parentElement.matches('.stack-stage')
            ? node.parentElement.getBoundingClientRect().height
            : 0;
        api.select(id);
        resizeHeight(
          id,
          height + (event.key === 'ArrowDown' ? 1 : -1) * (event.shiftKey ? 50 : 10),
          stageHeight,
          gridBase(node, element)
        );
        api.commit(before);
        api.refresh();
        api.render();
        return true;
      }
      const handle = event.target.closest('[data-resize-element]');
      if (handle && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        api.changeWidth(handle.dataset.resizeElement, event.key === 'ArrowRight' ? 1 : -1);
        return true;
      }
      if (
        event.key === 'Enter' &&
        event.target.matches(
          '[data-inline-field],[data-inline-setting],[data-inline-media],[data-inline-logo],[data-media-settings]'
        )
      ) {
        event.preventDefault();
        return this.click(event);
      }
      return false;
    }
  };
}
