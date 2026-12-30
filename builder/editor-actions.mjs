import {studioVersion} from './version.mjs';
import {contentPages} from './news-content.mjs';
import {t} from './i18n.mjs';
import {shuffleSlides} from './slide-order.mjs';
import {toggleDeviceVisibility} from './device-visibility.mjs';
// All editor buttons (data-action) and the central click dispatch.
// Moved out of app.mjs: the code is unchanged, dependencies come in through the context.
import {headingSharedProps, headingCustomKey, applyHeadingDefaults} from './heading-defaults.mjs';
import {headingLevels} from './typography.mjs';
import {newsPages} from './news.mjs';
import {toggleTheme} from './theme-mode.mjs';
import {
  descendantIds,
  layoutCells,
  ensureCell,
  resetFlexCellWidths,
  applyFlexLayout,
  applyGridPreset
} from './layout-containers.mjs';
import {projectElements} from './file-media.mjs';
import {installMotion, bindMotionEffects} from './motion-runtime.mjs';
import {normalizeMotion} from './motion-effects.mjs';
import {palette, clone, makeSection, templateSections, uid, newProject} from './core.mjs';
import {themePalette, themePresets} from './theme-ui.mjs';
import {wizardStepIndex} from './wizard.mjs';
import {gradientPresetValues} from './gradients.mjs';
import {applyColorPreset} from './palette-swatches.mjs';
import {addCustomColor, customNameKey, removeCustomColor} from './custom-colors.mjs';
import {setResponsive, responsiveSection, responsiveValue, responsiveField} from './responsive.mjs';
import {cellAxes, axisValue, textAlign} from './inspector-scope-quick.mjs';
import {foldDefaults} from './fold-status.mjs';
import {stackPlacement, normalizeStack, restackLayers} from './stack-layout.mjs';
import {mediaPlayerStyleFields} from './media-player.mjs';
import {contentStyleFields} from './content-blocks.mjs';
import {formStyleFields} from './form-area.mjs';
import {normalizeButtonIcon} from './button-icons.mjs';
import {copyElementTrees, duplicateLayoutCell, removeLayoutCell, duplicateElementBelow} from './element-actions.mjs';
import {addContentSlide, moveContentSlide} from './content-slider.mjs';
import {automaticSectionAnchor} from './section-anchors.mjs';
import {imageFilterPresets, supportsImageFilters} from './image-filters.mjs';
import {rotateImage} from './media.mjs';
import {galleryMediaAccept} from './gallery-media.mjs';
import {sliderFields, normalizeSlider} from './slider.mjs';
import {resetResponsiveField} from './responsive-controls.mjs';
import {pageBackgroundImageKeys} from './page-background.mjs';

