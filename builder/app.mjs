import {contentPages, contentProject} from './news-content.mjs';
import {syncRenderedSize} from './responsive-controls.mjs';
import {t, studioLanguages, studioLanguage, saveStudioLanguage} from './i18n.mjs';
import {bindSlideDrag, moveSlide} from './slide-order.mjs';
import {deviceVisibilityEditorCSS} from './device-visibility.mjs';
import {deviceIcon} from './device-icons.mjs';
import {applyTheme, brandLogo, themeToggleButton, watchSystemTheme} from './theme-mode.mjs';
import {studioAreas, siteTabs, settingsLinks, siteSettingsNavigation} from './settings-ui.mjs';
import {createChromeEditor} from './site-chrome-editor.mjs';
import {pageSEOControls, bindPageSEOForm, pageSEOFromForm} from './page-seo-ui.mjs';
import {bindSpacingSliders} from './spacing-sliders.mjs';
import {distanceNumber, isDistanceKey, distanceUnit} from './distance-units.mjs';
import {bindContextHelp} from './context-help.mjs';
import {
  imageFilterOptions,
  imageFilterFields,
  imageFilterPresets,
  normalizeImageFilters,
  supportsImageFilters
} from './image-filters.mjs';
import {textEffectFields, normalizeTextEffects, textImageURL} from './text-effects.mjs';
import {availableSectionSpot} from './section-placement.mjs';
import {createPreview, previewFormPolicy} from './preview-ui.mjs';
import {previewViewportWidth} from './preview-viewport.mjs';
import {canvasLayoutCSS} from './canvas-layout-ui.mjs';
import {createProjectLibrary} from './project-library.mjs';
import {projectLibraryDialog} from './project-library-ui.mjs';
import {addButtonBeside} from './button-groups.mjs';
import {createAssetStore} from './asset-store.mjs';
import {
  fileType,
  inspectModel,
  fileMediaURL,
  fileMediaRanges,
  normalizeFileMedia,
  resolveProjectAssets,
  projectElements,
  projectAssetEntries,
  localAssetPattern
} from './file-media.mjs';
import {normalizeHTMLEmbed} from './html-embed.mjs';
import {
  mediaFileControls,
  mediaPlaybackControls,
  modelContentControls,
  modelMotionControls
} from './media-options-ui.mjs';
import {mediaPlayerDefaults, mediaPlayerStyleFields, normalizeMediaPlayer} from './media-player.mjs';
import {bindMediaPlayers} from './media-player-runtime.mjs';
import {bindSidebarResize} from './sidebar-resize.mjs';
import {contentDefaults, contentStyleFields, normalizeContent, contentFileURL} from './content-blocks.mjs';
import {contentBlockControls} from './content-blocks-ui.mjs';
import {bindContentActions, contentUploadType} from './content-actions.mjs';
import {bindIconPickers, normalizeIcon, iconFontCSS, usedIconFonts} from './icons.mjs';
import {scopeCustomCSS, projectCustomCSS, inlineStyleText} from './custom-css.mjs';
import {assertProjectBudget, readProjectImport} from './project-import.mjs';
import {createLocalClient} from './local-client.mjs';
import {createBackupUI} from './backup-ui.mjs';
import {createExportUI, imageOptimizationSummary} from './export-ui.mjs';
import {consentControls} from './consent.mjs';
import {
  motionControls,
  motionDefaults,
  motionFieldRanges,
  motionSettingControls,
  normalizeMotion
} from './motion-effects.mjs';
import {installMotion, bindMotionEffects} from './motion-runtime.mjs';
import {bindMotionCurveEditor} from './motion-curve-editor.mjs';
import {linkedPaletteKeys, sameColor, swatchKey} from './palette-swatches.mjs';
import {parseCustomKey, setCustomColor} from './custom-colors.mjs';
import {
  formAreaDefaults,
  formStyleFields,
  normalizeFormArea,
  deliveryReady,
  deliveryMissing,
  projectHasForms,
  normalizeDelivery
} from './form-area.mjs';
import {formAreaControls} from './form-area-ui.mjs';
import {bindFormFields} from './form-area-editor.mjs';
import {bindOpeningHoursEditor} from './opening-hours-ui.mjs';
import {bindModels} from './model-runtime.mjs';
import {normalizeSlider, sliderFields} from './slider.mjs';
import {galleryVideo, galleryMediaAccept, prepareVideoPoster} from './gallery-media.mjs';
import {prepareGalleryFiles, applyGalleryFiles} from './gallery-upload.mjs';
import {createUploadProgress} from './upload-progress.mjs';
import {sliderContentControls, sliderStyleControls, sliderMotionControls} from './slider-ui.mjs';
import {addContentSlide, moveContentSlide} from './content-slider.mjs';
import {bindSliders} from './slider-runtime.mjs';
import {bindGalleries} from './gallery-runtime.mjs';
import {applyGridPlan, editGridArea} from './layout-editing.mjs';
import {createFrameBatch} from './frame-batch.mjs';
import {markResponsiveControls, resetResponsiveField} from './responsive-controls.mjs';
import {dragFeedbackCSS} from './drag-feedback.mjs';
import {selectionTrail, parentSelection, isEditingTarget} from './editor-selection.mjs';
import {automaticSectionAnchor, fillAutomaticSectionAnchors, renameSection} from './section-anchors.mjs';
import {copyElementTrees, duplicateLayoutCell, removeLayoutCell} from './element-actions.mjs';
import {contentWidthUnits, normalizeContentWidth, normalizeContentWidthUnit} from './section-width.mjs';
import {
  uid,
  clone,
  esc,
  clamp,
  color,
  catalog,
  fonts,
  makeElement,
  makeSection,
  templateSections,
  newProject,
  normalizeProject,
  renderPage,
  makeHTML,
  fontCSS,
  zipFiles,
  defaultSettings,
  normalizeSettings,
  palette,
  buttonColorKeys,
  rootStyle,
  websiteFiles,
  exportWebsiteFiles,
  reflowSection,
  webUrl,
  startButtonFrame
} from './core.mjs';
import {prepareImage, readData, uploadSummary, formatBytes} from './media.mjs';
import {optimizeProjectImages} from './image-optimization.mjs';
import {normalizeStackSection, stackFields, enterStack, stackDropPosition} from './stack-layout.mjs';
import {articlePage, newsDefaults, newsStyleFields, normalizeNewsElement, newsPages, newsBase} from './news.mjs';
import {newsSidebar, newsContentControls, createNewsManager} from './news-ui.mjs';
import {createAIAssistant, aiSidebarMarkup} from './ai-ui.mjs';
import {bindSEOAI} from './seo-ai-ui.mjs';
import {updateSEOMeter, openFoldOnInvalid} from './seo-meter.mjs';
import {pageCopy} from './page-seo.mjs';
import {insertLayout} from './ai-layout.mjs';
import {
  themeControls,
  identityControls,
  themePreview,
  searchPreview,
  themePresets,
  themePalette,
  typographySamples,
  syncTypographyControls,
  syncThemeColors,
  syncPublicAssetURLFields
} from './theme-ui.mjs';
import {bindColorPickers, syncColorField, colorControl} from './color-picker.mjs';
import {bindColorPalettes} from './color-palette.mjs';
import {parseColor} from './colors.mjs';
import {gradientColorKeys, gradientPresetValues, gradientStops, setGradientStops} from './gradients.mjs';
import {bindGradientEditors} from './gradient-editor.mjs';
import {cornerNames, cornerGrid} from './corners.mjs';
import {spacerUnits} from './spacer.mjs';
import {normalizeSectionBackground, videoURL} from './section-background.mjs';
import {sectionBackgroundControls, syncSectionBackgroundControls} from './section-background-ui.mjs';
import {bindSectionBackgrounds} from './background-runtime.mjs';
import {buttonIcons, renderButtonIcon, normalizeButtonIcon, bindButtonIconSearch} from './button-icons.mjs';
import {bindNavigationIconPickers} from './navigation-icons.mjs';
import {decodeProjectDraft, encodeProjectDraft, preferLocalDraft} from './project-draft.mjs';
import {wizardMarkup, wizardManagementMarkup, wizardSteps, wizardStepIndex} from './wizard.mjs';
import {customFontKey} from './custom-fonts.mjs';
import {createProjectFiles, websiteBasename} from './project-files.mjs';
import {googleFontURL, googleFontLink} from './google-fonts.mjs';
import {filterFontPicker, bindFontPickers, handleFontPickerKeydown} from './font-picker.mjs';
import {bindCanvasEditing, canvasEditorCSS} from './canvas-editing.mjs';
import {htmlDefinition} from './html-elements.mjs';
import {
  textElementControls,
  applyTextElementOptions,
  textElementRanges,
  normalizeTextElementOptions
} from './text-element-options.mjs';
import {elementStyleControls} from './element-style-ui.mjs';
import {styleGroup, orderStyleGroups} from './inspector-groups.mjs';
import {elementStyleCapabilities} from './element-style.mjs';
import {shadowFields, mediaFields, normalizeMedia, supportsMediaFit, startMediaInColumn} from './visual-effects.mjs';
import {boxResponsiveFields, isSpacingValue, spacingValue} from './box-model.mjs';
import {frameControls, spacingControls, bindBoxControls, syncSpacingControls} from './box-model-ui.mjs';
import {
  isContainer,
  addFlexColumn,
  applyFlexLayout,
  resetFlexCellWidths,
  semanticTags,
  normalizeWeights,
  containerResponsiveFields,
  containerStyle,
  canParent,
  descendantIds
} from './layout-containers.mjs';
import {
  childPlacementControls,
  bindContainerResizing,
  syncFlexWidthChanges,
  syncContainerGuides
} from './layout-container-ui.mjs';
import {layoutInspector} from './layout-inspector.mjs';
import {bindGridAreas, gridEditorCSS} from './grid-area-editor.mjs';
import {
  layoutCells,
  ensureCell,
  gridArea,
  areasOverlap,
  cellResponsiveFields,
  applyGridPreset,
  fitGridAreas
} from './layout-containers.mjs';
import {gridGeometry} from './grid-geometry.mjs';
import {setMediaHeight} from './media-resize.mjs';
import {setElementHeight} from './element-resize.mjs';
import {elementHeightContentCSS} from './element-height.mjs';
import {paletteMarkup, paletteCatalog} from './palette.mjs';
import {responsiveField, responsiveValue, responsiveSection, setResponsive, elementFontCSS} from './responsive.mjs';
import {navigationControls, syncNavigationPreview as syncNavigationPreviewControls} from './navigation-ui.mjs';
import {createStructureEditor} from './structure-editor.mjs';
import {createNavigationEditor, customizeNavigation} from './navigation-editor.mjs';
import {
  isTypographyUnitKey,
  changeTypographyUnit,
  normalizeElementFontSize,
  normalizeFontSizeUnit
} from './typography.mjs';
import {
  headingDefaultKeys,
  headingCustomKeyFor,
  applyHeadingDefaults,
  releaseHeadingLevels
} from './heading-defaults.mjs';
import {bindNavigation} from './navigation-runtime.mjs';
import {pageFilename, bindPageAddressForm} from './page-address.mjs';
import {createPageDialogs} from './page-dialogs.mjs';
import {createInspectorUI} from './inspector-ui.mjs';
import {bindLinkSuggestions} from './link-suggest.mjs';
import {createCanvasUI} from './canvas-ui.mjs';
import {bindQuickMore} from './inspector-quick.mjs';
import {bindFoldMemory} from './inspector-groups.mjs';
import {bindLayoutProxies} from './inspector-layout-quick.mjs';
import {
  layerListMarkup,
  loadLayersWindow,
  saveLayersWindow,
  renderLayersWindow,
  bindLayerDrag,
  loadLayersCollapsed,
  saveLayersCollapsed,
  toggleLayer,
  collapseAllLayers,
  expandAllLayers
} from './layers-panel.mjs';
import {moveLayer, layerDropAllowed, moveColumn, columnDropAllowed, moveSectionTo, sectionDropAllowed} from './layer-move.mjs';
import {createEditorActions} from './editor-actions.mjs';
import {createEditorEvents} from './editor-events.mjs';
import {createPageTransferUI} from './page-transfer-ui.mjs';

// Mutable editor state shared with the editor modules (project, selection, device, history …).
const editorState = {};

editorState.structureEditor = null;
editorState.chromeEditor = null;
const storageKey = 'raster-studio-project-v1';
const localClient = createLocalClient({location: window.location});
const projectFiles = createProjectFiles({window, download});
// Saving, disk backups, automatic backup and the restore offer on startup (backup-ui.mjs).
const backupUI = createBackupUI({
  window,
  document,
  modalRoot: document.querySelector('#modal-root'),
  getProject: () => editorState.project,
  getProjectID: () => editorState.activeProjectID,
  getProjectName: () => editorState.activeProjectName,
  isUploadBusy: () => editorState.uploadBusy,
  beforeSave: () => {
    if (editorState.wizard) saveWizardDraft();
  },
  openModal,
  toast,
  localClient,
  projectFiles,
  assetResolver: ref => assetStore.data(ref),
  importProjectFile
});
const assetStore = createAssetStore({readData, Blob: window.Blob, URL: window.URL}),
  modelViewerURL = new URL('./vendor/model-viewer/model-viewer.min.js', import.meta.url).href,
  modelDecoderBase = new URL('./vendor/model-viewer/', import.meta.url).href;
// Set the light or dark editor design before the first paint of the editor.
applyTheme(document);
watchSystemTheme(document);
const [siteCSS, runtime] = await Promise.all(
  ['site.css', 'runtime.js'].map(async file => {
    const response = await fetch(new URL(file, import.meta.url));
    if (!response.ok) throw new Error(t('Datei fehlt: {file}', {file}));
    return response.text();
  })
);
function newEditorProject() {
  return {...newProject('blank'), setupPending: true};
}
editorState.project = newEditorProject();
editorState.fresh = true;
editorState.storageProblem = '';
editorState.localDraft = null;
editorState.draftRevision = 0;
try {
  const stored = localStorage.getItem(storageKey);
  if (stored) {
    editorState.localDraft = decodeProjectDraft(stored, normalizeProject);
    editorState.project = editorState.localDraft.project;
    editorState.draftRevision = editorState.localDraft.updatedAt;
    editorState.fresh = false;
  }
} catch {
  editorState.storageProblem =
    t('Das gespeicherte Projekt konnte nicht geladen werden. Du kannst eine Projektdatei importieren.');
}
const projectLibrary = createProjectLibrary({indexedDB: window.indexedDB, storage: window.localStorage});
editorState.activeProjectID = editorState.fresh
  ? uid()
  : editorState.localDraft?.id || localStorage.getItem('webdoodle-active-project') || uid();
editorState.activeProjectName = '';
editorState.projectSwitchBusy = false;
editorState.libraryErrorShown = false;
// The project library (IndexedDB) is the durable copy: every change saves the open project there.
// localStorage is only a quick cache. It cannot hold projects larger than a few MB, and the browser writes it
// lazily, so after a crash it may still point to an older project. Reopen the most recently saved project.
try {
  const [latest] = await projectLibrary.list();
  if (latest && latest.id !== editorState.activeProjectID && latest.updatedAt > (editorState.draftRevision || 0)) {
    const archived = await projectLibrary.get(latest.id);
    if (archived) {
      editorState.project = normalizeProject(archived.project);
      editorState.draftRevision = archived.updatedAt || 0;
      editorState.activeProjectID = latest.id;
      editorState.localDraft = null;
      editorState.fresh = false;
    }
  }
} catch (error) {
  editorState.storageProblem = t('Die Projektablage konnte nicht geöffnet werden. {detail}', {detail: error.message});
}
if (!editorState.fresh)
  try {
    const archived = await projectLibrary.get(editorState.activeProjectID);
    if (archived) {
      if (editorState.localDraft && preferLocalDraft(editorState.localDraft, archived))
        await projectLibrary.save({
          id: editorState.activeProjectID,
          name: archived.name,
          project: editorState.project,
          updatedAt: editorState.draftRevision || undefined
        });
      else {
        editorState.project = normalizeProject(archived.project);
        editorState.draftRevision = archived.updatedAt || 0;
      }
      editorState.activeProjectName = archived.name;
    } else
      await projectLibrary.save({
        id: editorState.activeProjectID,
        project: editorState.project,
        updatedAt: editorState.draftRevision || undefined
      });
  } catch (error) {
    editorState.storageProblem = t('Die Projektablage konnte nicht geöffnet werden. {detail}', {detail: error.message});
  }
