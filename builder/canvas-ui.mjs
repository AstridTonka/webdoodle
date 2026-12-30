import {t} from './i18n.mjs';
// Canvas: interaction in the editor iframe and choosing media directly on the canvas.
// Moved out of app.mjs: the code is unchanged, dependencies come in through the context.
import {startMediaInColumn} from './visual-effects.mjs';
import {bindContentActions} from './content-actions.mjs';
import {bindMediaPlayers} from './media-player-runtime.mjs';
import {bindModels} from './model-runtime.mjs';
import {bindSectionBackgrounds} from './background-runtime.mjs';
import {bindSliders} from './slider-runtime.mjs';
import {layoutCells, ensureCell, canParent, descendantIds} from './layout-containers.mjs';
import {bindGalleries} from './gallery-runtime.mjs';
import {bindNavigation} from './navigation-runtime.mjs';
import {bindGridAreas} from './grid-area-editor.mjs';
import {applyGridPlan} from './layout-editing.mjs';
import {responsiveSection, setResponsive, responsiveValue} from './responsive.mjs';
import {clone, makeElement, reflowSection, makeSection, esc} from './core.mjs';
import {bindContainerResizing, syncFlexWidthChanges} from './layout-container-ui.mjs';
import {bindCanvasEditing} from './canvas-editing.mjs';
import {setElementHeight, setSectionRows} from './element-resize.mjs';
import {isEditingTarget} from './editor-selection.mjs';
import {stackDropPosition, enterStack} from './stack-layout.mjs';
import {bindPanels} from './content-panels.mjs';
import {bindOpeningHours, hoursEngine} from './opening-hours.mjs';
import {gridGeometry} from './grid-geometry.mjs';
import {galleryMediaAccept} from './gallery-media.mjs';
import {htmlDefinition} from './html-elements.mjs';
import {textElementControls} from './text-element-options.mjs';
import {colorControl} from './color-picker.mjs';