export function createEditorActions(context) {
  const {
    addAdjacentButton,
    addElement,
    addPageDialog,
    aiAssistant,
    applyWizard,
    backgroundTarget,
    backupUI,
    closeModal,
    collectWizard,
    commit,
    confirmDialog,
    copyLocalProject,
    createLocalProject,
    editPageDialog,
    editTarget,
    editorState,
    element,
    exportUI,
    findSpot,
    flexAdd,
    galleryUpload,
    gridAdd,
    loadLocalProject,
    modalRoot,
    moveSection,
    moveSliderSlide,
    mutate,
    navigationEditor,
    newsManager,
    openCanvasMedia,
    openLocalProjects,
    openModal,
    openProjectFile,
    openWizard,
    optimizeImages,
    page,
    previewUI,
    projectTask,
    refreshThemePreview,
    removeElement,
    removeSelected,
    renderCanvas,
    renderInspector,
    renderLeft,
    renderWizard,
    section,
    selectContainerCell,
    selectEditorTarget,
    selectSection,
    setDevice,
    setWizardPanel,
    sliderIndices,
    switchInspectorTab,
    switchPage,
    syncSelection,
    toast,
    undo
  } = context;

  // Rebuilds only the palette, so the place in the form stays; a new colour gets the focus for its name.
function editCustomColors(b, change) {
    const wrapper = b.closest('[data-theme-palette]');
    if (!wrapper) return;
    const inWizard = wrapper.dataset.wizard === 'true';
    if (inWizard) collectWizard();
    const settings = inWizard ? editorState.wizard?.settings : editorState.project.settings;
    if (!settings) return;
    const before = clone(editorState.project),
      added = change(settings);
    if (!inWizard) commit(before);
    wrapper.outerHTML = themePalette(settings, inWizard);
    refreshThemePreview();
    if (added) {
      const root = inWizard ? modalRoot : document.querySelector('#left-panel'),
        name = root?.querySelector(inWizard ? `[name="${customNameKey(added.id)}"]` : `[data-field="settings.${customNameKey(added.id)}"]`);
      name?.focus({preventScroll: true});
      name?.select?.();
      name?.scrollIntoView?.({block: 'nearest'});
    }
  }
  const actions = {
    'chrome-header': () => editorState.chromeEditor.open('header'),
    'chrome-footer': () => editorState.chromeEditor.open('footer'),
    'manage-structure': () => editorState.structureEditor.open(),
    'stack-add': button => {
      selectEditorTarget({kind: 'element', id: button.dataset.id});
      addElement(button.dataset.type);
    },
    'news-manage': () => {
      editorState.tab = 'news';
      renderLeft();
    },
    'news-new': () => newsManager.open(),
    'news-design': button => newsManager.design(button.dataset.id),
    'news-save-template': button => newsManager.saveTemplate(button.dataset.id),
    'news-from-template': () => newsManager.open(null, null, true),
    'news-remove-template': () => newsManager.removeTemplate(),
    'news-edit': button => newsManager.open(button.dataset.id),
    'news-duplicate': button => newsManager.duplicate(button.dataset.id),
    'news-delete': button => newsManager.remove(button.dataset.id),
    'news-preview': button => {
      const target = newsPages(editorState.project, {includeDrafts: true}).find(
        page => page.newsPage.postID === button.dataset.id
      );
      if (target) previewUI.open(target);
    },
    'news-index-preview': () => {
      const target = newsPages(editorState.project).find(page => page.newsPage.kind === 'index');
      if (target) previewUI.open(target);
      else toast(t('Lege zuerst einen veröffentlichten Beitrag oder eine Beitragsübersicht an.'));
    },
    'cookie-image-remove': () => mutate(() => (editorState.project.settings.cookieNoticeImage = '')),
    'form-delivery': () => exportUI.openDelivery(false),
    'export-delivery': () => exportUI.openDelivery(true),
    'form-delivery-skip': () => exportUI.skipDelivery(),
    'form-delivery-none': () => {
      const after = exportUI.takeContinueExport();
      mutate(() => {
        for (const p of contentPages(editorState.project))
          for (const sec of p.sections) {
            const ids = new Set();
            for (const e of sec.elements) if (e.type === 'form') for (const id of descendantIds(sec, e.id)) ids.add(id);
            sec.elements = sec.elements.filter(e => !ids.has(e.id));
          }
        if (editorState.selected && !projectElements(editorState.project).some(e => e.id === editorState.selected)) {
          editorState.selected = null;
          editorState.cellSelected = false;
          editorState.activeContainerCell = null;
        }
      });
      closeModal();
      if (after) exportUI.exportDialog();
      toast(t('Formular-Elemente entfernt. Über „Rückgängig“ kannst du sie wiederherstellen.'));
    },
    'motion-preview': () => {
      const sample = document.querySelector('[data-motion-sample]'),
        e = element();
      if (!sample || !e) return;
      installMotion(document);
      editorState.motionPreviewController?.destroy();
      const motion = normalizeMotion(e);
      // A fresh sample each time: text splits and child boxes match the element's setting.
      const fresh = sample.cloneNode(false);
      fresh.removeAttribute('style');
      if (motion.motionSplit === 'children')
        fresh.innerHTML =
          '<div class="site-element">1</div><div class="site-element">2</div><div class="site-element">3</div>';
      else fresh.textContent = motion.motionSplit === 'none' ? t('Deine Animation') : t('Deine Idee federt los');
      fresh.className = motion.motionSplit === 'children' ? 'site-element motion-preview-group' : '';
      sample.replaceWith(fresh);
      for (const [key, value] of Object.entries(motion)) fresh.dataset[key] = String(value);
      fresh.dataset.motion = e.animation;
      editorState.motionPreviewController = bindMotionEffects(document, {preview: true});
    },
    ...navigationEditor.actions,
    // Own colours below the fixed palette: add one (starting with the accent colour) or remove it.
    // Layers: anchor to one of nine places (or free), and quick sizes.
    // Schnell gestalten: one click sets one or more values for the current device.
    'quick-set': b => {
      // Scope: the section, or what the inspector edits (element or selected column).
      const scope = b.dataset.quickScope === 'section' ? 'section' : 'element',
        target = scope === 'section' ? section() : editTarget() || element();
      let values;
      try {
        values = JSON.parse(b.dataset.quick || '{}');
      } catch {
        return;
      }
      if (!target || !values || typeof values !== 'object') return;
      mutate(() => {
        for (const [key, value] of Object.entries(values)) {
          if (!/^[a-zA-Z]+$/.test(key)) continue;
          if (editorState.device !== 'desktop' && !responsiveField(scope, key)) target[key] = value;
          else setResponsive(target, editorState.device, key, value);
        }
        // Like the rounding field: buttons and fields only show their own rounding once it is marked as theirs.
        if (scope === 'element' && target.type !== 'layout-cell' && Object.keys(values).some(key => /^radius/.test(key)))
          setResponsive(target, editorState.device, 'customRadius', true);
      });
    },
    // Feintuning: put the changed settings of one group back to the standard (desktop) or remove the
    // device's own values (tablet/mobile).
    'fold-reset': b => {
      const scope = b.dataset.scope === 'section' ? 'section' : 'element',
        target = scope === 'section' ? section() : editTarget() || element();
      let keys = [];
      try {
        keys = JSON.parse(b.dataset.keys || '[]');
      } catch {
        return;
      }
      if (!target || !Array.isArray(keys) || !keys.length) return;
      const defaults = foldDefaults(scope, target, {columns: element()?.containerColumns || 1});
      mutate(() => {
        for (const key of keys) {
          if (typeof key !== 'string' || !/^[a-zA-Z]+$/.test(key)) continue;
          if (editorState.device !== 'desktop') resetResponsiveField(target, editorState.device, key);
          else if (Object.hasOwn(defaults, key)) target[key] = structuredClone(defaults[key]);
        }
      });
    },
    // Flex/Grid: place the content of every column at once (direction-aware per column).
    'cells-align': b => {
      const container = element(),
        axis = b.dataset.axis === 'horizontal' ? 'horizontal' : 'vertical',
        value = b.dataset.value;
      if (!container || !['flex-container', 'grid-container'].includes(container.type)) return;
      if (!['flex-start', 'center', 'flex-end'].includes(value)) return;
      mutate(() => {
        if (axis === 'vertical' && container.type === 'flex-container')
          setResponsive(container, editorState.device, 'containerAlign', 'stretch');
        for (const cell of layoutCells(container, section().elements)) {
          const target = ensureCell(container, cell.slot, section().elements),
            view = responsiveValue(target, editorState.device),
            key = cellAxes(view)[axis];
          if (axis === 'horizontal') setResponsive(target, editorState.device, 'align', textAlign[value]);
          setResponsive(target, editorState.device, key, axisValue(view, axis, value));
        }
      });
    },
    'stack-anchor': b => {
      const target = element();
      if (!target) return;
      mutate(() => setResponsive(target, editorState.device, 'stackAnchor', b.dataset.anchor));
    },
    'stack-order': b => {
      const target = element(),
        sec = section();
      if (!target || !sec) return;
      const layers = sec.elements
        .filter(item => item.parentId === target.parentId)
        .map(item => ({id: item.id, z: normalizeStack(responsiveValue(item, editorState.device)).stackZ}));
      const next = restackLayers(layers, target.id, b.dataset.order);
      if (!next) return;
      mutate(() => {
        for (const {id, z} of next) {
          const layer = sec.elements.find(item => item.id === id);
          if (normalizeStack(responsiveValue(layer, editorState.device)).stackZ !== z) setResponsive(layer, editorState.device, 'stackZ', z);
        }
      });
    },
    'stack-place': b => {
      const target = element();
      if (!target) return;
      mutate(() => {
        for (const [key, value] of Object.entries(stackPlacement(responsiveValue(target, editorState.device), b.dataset.place)))
          setResponsive(target, editorState.device, key, value);
      });
    },
    'custom-color-add': b => editCustomColors(b, settings => addCustomColor(settings, settings.accent)),
    'custom-color-remove': b => editCustomColors(b, settings => removeCustomColor(settings, b.dataset.id)),
    'dismiss-width': b => { b.closest('.narrow-studio').hidden = true; },
    preferences: b => b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true')),
    'clear-search': () => {
      editorState.search = '';
      renderLeft();
      document.querySelector('#element-search')?.focus();
    },
    'startup-skip': applyWizard,
    setup: () => openWizard(),
    'setup-stage': b => openWizard(b.dataset.stage),
    'design-tools': () => {
      editorState.tab = 'design-tools';
      renderLeft();
    },
    'design-cookies': () => {
      editorState.tab = 'design-tools';
      editorState.designOpenGroups = ['cookies'];
      renderLeft();
      document.querySelector('[data-theme-group="cookies"]')?.scrollIntoView?.({block: 'start'});
    },
    'wizard-panel': b => setWizardPanel(b.dataset.panel),
    'wizard-dialog-back': () => closeModal(),
    'wizard-device': b => setDevice(b.dataset.deviceId),
    'wizard-stage': b => {
      navigationEditor.finish();
      collectWizard();
      editorState.wizard.panel = '';
      editorState.wizard.step = wizardStepIndex(b.dataset.stage);
      renderWizard();
    },
    'wizard-apply': () => {
      const form = document.querySelector('#wizard-form');
      // Only “Weiter” requires a name, even when revisiting the first step.
      if (!form || form.dataset.wizardStage === 'identity' || form.reportValidity()) applyWizard();
    },
    'theme-preset': b => {
      const preset = themePresets[b.dataset.preset];
      if (!preset) return;
      if (editorState.wizard) {
        collectWizard();
        applyColorPreset(editorState.wizard.settings, preset);
        renderWizard();
      } else mutate(() => applyColorPreset(editorState.project.settings, preset));
    },
    'gradient-preset': b => {
      const values = gradientPresetValues(b.dataset.prefix, b.dataset.preset);
      if (!values) return;
      if (b.closest('[data-section-background]')) mutate(() => Object.assign(backgroundTarget(b), values));
      else if (b.closest('#wizard-form')) {
        collectWizard();
        Object.assign(editorState.wizard.settings, values);
        renderWizard();
      } else mutate(() => Object.assign(editorState.project.settings, values));
    },
    'heading-reset': b => {
      const level = Number(b.dataset.level);
      if (!headingLevels.includes(level)) return;
      const reset = settings => {
        for (const [prop] of headingSharedProps) settings[headingCustomKey(level, prop)] = false;
        applyHeadingDefaults(settings);
      };
      if (b.closest('#wizard-form')) {
        collectWizard();
        reset(editorState.wizard.settings);
        renderWizard();
      } else mutate(() => reset(editorState.project.settings));
    },
    'section-bg-color-reset': b => {
      if (['background', 'backgroundOverlay'].includes(b.dataset.key))
        mutate(() => {
          const target = backgroundTarget(b);
          if (b.dataset.key === 'background') setResponsive(target, editorState.device, 'background', '');
          else target.backgroundOverlay = '#000000';
        });
    },
    'element-color-reset': b => {
      if (
        element() &&
        (['lineColor', 'lineGradientEnd', 'barColor', 'trackColor'].includes(b.dataset.key) ||
          mediaPlayerStyleFields[b.dataset.key] === 'color' ||
          contentStyleFields[b.dataset.key] === 'color' ||
          formStyleFields[b.dataset.key] === 'color')
      )
        mutate(() => {
          setResponsive(element(), editorState.device, b.dataset.key, '');
          if (element().type === 'html-hr' && b.dataset.key === 'lineColor') {
            setResponsive(element(), editorState.device, 'color', '');
            setResponsive(element(), editorState.device, 'background', '');
          }
        });
    },
    'section-bg-remove': b => {
      if (['backgroundImage', 'backgroundVideo', 'backgroundPoster'].includes(b.dataset.key))
        mutate(() => (backgroundTarget(b)[b.dataset.key] = ''));
    },
    'section-slide-remove': b => mutate(() => backgroundTarget(b).backgroundSlides.splice(Number(b.dataset.index), 1)),
    'section-slide-up': b => {
      const index = Number(b.dataset.index);
      if (index > 0)
        mutate(() => {
          const slides = backgroundTarget(b).backgroundSlides;
          [slides[index - 1], slides[index]] = [slides[index], slides[index - 1]];
        });
    },
    'section-slide-down': b => {
      const index = Number(b.dataset.index);
      if (index < backgroundTarget(b).backgroundSlides.length - 1)
        mutate(() => {
          const slides = backgroundTarget(b).backgroundSlides;
          [slides[index + 1], slides[index]] = [slides[index], slides[index + 1]];
        });
    },
    'add-button-beside': () => addAdjacentButton(),
    'button-icon': b => {
      if (element()) mutate(() => (element().buttonIcon = normalizeButtonIcon(b.dataset.icon)));
    },
    'theme-reset': b => {
      if (editorState.wizard) {
        collectWizard();
        editorState.wizard.settings[b.dataset.key] = '';
        renderWizard();
      } else mutate(() => (editorState.project.settings[b.dataset.key] = ''));
    },
    'theme-remove': b => {
      if (!['logo', 'favicon', ...pageBackgroundImageKeys, 'surroundImage'].includes(b.dataset.key)) return;
      if (editorState.wizard) {
        collectWizard();
        editorState.wizard.settings[b.dataset.key] = '';
        renderWizard();
      } else mutate(() => (editorState.project.settings[b.dataset.key] = ''));
    },
    'close-modal': b => closeModal(b?.classList.contains('modal-close'), {byUser: true}),
    preview: trigger => previewUI.open(trigger),
    'toggle-theme': () => toggleTheme(document),
    export: () => exportUI.exportDialog(),
    undo: () => undo(),
    redo: () => undo(true),
    grid: () => {
      editorState.showGrid = !editorState.showGrid;
      document.querySelector('[data-action="grid"]').classList.toggle('active', editorState.showGrid);
      document.querySelector('#canvas').contentDocument?.body.classList.toggle('grid-visible', editorState.showGrid);
    },
    'add-element': b => addElement(b.dataset.type),
    deselect: () => {
      editorState.sectionSelected = false;
      editorState.selected = null;
      editorState.cellSelected = false;
      editorState.activeContainerCell = null;
      syncSelection();
      renderInspector();
    },
    'delete-element': removeElement,
    'duplicate-element': () => {
      const original = element();
      if (!original) return;
      mutate(() => {
        const root = duplicateElementBelow(section(), original.id);
        if (!root) return;
        editorState.selected = root.id;
        editorState.cellSelected = false;
        editorState.activeContainerCell = null;
      });
    },
    'select-element': b => selectEditorTarget({kind: 'element', id: b.dataset.id}),
    'select-section': b => selectSection(b.dataset.id),
    'add-section': () =>
      mutate(() => {
        const semanticTag = document.querySelector('#new-section-semantic')?.value || 'section';
        if (semanticTag === 'main')
          for (const sec of page().sections) if (sec.semanticTag === 'main') sec.semanticTag = 'section';
        const sec = makeSection(t('Neuer Abschnitt'), {semanticTag});
        page().sections.push(sec);
        editorState.sectionId = sec.id;
        editorState.selected = null;
        editorState.sectionSelected = true;
        editorState.cellSelected = false;
        editorState.activeContainerCell = null;
      }),
    'layout-select-parent': b => {
      editorState.selected = b.dataset.id;
      editorState.cellSelected = false;
      editorState.activeContainerCell = null;
      syncSelection();
      renderInspector();
    },
    'layout-parent': () => {
      editorState.cellSelected = false;
      editorState.activeContainerCell = null;
      syncSelection();
      renderInspector();
    },
    'content-slide-add': () =>
      mutate(() => {
        const e = element();
        if (e?.type !== 'content-slider') return;
        const cell = addContentSlide(e, section().elements);
        if (cell) {
          sliderIndices.set(
            e.id,
            layoutCells(e, section().elements).findIndex(c => c.slot === cell.slot)
          );
          editorState.cellSelected = true;
          editorState.activeContainerCell = {id: e.id, slot: cell.slot};
        }
      }),
    'content-slide-move': b =>
      mutate(() => {
        const e = element();
        if (e?.type !== 'content-slider') return;
        const index = layoutCells(e, section().elements).findIndex(c => c.slot === Number(b.dataset.slot)),
          delta = Number(b.dataset.delta);
        if (moveContentSlide(e, section().elements, Number(b.dataset.slot), delta))
          sliderIndices.set(e.id, index + delta);
      }),
    'content-slide-copy': b =>
      mutate(() => {
        const e = element();
        if (e?.type !== 'content-slider') return;
        const slot = duplicateLayoutCell(section(), e, Number(b.dataset.slot));
        if (slot !== null) sliderIndices.set(e.id, slot);
      }),
    'content-slide-remove': b =>
      mutate(() => {
        const e = element();
        if (e?.type === 'content-slider') {
          removeLayoutCell(section(), e, Number(b.dataset.slot));
          sliderIndices.set(e.id, Math.max(0, Number(b.dataset.slot) - 1));
        }
      }),
    'grid-add-cell': () => gridAdd(),
    'flex-add-cell': () => flexAdd(),
    'flex-reset-cell-widths': () => {
      if (element()?.type === 'flex-container')
        mutate(() => {
          resetFlexCellWidths(element(), editorState.device, section().elements);
        });
    },
    'grid-remove-cell': removeSelected,
    'insert-section': b => {
      mutate(() => {
        const name = b.dataset.template,
          sections = templateSections();
        const sec = name === 'blank' ? makeSection() : sections[{hero: 0, benefits: 1, contact: 2}[name]];
        if (sec.anchor && page().sections.some(s => s.anchor === sec.anchor))
          sec.anchor += '-' + page().sections.length;
        page().sections.push(sec);
        editorState.sectionId = sec.id;
        editorState.selected = null;
        editorState.sectionSelected = true;
      });
      closeModal();
    },
    'delete-section': () => {
      const sec = section();
      if (sec)
        confirmDialog(
          t('Abschnitt löschen?'),
          sec.elements.length === 1 ? t('„{name}“ und das enthaltene Element werden entfernt. Du kannst dies rückgängig machen.', {name: sec.name}) :
          t('„{name}“ und seine {count} Elemente werden entfernt. Du kannst dies rückgängig machen.', {name: sec.name, count: sec.elements.length}),
          () =>
            mutate(() => {
              page().sections = page().sections.filter(s => s.id !== sec.id);
              editorState.sectionId = page().sections[0]?.id;
              editorState.selected = null;
              editorState.sectionSelected = false;
              editorState.cellSelected = false;
              editorState.activeContainerCell = null;
            })
        );
    },
    'flex-reset-layout': () => {
      if (element()?.type === 'flex-container' && editorState.device !== 'desktop')
        mutate(() => {
          const own = element().responsive?.[editorState.device];
          if (own) {
            for (const key of Object.keys(own)) if (key.startsWith('container')) delete own[key];
            if (!Object.keys(own).length) delete element().responsive[editorState.device];
          }
        });
    },
    'move-to-section': () => {
      if (element()?.parentId)
        mutate(() => {
          const e = element();
          e.parentId = '';
          e.slot = 0;
          Object.assign(e, findSpot(responsiveSection(section(), editorState.device), e));
          editorState.activeContainerCell = null;
        });
    },
    'duplicate-section': () =>
      mutate(() => {
        const sec = section();
        if (!sec) return;
        const copy = clone(sec);
        copy.elements = copyElementTrees(
          sec,
          sec.elements.map(e => e.id)
        ).copies;
        copy.id = uid();
        copy.name += t(' Kopie');
        copy.anchor = copy.anchorMode === 'auto' ? '' : copy.anchor ? copy.anchor + '-' + uid().slice(0, 8) : '';
        if (copy.semanticTag === 'main') copy.semanticTag = 'section';
        page().sections.splice(page().sections.indexOf(sec) + 1, 0, copy);
        editorState.sectionId = copy.id;
        editorState.selected = null;
        editorState.sectionSelected = true;
        editorState.cellSelected = false;
        editorState.activeContainerCell = null;
      }),
    'section-anchor-auto': () =>
      mutate(() => {
        const target = section();
        if (target) {
          target.anchorMode = 'auto';
          target.anchor = automaticSectionAnchor(page(), target);
        }
      }),
    'section-up': () => moveSection(-1),
    'section-down': () => moveSection(1),
    'add-page': () => addPageDialog(),
    template: b => addPageDialog(b.dataset.template),
    'switch-page': b => switchPage(b.dataset.id),
    // From the SEO check in the export dialog, saving the page leads back to the export.
    'edit-page': b =>
      b.dataset.return === 'export'
        ? editPageDialog(b.dataset.id, () => exportUI.exportDialog(), {back: t('← Zurück zum Export')})
        : editPageDialog(b.dataset.id),
    'page-seo': () => page().newsPage ? newsManager.open(page().newsPage.postID) : editPageDialog(editorState.pageId),
    'delete-page': b => {
      const p = editorState.project.pages.find(p => p.id === b.dataset.id);
      if (p.slug === 'index') return;
      confirmDialog(
        t('Seite löschen?'),
        t('„{name}“ wird aus dem Projekt entfernt. Du kannst dies rückgängig machen.', {name: p.name}),
        () =>
          mutate(() => {
            editorState.project.pages = editorState.project.pages.filter(p => p.id !== b.dataset.id);
            if (editorState.pageId === b.dataset.id) {
              editorState.pageId = editorState.project.pages[0].id;
              editorState.sectionId = page().sections[0]?.id;
              editorState.selected = null;
            }
          })
      );
    },
    projects: () => projectTask(openLocalProjects),
    'project-open': b => projectTask(() => loadLocalProject(b.dataset.projectId)),
    'project-new': () => projectTask(createLocalProject),
    'project-copy': () => projectTask(copyLocalProject),
    // Quarter turn; on tablet and mobile the device gets its own turned picture.
    'image-turn': async b => {
      const target = element(),
        {project, device} = editorState,
        source = target?.type === 'image' && (responsiveValue(target, device).src || target.src);
      if (!source) return;
      if (editorState.uploadBusy) {
        toast(t('Bitte den laufenden Upload abwarten.'));
        return;
      }
      editorState.uploadBusy = true;
      try {
        const turned = await rotateImage(source, Number(b.dataset.turn)),
          current = editorState.project === project && projectElements(project).find(e => e.id === target.id);
        // The picture was replaced or removed, or another project opened, in the meantime.
        if (!current || (responsiveValue(current, device).src || current.src) !== source) return;
        mutate(() => setResponsive(current, device, 'src', turned));
      } catch (error) {
        toast(error.message);
      } finally {
        editorState.uploadBusy = false;
      }
    },
    'image-filter-preset': b => {
      const target = element(),
        preset = imageFilterPresets[b.dataset.filterPreset];
      if (!supportsImageFilters(target) || !preset) return;
      mutate(() => {
        for (const [key, value] of Object.entries(preset)) setResponsive(target, editorState.device, key, value);
      });
    },
    'save-project': () => backupUI.saveProject(),
    'save-project-as': () => backupUI.saveProject(true),
    'import-project': openProjectFile,
    'local-backups': () => backupUI.showLocalBackups(),
    'restore-local-backup': button => backupUI.restoreLocalBackup(button.dataset.backupFile),
    ai: () => aiAssistant.open(),
    'ai-page': () => aiAssistant.open('page'),
    'ai-section': () => aiAssistant.open('section'),
    'ai-translate': () => aiAssistant.open('translate'),
    'download-zip': trigger => exportUI.exportZIP(trigger),
    'optimize-images': optimizeImages,
    'choose-file-media': b => b.nextElementSibling?.matches('[data-file-media]') && b.nextElementSibling.click(),
    'edit-media': () => openCanvasMedia(),
    'device-visibility': b => {
      const target = b.dataset.scope === 'section' ? section() : element();
      if (target) mutate(() => toggleDeviceVisibility(target, b.dataset.visibilityDevice));
    },
    'device-image-reset': () => {
      const target = element();
      if (!target?.responsive?.[editorState.device]?.src) return;
      mutate(() => {
        delete target.responsive[editorState.device].src;
        if (!Object.keys(target.responsive[editorState.device]).length) delete target.responsive[editorState.device];
      });
    },
    'edit-on-canvas': () => {
      if (
        (element()?.type === 'text' && element().textMode === 'html') ||
        ['html-video', 'html-audio', 'scene', 'pdf', 'embed', 'download', 'icon'].includes(element()?.type)
      ) {
        openCanvasMedia();
        return;
      }
      const doc = document.querySelector('#canvas').contentDocument,
        node =
          element()?.type === 'table'
            ? doc?.querySelector(`[data-element="${editorState.selected}"] [data-inline-cell]`)
            : element()?.type === 'slider'
              ? doc?.querySelector(
                  `[data-element="${editorState.selected}"] .slide[aria-hidden="false"] [data-inline-media]`
                )
              : doc?.querySelector(
                  `[data-element="${editorState.selected}"] [data-inline-field],[data-element="${editorState.selected}"] [data-inline-media]`
                );
      node?.click();
      node?.focus();
    },
    'reset-responsive': () =>
      mutate(() => {
        const target = editTarget() || section();
        if (target?.responsive) delete target.responsive[editorState.device];
      }),
    'wizard-back': () => {
      collectWizard();
      editorState.wizard.panel = '';
      editorState.wizard.step = Math.max(0, editorState.wizard.step - 1);
      renderWizard();
    },
    'wizard-template': b => {
      editorState.wizard.template = b.dataset.template;
      renderWizard();
    },
    'clear-logo': () => {
      collectWizard();
      editorState.wizard.settings.logo = '';
      renderWizard();
    },
    'clear-hover-image': () => mutate(() => (element().hoverSrc = '')),
    'clear-image': () => mutate(() => (element().src = '')),
    'clear-file-media': () =>
      mutate(() => Object.assign(element(), {mediaSrc: '', mediaFileName: '', mediaFileSize: 0})),
    'clear-model': () =>
      mutate(() =>
        Object.assign(element(), {
          modelSrc: '',
          modelFileName: '',
          modelFileSize: 0,
          modelAnimations: [],
          modelAnimationName: ''
        })
      ),
    'slider-caption-edge': () =>
      mutate(() => {
        const e = element();
        if (e?.type === 'slider')
          Object.assign(e, {sliderCaptionWidth: 100, sliderCaptionInset: 0, sliderCaptionRadius: 0});
      }),
    'slider-show': b => {
      sliderIndices.set(editorState.selected, Number(b.dataset.index));
      renderCanvas();
    },
    'slider-replace': b => {
      const e = element();
      if (e?.type !== 'slider') return;
      galleryUpload.accept = galleryMediaAccept;
      galleryUpload.dataset.galleryUpload = '';
      galleryUpload.dataset.upload = 'image';
      galleryUpload.dataset.slideIndex = b.dataset.index;
      galleryUpload.multiple = false;
      galleryUpload.dataset.targetId = e.id;
      galleryUpload.dataset.slideId = e.slideCaptions[Number(b.dataset.index)]?.id || '';
      galleryUpload.click();
    },
    'slider-shuffle': () => {
      const e = element();
      if (e?.type !== 'slider' || e.slides.length < 2) return;
      mutate(() => {
        shuffleSlides(e);
        sliderIndices.set(e.id, 0);
      });
    },
    'slider-up': b => moveSliderSlide(Number(b.dataset.index), -1),
    'slider-down': b => moveSliderSlide(Number(b.dataset.index), 1),
    'gallery-layout': b =>
      mutate(() => {
        const e = element();
        if (e?.type !== 'slider' || !sliderFields.galleryLayout.includes(b.dataset.layout)) return;
        e.galleryEnabled = true;
        e.galleryLayout = b.dataset.layout;
        if (b.dataset.layout === 'masonry') e.galleryImageRatio = 'auto';
        Object.assign(e, normalizeSlider(e));
      }),
    'remove-slide': b =>
      mutate(() => {
        const e = element(),
          index = Number(b.dataset.index);
        e.slides.splice(index, 1);
        e.slideCaptions.splice(index, 1);
        sliderIndices.set(e.id, Math.max(0, Math.min(index, e.slides.length - 1)));
      }),
    help: () =>
      openModal(
        `<div class="standard-modal"><span class="modal-eyebrow">${t('WILLKOMMEN IM STUDIO')}</span><h2>${t('Deine Website.')}<br>${t('Schritt für Schritt')}<span>.</span></h2><ol class="help-list"><li><strong>${t('Deine Marke festlegen')}</strong><p>${t('Farben, Logo, Schrift und SEO-Angaben unter „Seiteneinstellungen“ und „Designeinstellungen“ oder oben beim Projektnamen einstellen.')}</p></li><li><strong>${t('Elemente platzieren')}</strong><p>${t('Links anklicken oder per Drag-and-drop ins Raster ziehen. Zum Verschieben den violetten Griff am Element ziehen.')}</p></li><li><strong>${t('Details gestalten')}</strong><p>${t('Rechts Texte, Links, Position, Größe und Animation ändern. Rasterpositionen lassen sich auch ohne Maus eingeben.')}</p></li><li><strong>${t('Testen und mitnehmen')}</strong><p>${t('Desktop, Tablet und Mobil prüfen. „Vorschau“ aktiviert alle Interaktionen. Anschließend die Website als ZIP exportieren.')}</p></li></ol><div class="info-note">${t('Änderungen werden automatisch in diesem Browser gespeichert. Oben bei „Projekt speichern“ sicherst du das gesamte Projekt mit deinen hochgeladenen Dateien. Im Pfeilmenü findest du „Speichern unter …“ und „Projektdatei öffnen …“. Über „Projekt laden“ wechselst du zwischen deinen lokalen Projekten.')}</div><p class="small-note">${t('Version {version}', {version: studioVersion})}</p></div>`
      )
  };

  const onClick = event => {
    if (!event.target.closest('.studio-preferences'))
      document.querySelector('[data-action="preferences"]')?.setAttribute('aria-expanded', 'false');
    if (!event.target.closest('.header-save-menu'))
      document.querySelector('.header-save-menu')?.removeAttribute('open');
    const typographyDeviceButton = event.target.closest('[data-typography-device]');
    if (typographyDeviceButton) {
      if (editorState.wizard) collectWizard();
      if (editorState.editingBefore) {
        commit(editorState.editingBefore);
        editorState.editingBefore = null;
      }
      editorState.typographyPreviewDevice = typographyDeviceButton.dataset.typographyDevice;
      refreshThemePreview();
      return;
    }
    if (event.target.closest('[data-preview-link]')) {
      event.preventDefault();
      return;
    }
    const reset = event.target.closest('[data-responsive-reset]');
    if (reset) {
      event.preventDefault();
      if (editorState.editingBefore) {
        commit(editorState.editingBefore);
        editorState.editingBefore = null;
      }
      const fields = (reset.dataset.responsiveResetFields || reset.dataset.responsiveReset).split(' ');
      mutate(() => {
        for (const field of fields) {
          const [scope, key] = field.split('.');
          resetResponsiveField(scope === 'section' ? section() : editTarget(), editorState.device, key);
        }
      });
      return;
    }
    const trail = event.target.closest('[data-selection-kind]');
    if (trail) {
      selectEditorTarget({
        kind: trail.dataset.selectionKind,
        id: trail.dataset.selectionId,
        ...(trail.dataset.selectionSlot === undefined ? {} : {slot: Number(trail.dataset.selectionSlot)})
      });
      return;
    }
    const tabButton = event.target.closest('[data-tab]');
    if (tabButton) {
      editorState.tab = tabButton.dataset.tab;
      renderLeft();
      return;
    }
    const ratioButton = event.target.closest('[data-flex-ratio]');
    if (ratioButton) {
      mutate(() =>
        applyFlexLayout(
          element(),
          editorState.device,
          ratioButton.dataset.flexRatio.split(',').map(Number),
          section().elements
        )
      );
      return;
    }
    const presetButton = event.target.closest('[data-grid-preset]');
    if (presetButton) {
      if (editorState.device !== 'desktop') {
        toast(t('Vorlagen in der Desktopansicht anwenden.'));
        return;
      }
      mutate(() => applyGridPreset(element(), presetButton.dataset.gridPreset, section().elements));
      return;
    }
    const cellButton = event.target.closest('[data-layout-cell]');
    if (cellButton) {
      selectContainerCell(editorState.selected, Number(cellButton.dataset.layoutCell));
      return;
    }
    const inspectorTab = event.target.closest('[data-inspector-tab]');
    if (inspectorTab) {
      switchInspectorTab(inspectorTab.dataset.inspectorTab);
      return;
    }
    const deviceButton = event.target.closest('[data-device]');
    if (deviceButton) {
      setDevice(deviceButton.dataset.device);
      return;
    }
    const clear = event.target.closest('[data-clear]');
    if (clear) {
      const [scope, key] = clear.dataset.clear.split('.');
      mutate(() => {
        const target =
          scope === 'settings' ? editorState.project.settings : scope === 'section' ? section() : editTarget();
        if (scope === 'settings') target[key] = newProject().settings[key];
        else setResponsive(target, editorState.device, key, '');
      });
      return;
    }
    const b = event.target.closest('[data-action]');
    if (b && !b.disabled) {
      b.closest('.header-save-menu')?.removeAttribute('open');
      if (editorState.editingBefore) {
        commit(editorState.editingBefore);
        editorState.editingBefore = null;
      }
      actions[b.dataset.action]?.(b);
    }
    // Keep the chrome workspace open when clicking outside or releasing a drag on the backdrop.
    if (
      event.target.classList.contains('modal-backdrop') &&
      !editorState.wizard &&
      !modalRoot.querySelector('form,[data-chrome-editor]')
    )
      closeModal();
  };

  return {actions, onClick};
}