editorState.pageId = editorState.project.pages[0].id;
editorState.sectionId = editorState.project.pages[0].sections[0]?.id;
editorState.selected = null;
editorState.tab = 'elements';
editorState.device = 'desktop';
editorState.showGrid = true;
editorState.search = '';
editorState.history = [];
editorState.future = [];
editorState.editingBefore = null;
editorState.dragPayload = null;
editorState.dropSpot = null;
editorState.wizard = null;
const app = document.querySelector('#app'),
  modalRoot = document.querySelector('#modal-root');
bindContextHelp(document);
bindMotionCurveEditor(document);
bindQuickMore(document);
bindLayoutProxies(document);
bindButtonIconSearch(document);
bindFoldMemory(document);
const inspectorTabsState = {element: 'content', section: 'content'};
const paletteOpenGroups = new Set(['layout']);
editorState.wizardViews = [];
editorState.wizardChildClass = null;
editorState.wizardPreviewController = null;
editorState.wizardPreviewObserver = null;
editorState.designOpenGroups = [];
editorState.designHeadingLevel = 'h2';
editorState.typographyPreviewDevice = 'desktop';
editorState.activeContainerCell = null;
editorState.cellSelected = false;
editorState.sectionSelected = false;
editorState.canvasEditing = undefined;
function editTarget() {
  const e = element();
  return editorState.cellSelected && editorState.activeContainerCell?.id === e?.id
    ? ensureCell(e, editorState.activeContainerCell.slot, section().elements)
    : e;
}
function backgroundTargets() {
  return contentPages(editorState.project, true).flatMap(p =>
    p.sections.flatMap(s => [
      s,
      ...s.elements
        .filter(isContainer)
        .flatMap(e => [e, ...(e.containerCells || []).map(c => Object.assign(c, {id: e.id + '-cell-' + c.slot}))])
    ])
  );
}
function gridAdd(id = editorState.selected) {
  const owner = page().sections.find(s => s.elements.some(e => e.id === id)),
    e = owner?.elements.find(e => e.id === id);
  if (e?.type !== 'grid-container') return;
  editorState.sectionId = owner.id;
  mutate(() => {
    const view = responsiveSection(section(), editorState.device).elements.find(c => c.id === id);
    e.containerCells = layoutCells(e, section().elements);
    e.containerFreeGrid = true;
    const cells = layoutCells(view, section().elements);
    if (cells.length >= 96) return;
    let position;
    for (let row = 1; row <= view.containerRows && !position; row++)
      for (let col = 1; col <= view.containerColumns; col++) {
        const area = {cellColumn: col, cellRow: row, cellWidth: 1, cellHeight: 1};
        if (!cells.some(c => areasOverlap(gridArea(c, view), area))) {
          position = area;
          break;
        }
      }
    if (!position && view.containerOverlap) position = {cellColumn: 1, cellRow: 1, cellWidth: 1, cellHeight: 1};
    if (!position) {
      if (view.containerRows >= 24) {
        toast(t('Das Raster ist voll. Eine Fläche verkleinern oder Überlappungen erlauben.'));
        return;
      }
      setResponsive(e, editorState.device, 'containerRows', view.containerRows + 1);
      setResponsive(
        e,
        editorState.device,
        'containerRowWeights',
        normalizeWeights(view.containerRowWeights, view.containerRows + 1)
      );
      position = {cellColumn: 1, cellRow: view.containerRows + 1, cellWidth: 1, cellHeight: 1};
    }
    const slot = Array.from({length: 96}, (_, i) => i).find(i => !e.containerCells.some(c => c.slot === i));
    if (slot === undefined) return;
    const cell = ensureCell(e, slot);
    Object.assign(cell, position);
    editorState.selected = e.id;
    editorState.activeContainerCell = {id: e.id, slot};
    editorState.cellSelected = true;
  });
}

const canvasUpload = document.createElement('input');
canvasUpload.type = 'file';
canvasUpload.hidden = true;
canvasUpload.id = 'canvas-image-upload';
canvasUpload.accept = 'image/png,image/jpeg,image/webp,image/gif,image/avif';
canvasUpload.dataset.upload = 'image';
document.body.append(canvasUpload);
const galleryUpload = canvasUpload;
const icons = {
  ai: '✧',
  grid: '▦',
  elements: '⊞',
  layers: '▱',
  pages: '▤',
  news: '▤',
  templates: '◫',
  design: '◉',
  navigation: '☰',
  undo: '↶',
  redo: '↷',
  preview: '▷',
  export: '↗',
  settings: '⚙',
  close: '×',
  plus: '+',
  trash: '⌫',
  copy: '⧉',
  upload: '↑',
  check: '✓'
};
const icon = name => deviceIcon(name) || `<span class="icon" aria-hidden="true">${icons[name] || name}</span>`;
const currentArticle = () => articlePage(editorState.project, editorState.pageId);
const page = () => currentArticle() || editorState.project.pages.find(p => p.id === editorState.pageId) || editorState.project.pages[0];
const section = () => page().sections.find(s => s.id === editorState.sectionId) || page().sections[0];
const element = () =>
  page()
    .sections.flatMap(s => s.elements)
    .find(e => e.id === editorState.selected);
const button = (action, label, cls = '', title = label) =>
  `<button type="button" class="${cls}" data-action="${action}" title="${esc(title)}">${label}</button>`;
const field = (label, key, value, type = 'text', extra = '') =>
  `<label class="field"><span>${label}</span><input type="${type}" data-field="${key}" value="${esc(value)}" ${extra}></label>`;
const area = (label, key, value, rows = 3) =>
  `<label class="field"><span>${label}</span><textarea data-field="${key}" rows="${rows}">${esc(value)}</textarea></label>`;