export function createCanvasUI(context) {
  const {
    addAdjacentButton,
    addElement,
    assetStore,
    canvasElementAction,
    canvasUpload,
    clearDrag,
    commit,
    editTarget,
    editorState,
    element,
    findSpot,
    flexAdd,
    galleryUpload,
    geometryRefresh,
    gridAdd,
    growGridFrame,
    localClient,
    modelDecoderBase,
    modelViewerURL,
    mutate,
    navigationEditor,
    openModal,
    page,
    persist,
    removeSelected,
    renderCanvas,
    renderInspector,
    renderLeft,
    renderPageSelect,
    resizeElement,
    resizeFrame,
    section,
    selectContainerCell,
    selectEditorTarget,
    selectSection,
    setElementWidth,
    sliderIndices,
    switchInspectorTab,
    switchPage,
    syncContainerWidths,
    syncNavigationPreview,
    syncSelection,
    toast,
    undo,
    wizardField
  } = context;

  function bindCanvas(doc) {
    localClient.hydrateEmbeds(doc);
    if (!doc) return;
    bindContentActions(doc, {
      element,
      mutate,
      addButton: id => addAdjacentButton(id),
      select: id => selectEditorTarget({kind: 'element', id})
    });
    editorState.mediaPlayerController?.destroy();
    editorState.mediaPlayerController = bindMediaPlayers(doc);
    if (doc.querySelector('[data-local-asset]')) {
      const frame = document.querySelector('#canvas');
      assetStore.hydrate(doc).then(() => {
        if (frame?.isConnected && frame.contentDocument === doc) resizeFrame();
      });
    }
    editorState.modelController?.destroy();
    editorState.modelController = bindModels(doc, {
      viewerURL: modelViewerURL,
      decoderBase: modelDecoderBase,
      resolveAsset: ref => assetStore.url(ref)
    });
    editorState.backgroundController?.destroy();
    editorState.backgroundController = bindSectionBackgrounds(doc);
    editorState.sliderController?.destroy();
    editorState.sliderController = bindSliders(doc, {
      editing: true,
      startIndex: slider => sliderIndices.get(slider.closest('[data-element]').dataset.element) || 0,
      onChange: (slider, index) => {
        const id = slider.closest('[data-element]').dataset.element;
        sliderIndices.set(id, index);
        const e = page()
          .sections.flatMap(s => s.elements)
          .find(e => e.id === id);
        if (e?.type === 'content-slider') {
          editorState.activeContainerCell = {id, slot: layoutCells(e)[index]?.slot || 0};
          if (editorState.selected === id && editorState.cellSelected) renderInspector();
        }
      }
    });
    // Opening hours: live status in the editor too.
    editorState.hoursController?.destroy();
    editorState.hoursController = bindOpeningHours(doc, hoursEngine());
    // Tabs (accordion and modal need no script in the editor): the open tab follows the selection.
    editorState.panelController?.destroy();
    editorState.panelController = bindPanels(doc, {
      editing: true,
      startIndex: tabs => sliderIndices.get(tabs.closest('[data-element]').dataset.element) || 0,
      onChange: (tabs, index) => {
        const id = tabs.closest('[data-element]').dataset.element;
        sliderIndices.set(id, index);
        const e = page()
          .sections.flatMap(s => s.elements)
          .find(e => e.id === id);
        if (e?.type === 'content-slider') {
          editorState.activeContainerCell = {id, slot: layoutCells(e)[index]?.slot || 0};
          if (editorState.selected === id && editorState.cellSelected) renderInspector();
        }
      }
    });
    editorState.galleryController?.destroy();
    editorState.galleryController = bindGalleries(doc, {
      editing: true,
      resolveAsset: ref => assetStore.url(ref),
      startIndex: gallery => sliderIndices.get(gallery.closest('[data-element]').dataset.element) || 0,
      onChange: (gallery, index) => sliderIndices.set(gallery.closest('[data-element]').dataset.element, index)
    });
    const navScroller = document.querySelector('.canvas-scroller');
    editorState.navController = bindNavigation(doc, {
      device: editorState.device,
      open: editorState.navMenuOpen,
      editing: true,
      scrollTarget: navScroller,
      getScrollPosition: () => {
        const frame = document.querySelector('#canvas'),
          surface = document.querySelector('.canvas-surface'),
          scale = Number(surface.style.transform.match(/^scale\(([^)]+)\)$/)?.[1]) || 1;
        return Math.max(
          0,
          (navScroller.getBoundingClientRect().top + navScroller.clientTop - frame.getBoundingClientRect().top) / scale
        );
      },
      onChange: open => {
        editorState.navMenuOpen = open;
        syncNavigationPreview();
        resizeFrame();
      }
    });
    bindGridAreas(doc, {
      recover: (id, plan) => {
        const owner = page().sections.find(section => section.elements.some(element => element.id === id));
        if (owner && applyGridPlan(owner, id, editorState.device, plan)) {
          persist();
          renderCanvas();
          renderInspector();
        }
      },
      view: id =>
        responsiveSection(
          page().sections.find(s => s.elements.some(e => e.id === id)),
          editorState.device
        ).elements.find(e => e.id === id),
      begin: () => clone(editorState.project),
      select: selectContainerCell,
      update: (id, plan) => {
        const owner = page().sections.find(section => section.elements.some(element => element.id === id));
        applyGridPlan(owner, id, editorState.device, plan);
      },
      notice: toast,
      preview: growGridFrame,
      finish: before => {
        commit(before);
        renderCanvas();
        renderInspector();
      },
      cancel: before => {
        editorState.project = before;
        renderCanvas();
        renderInspector();
      }
    });
    bindContainerResizing(doc, {
      view: id =>
        responsiveSection(
          page().sections.find(s => s.elements.some(e => e.id === id)),
          editorState.device
        ).elements.find(e => e.id === id),
      begin: () => clone(editorState.project),
      update: (id, weights, key = 'containerWeights') => {
        const target = page()
          .sections.flatMap(s => s.elements)
          .find(e => e.id === id);
        setResponsive(target, editorState.device, key, weights);
        syncContainerWidths(doc, target);
        resizeFrame();
      },
      updateCells: (id, changes) => {
        const owner = page().sections.find(s => s.elements.some(e => e.id === id)),
          target = owner.elements.find(e => e.id === id);
        for (const {slot, width} of changes)
          setResponsive(ensureCell(target, slot, owner.elements), editorState.device, 'cellFlexWidth', width);
        syncFlexWidthChanges(doc, id, changes);
        geometryRefresh.schedule({doc, id});
      },
      finish: before => {
        geometryRefresh.cancel();
        commit(before);
        renderCanvas();
        renderInspector();
      },
      cancel: before => {
        geometryRefresh.cancel();
        editorState.project = before;
        renderCanvas();
        renderInspector();
      }
    });
    const toolbarDock = editorState.device === 'mobile' ? document.querySelector('.canvas-dock') : null;
    const direct = (editorState.canvasEditing = bindCanvasEditing(doc, {
      toolbarDock,
      getDevice: () => editorState.device,
      selectGalleryImage: (id, index) => {
        sliderIndices.set(id, index);
        editorState.galleryController?.controllers
          .find(controller => controller.gallery.closest('[data-element]')?.dataset.element === id)
          ?.select(index);
      },
      getProject: () => editorState.project,
      getPage: page,
      selection: () =>
        editorState.selected
          ? {
              kind: editorState.cellSelected ? 'cell' : 'element',
              id: editorState.selected,
              slot: editorState.cellSelected ? editorState.activeContainerCell?.slot : null,
              label: editTarget()?.name
            }
          : editorState.sectionSelected && section()
            ? {kind: 'section', id: section().id, label: section().name}
            : null,
      elementAction: canvasElementAction,
      select: id => {
        editorState.sectionSelected = false;
        editorState.cellSelected = false;
        editorState.selected = id;
        editorState.sectionId = page().sections.find(s => s.elements.some(e => e.id === id))?.id;
        syncSelection();
        renderInspector();
      },
      commit,
      restoreDraft: value => {
        editorState.project = value;
        persist();
      },
      saveDraft: () => {
        clearTimeout(editorState.saveTimer);
        editorState.saveTimer = setTimeout(persist, 500);
      },
      refresh: () => {
        renderInspector();
        renderPageSelect();
        if (editorState.tab === 'layers') renderLeft();
      },
      render: renderCanvas,
      resize: resizeFrame,
      media: openCanvasMedia,
      changeWidth: resizeElement,
      viewSection: id =>
        responsiveSection(
          page().sections.find(s => s.elements.some(e => e.id === id)),
          editorState.device
        ),
      changeSize: setElementWidth,
      changeSectionRows: (id, rows) =>
        setSectionRows(
          page().sections.find(section => section.id === id),
          rows,
          editorState.device
        ),
      changeHeight: (id, height, options) =>
        setElementHeight(
          page().sections.find(section => section.elements.some(element => element.id === id)),
          id,
          height,
          editorState.device,
          options
        )
    }));
    doc.body.onsubmit = event => event.preventDefault();
    doc.body.onclick = event => {
      const languageLink = event.target.closest('.site-language-switcher a');
      if (languageLink) {
        event.preventDefault();
        const target = editorState.project.pages.find(
          page => page.slug + '.html' === languageLink.getAttribute('href')
        );
        if (target) switchPage(target.id);
        return;
      }
      const stackAdd = event.target.closest('[data-stack-add]');
      if (stackAdd) {
        event.preventDefault();
        selectEditorTarget({kind: 'element', id: stackAdd.dataset.stackAdd});
        addElement('text');
        return;
      }
      const addFlex = event.target.closest('[data-flex-add]');
      if (addFlex) {
        event.preventDefault();
        flexAdd(addFlex.dataset.flexAdd);
        return;
      }
      const addGrid = event.target.closest('[data-grid-add]');
      if (addGrid) {
        event.preventDefault();
        gridAdd(addGrid.dataset.gridAdd);
        return;
      }
      const cellButton = event.target.closest('[data-select-container-cell]'),
        cell = event.target.closest('[data-container-cell]');
      if (
        cellButton ||
        (cell && event.target.closest('[data-element]')?.dataset.element === cell.dataset.containerId)
      ) {
        const id = cellButton?.dataset.containerId || cell.dataset.containerId,
          slot = Number(cellButton?.dataset.selectContainerCell ?? cell.dataset.containerCell);
        selectContainerCell(id, slot);
        event.preventDefault();
        return;
      }
      if (event.target.closest('[data-edit-navigation]')) {
        event.preventDefault();
        editorState.tab = 'navigation';
        renderLeft();
        return;
      }
      const chromeTarget = event.target.closest('[data-edit-chrome]');
      if (chromeTarget) {
        event.preventDefault();
        editorState.chromeEditor.open(chromeTarget.dataset.editChrome);
        return;
      }
      const chromeItem = event.target.closest('[data-chrome-item]');
      if (chromeItem && !event.target.closest('[data-nav-toggle],[data-nav-close],[data-nav-backdrop]')) {
        const kind = chromeItem.closest('[data-chrome-kind]')?.dataset.chromeKind;
        if (kind) {
          event.preventDefault();
          editorState.chromeEditor.open(kind, chromeItem.dataset.chromeItem);
          return;
        }
      }
      const navItem = event.target.closest('[data-edit-nav-item]');
      if (navItem) {
        event.preventDefault();
        editorState.tab = 'navigation';
        navigationEditor.panel = 'links';
        renderLeft();
        const row = document.querySelector(`[data-nav-item="${navItem.dataset.editNavItem}"]`);
        if (row) {
          row.open = true;
          row.scrollIntoView?.({block: 'nearest'});
          row.querySelector('[data-nav-item-field="label"]')?.focus();
        }
        return;
      }
      if (event.target.closest('[data-nav-toggle]')) {
        event.preventDefault();
        editorState.tab = 'navigation';
        navigationEditor.panel = 'menu';
        renderLeft();
        return;
      }
      if (
        event.target.closest('.site-navigation') &&
        !event.target.closest('[data-inline-setting],[data-inline-logo]')
      ) {
        event.preventDefault();
        if (event.target.closest('a')) {
          editorState.tab = 'navigation';
          renderLeft();
        }
        return;
      }
      if (event.target.closest('video,audio,[data-media-controls]')) {
        const owner = event.target.closest('[data-element]');
        if (owner && editorState.selected !== owner.dataset.element)
          selectEditorTarget({kind: 'element', id: owner.dataset.element});
        return;
      }
      if (direct.click(event)) return;

      event.preventDefault();
      const el = event.target.closest('[data-element]'),
        sec = event.target.closest('[data-section]');
      if (sec) editorState.sectionId = sec.dataset.section;
      editorState.sectionSelected = Boolean(sec && !el);
      editorState.cellSelected = false;
      editorState.selected = el?.dataset.element || null;
      if (!el) editorState.activeContainerCell = null;
      syncSelection();
      renderInspector();
      if (editorState.tab === 'layers') renderLeft();
    };
    doc.body.onkeydown = event => {
      if (event.target.closest('video,audio,[data-media-controls]')) return;
      if (direct.keydown(event) || event.defaultPrevented) return;
      const typing = isEditingTarget(event);
      if (typing) return;
      // Only Entf removes a whole element or section; Backspace stays a text key (it often follows a click
      // into a text that is selected but not yet being edited).
      if (event.key === 'Delete' && (editorState.selected || editorState.sectionSelected)) {
        event.preventDefault();
        removeSelected();
        return;
      }
      if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-section]')) {
        event.preventDefault();
        selectSection(event.target.dataset.section);
        return;
      }
      if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-container-cell]')) {
        event.preventDefault();
        selectContainerCell(event.target.dataset.containerId, Number(event.target.dataset.containerCell));
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        const el = event.target.closest('[data-element]');
        if (el) {
          event.preventDefault();
          editorState.cellSelected = false;
          editorState.selected = el.dataset.element;
          editorState.sectionId = el.closest('[data-section]').dataset.section;
          syncSelection();
          renderInspector();
        }
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        undo(event.shiftKey);
      }
    };
    const startDrag = event => {
      const handle = event.target.closest('[data-drag-element]');
      if (!handle) {
        event.preventDefault();
        return;
      }
      const owner = doc.querySelector(`[data-element="${handle.dataset.dragElement}"]`);
      if (!owner) return;
      const rect = owner.getBoundingClientRect();
      editorState.dragPayload = {
        id: handle.dataset.dragElement,
        // A docked grip is outside the frame. Drop at the pointer in canvas coordinates.
        offset: toolbarDock?.contains(handle) ? {x: 0, y: 0} : {x: event.clientX - rect.left, y: event.clientY - rect.top}
      };
      event.dataTransfer.setData('text/plain', JSON.stringify({id: editorState.dragPayload.id}));
      event.dataTransfer.effectAllowed = 'move';
    };
    doc.body.ondragstart = startDrag;
    if (toolbarDock) toolbarDock.ondragstart = startDrag;
    doc.body.ondragover = event => {
      const cell = event.target.closest('[data-container-cell]');
      if (cell && editorState.dragPayload && editorState.dragPayload.type !== 'layout-section') {
        const sec = page().sections.find(s => s.id === cell.closest('[data-section]').dataset.section),
          parentId = cell.dataset.containerId;
        if (editorState.dragPayload.id && !canParent(sec, editorState.dragPayload.id, parentId)) {
          editorState.dropSpot = null;
          return;
        }
        event.preventDefault();
        doc.querySelector('.drop-marker')?.remove();
        doc.querySelectorAll('.is-drop-cell').forEach(n => n.classList.remove('is-drop-cell'));
        cell.classList.add('is-drop-cell');
        editorState.dropSpot = {section: sec.id, parentId, slot: Number(cell.dataset.containerCell)};
        if (sec.elements.find(element => element.id === parentId)?.type === 'stack-container') {
          const target = page()
            .sections.flatMap(section => section.elements)
            .find(element => element.id === editorState.dragPayload.id);
          Object.assign(
            editorState.dropSpot,
            stackDropPosition(
              cell.getBoundingClientRect(),
              {x: event.clientX, y: event.clientY},
              editorState.dragPayload.offset,
              target ? responsiveValue(target, editorState.device) : {}
            )
          );
        }
        return;
      }
      doc.querySelectorAll('.is-drop-cell').forEach(n => n.classList.remove('is-drop-cell'));
      // The floating handle can be in the section padding when the element reaches row 1.
      const grid =
        event.target.closest('[data-grid]') ||
        event.target.closest('[data-section]')?.querySelector(':scope > [data-grid]');
      if (!grid || !editorState.dragPayload) {
        doc.querySelector('.drop-marker')?.remove();
        editorState.dropSpot = null;
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = editorState.dragPayload.id ? 'move' : 'copy';
      const sec = responsiveSection(
        page().sections.find(s => s.id === grid.dataset.grid),
        editorState.device
      );
      const entry = editorState.dragPayload.id
        ? responsiveValue(
            page()
              .sections.flatMap(s => s.elements)
              .find(e => e.id === editorState.dragPayload.id),
            editorState.device
          )
        : makeElement(editorState.dragPayload.type);
      if (!entry) return;
      const geometry = gridGeometry(grid, sec),
        coordinates = geometry.cell(event.clientX, event.clientY, entry, editorState.dragPayload.offset);
      let placement;
      if (sec.layout === 'flow') {
        const preview = {...sec, elements: [...sec.elements.filter(e => e.id !== entry.id), {...entry, parentId: ''}]};
        reflowSection(preview);
        placement = preview.elements.at(-1);
      } else placement = findSpot(sec, entry, coordinates.col, coordinates.row);
      const {col, row} = placement;
      editorState.dropSpot = {section: sec.id, col, row};
      doc.querySelector('.drop-marker')?.remove();
      const marker = doc.createElement('div');
      marker.className = 'drop-marker';
      const box = geometry.box(col, row, sec.layout === 'flow' ? placement : entry);
      for (const [key, value] of Object.entries(box)) marker.style[key] = `${value}px`;
      grid.append(marker);
    };
    doc.body.ondrop = event => {
      if (!editorState.dropSpot || !editorState.dragPayload) return;
      event.preventDefault();
      const spot = editorState.dropSpot,
        payload = editorState.dragPayload;
      clearDrag();
      mutate(() => {
        if (payload.type === 'layout-section') {
          const sec = makeSection();
          page().sections.splice(page().sections.findIndex(s => s.id === spot.section) + 1, 0, sec);
          editorState.sectionId = sec.id;
          editorState.selected = null;
          editorState.sectionSelected = true;
          editorState.activeContainerCell = null;
          return;
        }
        const dest = page().sections.find(s => s.id === spot.section);
        let el;
        let descendants = [];
        if (payload.id) {
          for (const sec of page().sections) {
            const original = sec.elements.find(e => e.id === payload.id);
            if (original) {
              const ids = descendantIds(sec, original.id);
              descendants = sec.elements.filter(e => ids.has(e.id) && e.id !== original.id);
              sec.elements = sec.elements.filter(e => !ids.has(e.id));
              el = original;
              break;
            }
          }
        } else el = makeElement(payload.type);
        if (!el) return;
        const created = !payload.id;
        const previousParent = el.parentId;
        el.parentId = spot.parentId || '';
        el.slot = spot.slot || 0;
        const parent = dest.elements.find(parent => parent.id === el.parentId);
        enterStack(el, parent, dest.elements, {preserveOrder: previousParent === el.parentId});
        if (created) startMediaInColumn(el, parent);
        if (parent?.type === 'stack-container')
          for (const key of ['stackX', 'stackY'])
            if (Number.isFinite(spot[key])) {
              setResponsive(el, editorState.device, key, spot[key]);
              // Moving a layer by hand places it freely again.
              setResponsive(el, editorState.device, 'stackAnchor', 'free');
            }
        if (!el.parentId) {
          const coords = findSpot(
            responsiveSection(dest, editorState.device),
            responsiveValue(el, editorState.device),
            spot.col,
            spot.row
          );
          for (const [key, value] of Object.entries(coords)) setResponsive(el, editorState.device, key, value);
        }
        dest.elements.push(el, ...descendants);
        editorState.sectionId = dest.id;
        editorState.selected = el.id;
        editorState.cellSelected = false;
        editorState.activeContainerCell = el.parentId ? {id: el.parentId, slot: el.slot} : null;
      });
    };
    doc.body.ondragleave = event => {
      if (!event.relatedTarget) {
        doc.querySelector('.drop-marker')?.remove();
        editorState.dropSpot = null;
      }
    };
    doc.body.ondragend = clearDrag;
    doc.querySelectorAll('img').forEach(img => img.addEventListener('load', resizeFrame, {once: true}));
    syncSelection();
  }

  function openCanvasMedia(node) {
    if (node?.hasAttribute('data-inline-logo')) {
      editorState.tab = 'design';
      renderLeft();
      document.querySelector('[data-upload="logo"]')?.click();
      return;
    }
    const e = element();
    if (!e) return;
    if (['pdf', 'embed', 'download', 'icon', 'list', 'table'].includes(e.type)) {
      switchInspectorTab('content');
      if (
        node?.hasAttribute('data-replace-media') &&
        (e.type === 'download' || e.type === 'pdf' || e.embedMode === 'pdf')
      )
        document
          .querySelector(
            `[data-content-upload="${e.type === 'download' ? 'download' : 'document'}"][data-target-id="${e.id}"]`
          )
          ?.click();
      else
        document
          .querySelector(
            e.type === 'pdf'
              ? '[data-content-upload="document"]'
              : e.type === 'embed'
                ? '[data-field="element.htmlContent"]'
                : e.type === 'download'
                  ? '[data-field="element.label"]'
                  : e.type === 'icon'
                    ? '[data-icon-search]'
                    : '[data-field="element.text"]'
          )
          ?.focus();
      return;
    }
    if (node?.hasAttribute('data-replace-media') && ['html-video', 'html-audio'].includes(e.type)) {
      switchInspectorTab('content');
      document
        .querySelector(`[data-file-media="${e.type === 'html-video' ? 'video' : 'audio'}"][data-target-id="${e.id}"]`)
        ?.click();
      return;
    }
    if ((e.type === 'text' && e.textMode === 'html') || ['html-video', 'html-audio', 'scene'].includes(e.type)) {
      switchInspectorTab('content');
      document
        .querySelector(
          e.type === 'text'
            ? '[data-field="element.htmlContent"]'
            : e.type === 'scene'
              ? '[data-field="element.modelSrc"]'
              : '[data-action="choose-file-media"]'
        )
        ?.focus();
      return;
    }
    if (e.type === 'html-hr') {
      switchInspectorTab('style');
      return;
    }
    if (e.type === 'slider') {
      const index = Number(node?.dataset.inlineSlide ?? sliderIndices.get(e.id) ?? 0);
      galleryUpload.accept = galleryMediaAccept;
      galleryUpload.dataset.galleryUpload = '';
      galleryUpload.dataset.targetId = e.id;
      galleryUpload.multiple = !e.slides.length;
      galleryUpload.dataset.upload = e.slides.length ? 'image' : 'slides';
      galleryUpload.dataset.slideId = e.slides.length ? e.slideCaptions[index]?.id || '' : '';
      if (e.slides.length) galleryUpload.dataset.slideIndex = String(index);
      else delete galleryUpload.dataset.slideIndex;
      galleryUpload.click();
      return;
    }
    const imageType = [
      'image',
      'slider',
      'html-figure',
      'html-picture',
      'html-svg',
      'html-map',
      'html-area',
      'input-image'
    ].includes(e.type);
    if (imageType) {
      delete canvasUpload.dataset.galleryUpload;
      delete canvasUpload.dataset.slideId;
      canvasUpload.accept = 'image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml';
      canvasUpload.dataset.targetId = e.id;
      canvasUpload.dataset.upload = e.type === 'slider' && !e.slides.length ? 'slides' : 'image';
      canvasUpload.multiple = canvasUpload.dataset.upload === 'slides';
      delete canvasUpload.dataset.slideIndex;
      if (e.type === 'slider' && e.slides.length)
        canvasUpload.dataset.slideIndex = node?.dataset.inlineSlide || String(sliderIndices.get(e.id) || 0);
      canvasUpload.click();
      return;
    }
    const definition = htmlDefinition(e.type);
    if (definition?.group === 'media') {
      openModal(
        `<form id="element-config-form" data-element-id="${esc(e.id)}" class="standard-modal"><span class="modal-eyebrow">${t('MEDIUM BEARBEITEN')}</span><h2>${esc(e.name)}</h2>${wizardField(t('Medien-Adresse'), 'mediaSrc', e.mediaSrc, 'url', 'placeholder="https://…"')}${wizardField(t('Alternativtext / Titel'), 'title', e.title)}<button class="btn btn-primary btn-wide" type="submit">${t('Übernehmen')}</button></form>`
      );
      return;
    }
    const controls =
      textElementControls(e, {
        field: wizardField,
        colorField: (label, key, value, fallback) =>
          colorControl(label, key, value, true, fallback, {idPrefix: 'element-config'}),
        esc,
        colors: editorState.project.settings
      }) ??
      `${wizardField(t('Beschriftung'), 'label', e.label)}${wizardField(t('Feldname'), 'fieldName', e.fieldName)}${wizardField(t('Platzhalter'), 'placeholder', e.placeholder)}<label class="field"><span>${t('Auswahloptionen (eine pro Zeile)')}</span><textarea name="options" rows="4">${esc(e.options)}</textarea></label>${wizardField(t('Wert (0–100)'), 'value', e.value, 'number', 'min="0" max="100"')}<label class="config-check"><input type="checkbox" name="required" ${e.required ? 'checked' : ''}> ${t('Pflichtfeld')}</label>`;
    openModal(
      `<form id="element-config-form" data-element-id="${esc(e.id)}" class="standard-modal"><span class="modal-eyebrow">${t('ELEMENT BEARBEITEN')}</span><h2>${esc(e.name)}</h2><p>${t('Beschriftungen und Texte kannst du direkt auf der Seite ändern.')}</p>${controls}<button class="btn btn-primary btn-wide" type="submit">${t('Übernehmen')}</button></form>`
    );
  }

  return {bindCanvas, openCanvasMedia};
}