const select = (label, key, value, options) =>
  `<label class="field"><span>${label}</span><select data-field="${key}">${options.map(([v, l]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
const colorField = (label, path, value) => {
  const [scope, key] = path.split('.');
  return colorControl(
    label,
    key,
    value,
    false,
    key === 'cellScrollbarColor'
      ? editorState.project.settings.primary
      : key === 'cellScrollbarTrackColor'
        ? '#00000000'
        : '#ffffff',
    {scope, idPrefix: 'field-' + scope, automatic: true, resetField: path, compact: true}
  );
};
function elementCornerControls(e) {
  return `<div class="element-corners">${select(t('Ecken'), 'element.radiusMode', e.radiusMode || 'all', [
    ['all', t('Alle Ecken gleich')],
    ['individual', t('Ecken einzeln einstellen')]
  ])}<div data-element-radius ${e.radiusMode === 'individual' ? 'hidden' : ''}>${field(t('Rundung (px)'), 'element.radius', e.radius, 'number', 'min="0" max="80"')}</div><div class="corner-fields" data-element-corners ${e.radiusMode === 'individual' ? '' : 'hidden'}>${cornerGrid.map(([corner, label]) => field(`${label} (px)`, `element.radius${corner}`, e[`radius${corner}`], 'number', 'min="0" max="80"')).join('')}</div></div>`;
}
function initializeButtonCorners(s, previous) {
  const value = previous === 'square' ? 0 : previous === 'soft' ? 8 : previous === 'pill' ? 80 : s.buttonRadius,
    unit = ['square', 'soft', 'pill'].includes(previous) ? 'px' : s.buttonRadiusUnit;
  for (const [corner] of cornerNames) {
    const key = `buttonRadius${corner}`;
    s[key] = value;
    s[`${key}Unit`] = unit;
    for (const control of document.querySelectorAll(`[name="${key}"],[data-field="settings.${key}"]`))
      control.value = value;
    for (const control of document.querySelectorAll(`[name="${key}Unit"],[data-field="settings.${key}Unit"]`))
      control.value = unit;
  }
}
function syncElementCorners(s) {
  const panel = document.querySelector('[data-element-corners]'),
    uniform = document.querySelector('[data-element-radius]');
  if (panel) panel.hidden = s.radiusMode !== 'individual';
  if (uniform) uniform.hidden = s.radiusMode === 'individual';
  for (const [corner] of cornerNames) {
    const input = document.querySelector(`[data-field="element.radius${corner}"]`);
    if (input && input !== document.activeElement) input.value = s[`radius${corner}`];
  }
}
function studioStatus(message) {
  const status = document.querySelector('#studio-message');
  if (!status || modalRoot.firstElementChild) return toast(message);
  clearTimeout(studioStatus.timer);
  status.textContent = message;
  status.hidden = false;
  studioStatus.timer = setTimeout(() => { status.hidden = true; }, 4200);
}
function toast(message) {
  const t = document.querySelector('#toast');
  t.textContent = message;
  t.classList.add('visible');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('visible'), 4200);
}
editorState.saveTimer = undefined;
editorState.wizardSaveTimer = undefined;
editorState.uploadBusy = false;
const uploadProgress = createUploadProgress(document);
editorState.navMenuOpen = false;
editorState.navController = undefined;
editorState.backgroundController = undefined;
editorState.sliderController = undefined;
editorState.galleryController = undefined;
editorState.modelController = undefined;
editorState.mediaPlayerController = undefined;
const sliderIndices = new Map();
function persist(checked = false) {
  clearTimeout(editorState.saveTimer);
  if (checked !== true) {
    try {
      assertProjectBudget(editorState.project);
    } catch (error) {
      document.querySelector('#save-state').textContent = t('Nicht gespeichert');
      toast(error.message);
      return false;
    }
  }
  editorState.draftRevision = Math.max(Date.now(), editorState.draftRevision + 1);
  try {
    localStorage.setItem(
      storageKey,
      encodeProjectDraft(editorState.project, editorState.activeProjectID, editorState.draftRevision)
    );
    localStorage.setItem('webdoodle-active-project', editorState.activeProjectID);
  } catch {
    // The quick draft in localStorage only holds a few MB. Larger projects are kept in the project library
    // (IndexedDB) and the backups; a stale draft must not win over them on the next start.
    try {
      localStorage.removeItem(storageKey);
      localStorage.setItem('webdoodle-active-project', editorState.activeProjectID);
    } catch {
      // Nothing else to clean up.
    }
  }
  const state = document.querySelector('#save-state');
  state.textContent = t('Wird im Browser gespeichert …');
  state.removeAttribute('title');
  backupUI.changed();
  queueProjectSave();
  return true;
}
function queueProjectSave() {
  const revision = editorState.draftRevision, state = document.querySelector('#save-state');
  try {
    projectLibrary
      .save({
        id: editorState.activeProjectID,
        name: editorState.activeProjectName || undefined,
        project: editorState.project,
        updatedAt: revision
      })
      .then(() => {
        if (revision !== editorState.draftRevision || !state.isConnected) return;
        state.innerHTML = `<i></i> ${t('Im Browser gespeichert')}`;
      })
      .catch(error => {
        if (revision !== editorState.draftRevision || !state?.isConnected) return;
        state.textContent = t('Projektdatei sichern');
        if (!editorState.libraryErrorShown) {
          editorState.libraryErrorShown = true;
          toast(t('Die Projektablage konnte nicht gespeichert werden. Bitte eine Projektdatei sichern. {detail}', {detail: error.message}));
        }
      });
  } catch (error) {
    document.querySelector('#save-state').textContent = t('Projektdatei sichern');
    if (!editorState.libraryErrorShown) {
      editorState.libraryErrorShown = true;
      toast(error.message);
    }
  }
}
async function archiveCurrentProject() {
  if (editorState.wizard) saveWizardDraft();
  document.querySelector('#canvas')?.contentDocument?.activeElement?.blur();
  if (editorState.editingBefore) {
    commit(editorState.editingBefore);
    editorState.editingBefore = null;
  }
  if (!persist()) throw Error(t('Bitte verkleinere das Projekt vor dem Wechsel.'));
  await projectLibrary.flush();
}
function activateLocalProject(record, initial = false) {
  closeModal(true);
  editorState.activeProjectID = record.id;
  editorState.activeProjectName = record.name;
  editorState.project = normalizeProject(record.project);
  editorState.fresh = initial;
  editorState.pageId = editorState.project.pages[0].id;
  editorState.sectionId = page().sections[0]?.id;
  editorState.selected = null;
  editorState.sectionSelected = false;
  editorState.cellSelected = false;
  editorState.activeContainerCell = null;
  editorState.history = [];
  editorState.future = [];
  editorState.tab = 'elements';
  persist();
  renderLeft();
  renderInspector();
  renderPageSelect();
  renderCanvas();
  renderHistory();
  if (editorState.project.setupPending) openStartup();
}
async function projectTask(work) {
  if (editorState.projectSwitchBusy) return;
  editorState.projectSwitchBusy = true;
  try {
    await work();
  } catch (error) {
    toast(t('Projekt konnte nicht geöffnet oder gespeichert werden: {detail}', {detail: error.message}));
  } finally {
    editorState.projectSwitchBusy = false;
  }
}
async function openLocalProjects() {
  await archiveCurrentProject();
  const entries = await projectLibrary.list();
  editorState.activeProjectName =
    entries.find(entry => entry.id === editorState.activeProjectID)?.name || editorState.activeProjectName;
  closeModal(true);
  openModal(projectLibraryDialog(entries, editorState.activeProjectID));
  if (localClient.online) document.querySelector('[data-action="local-backups"]')?.remove();
}
async function loadLocalProject(id) {
  const record = await projectLibrary.get(id);
  if (!record) throw Error(t('Dieses Projekt wurde nicht gefunden.'));
  await archiveCurrentProject();
  activateLocalProject(record);
  toast(t('Projekt geöffnet.'));
}
async function copyLocalProject() {
  const form = document.querySelector('#project-library-name');
  if (!form.reportValidity()) return;
  await archiveCurrentProject();
  const record = {
    id: uid(),
    name: form.elements.projectName.value.trim() + t(' Kopie'),
    project: clone(editorState.project)
  };
  await projectLibrary.save(record);
  activateLocalProject(record);
  toast(t('Projektkopie geöffnet.'));
}
async function createLocalProject() {
  await archiveCurrentProject();
  const record = {id: uid(), project: newEditorProject()};
  await projectLibrary.save(record);
  activateLocalProject(record);
}
document.addEventListener('submit', event => {
  if (event.target.id !== 'project-library-name') return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const form = event.target;
  if (!form.reportValidity()) return;
  const name = form.elements.projectName.value.trim();
  projectTask(async () => {
    editorState.activeProjectName = name;
    await archiveCurrentProject();
    await openLocalProjects();
    toast(t('Projekt im Browser umbenannt.'));
  });
});
function commit(before) {
  for (const p of contentPages(editorState.project, true)) {
    fillAutomaticSectionAnchors(p);
    for (const s of p.sections) reflowSection(s);
  }
  const prior = before || clone(editorState.project);
  if (editorState.project.wizardDraft && before)
    for (const key of Object.keys(defaultSettings))
      if (
        prior.settings[key] !== editorState.project.settings[key] &&
        JSON.stringify(prior.settings[key]) !== JSON.stringify(editorState.project.settings[key])
      ) {
        editorState.project.wizardDraft.settings[key] = clone(editorState.project.settings[key]);
        if (editorState.wizard) editorState.wizard.settings[key] = clone(editorState.project.settings[key]);
      }
  try {
    assertProjectBudget(editorState.project);
  } catch (error) {
    editorState.project = prior;
    editorState.pageId = page().id;
    editorState.sectionId = section()?.id;
    if (!element()) editorState.selected = null;
    toast(t('Änderung nicht übernommen. {detail}', {detail: error.message}));
    return false;
  }
  if (JSON.stringify(prior) !== JSON.stringify(editorState.project)) {
    editorState.history.push(prior);
    if (editorState.history.length > 45) editorState.history.shift();
    editorState.future = [];
  }
  persist(true);
  renderHistory();
}
function mutate(fn, {canvas = true, panel = true} = {}) {
  const before = clone(editorState.project);
  fn();
  if (editorState.pageId?.startsWith('post:') && !currentArticle()) {
    editorState.pageId = editorState.project.pages[0].id;
    editorState.sectionId = page().sections[0]?.id;
    editorState.selected = null;
  }
  for (const page of contentPages(editorState.project, true)) for (const section of page.sections) normalizeStackSection(section);
  commit(before);
  if (canvas) renderCanvas();
  if (panel) {
    renderLeft();
    renderInspector();
  }
  renderPageSelect();
}
const navigationEditor = createNavigationEditor({
  getProject: () => editorState.project,
  getPage: page,
  getDevice: () => editorState.device,
  mutate,
  commit,
  renderCanvas,
  renderPanel: renderLeft,
  saveDraft: () => {
    clearTimeout(editorState.saveTimer);
    editorState.saveTimer = setTimeout(persist, 500);
  },
  toast,
  addPage: () => addPageDialog(undefined, true),
  managePages: () => {
    if (editorState.wizard) setWizardPanel('pages');
    else {
      editorState.tab = 'pages';
      renderLeft();
    }
  },
  isMenuOpen: () => editorState.navMenuOpen,
  setMenuOpen: open => {
    const controller = editorState.navController?.controllers[0];
    if (open) controller?.open(false);
    else controller?.close(false);
    editorState.navMenuOpen = open && editorState.project.navigation[`${editorState.device}Display`] === 'toggle';
    syncNavigationPreview();
    refreshWizardSitePreview();
  }
});
bindFontPickers(document);
bindColorPickers(document);
bindIconPickers(document);
bindNavigationIconPickers(document);
bindFormFields(document, {element, mutate});
bindOpeningHoursEditor(document, {element, mutate});
bindContentActions(document, {element, mutate, select: id => selectEditorTarget({kind: 'element', id})});
const colorPalettes = bindColorPalettes(document, host =>
  host.closest('#wizard-form') ? editorState.wizard?.settings : editorState.project.settings
);
bindBoxControls(document);
bindSpacingSliders(document, {
  getUnit: input => {
    if (input.dataset.chromeField) return editorState.chromeEditor?.spacingUnit(input.dataset.chromeField);
    if (input.dataset.structureNavField)
      return editorState.structureEditor?.spacingUnit(input.dataset.structureNavField);
    if (input.dataset.navField)
      return {...editorState.project.navigation, ...editorState.project.navigation.responsive?.[editorState.device]}[
        input.dataset.navField + 'Unit'
      ];
    if (input.dataset.field) {
      const [scope, key] = input.dataset.field.split('.'),
        target = scope === 'settings' ? editorState.project.settings : scope === 'section' ? section() : editTarget();
      return target
        ? (scope === 'settings' ? target : responsiveValue(target, editorState.device))?.[key + 'Unit']
        : undefined;
    }
    if (input.name) {
      if (input.closest('#wizard-form')) return editorState.wizard?.settings[input.name + 'Unit'];
      const id = input.closest('[data-element-id]')?.dataset.elementId;
      return projectElements(editorState.project).find(e => e.id === id)?.[input.name + 'Unit'];
    }
  }
});
function backgroundTarget(root) {
  return root?.closest('[data-background-scope="element"]') ? editTarget() : section();
}
function gradientTarget(editor) {
  if (editor.closest('[data-chrome-editor]')) return editorState.chromeEditor.gradientSettings();
  if (['sliderText', 'sliderCaption'].includes(editor.dataset.gradientEditor)) return element();
  if (editor.closest('[data-structure-background]')) return editorState.structureEditor.gradientSettings(editor);
  if (editor.closest('[data-nav-background]')) return navigationEditor.gradientSettings(editor);
  if (editor.closest('[data-frame-scope="settings"]'))
    return editor.closest('#wizard-form') ? editorState.wizard.settings : editorState.project.settings;
  if (editor.dataset.gradientEditor === 'frame') {
    const target = editor.closest('[data-frame-controls]').dataset.frameScope === 'section' ? section() : editTarget();
    return editorState.device === 'desktop'
      ? target
      : new Proxy(target, {
          get: (_, key) => responsiveValue(target, editorState.device)[key],
          set: (_, key, value) => {
            setResponsive(target, editorState.device, key, value);
            return true;
          }
        });
  }
  if (['line', 'text'].includes(editor.dataset.gradientEditor)) {
    const target = element();
    return editorState.device === 'desktop'
      ? target
      : new Proxy(target, {
          get: (_, key) => responsiveValue(target, editorState.device)[key],
          set: (_, key, value) => {
            setResponsive(target, editorState.device, key, value);
            return true;
          }
        });
  }
  return editor.closest('[data-section-background]')
    ? backgroundTarget(editor)
    : editor.closest('#wizard-form')
      ? editorState.wizard.settings
      : editorState.project.settings;
}
bindGradientEditors(document, {
  settings: gradientTarget,
  begin: editor => {
    if (editor.closest('[data-chrome-editor]')) editorState.chromeEditor.finish();
    if (editor.closest('[data-structure-background]')) editorState.structureEditor.finishDesign();
    if (editor.closest('[data-nav-background]')) navigationEditor.finish();
    if (editor.closest('#wizard-form')) {
      collectWizard();
      return null;
    }
    if (editorState.editingBefore) {
      commit(editorState.editingBefore);
      editorState.editingBefore = null;
    }
    return clone(editorState.project);
  },
  change: (editor, {final, before}) => {
    if (editor.closest('[data-chrome-editor]')) {
      editorState.chromeEditor.gradientChanged();
      if (final) commit(before);
      return;
    }
    if (editor.closest('[data-structure-background]')) {
      editorState.structureEditor.gradientChanged({final, before});
      return;
    }
    refreshThemePreview();
    if (editor.closest('[data-section-background]'))
      syncSectionBackgroundControls(editor.closest('[data-section-background]'), backgroundTarget(editor));
    if (!editor.closest('#wizard-form')) {
      renderCanvas();
      if (final) commit(before);
    }
  }
});
function renderHistory() {
  document.querySelector('[data-action="undo"]').disabled = !editorState.history.length;
  document.querySelector('[data-action="redo"]').disabled = !editorState.future.length;
}
// Keeps the selection after undo and redo. If the selected element is gone, its container
// takes over, then its section, then the first section of the page.
function restoreSelection({sectionId, selected, parentId, sectionSelected, cellSelected, cell}) {
  const sections = page().sections,
    ownerOf = id => id && sections.find(s => s.elements.some(e => e.id === id)),
    id = [selected, parentId].find(ownerOf) || null,
    owner = ownerOf(id) || sections.find(s => s.id === sectionId),
    container = cell && owner?.elements.find(e => e.id === cell.id && isContainer(e)),
    keepCell = Boolean(container && layoutCells(container, owner.elements).some(c => c.slot === cell.slot));
  editorState.sectionId = (owner || sections[0])?.id;
  editorState.selected = id;
  editorState.sectionSelected = Boolean(sectionSelected && owner && !id);
  editorState.activeContainerCell = keepCell ? cell : null;
  editorState.cellSelected = Boolean(cellSelected && keepCell && cell.id === id);
}
function restore(value) {
  const previous = {
    sectionId: section()?.id,
    selected: editorState.selected,
    parentId: element()?.parentId,
    sectionSelected: editorState.sectionSelected,
    cellSelected: editorState.cellSelected,
    cell: editorState.activeContainerCell
  };
  editorState.project = value;
  if (!currentArticle() && !editorState.project.pages.some(p => p.id === editorState.pageId))
    editorState.pageId = editorState.project.pages[0].id;
  restoreSelection(previous);
  persist();
  renderLeft();
  renderInspector();
  renderCanvas();
  renderPageSelect();
  renderHistory();
  if (['html-video', 'html-audio'].includes(element()?.type)) settleCanvasSelection();
  editorState.chromeEditor?.refresh();
}
const aiAssistant = createAIAssistant({
  openModal,
  getContext: () => ({
    project: editorState.project,
    pageID: editorState.pageId,
    sectionID: editorState.sectionId,
    pageSnapshot: JSON.stringify(page()),
    targetID: editorState.selected,
    textTarget: ['heading', 'text', 'hero', 'card'].includes(element()?.type),
    imageTarget: element()?.type === 'image'
  }),
  getLayoutPreview: (draft, context) => {
    const draftPage = {...(articlePage(context.project, context.pageID) || context.project.pages.find(page => page.id === context.pageID)), sections: draft.sections};
    const previewProject = {
      ...context.project,
      pages: context.project.pages.map(page => (page.id === draftPage.id ? draftPage : page))
    };
    return makeHTML(previewProject, draftPage, siteCSS, '').replace(
      '<head>',
      `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'">`
    );
  },
  onApply: ({mode, value, alt, replace, placement, name, context, translationSnapshot}) => {
    if (editorState.project !== context.project || editorState.pageId !== context.pageID)
      throw Error(t('Das Projekt oder die Seite wurde gewechselt. Bitte den KI-Dialog erneut öffnen.'));
    if (mode === 'translate') {
      if (JSON.stringify(editorState.project) !== translationSnapshot)
        throw Error(
          t('Das Projekt wurde inzwischen bearbeitet. Bitte erneut übersetzen, damit die Sprachkopie zum aktuellen Stand passt.')
        );
      const next = normalizeProject({
        ...editorState.project,
        pages: [...editorState.project.pages, ...value.pages],
        localizations: value.localizations
      });
      mutate(() => {
        editorState.project = next;
        editorState.pageId = value.pages[0].id;
        editorState.sectionId = value.pages[0].sections[0]?.id || null;
        editorState.selected = null;
        editorState.sectionSelected = false;
        editorState.cellSelected = false;
        editorState.activeContainerCell = null;
      });
      closeModal();
      toast(t('Sprachkopie hinzugefügt. Bitte die übersetzten Seiten prüfen. Alle Sprachen sind im Website-Export enthalten.'));
      return;
    }
    if (['page', 'section'].includes(mode)) {
      if (placement.startsWith('replace-') && JSON.stringify(page()) !== context.pageSnapshot)
        throw Error(
          t('Die Seite wurde inzwischen bearbeitet. Bitte den Entwurf als neue Seite oder zusätzliche Abschnitte einfügen.')
        );
      mutate(() => {
        const inserted = insertLayout(editorState.project, context.pageID, value, {
          placement,
          name,
          sectionID: context.sectionID
        });
        editorState.pageId = inserted.page.id;
        editorState.sectionId = inserted.section.id;
        editorState.selected = null;
        editorState.sectionSelected = true;
        editorState.cellSelected = false;
        editorState.activeContainerCell = null;
        if (placement === 'new-page' && editorState.project.navigation.mode === 'custom')
          editorState.project.navigation.items.push({
            id: uid(),
            type: 'page',
            pageId: editorState.pageId,
            sectionId: '',
            href: '',
            label: '',
            appearance: 'link',
            newTab: false
          });
      });
      closeModal();
      toast(
        mode === 'page' ? t('KI-Seitenentwurf eingefügt. Alle Elemente sind bearbeitbar.') : t('KI-Abschnitt eingefügt.')
      );
      return;
    }
    const target = page()
      .sections.flatMap(s => s.elements)
      .find(e => e.id === context.targetID);
    if (replace && target && (mode === 'text' ? context.textTarget : context.imageTarget)) {
      mutate(() => {
        const key = mode === 'image' ? 'src' : target.type === 'heading' ? 'title' : 'text';
        target[key] = value;
        if (mode === 'image') target.alt = alt;
        else {
          target.richText = {...target.richText, [key]: ''};
          if (target.type === 'text') target.textMode = 'plain';
        }
      });
    } else addElement(mode === 'image' ? 'image' : 'text', mode === 'image' ? {src: value, alt} : {text: value});
    closeModal();
    toast(t('KI-Ergebnis eingefügt.'));
  }
});
function shell() {
  app.innerHTML = `<header class="studio-header"><a class="studio-logo" href="./" aria-label="webdoodle">${brandLogo()}</a><span class="header-divider"></span><button class="project-name" data-action="setup"><span id="project-name"></span><span class="project-chevron">⌄</span></button><span class="project-badge">${t('WEBSITE')}</span><span id="save-state" role="status"><i></i> ${t('Im Browser gespeichert')}</span><div class="header-save-group">${button('save-project', t('Projekt speichern'), 'btn btn-outline header-save', t('Gesamtes Projekt mit hochgeladenen Dateien speichern'))}<details class="header-save-menu"><summary aria-label="${t('Weitere Speicheroptionen')}" title="${t('Speichern unter und Projektdatei öffnen')}">⌄</summary><div>${button('save-project-as', t('Speichern unter …'), 'btn btn-quiet', t('Projektdatei und Speicherort auswählen'))}${button('import-project', t('Projektdatei öffnen …'), 'btn btn-quiet')}</div></details>${button('projects', t('Projekt laden'), 'btn btn-outline header-load', t('Gespeicherte Projekte oder eine Projektdatei öffnen'))}</div><div class="header-actions">${button('ai', t('✧ KI'), 'btn btn-quiet', t('Seiten, Abschnitte, Texte und Bilder mit eigenem API-Key generieren'))}${button('preview', icon('preview') + ' ' + t('Vorschau'), 'btn btn-quiet')}${button('export', t('Exportieren') + ' ' + icon('export'), 'btn btn-primary')}<div class="studio-preferences"><button class="btn btn-quiet" type="button" data-action="preferences" aria-expanded="false" aria-controls="studio-options" aria-label="${t('Sprache und Darstellung')}">⚙</button><div id="studio-options">${themeToggleButton(document)}${studioLanguageSelect()}</div></div><span class="avatar" title="${t('Dein lokales Studio')}">${t('DU')}</span></div></header>
 <aside class="narrow-studio" role="status">${t('Für den Editor brauchst du ein Fenster mit mindestens 1024 px Breite. Die Mobilvorschau findest du im Editor.')}<button type="button" class="btn btn-outline" data-action="dismiss-width">${t('Schließen')}</button></aside><div class="studio-workspace"><nav class="rail" aria-label="${t('Studio-Bereiche')}">${studioAreas.map(([id, name]) => `<button data-tab="${id}" title="${name}" aria-label="${name}" class="rail-button ${editorState.tab === id ? 'active' : ''}">${icon(id)}<span>${id === 'settings' ? t('Seiten<br>einstellungen') : id === 'design' ? t('Design<br>einstellungen') : name}</span></button>`).join('')}<div class="rail-bottom">${button('help', '?', 'help-button', t('Kurzanleitung'))}</div></nav><aside id="left-panel" class="left-panel" aria-label="${t('Elemente und Seiten')}"></aside>
 <main class="editor-main"><div class="canvas-toolbar"><div class="page-picker"><span class="page-icon">▤</span><select id="page-select" aria-label="${t('Aktuelle Seite')}"></select></div><div class="device-switch" aria-label="${t('Vorschaugröße')}">${[
   ['desktop', t('Desktop')],
   ['tablet', t('Tablet')],
   ['mobile', t('Mobil')]
 ]
   .map(
     ([id, name]) =>
       `<button data-device="${id}" class="${editorState.device === id ? 'active' : ''}" title="${name}" aria-label="${name}" aria-pressed="${editorState.device === id}">${icon(id)}</button>`
   )
   .join(
     ''
   )}</div><div class="canvas-tools"><span class="canvas-size" id="canvas-size">${t('12 Spalten · Desktop')}</span>${button('grid', icon('grid'), 'icon-button active', t('Raster ein-/ausblenden'))}<span></span>${button('undo', icon('undo'), 'icon-button', t('Rückgängig (Strg+Z)'))}${button('redo', icon('redo'), 'icon-button', t('Wiederholen (Strg+Umschalt+Z)'))}</div></div>
 <div class="canvas-dock"></div>
 <div class="canvas-scroller"><div id="canvas-wrap" class="canvas-wrap desktop"><div class="canvas-surface"><div class="browser-strip"><span class="traffic"><i></i><i></i><i></i></span><span id="browser-title"></span><span class="browser-lock">♧</span></div><iframe id="canvas" title="${t('Website bearbeiten')}"></iframe></div></div><div class="add-section-wrap"><label for="new-section-semantic">${t('Neuer Abschnitt')}</label><select id="new-section-semantic" aria-label="${t('HTML-Element des neuen Abschnitts')}">${semanticTags.map(tag => `<option value="${tag}">&lt;${tag}&gt;</option>`).join('')}</select>${button('add-section', icon('plus') + ' ' + t('Abschnitt hinzufügen'), 'btn btn-add')}</div></div>
 <div class="editor-status"><span id="studio-message" role="status" hidden></span><span id="selection-status">${t('12-Spalten-Raster · Elemente frei platzieren')}</span><span>${t('STRG Z')} <span class="status-separator">${t('Rückgängig')}</span> · ${t('ENTF')} <span class="status-separator">${t('Löschen')}</span></span></div></main>
 <aside id="inspector" class="inspector" aria-label="${t('Eigenschaften')}"></aside></div><input type="file" id="project-import" accept="application/json,.json" hidden>`;
  renderLeft();
  renderInspector();
  renderPageSelect();
  renderHistory();
  renderCanvas();
}
function renderPageSelect() {
  const article = currentArticle();
  const options = article ? [...editorState.project.pages, {...article, name: t('Beitrag') + ' · ' + article.name}] : editorState.project.pages;
  document.querySelector('#page-select').innerHTML = options
    .map(p => `<option value="${p.id}" ${page().id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`)
    .join('');
  document.querySelector('#project-name').textContent = editorState.project.settings.brand || t('Deine Website');
  document.querySelector('#browser-title').textContent =
    `${editorState.project.settings.brand ? editorState.project.settings.brand.toLowerCase().replace(/\s/g, '') + (studioLanguage() === 'de' ? '.de' : '.com') : t('deine-website.de')}${page().slug === 'index' ? '' : '/' + page().slug}`;
}
function frameSelection(root) {
  return [...root.querySelectorAll('[data-frame-controls]')].map(panel => [
    panel.dataset.frameControls,
    panel.querySelector('[data-frame-side][aria-pressed="true"]')?.dataset.frameSide
  ]);
}
function restoreFrameSelection(root, entries) {
  for (const [prefix, side] of entries) {
    if (!side) continue;
    const panel = root.querySelector('[data-frame-controls="' + prefix + '"]');
    if (!panel) continue;
    for (const button of panel.querySelectorAll('[data-frame-side]'))
      button.setAttribute('aria-pressed', String(button.dataset.frameSide === side));
    for (const content of panel.querySelectorAll('[data-frame-panel]'))
      content.hidden = content.dataset.framePanel !== side;
  }
}
function projectSettingsPanel(panel) {
  if (panel === 'pages')
    return `${button('manage-structure', t('Seiten, Beiträge & Menü gestalten'), 'btn btn-wide btn-primary')}<div class="page-list">${editorState.project.pages.map(p => `<div class="page-item ${p.id === editorState.pageId ? 'active' : ''}"><button data-action="switch-page" data-id="${p.id}"><span>▤</span><span><strong>${esc(p.name)}</strong><small>/${esc(p.slug)}.html</small></span>${p.slug === 'index' ? `<span title="${t('Startseite')}">⌂</span>` : ''}</button><button class="icon-button" data-action="edit-page" data-id="${p.id}" title="${t('Seite bearbeiten')}">✎</button>${p.slug !== 'index' ? `<button class="icon-button" data-action="delete-page" data-id="${p.id}" title="${t('Seite löschen')}">×</button>` : ''}</div>`).join('')}</div>${button('add-page', t('+ Neue Seite'), 'btn btn-wide btn-outline')}<div class="info-note">${t('Jede Seite wird als eigene HTML-Datei exportiert. Unter „Navigation“ legst du fest, welche Seiten und Anker im Menü erscheinen.')}</div><div class="panel-section-label">${t('PROJEKTE')}</div>${button('projects', t('Meine lokalen Projekte'), 'btn btn-wide btn-outline')}<div class="panel-section-label">${t('PROJEKTDATEI')}</div>${button('save-project', t('Projektdatei speichern'), 'btn btn-wide btn-soft')}${button('import-project', t('↑ Projekt öffnen'), 'btn btn-wide btn-quiet')}<p class="small-note">${t('Zum Weiterarbeiten auf einem anderen Gerät oder als Sicherung.')}</p>`;
  if (panel === 'news')
    return (
      button('manage-structure', t('Seiten, Beiträge & Menü gestalten'), 'btn btn-wide btn-outline') +
      newsSidebar(editorState.project)
    );
  if (panel === 'navigation')
    return (
      `<label class="config-check"><input type="checkbox" data-field="settings.siteHeaderEnabled" ${editorState.project.settings.siteHeaderEnabled ? 'checked' : ''}> ${t('Kopfzeile anzeigen')}</label>${siteSearchToggle()}${button('chrome-header', t('Kopfzeile im Builder gestalten'), 'btn btn-wide btn-outline')}` +
      navigationControls(
        editorState.project,
        page(),
        editorState.device,
        navigationEditor.panel,
        editorState.navMenuOpen
      )
    );
  return '';
}
function renderLeft() {
  if (editorState.wizard && modalRoot.querySelector('.wizard-modal')) {
    if (editorState.wizard.panel && !editorState.wizardViews.length) renderWizard();
    return;
  }
  const previousFrames = frameSelection(document.querySelector('#left-panel'));
  const previousPalette = document.querySelector('[data-palette-query=""]');
  if (previousPalette)
    for (const details of previousPalette.querySelectorAll('[data-palette-group],[data-palette-more]')) {
      const key = details.dataset.paletteMore ? 'text-more' : details.dataset.paletteGroup;
      if (details.open) paletteOpenGroups.add(key);
      else paletteOpenGroups.delete(key);
    }
  const previousTheme = document.querySelector('#left-panel .theme-controls');
  if (previousTheme)
    editorState.designOpenGroups = [...previousTheme.querySelectorAll('[data-theme-group][open]')].map(
      node => node.dataset.themeGroup
    );
  const activeArea = siteTabs.includes(editorState.tab)
    ? 'settings'
    : editorState.tab === 'design-tools'
      ? 'design'
      : editorState.tab;
  document.querySelectorAll('.rail [data-tab]').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === activeArea);
    if (b.dataset.tab === activeArea) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  const headings = {
    settings: [t('Seiteneinstellungen'), t('Ein Zuhause für jede Geschichte.')],
    design: [t('Designeinstellungen'), t('Ein Stil. Überall deine Handschrift.')],
    'design-tools': [t('Dein Design-System'), t('Ein Stil. Überall deine Handschrift.')],
    ai: [t('Mit KI erstellen'), t('Seiten und Abschnitte aus unseren Elementen.')],
    news: [t('Deine Neuigkeiten'), t('Beiträge schreiben und veröffentlichen.')],
    navigation: [t('Deine Navigation'), t('Klare Wege durch deine Website.')],
    elements: [t('Dein Layout'), t('Abschnitte, Container und Elemente.')],
    layers: [t('Der Überblick'), t('Alles an seinem Platz.')],
    pages: [t('Deine Seiten'), t('Ein Zuhause für jede Geschichte.')],
    templates: [t('Ein guter Anfang'), t('Durchdacht. Bereit für deine Ideen.')]
  };
  let html = `<div class="panel-heading"><div><span class="overline">${editorState.tab === 'elements' ? t('WERKZEUGKASTEN') : t('DEIN PROJEKT')}</span><h2>${headings[editorState.tab][0]}</h2></div><span class="panel-count">${editorState.tab === 'elements' ? paletteCatalog(catalog).length : '✦'}</span></div><p class="panel-intro">${headings[editorState.tab][1]}</p>`;
  if (siteTabs.includes(editorState.tab) && editorState.tab !== 'settings')
    html = `<button type="button" class="settings-back" data-tab="settings">← ${t('Seiteneinstellungen')}</button>` + html;
  if (editorState.tab === 'settings')
    html +=
      settingsLinks('settings') +
      siteSettingsNavigation(editorState.tab, page().name) +
      `<div class="panel-section-label">${t('KOPFZEILE & FUẞZEILE')}</div><label class="config-check"><input type="checkbox" data-field="settings.siteHeaderEnabled" ${editorState.project.settings.siteHeaderEnabled ? 'checked' : ''}> ${t('Kopfzeile anzeigen')}</label>${siteSearchToggle()}<label class="config-check"><input type="checkbox" data-field="settings.siteFooterEnabled" ${editorState.project.settings.siteFooterEnabled ? 'checked' : ''}> ${t('Fußzeile anzeigen')}</label>${button('chrome-header', t('Kopfzeile gestalten'), 'btn btn-wide btn-outline')}${button('chrome-footer', t('Fußzeile gestalten'), 'btn btn-wide btn-outline')}`;
  if (editorState.tab === 'design')
    html +=
      settingsLinks('design') +
      button('design-cookies', t('Cookie-Notice & Scroll-Wall'), 'btn btn-wide btn-outline') +
      button('design-tools', t('Dein Design-System'), 'btn btn-wide btn-outline');
  if (editorState.tab === 'design-tools')
    html = `<button type="button" class="settings-back" data-tab="design">← ${t('Designeinstellungen')}</button>` + html;
  const article = currentArticle();
  if (article && editorState.tab === 'elements') {
    const id = esc(article.newsPage.postID);
    html = `<button type="button" class="settings-back" data-tab="news">← ${t('Beiträge')}</button>
      <div class="news-post-entry"><div class="overline">${t('BEITRAG')}</div>
      <strong>${esc(article.name)}</strong>
      <div class="news-post-actions">
        <button type="button" data-action="news-edit" data-id="${id}">${t('Beitragsdaten')}</button>
        <button type="button" data-action="news-save-template" data-id="${id}">${t('Als Vorlage speichern')}</button>
      </div></div>` + html;
  }
  if (editorState.tab === 'elements')
    html += `<div class="search-box"><span>⌕</span><input id="element-search" placeholder="${t('Element suchen …')}" value="${esc(editorState.search)}" aria-label="${t('Element suchen')}"><kbd>/</kbd></div>${paletteMarkup(catalog, editorState.search, paletteOpenGroups)}`;

  if (editorState.tab === 'ai') html += aiSidebarMarkup();

  if (editorState.tab === 'layers')
    html += `${layersWindow.open ? `<p class="small-note">${t('Die Ebenen sind gerade als eigenes Fenster ausgekoppelt.')}</p>` : button('layers-float', t('⧉ Als Fenster auskoppeln'), 'btn btn-wide btn-soft layers-float-button')}${layerList()}${button('add-section', t('+ Abschnitt hinzufügen'), 'btn btn-wide btn-outline')}`;
  if (editorState.tab === 'pages') html += projectSettingsPanel('pages');
  if (editorState.tab === 'news') html += projectSettingsPanel('news');
  if (editorState.tab === 'navigation') html += projectSettingsPanel('navigation');
  if (editorState.tab === 'templates')
    html += `<p class="small-note">${t('Vorlagen werden als neue Seite eingefügt. Deine vorhandenen Seiten bleiben erhalten.')}</p><div class="templates">${[
      ['studio', t('Kreativstudio'), t('3D-Würfel, drei Stärken und Kontaktformular')],
      ['portfolio', 'Portfolio', t('Bild, drei Arbeiten und Kontaktformular')],
      ['business', t('Unternehmen'), t('3D-Würfel, drei Leistungen und Kontaktformular')],
      ['blank', t('Leere Leinwand'), t('Ein leerer Abschnitt')]
    ]
      .map(
        ([id, name, desc]) =>
          `<button class="template-card" data-action="template" data-template="${id}"><div class="template-preview template-${id}"><span class="mini-nav">✳ <i></i><i></i></span>${id === 'blank' ? '<span class="mini-blank">+</span>' : `<span class="mini-heading">${id === 'portfolio' ? t('Eine eigene Sicht.<br>Neue Perspektiven.') : id === 'business' ? t('Dein Vorhaben.<br>Unser Antrieb.') : t('Gute Ideen.<br>Groß gemacht.')}</span><span class="mini-button"></span><span class="mini-art" aria-hidden="true">${id === 'portfolio' ? '' : '<svg viewBox="0 0 40 44" width="38" height="42" stroke="currentColor" stroke-width="2" fill="none"><path d="M20 2 38 12V32L20 42 2 32V12ZM2 12 20 22 38 12M20 22V42"/><path fill="currentColor" opacity=".22" d="M20 22 38 12V32L20 42Z"/></svg>'}</span><span class="mini-cards"><i></i><i></i><i></i></span>`}</div><span class="template-info"><strong>${name}</strong><small>${desc}</small><span>↗</span></span></button>`
      )
      .join(
        ''
      )}</div>`;
  if (editorState.tab === 'design-tools')
    html += `<div class="design-summary"><span class="brand-symbol">✳</span><strong>${esc(editorState.project.settings.brand)}</strong><span class="design-swatches">${palette
      .slice(0, 5)
      .map(([k]) => `<i style="background:${editorState.project.settings[k]}"></i>`)
      .join(
        ''
      )}</span></div>${themePreview(editorState.project.settings)}${identityControls(editorState.project.settings)}${themeControls(editorState.project.settings, false, {openGroups: editorState.designOpenGroups})}`;

  document.querySelector('#left-panel').innerHTML = html;
  restoreFrameSelection(document.querySelector('#left-panel'), previousFrames);
  if (editorState.tab === 'design-tools') {
    const controls = document.querySelector('#left-panel .theme-controls');
    controls?.insertAdjacentHTML(
      'beforeend',
      consentControls(editorState.project.settings, {
        field,
        area,
        paint: (label, key, value) => colorControl(label, key, value, false, value)
      })
    );
    const cookies = controls?.querySelector('[data-theme-group="cookies"]');
    if (cookies) cookies.open = editorState.designOpenGroups.includes('cookies');
    controls?.insertAdjacentHTML(
      'beforeend',
      motionSettingControls(editorState.project.settings, {
        field,
        open: editorState.designOpenGroups.includes('motion')
      })
    );
  }
  const headingSelect = document.querySelector('#left-panel [data-heading-level]');
  if (headingSelect) {
    headingSelect.value = editorState.designHeadingLevel;
    refreshThemePreview();
  }
}
function syncNavigationPreview() {
  syncNavigationPreviewControls(document, editorState.project.navigation, editorState.device, editorState.navMenuOpen);
}
function inspectorTabs(isElement) {
  const active = inspectorTabsState[isElement ? 'element' : 'section'];
  const tabs = isElement
    ? [
        ['content', t('Inhalt')],
        ['style', t('Stil')],
        ['motion', t('Erweitert')]
      ]
    : [
        ['content', t('Layout')],
        ['style', t('Stil')]
      ];
  return `<div class="inspector-tabs" role="tablist" aria-label="${isElement ? t('Element bearbeiten') : t('Abschnitt bearbeiten')}">${tabs.map(([id, label]) => `<button type="button" role="tab" id="inspector-tab-${id}" data-inspector-tab="${id}" aria-controls="inspector-panel-${id}" aria-selected="${id === active}" tabindex="${id === active ? 0 : -1}" class="${id === active ? 'active' : ''}">${label}</button>`).join('')}</div>`;
}
function inspectorPanel(id) {
  const active = inspectorTabsState[element() ? 'element' : 'section'];
  return `<div class="inspector-panel" role="tabpanel" id="inspector-panel-${id}" aria-labelledby="inspector-tab-${id}" tabindex="0" ${id === active ? '' : 'hidden'}>`;
}
function switchInspectorTab(id) {
  const inspector = document.querySelector('#inspector');
  if (!inspector.querySelector(`[data-inspector-tab="${id}"]`)) return;
  inspectorTabsState[element() ? 'element' : 'section'] = id;
  for (const button of inspector.querySelectorAll('[data-inspector-tab]')) {
    const active = button.dataset.inspectorTab === id;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
  }
  for (const panel of inspector.querySelectorAll('[role="tabpanel"]'))
    panel.hidden = panel.id !== `inspector-panel-${id}`;
  inspector.scrollTop = 0;
}
function selectedTarget() {
  return editorState.selected
    ? {
        kind: editorState.cellSelected ? 'cell' : 'element',
        id: editorState.selected,
        ...(editorState.cellSelected ? {slot: editorState.activeContainerCell.slot} : {})
      }
    : {kind: 'section', id: section()?.id};
}
function decorateInspector(...args) {
  return inspectorUI.decorateInspector(...args);
}
// Scroll the outer canvas, not the iframe document or the whole editor.
function revealSelection() {
  const frame = document.querySelector('#canvas');
  const scroller = document.querySelector('.canvas-scroller');
  const selector = editorState.cellSelected ? '.is-active-cell' :
    editorState.selected ? '[data-element].is-selected' : '[data-section].is-selected-section';
  const node = frame?.contentDocument?.querySelector(selector);
  if (!node || !scroller || !frame.offsetWidth) return;
  const canvas = frame.getBoundingClientRect(), viewport = scroller.getBoundingClientRect();
  const scale = canvas.width / frame.offsetWidth, rect = node.getBoundingClientRect();
  const top = canvas.top + rect.top * scale, bottom = canvas.top + rect.bottom * scale;
  const left = canvas.left + rect.left * scale, right = canvas.left + rect.right * scale;
  const addBar = document.querySelector('.add-section-wrap')?.getBoundingClientRect();
  let start = viewport.top + 44;
  let end = Math.min(viewport.bottom, addBar?.top || viewport.bottom) - 12;
  const floating = document.querySelector('#layers-window');
  const panel = floating?.getBoundingClientRect();
  if (panel && panel.left < right && panel.right > left && panel.top < end && panel.bottom > start) {
    // When the list fills the workspace vertically, park it beside the selection for this view.
    if (end - panel.bottom >= bottom - top + 12) start = panel.bottom + 12;
    else if (panel.top - start >= bottom - top + 12) end = panel.top - 12;
    else if (left > panel.width + 20) floating.style.left = (left - panel.width - 12) + 'px';
    else if (window.innerWidth - right > panel.width + 20) floating.style.left = (right + 12) + 'px';
  }
  if (bottom > end || top < start)
    scroller.scrollTop += top - start - Math.max(0, (end - start - (bottom - top)) / 2);
}
function selectLayer(row) {
  const {action, id, slot} = row.dataset;
  const scope = row.closest('#layers-window') ? '#layers-window' : '#left-panel';
  const restoreFocus = document.activeElement === row;
  selectEditorTarget(action === 'select-layer-cell' ? {kind: 'cell', id, slot: Number(slot)}
    : {kind: action === 'select-section' ? 'section' : 'element', id});
  if (action === 'select-layer-cell' && editorState.tab === 'layers') renderLeft();
  if (restoreFocus) {
    const next = [...document.querySelectorAll(scope + ' .layer-list button')].find(button =>
      button.dataset.id === id && button.dataset.action === action && button.dataset.slot === slot);
    next?.focus({preventScroll: true});
    next?.scrollIntoView?.({block: 'nearest'});
  }
  window.requestAnimationFrame(revealSelection);
}
function selectEditorTarget(target) {
  if (!target) return;
  if (target.kind === 'section') {
    selectSection(target.id);
    return;
  }
  if (target.kind === 'cell') {
    selectContainerCell(target.id, target.slot);
    return;
  }
  const owner = page().sections.find(section => section.elements.some(element => element.id === target.id));
  if (!owner) return;
  editorState.sectionId = owner.id;
  editorState.selected = target.id;
  editorState.sectionSelected = false;
  editorState.cellSelected = false;
  editorState.activeContainerCell = null;
  let child = owner.elements.find(e => e.id === target.id),
    showSlide = false;
  const seen = new Set();
  while (child?.parentId && !seen.has(child.id)) {
    seen.add(child.id);
    const parent = owner.elements.find(e => e.id === child.parentId);
    if (parent?.type === 'content-slider') {
      sliderIndices.set(
        parent.id,
        layoutCells(parent, owner.elements).findIndex(c => c.slot === child.slot)
      );
      showSlide = true;
    }
    child = parent;
  }
  if (showSlide) renderCanvas();
  syncSelection();
  renderInspector();
  if (editorState.tab === 'layers') renderLeft();
}
// Optional website search: a magnifier in the header (off by default, needs the header).
function siteSearchToggle() {
  const settings = editorState.project.settings;
  return `<label class="config-check"><input type="checkbox" data-field="settings.siteSearch" ${settings.siteSearch ? 'checked' : ''}${settings.siteHeaderEnabled === false ? ' disabled' : ''}> ${t('Suche in der Kopfzeile')}</label><p class="small-note">${settings.siteHeaderEnabled === false ? t('Die Suche braucht die Kopfzeile.') : t('Besucher durchsuchen Seiten und Beiträge direkt im Browser. Die Lupe erscheint neben dem Menü.')}</p>`;
}
// Ebenen: the list in the left tab and the detachable window share one markup.
const layersWindow = loadLayersWindow(),
  layersCollapsed = loadLayersCollapsed();
const layerList = () =>
  layerListMarkup(page(), {
    collapsed: layersCollapsed,
    selected: editorState.cellSelected ? '' : editorState.selected,
    sectionId: editorState.sectionId,
    // The section itself is selected (not something inside it): its title is highlighted like a layer.
    sectionSelected: Boolean(editorState.sectionSelected && !editorState.selected && !editorState.cellSelected),
    cell: editorState.cellSelected ? editorState.activeContainerCell : null,
    icon: type => catalog.find(item => item[0] === type)?.[3]
  });
function renderFloatingLayers() {
  renderLayersWindow(document, layersWindow, layersWindow.open ? layerList() : '');
}
function setLayersWindow(open, docked = layersWindow.docked) {
  layersWindow.open = open;
  layersWindow.docked = docked;
  saveLayersWindow(layersWindow);
  renderFloatingLayers();
  if (editorState.tab === 'layers') renderLeft();
}
function renderInspector(...args) {
  const result = inspectorUI.renderInspector(...args);
  renderFloatingLayers();
  return result;
}
const editorCSS = `body{margin:0;overflow:hidden}.editable-section{outline:1px solid transparent;outline-offset:-1px}.section-height-handle{display:none;position:absolute;left:50%;bottom:0;transform:translate(-50%,50%);width:calc(40px * var(--editor-ui-scale,1));height:calc(24px * var(--editor-ui-scale,1));border:1px solid #fff;border-radius:5px;background:#7764df;color:#fff;font:calc(16px * var(--editor-ui-scale,1))/1 system-ui;padding:0;cursor:ns-resize;z-index:20;touch-action:none;box-shadow:0 2px 6px #0003}.is-selected-section>.section-height-handle,.section-height-handle:focus-visible{display:block}.section-insert{display:none;position:absolute;left:50%;bottom:calc(6px * var(--editor-ui-scale,1));transform:translateX(-50%);z-index:21;border:1px dashed #7764df;border-radius:999px;background:#fff;color:#5b4bc4;font:600 calc(11px * var(--editor-ui-scale,1))/1 system-ui;padding:calc(6px * var(--editor-ui-scale,1)) calc(12px * var(--editor-ui-scale,1));cursor:pointer;white-space:nowrap;box-shadow:0 2px 8px #0002}.section-insert:hover{background:#7764df;color:#fff;border-style:solid}.editable-section:hover>.section-insert,.section-insert:focus-visible{display:block}.is-selected-section>.section-insert{left:calc(50% + 78px * var(--editor-ui-scale,1))}.editable-section:hover{outline-color:#bfb6fa}.editable-section.is-selected-section{outline:2px solid #7764df;outline-offset:-2px}.editable-section.is-selected-section>.section-badge{opacity:1}.section-badge{border:0;margin:0;position:absolute;top:0;left:0;padding:3px 10px;background:#7764df;color:white;font:9px system-ui;cursor:pointer;z-index:9;opacity:0;transition:opacity .15s}.editable-section:hover>.section-badge{opacity:1}.site-grid{position:relative}.grid-visible .site-grid{background-image:repeating-linear-gradient(to right,#7764df08 0,#7764df08 calc((100% - 11 * var(--gap))/12),transparent calc((100% - 11 * var(--gap))/12),transparent calc((100% + var(--gap))/12))}.editable-element{outline:1px solid transparent;outline-offset:2px;cursor:pointer;animation:none!important}.editable-element:hover{outline-color:#c0b7ec}.editable-element.is-selected{outline:2px solid #7764df;outline-offset:2px;z-index:8}.editable-element:has(.editable-element.is-selected){z-index:7}.editable-section:has(.editable-element.is-selected)>.section-badge{z-index:1}.editable-section:has(.editable-element.is-selected) .editable-element:not(.is-selected)>.element-handle{z-index:3}.element-handle{position:absolute;top:-20px;left:-2px;border:0;background:#7764df;color:white;border-radius:4px 4px 0 0;padding:2px 7px;font:11px system-ui;cursor:grab;z-index:10;display:none;white-space:nowrap}.editable-element:hover>.element-handle,.editable-element.is-selected>.element-handle{display:block}.element-handle:active{cursor:grabbing}.element-handle span{font-size:9px;margin-left:3px}.editable-element .cube,.editable-element .scene-orb{animation:none}.empty-grid{grid-column:1/-1;grid-row:1/5;display:flex;align-items:center;justify-content:center;flex-direction:column;border:1px dashed #c9c2e9;border-radius:10px;background:#ffffffed;color:#514865;font:calc(13px * var(--editor-ui-scale,1)) system-ui;text-align:center;pointer-events:none}.empty-grid>span{font-size:1.55em;line-height:1;color:#7764df}.empty-grid p{font:inherit;margin:.25em .6em;line-height:1.35}.empty-grid strong{font-weight:500}.drop-marker{position:absolute;border:2px solid #7764df;background:#7764df22;border-radius:6px;pointer-events:none;z-index:30}.drop-marker:before{content:'${t('Hier ablegen')}';position:absolute;top:6px;left:6px;font:10px system-ui;background:#7764df;color:white;padding:4px 7px;border-radius:3px}@media(max-width:760px){.grid-visible .site-grid{background:none}.element-handle{top:-18px}}.layout-cell{outline:1px dashed #b9addb;outline-offset:-1px;padding:8px}.layout-cell.is-active-cell,.layout-cell.is-drop-cell{outline:2px solid #7764df;background:#7764df0d}.empty-cell{display:grid;place-items:center;min-height:80px;width:100%;padding:10px;border:0;background:transparent;color:#927ead;font:12px system-ui;cursor:pointer}.container-divider{position:absolute;top:0;bottom:0;width:12px;transform:translateX(-50%);padding:0;border:0;background:transparent;cursor:col-resize;touch-action:none;z-index:12}.container-divider:before{content:"";position:absolute;left:5px;width:2px;top:0;bottom:0;background:#7764df55}.container-divider span{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);border-radius:4px;background:#7764df;color:#fff;font:12px system-ui;padding:3px}.container-divider:hover:before,.container-divider:focus-visible:before{background:#7764df}.layout-container[style*="--container-direction:column"]>.container-divider{display:none}.flex-add-column{position:relative;z-index:2;align-self:stretch;min-height:34px;margin-top:10px;border:1px dashed #a393d5;border-radius:6px;background:#f5f0ff;color:#6952c4;font:12px system-ui;cursor:pointer}.flex-add-column:hover,.flex-add-column:focus-visible{background:#eae2ff;border-color:#7764df}.flex-add-column:disabled{opacity:.5;cursor:default}.nested-element .element-handle{z-index:15}.layout-wrapper:has(.is-selected){z-index:5}.container-row-divider{position:absolute;left:0;right:0;height:12px;transform:translateY(-50%);padding:0;border:0;background:transparent;cursor:row-resize;touch-action:none;z-index:13}.container-row-divider:before{content:"";position:absolute;top:5px;height:2px;left:0;right:0;background:#7764df55}.container-row-divider span{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:4px;background:#7764df;color:#fff;font:12px system-ui;padding:3px}${gridEditorCSS}${canvasEditorCSS}${dragFeedbackCSS}${canvasLayoutCSS}${deviceVisibilityEditorCSS}`;
function renderCanvas() {
  refreshWizardSitePreview();
  editorState.navController?.destroy();
  editorState.navController = null;
  editorState.mediaPlayerController?.destroy();
  editorState.mediaPlayerController = null;
  editorState.backgroundController?.destroy();
  editorState.backgroundController = null;
  const frame = document.querySelector('#canvas');
  if (!frame) return;
  frame.allowFullscreen = true;
  const content = contentProject(editorState.project, page());
  const html = renderPage(editorState.project, page(), true, editorState.selected, editorState.device),
    typeCSS = page()
      .sections.flatMap(s => responsiveSection(s, editorState.device).elements)
      .map(e => elementFontCSS(e) + elementHeightContentCSS(e, `#website-root .raster-element-${e.id}`))
      .join('\n');
  const doc = frame.contentDocument;
  if (doc?.querySelector('#canvas-styles')) {
    const fontURL = googleFontURL(editorState.project.settings);
    let fontLink = doc.querySelector('#google-fonts');
    if (fontURL) {
      if (!fontLink) {
        fontLink = doc.createElement('link');
        fontLink.id = 'google-fonts';
        fontLink.rel = 'stylesheet';
        doc.head.append(fontLink);
      }
      if (fontLink.href !== fontURL) fontLink.href = fontURL;
    } else fontLink?.remove();
    doc.querySelector('#custom-font').textContent =
      fontCSS(editorState.project.settings) +
      typeCSS +
      projectCustomCSS(content) +
      iconFontCSS(usedIconFonts(content));
    doc.body.className = editorState.showGrid ? 'grid-visible' : '';
    doc.body.innerHTML = html;
    bindCanvas(doc);
    resizeFrame();
  } else {
    frame.onload = () => {
      bindCanvas(frame.contentDocument);
      resizeFrame();
    };
    frame.srcdoc = `<!doctype html><html lang="de"><head><meta charset="utf-8">${previewFormPolicy}<meta name="viewport" content="width=device-width,initial-scale=1">${googleFontLink(editorState.project.settings, 'google-fonts')}<style id="custom-font">${inlineStyleText(fontCSS(editorState.project.settings) + typeCSS + projectCustomCSS(content) + iconFontCSS(usedIconFonts(content)))}</style><style id="canvas-styles">${inlineStyleText(siteCSS + '\n' + editorCSS)}</style></head><body class="${editorState.showGrid ? 'grid-visible' : ''}">${html}</body></html>`;
  }
}
function resizeFrame() {
  const f = document.querySelector('#canvas'),
    surface = document.querySelector('.canvas-surface'),
    wrap = document.querySelector('#canvas-wrap'),
    scroller = document.querySelector('.canvas-scroller');
  if (!f?.contentDocument?.body || !surface) return;
  const width = previewViewportWidth(editorState.project.settings, editorState.device);
  const style = getComputedStyle(scroller),
    frameStyle = getComputedStyle(wrap),
    pixels = value => parseFloat(value) || 0;
  const padding = pixels(style.paddingLeft) + pixels(style.paddingRight),
    borderX = pixels(frameStyle.borderLeftWidth) + pixels(frameStyle.borderRightWidth),
    borderY = pixels(frameStyle.borderTopWidth) + pixels(frameStyle.borderBottomWidth);
  const available = Math.max(
      1,
      Math.min(
        (scroller.clientWidth || scroller.getBoundingClientRect().width || width + padding + borderX) - padding,
        parseFloat(frameStyle.maxWidth) || Infinity
      ) - borderX
    ),
    scale = Math.min(1, available / width);
  document.querySelector('#canvas-size').textContent =
    width + ' px · ' + {desktop: t('Desktop'), tablet: t('Tablet'), mobile: t('Mobil')}[editorState.device];
  const uiScale = String(1 / scale),
    rootStyle = f.contentDocument.documentElement.style;
  if (rootStyle.getPropertyValue('--editor-ui-scale') !== uiScale) rootStyle.setProperty('--editor-ui-scale', uiScale);
  surface.style.width = width + 'px';
  surface.style.transform = `scale(${scale})`;
  wrap.style.width = width * scale + borderX + 'px';
  document.querySelector('.canvas-dock').style.setProperty('--canvas-width', wrap.style.width);
  f.style.height = '1px';
  let height = Math.ceil(Math.max(f.contentDocument.body.scrollHeight, f.contentDocument.documentElement.scrollHeight));
  const menuStyle =
    editorState.project.navigation?.responsive?.[editorState.device]?.openStyle ||
    editorState.project.navigation?.openStyle;
  if (editorState.navMenuOpen && menuStyle !== 'dropdown')
    height = Math.min(height, Math.max(420, (scroller.clientHeight || 720) / scale - 120));
  f.style.height = height + 'px';
  wrap.style.height = (height + 30) * scale + borderY + 'px';
  syncRenderedSize(document.querySelector('#inspector'));
  syncContainerGuides(f.contentDocument);
  editorState.navController?.refresh();
}
function growGridFrame() {
  const frame = document.querySelector('#canvas'),
    wrap = document.querySelector('#canvas-wrap'),
    height = Math.ceil(frame.contentDocument.body.scrollHeight),
    current = parseFloat(frame.style.height) || 0;
  if (height > current) {
    frame.style.height = height + 'px';
    const surface = document.querySelector('.canvas-surface'),
      scale = Number(surface.style.transform.match(/^scale\(([^)]+)\)$/)?.[1]) || 1,
      style = getComputedStyle(wrap),
      border = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    wrap.style.height = (height + 30) * scale + border + 'px';
  }
}
const geometryRefresh = createFrameBatch(requestAnimationFrame, ({doc, id}) => {
  if (doc !== document.querySelector('#canvas')?.contentDocument) return;
  const layout = doc.querySelector(`[data-container-layout="${id}"]`);
  if (layout) syncContainerGuides(doc, layout);
  growGridFrame();
});
function bindCanvas(...args) {
  return canvasUI.bindCanvas(...args);
}
function syncSelection() {
  editorState.canvasEditing?.syncSelection();
  const doc = document.querySelector('#canvas').contentDocument;
  doc
    ?.querySelectorAll('[data-section]')
    .forEach(sec =>
      sec.classList.toggle(
        'is-selected-section',
        editorState.sectionSelected && !editorState.selected && sec.dataset.section === editorState.sectionId
      )
    );
  doc
    ?.querySelectorAll('[data-element]')
    .forEach(el => el.classList.toggle('is-selected', el.dataset.element === editorState.selected));
  doc
    ?.querySelectorAll('[data-container-cell]')
    .forEach(cell =>
      cell.classList.toggle(
        'is-active-cell',
        editorState.cellSelected &&
          cell.dataset.containerId === editorState.activeContainerCell?.id &&
          Number(cell.dataset.containerCell) === editorState.activeContainerCell.slot
      )
    );
}
function resizeElement(id, delta) {
  const sec = page().sections.find(s => s.elements.some(e => e.id === id)),
    target = sec?.elements.find(e => e.id === id);
  if (!target) return;
  mutate(() => {
    editorState.selected = id;
    editorState.sectionId = sec.id;
    setElementWidth(id, responsiveValue(target, editorState.device).span + delta);
  });
}
function setElementWidth(id, width) {
  const base = page().sections.find(s => s.elements.some(e => e.id === id)),
    target = base.elements.find(e => e.id === id),
    view = responsiveSection(base, editorState.device),
    el = view.elements.find(e => e.id === id);
  if (target.type === 'card') setResponsive(base, editorState.device, 'layout', 'flow');
  setResponsive(
    target,
    editorState.device,
    'span',
    clamp(width, 1, target.type === 'card' || view.layout === 'flow' ? 12 : 13 - el.col)
  );
  if (editorState.device === 'desktop') reflowSection(base);
  return responsiveSection(base, editorState.device);
}
function openCanvasMedia(...args) {
  return canvasUI.openCanvasMedia(...args);
}
function clearDrag() {
  const doc = document.querySelector('#canvas').contentDocument;
  doc?.body.classList.remove('is-palette-dragging');
  doc?.querySelector('.drop-marker')?.remove();
  doc?.querySelectorAll('.is-drop-cell').forEach(n => n.classList.remove('is-drop-cell'));
  editorState.dragPayload = null;
  editorState.dropSpot = null;
}
function findSpot(sec, el, col = 1, row = 1) {
  return availableSectionSpot(sec, el, col, row);
}
function addAdjacentButton(id = editorState.selected) {
  mutate(() => {
    const copy = addButtonBeside(section(), id, editorState.device);
    if (copy) {
      editorState.selected = copy.id;
      editorState.cellSelected = false;
      editorState.activeContainerCell = null;
    }
  });
}
function addElement(type, extra = {}) {
  mutate(() => {
    if (type === 'layout-section') {
      const sec = makeSection(t('Neuer Abschnitt'));
      page().sections.push(sec);
      editorState.sectionId = sec.id;
      editorState.selected = null;
      editorState.sectionSelected = true;
      editorState.activeContainerCell = null;
      return;
    }
    let sec = section();
    if (!sec) {
      sec = makeSection();
      page().sections.push(sec);
      editorState.sectionId = sec.id;
    }
    if (type === 'slider')
      extra = {
        galleryEnabled: true,
        galleryLayout: 'thumbnails',
        galleryLightbox: true,
        galleryCaptionMode: 'below',
        sliderCaptionBackground: 'none',
        sliderTextColor: editorState.project.settings.text,
        sliderTitleSize: 20,
        sliderTextSize: 14,
        sliderArrowBackground: editorState.project.settings.surface,
        sliderArrowColor: editorState.project.settings.text,
        sliderDotColor: editorState.project.settings.border,
        sliderDotActiveColor: editorState.project.settings.primary,
        ...extra
      };
    const current = element(),
      parent = isContainer(current) ? current : sec.elements.find(e => e.id === current?.parentId),
      el = makeElement(type, extra),
      view = responsiveSection(sec, editorState.device);
    if (parent) {
      el.parentId = parent.id;
      el.slot =
        editorState.activeContainerCell?.id === parent.id
          ? editorState.activeContainerCell.slot
          : parent.type === 'content-slider' && current?.id === parent.id
            ? layoutCells(parent, sec.elements)[sliderIndices.get(parent.id) || 0]?.slot || 0
            : current?.slot || 0;
      enterStack(el, parent, sec.elements);
      startMediaInColumn(el, parent);
    } else {
      if (type === 'card' && view.layout === 'flow') setResponsive(el, editorState.device, 'span', view.cardSpan);
      Object.assign(el, findSpot(view, el, 1, 1));
    }
    sec.elements.push(el);
    editorState.selected = el.id;
    editorState.cellSelected = false;
  });
  studioStatus(
    type === 'layout-section' ? t('Leerer Abschnitt angelegt. HTML-Typ und Anker rechts einstellen.') : t('Element hinzugefügt.')
  );
}
function selectSection(id) {
  if (!page().sections.some(s => s.id === id)) return;
  editorState.sectionId = id;
  editorState.selected = null;
  editorState.sectionSelected = true;
  editorState.cellSelected = false;
  editorState.activeContainerCell = null;
  syncSelection();
  renderInspector();
  if (editorState.tab === 'layers') renderLeft();
}
function removeSelected() {
  if (!editorState.selected && editorState.sectionSelected) {
    actions['delete-section']();
    return;
  }
  if (editorState.cellSelected && element()) {
    mutate(() => {
      removeLayoutCell(section(), element(), editorState.activeContainerCell.slot);
      editorState.cellSelected = false;
      editorState.activeContainerCell = null;
    });
  } else removeElement();
}
// A new section directly below another one (canvas "+ Abschnitt" and the section toolbar).
function insertSectionAfter(id) {
  const index = page().sections.findIndex(s => s.id === id);
  if (index < 0) return;
  mutate(() => {
    const sec = makeSection(t('Neuer Abschnitt'));
    page().sections.splice(index + 1, 0, sec);
    editorState.sectionId = sec.id;
    editorState.selected = null;
    editorState.sectionSelected = true;
    editorState.cellSelected = false;
    editorState.activeContainerCell = null;
  });
}
// Studio language: a small select in the header; the choice is stored and the studio reloads in it.
function studioLanguageSelect() {
  return `<label class="studio-language" title="${t('Sprache des Studios')}"><span class="visually-hidden">${t('Sprache des Studios')}</span><select id="studio-language">${studioLanguages
    .map(([code, name]) => `<option value="${code}" ${code === studioLanguage() ? 'selected' : ''}>${name}</option>`)
    .join('')}</select></label>`;
}
document.addEventListener('change', event => {
  if (event.target.id !== 'studio-language') return;
  saveStudioLanguage(event.target.value);
  location.reload();
});
function canvasElementAction(action, target) {
  if (action === 'parent') {
    const owner = page().sections.find(section => section.elements.some(element => element.id === target.id));
    selectEditorTarget(parentSelection(owner, target));
    return;
  }
  if (target.kind === 'section') {
    if (!page().sections.some(s => s.id === target.id)) return;
    editorState.sectionId = target.id;
    editorState.selected = null;
    editorState.sectionSelected = true;
    editorState.cellSelected = false;
    editorState.activeContainerCell = null;
    if (action === 'insert-section') insertSectionAfter(target.id);
    else if (action === 'transfer') actions['section-transfer']();
    else actions[action === 'duplicate' ? 'duplicate-section' : 'delete-section']();
    return;
  }
  const owner = page().sections.find(s => s.elements.some(e => e.id === target.id));
  if (!owner) return;
  editorState.sectionId = owner.id;
  editorState.selected = target.id;
  editorState.cellSelected = target.slot != null;
  editorState.activeContainerCell = editorState.cellSelected ? {id: target.id, slot: target.slot} : null;
  if (action === 'delete') removeSelected();
  else if (action === 'transfer') actions['element-transfer']();
  else if (action === 'duplicate') {
    if (editorState.cellSelected)
      mutate(() => {
        const slot = duplicateLayoutCell(section(), element(), target.slot);
        if (slot === null) {
          toast(t('Die Spalte kann hier nicht dupliziert werden: kein freier Platz.'));
          return;
        }
        editorState.activeContainerCell = {id: target.id, slot};
      });
    else actions['duplicate-element']();
  }
}
function removeElement() {
  if (!element()) return;
  mutate(() => {
    const ids = descendantIds(section(), editorState.selected);
    for (const s of page().sections) s.elements = s.elements.filter(e => !ids.has(e.id));
    editorState.selected = null;
    editorState.sectionSelected = false;
    editorState.cellSelected = false;
    editorState.activeContainerCell = null;
  });
}
function flexAdd(id = editorState.selected) {
  const owner = page().sections.find(s => s.elements.some(e => e.id === id)),
    target = owner?.elements.find(e => e.id === id);
  if (target?.type !== 'flex-container') return;
  editorState.sectionId = owner.id;
  mutate(() => {
    if (!addFlexColumn(target, owner.elements)) {
      toast(t('Maximal 96 Spalten pro Container.'));
      return;
    }
    setResponsive(target, editorState.device, 'containerWrap', 'wrap');
    editorState.selected = id;
    editorState.cellSelected = false;
    editorState.activeContainerCell = null;
  });
}
function selectContainerCell(id, slot) {
  const sec = page().sections.find(s => s.elements.some(e => e.id === id));
  if (!sec) return;
  if (sec.elements.find(element => element.id === id)?.type === 'stack-container') {
    selectEditorTarget({kind: 'element', id});
    return;
  }
  editorState.sectionId = sec.id;
  editorState.selected = id;
  editorState.cellSelected = true;
  editorState.activeContainerCell = {id, slot};
  const target = sec.elements.find(e => e.id === id);
  if (target?.type === 'content-slider') {
    sliderIndices.set(
      id,
      layoutCells(target, sec.elements).findIndex(c => c.slot === slot)
    );
    renderCanvas();
  }
  syncSelection();
  renderInspector();
}
function syncContainerWidths(doc, target) {
  const view = responsiveSection(
      page().sections.find(s => s.elements.some(e => e.id === target.id)),
      editorState.device
    ).elements.find(e => e.id === target.id),
    layout = doc.querySelector('[data-container-layout="' + target.id + '"]');
  if (!layout) return;
  layout.style.cssText = containerStyle(view);
  for (const [selector, key, attribute, property] of [
    ['.container-divider', 'containerWeights', 'containerDivider', 'left'],
    ['.container-row-divider', 'containerRowWeights', 'containerRowDivider', 'top']
  ]) {
    const weights = view[key],
      sum = weights.reduce((a, b) => a + b, 0);
    let accumulated = 0;
    for (const handle of layout.querySelectorAll(':scope > ' + selector)) {
      if (handle.hasAttribute('data-container-cell-a') || handle.hasAttribute('data-container-cell-edge')) continue;
      const index = Number(handle.dataset[attribute]);
      accumulated += weights[index];
      const fraction = accumulated / sum,
        gapKey = key === 'containerRowWeights' ? 'containerRowGap' : 'containerGap';
      handle.style[property] =
        'calc(' +
        fraction * 100 +
        '% + ' +
        (index + 0.5 - fraction * (weights.length - 1)) * view[gapKey] +
        distanceUnit(view, gapKey) +
        ')';
      handle.setAttribute('aria-valuenow', Math.round((weights[index] / (weights[index] + weights[index + 1])) * 100));
    }
  }
}
function setDevice(value) {
  // Commit before replacing the frame, even when focus is in the mobile toolbar.
  editorState.canvasEditing?.finishText();
  document.querySelector('#canvas').contentDocument?.activeElement?.blur();
  editorState.device = value;
  document.querySelector('#canvas-wrap').className = `canvas-wrap ${value}`;
  document.querySelectorAll('[data-device]').forEach(b => {
    b.classList.toggle('active', b.dataset.device === value);
    b.setAttribute('aria-pressed', b.dataset.device === value);
  });
  document.querySelector('#canvas-size').textContent =
    value === 'desktop' ? '12 Spalten · Desktop' : value === 'tablet' ? '768 px · Tablet' : '390 px · Mobil';
  renderInspector();
  if (editorState.tab === 'navigation' || editorState.wizard?.panel) renderLeft();
  renderCanvas();
  settleCanvasSelection();
}
function settleCanvasSelection() {
  // Local video metadata can change the height of earlier rows after the frame is rebuilt.
  const selected = editorState.selected, sectionId = editorState.sectionId;
  clearTimeout(settleCanvasSelection.timer);
  settleCanvasSelection.timer = setTimeout(() => {
    resizeFrame();
    if (selected === editorState.selected && sectionId === editorState.sectionId &&
        (selected || editorState.sectionSelected)) revealSelection();
  }, 240);
}
function switchPage(id) {
  editorState.cellSelected = false;
  editorState.activeContainerCell = null;
  editorState.sectionSelected = false;
  editorState.pageId = id;
  editorState.sectionId = page().sections[0]?.id;
  editorState.selected = null;
  renderCanvas();
  renderLeft();
  renderInspector();
  renderPageSelect();
}
function undo(redo = false) {
  if (redo ? !editorState.future.length : !editorState.history.length) return;
  if (redo) {
    editorState.history.push(clone(editorState.project));
    restore(editorState.future.pop());
  } else {
    editorState.future.push(clone(editorState.project));
    restore(editorState.history.pop());
  }
}
function download(content, name, type) {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], {type})),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
async function importProjectFile(file) {
  await projectTask(async () => {
    let imported,
      saved = false;
    const progress = document.createElement('div');
    progress.className = 'project-progress';
    progress.setAttribute('role', 'status');
    document.body.append(progress);
    const report = async text => {
      progress.textContent = text;
      // Let the browser paint before parsing large projects and extracting their media.
      if (file.size > 1024 * 1024 && !document.hidden)
        await new Promise(resolve => window.requestAnimationFrame(() => setTimeout(resolve, 0)));
    };
    try {
      await report(t('Projekt wird geöffnet …'));
      const project = await readProjectImport(file, normalizeProject);
      await report(t('Medien werden geladen …'));
      imported = await assetStore.ingest(project);
      await archiveCurrentProject();
      const record = {
        id: uid(),
        name: imported.wizardDraft?.settings.brand || imported.settings.brand || t('Importiertes Projekt'),
        project: imported
      };
      await projectLibrary.save(record);
      saved = true;
      activateLocalProject(record);
      studioStatus(t('Projektdatei als eigenes Projekt geöffnet.'));
    } catch (error) {
      let message = error.message;
      if (imported && !saved)
        try {
          await assetStore.discardImport(imported);
        } catch {
          message += ' ' + t('Importierte Medien konnten nicht vollständig aufgeräumt werden.');
        }
      openModal(`<div class="standard-modal import-error"><h2>${t('Projektdatei nicht geöffnet')}</h2><p role="alert">${esc(message)}</p>
        <div class="export-actions">${button('import-project', t('Andere Datei wählen'), 'btn btn-primary')}${localClient.online ? '' : button('local-backups', t('Sicherungen öffnen'), 'btn btn-outline')}</div></div>`, 'import-error-modal');
    } finally {
      progress.remove();
    }
  });
}
function openProjectFile() {
  document.querySelector('#project-import').click();
}
function modalCloseButton() {
  return `<button class="modal-close" data-action="close-modal" aria-label="${t('Schließen')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path d="m5 5 14 14M19 5 5 19"/></svg></button>`;
}
let modalOpener = null;
function restoreDialogFocus(opener, root) {
  // The wizard or sidebar can rebuild the button while the dialog is open.
  let target = opener;
  if (!target?.isConnected && opener?.dataset.action) {
    const attributes = Object.entries(opener.dataset);
    target = [...root.querySelectorAll('[data-action]')].find(button =>
      attributes.every(([key, value]) => button.dataset[key] === value)
    );
  }
  if (target && target !== document.body) target.focus();
}
function labelModal() {
  const dialog = modalRoot.querySelector('[role="dialog"]');
  const heading = dialog.querySelector('h2, .preview-toolbar > span');
  if (heading) {
    heading.id ||= 'studio-dialog-title';
    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.removeAttribute('aria-label');
  } else {
    dialog.removeAttribute('aria-labelledby');
    dialog.setAttribute('aria-label', t('webdoodle Dialog'));
  }
}
function focusModal() {
  labelModal();
  requestAnimationFrame(() => {
    if (modalRoot.contains(document.activeElement)) return;
    const target =
      modalRoot.querySelector(
        '.wizard-subdialog :is(input,select,textarea):not([disabled]):not([type=hidden]):not([type=file])'
      ) ||
      modalRoot.querySelector('.project-library-entry:not(:disabled), .project-library [data-action="project-new"]') ||
      modalRoot.querySelector('#wizard-form input:not([type=hidden]):not([type=file]):not(:disabled),#wizard-form select:not(:disabled)') ||
      modalRoot.querySelector('#wizard-management h2') ||
      modalRoot.querySelector(
        'input:not([type=hidden]):not([type=file]):not(:disabled),select:not(:disabled),button:not(:disabled):not(.modal-close):not([data-action^="save-project"])'
      );
    // Focusing must not scroll: a rebuilt form keeps the place the user was working at.
    target?.focus({preventScroll: true});
    if (!modalRoot.contains(document.activeElement)) modalRoot.querySelector('.modal-close')?.focus({preventScroll: true});
  });
}
function openWizardDialog(content, cls) {
  const workspace = modalRoot.querySelector('[data-wizard-workspace]');
  if (!workspace) return;
  saveWizardDraft();
  destroyWizardSitePreview();
  const ancestor = cls ? editorState.wizardViews.findLastIndex(view => view.className === cls) : -1;
  if (ancestor >= 0) editorState.wizardViews.length = ancestor;
  else if (!(cls && editorState.wizardChildClass === cls))
    editorState.wizardViews.push({
      nodes: [...workspace.childNodes],
      className: editorState.wizardChildClass,
      focus: document.activeElement
    });
  editorState.wizardChildClass = cls;
  workspace.classList.add('wizard-workspace-dialog');
  const dialog = document.createElement('section');
  dialog.className = 'wizard-subdialog ' + cls;
  dialog.innerHTML =
    `<button type="button" class="settings-back wizard-dialog-back" data-action="wizard-dialog-back">${t('← Zurück')}</button><div class="wizard-dialog-content">` +
    content +
    '</div>';
  workspace.replaceChildren(dialog);
  for (const control of modalRoot.querySelectorAll('.wizard-navigation button')) control.disabled = true;
  focusModal();
}
function setWizardPanel(panel) {
  if (!editorState.wizard || !['pages', 'news', 'navigation'].includes(panel)) return;
  navigationEditor.finish();
  collectWizard();
  editorState.wizard.panel = panel;
  renderWizard();
}
function destroyWizardSitePreview() {
  editorState.wizardPreviewController?.destroy();
  editorState.wizardPreviewController = null;
  editorState.wizardPreviewObserver?.disconnect();
  editorState.wizardPreviewObserver = null;
}
function scaleWizardSitePreview() {
  const frame = modalRoot.querySelector('[data-wizard-site-preview]');
  if (!frame || !editorState.wizard) return;
  const stage = frame.parentElement,
    width = previewViewportWidth(editorState.wizard.settings, editorState.device),
    scale = Math.min(1, (stage.clientWidth || 480) / width);
  frame.style.width = width + 'px';
  frame.style.height = Math.max(420, (stage.clientHeight || 480) / scale) + 'px';
  frame.style.transform = 'scale(' + scale + ')';
}
function refreshWizardSitePreview() {
  if (!editorState.wizard?.panel || editorState.wizardViews.length) return;
  const frame = modalRoot.querySelector('[data-wizard-site-preview]');
  if (!frame) return;
  editorState.wizardPreviewController?.destroy();
  editorState.wizardPreviewController = null;
  const previewProject = {...editorState.project, settings: {...editorState.wizard.settings}};
  frame.onload = () => {
    if (!frame.isConnected || !editorState.wizard) return;
    const doc = frame.contentDocument;
    if (!doc) return;
    editorState.wizardPreviewController?.destroy();
    editorState.wizardPreviewController = bindNavigation(doc, {
      device: editorState.device,
      open: editorState.navMenuOpen,
      onChange: open => {
        editorState.navMenuOpen = open;
        syncNavigationPreview();
      }
    });
    doc.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (link) event.preventDefault();
    });
    scaleWizardSitePreview();
  };
  frame.srcdoc = makeHTML(previewProject, page(), siteCSS, '', {runtimePlaceholder: true})
    .replace('</head>', previewFormPolicy + '</head>')
    .replace(/<script><\/script>/g, '');
  scaleWizardSitePreview();
  if (!editorState.wizardPreviewObserver && window.ResizeObserver) {
    editorState.wizardPreviewObserver = new window.ResizeObserver(scaleWizardSitePreview);
    editorState.wizardPreviewObserver.observe(frame.parentElement);
  }
}
function openModal(content, cls = '') {
  document.querySelector('#toast')?.classList.remove('visible');
  const message = document.querySelector('#studio-message');
  if (message) message.hidden = true;
  if (editorState.wizard && cls !== 'wizard-modal' && modalRoot.querySelector('.wizard-modal')) {
    openWizardDialog(content, cls);
    return;
  }
  const existing = cls === 'wizard-modal' ? modalRoot.querySelector('.wizard-modal') : null;
  if (existing) {
    existing.innerHTML = modalCloseButton() + content;
    focusModal();
    return;
  }
  if (!modalRoot.firstElementChild) modalOpener = document.activeElement;
  modalRoot.innerHTML = `<div class="modal-backdrop"><section class="modal ${cls}" role="dialog" aria-modal="true">${modalCloseButton()}${content}</section></div>`;
  document.body.classList.add('modal-open');
  // The studio behind the dialog must not be reachable with the Tab key or a screen reader.
  document.querySelector('#app').toggleAttribute('inert', true);
  focusModal();
}
function closeModal(force = false, {byUser = false} = {}) {
  if (editorState.wizard) navigationEditor.finish();
  if (!force && editorState.wizard && editorState.wizardViews.length) {
    if (editorState.wizardChildClass === 'structure-modal') editorState.structureEditor?.close();
    const previous = editorState.wizardViews.pop(),
      workspace = modalRoot.querySelector('[data-wizard-workspace]');
    editorState.wizardChildClass = previous.className;
    workspace.replaceChildren(...previous.nodes);
    if (editorState.wizardChildClass === null) {
      workspace.classList.remove('wizard-workspace-dialog');
      renderWizard();
    } else {
      labelModal();
    }
    restoreDialogFocus(previous.focus, workspace);
    return;
  }
  // Closing the set-up yourself (X or Escape) keeps what was entered, like “Später einrichten”;
  // ↶ takes it back. Closing for other reasons (e.g. switching projects) keeps the draft.
  if (byUser && editorState.wizard) {
    applyWizard();
    return;
  }
  const hadWizard = Boolean(editorState.wizard);
  editorState.chromeEditor?.close();
  editorState.structureEditor?.close();
  if (editorState.wizard) saveWizardDraft();
  destroyWizardSitePreview();
  aiAssistant.dismiss();
  modalRoot.innerHTML = '';
  document.body.classList.remove('modal-open');
  document.querySelector('#app').toggleAttribute('inert', false);
  editorState.wizard = null;
  editorState.wizardViews = [];
  editorState.wizardChildClass = null;
  if (hadWizard) renderLeft();
  const opener = modalOpener;
  modalOpener = null;
  if (!opener) return;
  // Closing settings also repaints the sidebar before the next microtask.
  const restore = () => {
    if (modalRoot.firstElementChild) return;
    restoreDialogFocus(opener, document);
    if (document.activeElement === document.body) document.querySelector('[data-action="setup"]')?.focus();
  };
  if (opener.isConnected) restore();
  else queueMicrotask(restore);
}
function openStartup() {
  const step = Math.min(editorState.project.wizardDraft?.step || 0, wizardSteps - 1);
  editorState.wizardViews = [];
  editorState.wizardChildClass = null;
  document.querySelector('#left-panel').replaceChildren();
  editorState.wizard = {
    step,
    settings: clone(editorState.project.wizardDraft?.settings || editorState.project.settings),
    template: 'blank',
    initial: false,
    startup: step === 0
  };
  renderWizard();
}
function openWizard(stage) {
  editorState.wizardViews = [];
  editorState.wizardChildClass = null;
  editorState.wizard = editorState.project.wizardDraft
    ? clone(editorState.project.wizardDraft)
    : {step: 0, settings: clone(editorState.project.settings), template: 'blank', initial: false};
  if (typeof stage === 'string' && wizardStepIndex(stage) >= 0) editorState.wizard.step = wizardStepIndex(stage);
  editorState.wizard.step = Math.min(editorState.wizard.step, wizardSteps - 1);
  renderWizard();
  document.querySelector('#left-panel').replaceChildren();
}
function saveWizardDraft() {
  clearTimeout(editorState.wizardSaveTimer);
  if (!editorState.wizard) return;
  collectWizard();
  editorState.project.wizardDraft = {
    step: editorState.wizard.step,
    settings: clone(editorState.wizard.settings),
    template: editorState.wizard.template,
    initial: editorState.wizard.initial,
    headingLevel: editorState.wizard.headingLevel || 'h2',
    savedAt: Date.now()
  };
  const status = modalRoot.querySelector('[data-wizard-save-state]');
  if (status) {
    status.hidden = true;
    status.textContent = '';
  }
  persist();
  projectLibrary.flush().catch(() => {
    if (status?.isConnected) {
      status.textContent = t('Speichern fehlgeschlagen. Bitte Projektdatei sichern.');
      status.hidden = false;
    }
  });
}
function wizardField(label, key, value, type = 'text', extra = '') {
  return `<label class="field"><span>${label}</span><input name="${key}" type="${type}" value="${esc(value)}" ${extra}></label>`;
}
function renderWizard() {
  if (!editorState.wizard || editorState.wizardViews.length) return;
  const management = modalRoot.querySelector('#wizard-management'),
    focused = document.activeElement,
    samePanel = Boolean(management && management.dataset.wizardPanel === editorState.wizard.panel),
    scroll = samePanel ? management.scrollTop : 0;
  let focusSelector = '';
  if (samePanel && management.contains(focused)) {
    if (focused.dataset.navField) focusSelector = '[data-nav-field="' + esc(focused.dataset.navField) + '"]';
    else if (focused.dataset.navItemField)
      focusSelector =
        '[data-nav-item="' +
        esc(focused.closest('[data-nav-item]').dataset.navItem) +
        '"] [data-nav-item-field="' +
        esc(focused.dataset.navItemField) +
        '"]';
  }
  const previous = modalRoot.querySelector('#wizard-form'),
    // Rebuilding the same step (e.g. after ticking “Rahmen gestalten”) keeps the place in the form.
    sameStep = previous?.dataset.wizardStep === String(editorState.wizard.step),
    formScroll = sameStep ? previous.scrollTop : 0,
    focusedName = sameStep && previous.contains(focused) && focused.name ? focused.name : '',
    focusedUpload = sameStep && previous.contains(focused) && focused.dataset.upload;
  if (previous?.dataset.wizardStep === String(editorState.wizard.step) && previous.querySelector('.theme-controls'))
    editorState.wizard.openThemeGroups = [...previous.querySelectorAll('[data-theme-group][open]')].map(
      node => node.dataset.themeGroup
    );
  destroyWizardSitePreview();
  const info = {
    pages: [t('Deine Seiten'), t('Ein Zuhause für jede Geschichte.')],
    news: [t('Deine Neuigkeiten'), t('Beiträge schreiben und veröffentlichen.')],
    navigation: [t('Deine Navigation'), t('Klare Wege durch deine Website.')]
  }[editorState.wizard.panel];
  openModal(
    info
      ? wizardManagementMarkup(editorState.wizard, {
          title: info[0],
          intro: info[1],
          body: projectSettingsPanel(editorState.wizard.panel),
          device: editorState.device
        })
      : wizardMarkup(editorState.wizard),
    'wizard-modal'
  );
  modalRoot.querySelector('.wizard-modal').classList.toggle('startup-modal', Boolean(editorState.wizard.startup));
  modalRoot
    .querySelector('.modal-close')
    .setAttribute(
      'aria-label',
      editorState.wizard.startup ? t('Später einrichten') : t('Einstellungen übernehmen und schließen')
    );
  const headingSelect = modalRoot.querySelector('[data-heading-level]');
  if (headingSelect) headingSelect.value = editorState.wizard.headingLevel || 'h2';
  refreshThemePreview();
  saveWizardDraft();
  refreshWizardSitePreview();
  const current = modalRoot.querySelector('#wizard-management');
  if (current) current.scrollTop = scroll;
  const form = modalRoot.querySelector('#wizard-form');
  if (form && formScroll) form.scrollTop = formScroll;
  if (form?.querySelector('[data-seo-ai]')) bindWizardSEOAI(form);
  if (form) openFoldOnInvalid(form);
  if (form && focusedName)
    [...form.elements].find(control => control.name === focusedName)?.focus({preventScroll: true});
  if (form && focusedUpload)
    [...form.elements].find(control => control.dataset.upload === focusedUpload)?.focus({preventScroll: true});
  if (focusSelector) modalRoot.querySelector(focusSelector)?.focus({preventScroll: true});
}
// Website-wide SEO texts in the step “Suchdarstellung”, written from the texts of all pages.
function bindWizardSEOAI(form) {
  const value = name => form.elements.namedItem(name)?.value || '';
  bindSEOAI(form, {
    scope: 'site',
    collect: () => ({
      language: value('lang') || editorState.wizard?.settings.lang || 'de',
      brand: editorState.wizard?.settings.brand || editorState.project.settings.brand,
      siteTitle: value('title'),
      siteDescription: value('description'),
      pages: editorState.project.pages.map(page => page.name),
      text: editorState.project.pages
        .map(page => pageCopy(page))
        .filter(Boolean)
        .join('\n\n')
        .slice(0, 12000)
    }),
    apply: result => {
      for (const [name, text] of [
        ['title', result.title],
        ['description', result.description],
        ['keywords', result.topics]
      ]) {
        const input = form.elements.namedItem(name);
        if (!input) continue;
        input.value = text;
        input.dispatchEvent(new Event('input', {bubbles: true}));
      }
    }
  });
}
function refreshThemePreview() {
  colorPalettes.sync();
  const s = editorState.wizard?.settings || editorState.project.settings;
  for (const controls of document.querySelectorAll('.theme-controls')) {
    const settings = controls.closest('#modal-root') ? s : editorState.project.settings;
    syncTypographyControls(controls, settings, editorState.typographyPreviewDevice);
    syncThemeColors(controls, settings);
  }
  for (const preview of document.querySelectorAll('.theme-preview')) {
    const inWizard = Boolean(preview.closest('#modal-root')),
      statusOpen = Boolean(preview.querySelector('.theme-preview-status')?.open),
      typography = preview.hasAttribute('data-typography-preview'),
      mode = preview.dataset.previewMode || 'website';
    preview.outerHTML = themePreview(inWizard ? s : editorState.project.settings, {
      statusOpen,
      typography,
      mode,
      previewDevice: editorState.typographyPreviewDevice,
      headingLevel: inWizard ? editorState.wizard?.headingLevel || 'h2' : editorState.designHeadingLevel
    });
  }
  for (const samples of document.querySelectorAll('[data-type-samples]'))
    samples.outerHTML = typographySamples(
      samples.closest('#modal-root') ? s : editorState.project.settings,
      samples.closest('.theme-controls')?.querySelector('[data-heading-level]')?.value || 'h2',
      samples.dataset.typeSamples,
      editorState.typographyPreviewDevice
    );
  if (editorState.wizard) {
    const art = modalRoot.querySelector('.wizard-art');
    if (art) {
      art.style.setProperty('--wizard-primary', s.primary);
      art.style.setProperty('--wizard-accent', s.accent);
    }
    const preview = modalRoot.querySelector('#search-preview');
    if (preview) preview.outerHTML = searchPreview(s, editorState.project.pages.find(p => p.slug === 'index'));
    for (const key of ['title', 'description'])
      updateSEOMeter(modalRoot.querySelector(`#wizard-form [data-seo-meter="${key}"]`), key, s[key]);
    clearTimeout(editorState.wizardSaveTimer);
    editorState.wizardSaveTimer = setTimeout(saveWizardDraft, 500);
  }
}
function applyWizard() {
  navigationEditor.finish();
  if (editorState.uploadBusy) {
    toast(t('Das Bild wird noch verarbeitet. Bitte kurz warten.'));
    return;
  }
  collectWizard();
  const before = clone(editorState.project),
    w = editorState.wizard,
    firstStart = editorState.project.setupPending;
  if (firstStart) {
    delete before.setupPending;
    delete editorState.project.setupPending;
    if (!w.settings.title) w.settings.title = w.settings.brand;
    editorState.activeProjectName = w.settings.brand.trim() || editorState.activeProjectName;
  }
  delete before.wizardDraft;
  delete editorState.project.wizardDraft;
  clearTimeout(editorState.wizardSaveTimer);
  editorState.project.settings = normalizeSettings(w.settings);
  editorState.fresh = false;
  editorState.wizard = null;
  closeModal();
  commit(before);
  renderLeft();
  renderInspector();
  renderPageSelect();
  renderCanvas();
  studioStatus(firstStart ? t('Los geht’s! Wähle links dein erstes Element.') : t('Einstellungen übernommen.'));
}
function collectWizard() {
  const form = modalRoot.querySelector('#wizard-form');
  if (!form || !editorState.wizard) return;
  if (form.querySelector('.theme-controls'))
    editorState.wizard.openThemeGroups = [...form.querySelectorAll('[data-theme-group][open]')].map(
      node => node.dataset.themeGroup
    );
  const values = [...new FormData(form)],
    before = {...editorState.wizard.settings};
  for (const control of form.querySelectorAll('input[type=checkbox][name]'))
    if (typeof defaultSettings[control.name] === 'boolean') editorState.wizard.settings[control.name] = control.checked;
  const controls = new Map([...form.elements].filter(control => control.name).map(control => [control.name, control]));
  // Empty overrides retain automatic export paths as the address or uploaded assets change.
  for (const [key, value] of values)
    if (key in defaultSettings && !isTypographyUnitKey(key)) {
      const input = controls.get(key);
      if (input?.hasAttribute('data-public-asset-url') && value === input.dataset.autoPublicUrl) {
        editorState.wizard.settings[key] = '';
        continue;
      }
      if (input?.matches('[data-color-value]') && !input.checkValidity()) continue;
      if (key === 'backgroundOverlay') editorState.wizard.settings.backgroundOpacity = 100;
      editorState.wizard.settings[key] =
        typeof defaultSettings[key] === 'number'
          ? Number(value)
          : typeof defaultSettings[key] === 'boolean'
            ? input.checked
            : value;
    }
  // Switching on a button frame starts with the colour the border had so far.
  for (const prefix of ['buttonFrame', 'buttonHoverFrame'])
    if (!before[`${prefix}Enabled`] && editorState.wizard.settings[`${prefix}Enabled`]) startButtonFrame(editorState.wizard.settings, prefix);
  // Own colours (name and colour of each entry).
  for (const [key, value] of values)
    if (parseCustomKey(key) && (!controls.get(key)?.matches('[data-color-value]') || controls.get(key).checkValidity()))
      setCustomColor(editorState.wizard.settings, key, value);
  // A changed palette swatch carries along the field that still showed its colour;
  // a field with its own colour leaves the palette as it was.
  for (const key of linkedPaletteKeys) {
    const swatch = swatchKey(key),
      next = editorState.wizard.settings,
      shown = before[swatch] || before[key];
    if (next[swatch] && !sameColor(next[swatch], shown) && sameColor(next[key], before[key]) && sameColor(before[key], shown))
      next[key] = next[swatch];
    else if (!sameColor(next[key], before[key]) && !before[swatch] && !sameColor(next[swatch], before[key]))
      next[swatch] = next[swatch] || before[key];
  }
  for (const [key, value] of values)
    if (isTypographyUnitKey(key) && changeTypographyUnit(editorState.wizard.settings, key.slice(0, -4), value)) {
      const input = controls.get(key.slice(0, -4));
      if (input) input.value = editorState.wizard.settings[key.slice(0, -4)];
    }
  // A heading level changed on its own deviates; a changed shared value reaches every level.
  for (const key of headingDefaultKeys)
    if (String(before[key]) !== String(editorState.wizard.settings[key])) {
      if (headingCustomKeyFor(key)) editorState.wizard.settings[headingCustomKeyFor(key)] = true;
      releaseHeadingLevels(editorState.wizard.settings, key);
    }
  applyHeadingDefaults(editorState.wizard.settings);
  syncPublicAssetURLFields(form, editorState.wizard.settings);
}
editorState.motionPreviewController = undefined;
// Export dialog, ZIP export and form delivery setup live in export-ui.mjs.
function showWarningTarget({pageId, elementId, field}) {
  switchPage(pageId);
  if (!elementId) {
    document.querySelector('.canvas-scroller').scrollTop = 0;
    document.querySelector('#page-select').focus();
    return;
  }
  inspectorTabsState.element = 'content';
  selectEditorTarget({kind: 'element', id: elementId});
  window.requestAnimationFrame(() => {
    revealSelection();
    if (field === 'alt') document.querySelector('[data-field="element.alt"]')?.focus();
  });
}
const exportUI = createExportUI({
  showWarningTarget,
  document,
  modalRoot,
  getProject: () => editorState.project,
  getPage: () => page(),
  mutate,
  openModal,
  closeModal,
  toast,
  button,
  download,
  siteCSS,
  runtime,
  assetResolver: ref => assetStore.data(ref),
  prepareImage
});
async function optimizeImages(button) {
  if (editorState.uploadBusy || exportUI.isBusy()) return;
  editorState.uploadBusy = true;
  button.disabled = true;
  const source = editorState.project,
    before = clone(editorState.project);
  try {
    toast(t('Projektbilder werden lokal optimiert …'));
    const result = await optimizeProjectImages(source);
    if (editorState.project !== source) {
      toast(t('Projekt gewechselt. Bitte erneut optimieren.'));
      return;
    }
    if (JSON.stringify(editorState.project) !== JSON.stringify(before)) {
      toast(t('Das Projekt wurde weiter bearbeitet. Bitte die Optimierung erneut starten.'));
      return;
    }
    editorState.project = result.project;
    commit(before);
    renderCanvas();
    renderLeft();
    renderInspector();
    toast(imageOptimizationSummary(result.stats));
  } catch (error) {
    toast(error.message);
  } finally {
    editorState.uploadBusy = false;
    if (button.isConnected) button.disabled = false;
  }
}
// Live preview in an isolated iframe on the local preview origin (preview-ui.mjs).
const previewUI = createPreview({
  window,
  document,
  modalRoot,
  getProject: () => editorState.project,
  getPage: () => page(),
  getDevice: () => editorState.device,
  openModal,
  localClient,
  siteCSS,
  runtime,
  assetResolver: ref => assetStore.data(ref)
});
// Page dialogs: add page, edit page with SEO, confirmation (page-dialogs.mjs).
const pageDialogs = createPageDialogs({
  document,
  modalRoot,
  getProject: () => editorState.project,
  openModal,
  closeModal,
  button,
  field: wizardField
});
const addPageDialog = (template, fromNavigation) => pageDialogs.addPage(template, fromNavigation);
const editPageDialog = (id, afterSave, options) => pageDialogs.editPage(id, afterSave, options);
const confirmDialog = (title, text, callback) => pageDialogs.confirm(title, text, callback);
const newsManager = createNewsManager({
  document,
  getProject: () => editorState.project,
  mutate,
  openModal,
  closeModal,
  confirm: confirmDialog,
  prepareImage,
  toast,
  editLayout: id => {
    editorState.tab = 'elements';
    editorState.search = '';
    switchPage('post:' + id);
    document.querySelector('#left-panel').scrollTop = 0;
    document.querySelector('.canvas-scroller').scrollTop = 0;
  },
  uid
});
editorState.chromeEditor = createChromeEditor({
  document,
  getProject: () => editorState.project,
  getDevice: () => editorState.device,
  uid,
  commit,
  renderCanvas,
  openModal,
  closeModal,
  toast,
  finish: () => navigationEditor.finish(),
  undo: redo => undo(redo),
  navigate: (target, device) => {
    if (target === 'identity') openWizard('identity');
    else if (target === 'menu-panel') editorState.structureEditor.openDesign('panel', device);
    else {
      editorState.tab = 'navigation';
      renderLeft();
      // The editor window closes, so show where the navigation settings went.
      const panel = document.querySelector('#left-panel');
      panel.scrollTop = 0;
      panel.classList.remove('is-highlighted');
      void panel.offsetWidth;
      panel.classList.add('is-highlighted');
      setTimeout(() => panel.classList.remove('is-highlighted'), 1600);
      toast(t('Menü, Logo und Scrollverhalten stellst du jetzt links in der Seitenleiste ein.'));
    }
  },
  previewDocument: p => makeHTML(p, page(), siteCSS, '', {runtimePlaceholder: true}).replace('</head>', previewFormPolicy + '</head>')
});
editorState.structureEditor = createStructureEditor({
  document,
  commit,
  prepareImage,
  getDevice: () => editorState.device,
  renderCanvas,
  getNavigationCSS: () => siteCSS,
  saveDraft: () => {
    clearTimeout(editorState.saveTimer);
    editorState.saveTimer = setTimeout(persist, 500);
  },
  getProject: () => editorState.project,
  getPage: page,
  mutate,
  openModal,
  toast,
  finish: () => navigationEditor.finish(),
  editPost: (id, afterSave) => newsManager.open(id, afterSave),
  editPage: editPageDialog,
  undo: () => undo(),
  redo: () => undo(true),
  canUndo: () => editorState.history.length > 0,
  canRedo: () => editorState.future.length > 0,
  preview: () => previewUI.open(page())
});

// Drag a picture in the gallery list of the inspector to another place.
bindSlideDrag(document, {
  move: (from, to) => {
    const e = element();
    if (e?.type !== 'slider') return;
    mutate(() => {
      if (moveSlide(e, from, to)) sliderIndices.set(e.id, to);
    });
  }
});
function moveSliderSlide(index, delta) {
  const e = element(),
    next = index + delta;
  if (!e || next < 0 || next >= e.slides.length) return;
  mutate(() => {
    [e.slides[index], e.slides[next]] = [e.slides[next], e.slides[index]];
    [e.slideCaptions[index], e.slideCaptions[next]] = [e.slideCaptions[next], e.slideCaptions[index]];
    sliderIndices.set(e.id, next);
  });
}
function updateSlideCaption(input, final = false) {
  const e = element(),
    index = Number(input.dataset.slideIndex),
    key = input.dataset.slideField;
  if (e?.type !== 'slider' || !e.slides[index] || !['title', 'text', 'alt', 'position'].includes(key)) return;
  if (!editorState.editingBefore) editorState.editingBefore = clone(editorState.project);
  e.slideCaptions[index] = {...e.slideCaptions[index], [key]: input.value};
  Object.assign(e, normalizeSlider(e));
  sliderIndices.set(e.id, index);
  renderCanvas();
  if (final) {
    commit(editorState.editingBefore);
    editorState.editingBefore = null;
  }
}
function moveSection(delta) {
  const index = page().sections.findIndex(s => s.id === editorState.sectionId);
  if (index < 0 || index + delta < 0 || index + delta >= page().sections.length) return;
  mutate(() => {
    const [s] = page().sections.splice(index, 1);
    page().sections.splice(index + delta, 0, s);
  });
}

document.addEventListener(
  'toggle',
  event => {
    const node = event.target;
    if (!node.isConnected) return;
    if (node.dataset.themeGroup) {
      const group = node.closest('.theme-controls'),
        open = [...group.querySelectorAll('[data-theme-group][open]')].map(item => item.dataset.themeGroup);
      if (node.closest('#wizard-form') && editorState.wizard) editorState.wizard.openThemeGroups = open;
      else editorState.designOpenGroups = open;
      return;
    }
    const id = node.dataset?.paletteMore ? 'text-more' : node.dataset?.paletteGroup;
    if (!id || editorState.search) return;
    if (node.open) paletteOpenGroups.add(id);
    else paletteOpenGroups.delete(id);
  },
  true
);
document.addEventListener('click', event => {
  const layer = event.target.closest('.layer-list .layer-element, .layer-list .layer-section-title');
  if (layer) return selectLayer(layer);
  // Collapsing rows in the layer list only changes the view, not the project (no undo step).
  const fold = event.target.closest('[data-action="layer-toggle"],[data-action="layers-collapse-all"],[data-action="layers-expand-all"]');
  if (fold) {
    const action = fold.dataset.action;
    if (action === 'layer-toggle') toggleLayer(layersCollapsed, fold.dataset.layerKey);
    else if (action === 'layers-collapse-all') collapseAllLayers(page(), layersCollapsed);
    else expandAllLayers(page(), layersCollapsed);
    saveLayersCollapsed(layersCollapsed);
    if (editorState.tab === 'layers') renderLeft();
    renderFloatingLayers();
    return;
  }
  const layersAction = event.target.closest('[data-action="layers-float"],[data-action="layers-close"],[data-action="layers-dock"]');
  if (layersAction) {
    const action = layersAction.dataset.action;
    setLayersWindow(action === 'layers-float', action === 'layers-dock' ? true : action === 'layers-float' ? false : undefined);
    if (action === 'layers-dock') {
      editorState.tab = 'layers';
      renderLeft();
    }
    return;
  }
  // The rail button opens the detached layers window unless the layers were docked in the sidebar.
  if (event.target.closest('.rail [data-tab="layers"]') && !layersWindow.docked) {
    setLayersWindow(true);
    return;
  }
  editorActions.onClick(event);
});
// Drag layers in the overview (tab or window) into another section, container or position.
bindLayerDrag(document, {
  sectionAllowed: (id, target) => sectionDropAllowed(page(), id, target),
  moveSection: (id, target) =>
    mutate(() => {
      if (!moveSectionTo(page(), id, target)) return;
      // The moved section stays selected at its new place.
      editorState.sectionId = id;
      editorState.selected = null;
      editorState.sectionSelected = true;
      editorState.cellSelected = false;
      editorState.activeContainerCell = null;
    }),
  columnAllowed: (id, slot, target) => columnDropAllowed(page(), id, slot, target),
  moveColumn: (id, slot, target) =>
    mutate(() => {
      const result = moveColumn(page(), id, slot, target);
      if (!result) return;
      // The moved column stays selected at its new place.
      editorState.sectionId = page().sections.find(section => section.elements.some(element => element.id === id)).id;
      editorState.selected = id;
      editorState.sectionSelected = false;
      editorState.cellSelected = true;
      editorState.activeContainerCell = {id, slot: result.slot};
    }),
  allowed: (id, target) => layerDropAllowed(page(), id, target),
  move: (id, target) =>
    mutate(() => {
      const result = moveLayer(page(), id, target, editorState.device);
      if (!result) return;
      const moved = page()
        .sections.find(section => section.id === result.sectionId)
        .elements.find(element => element.id === id);
      editorState.sectionId = result.sectionId;
      editorState.selected = id;
      editorState.sectionSelected = false;
      editorState.cellSelected = false;
      editorState.activeContainerCell = moved?.parentId ? {id: moved.parentId, slot: moved.slot} : null;
    })
});
document.addEventListener('focusin', event => {
  if (event.target.matches('[data-field]') && !editorState.editingBefore)
    editorState.editingBefore = clone(editorState.project);
});
function updateField(...args) {
  return inspectorUI.updateField(...args);
}
document.addEventListener('input', event => editorEvents.onInput(event));
document.addEventListener('change', event => editorEvents.onChange(event));
document.addEventListener('submit', event => editorEvents.onSubmit(event));
document.addEventListener('dragstart', event => {
  const b = event.target.closest('[data-type]');
  if (!b) return;
  editorState.dragPayload = {type: b.dataset.type};
  document.querySelector('#canvas')?.contentDocument?.body.classList.add('is-palette-dragging');
  event.dataTransfer.setData('text/plain', JSON.stringify(editorState.dragPayload));
  event.dataTransfer.effectAllowed = 'copy';
});
document.addEventListener('dragend', clearDrag);
document.addEventListener('keydown', event => editorEvents.onKeydown(event));
window.addEventListener('resize', () => {
  resizeFrame();
  previewUI.resize();
});
window.addEventListener('pagehide', () => {
  if (editorState.wizard) saveWizardDraft();
  else persist();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (editorState.wizard) saveWizardDraft();
    else persist();
  }
});
// Editor modules, created once every function and constant they use exists.
bindLinkSuggestions(document, {getProject: () => editorState.project, getPage: () => page()});
const inspectorUI = createInspectorUI({
  area,
  button,
  colorField,
  commit,
  editTarget,
  editorState,
  element,
  elementCornerControls,
  field,
  frameSelection,
  icon,
  initializeButtonCorners,
  inspectorPanel,
  inspectorTabs,
  inspectorTabsState,
  page,
  persist,
  refreshThemePreview,
  renderCanvas,
  renderLeft,
  renderPageSelect,
  restoreFrameSelection,
  section,
  select,
  selectedTarget,
  sliderIndices,
  syncElementCorners,
  toast
});
const canvasUI = createCanvasUI({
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
});
const editorActions = createEditorActions({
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
});
const actions = editorActions.actions;
const pageTransferUI = createPageTransferUI({editorState, modalRoot, openModal, closeModal, button, mutate, toast, page, section, element, makeSection});
actions['section-transfer'] = () => pageTransferUI.open('section');
actions['element-transfer'] = () => pageTransferUI.open('element');
const editorEvents = createEditorEvents({
  applyWizard,
  assetStore,
  backgroundTargets,
  backupUI,
  closeModal,
  collectWizard,
  editorState,
  element,
  exportUI,
  importProjectFile,
  initializeButtonCorners,
  modalRoot,
  mutate,
  refreshThemePreview,
  removeSelected,
  renderInspector,
  renderLeft,
  renderWizard,
  sliderIndices,
  switchInspectorTab,
  switchPage,
  syncSelection,
  toast,
  undo,
  updateField,
  updateSlideCaption,
  uploadProgress
});
await projectFiles.ready;
shell();
bindSidebarResize(document, {onResize: resizeFrame});
if (editorState.storageProblem) toast(editorState.storageProblem);
if (editorState.fresh) persist();
if (editorState.project.setupPending) openStartup();
// Empty browser storage but backups on disk (e.g. browser data cleared): offer the newest one right away.
if (editorState.fresh) backupUI.offerRestore();
