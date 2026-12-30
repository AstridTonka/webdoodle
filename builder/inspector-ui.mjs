import {t} from './i18n.mjs';
import {deviceVisibilityControls} from './device-visibility.mjs';
// Properties panel: building it, its additions and writing the inputs back into the project.
// Moved out of app.mjs; dependencies come in through the context.
import {responsiveSection, responsiveValue, setResponsive, responsiveField} from './responsive.mjs';
import {carrySwatch, pinSwatch} from './palette-swatches.mjs';
import {parseCustomKey, setCustomColor} from './custom-colors.mjs';
import {
  isContainer,
  layoutCells,
  semanticTags,
  containerResponsiveFields,
  cellResponsiveFields,
  fitGridAreas,
  applyFlexLayout,
  normalizeWeights,
  ensureCell
} from './layout-containers.mjs';
import {layoutInspector} from './layout-inspector.mjs';
import {
  esc,
  catalog,
  color,
  defaultSettings,
  clamp,
  palette,
  buttonColorKeys,
  normalizeSettings,
  clone,
  safeUrl,
  reflowSection,
  startButtonFrame
} from './core.mjs';
import {contentWidthUnits, normalizeContentWidth, normalizeContentWidthUnit} from './section-width.mjs';
import {styleGroup, orderStyleGroups, collapseStyleGroups, restoreFolds} from './inspector-groups.mjs';
import {markFolds} from './fold-status.mjs';
import {openingHoursControls} from './opening-hours-ui.mjs';
import {sectionBackgroundControls, syncSectionBackgroundControls} from './section-background-ui.mjs';
import {frameControls, spacingControls, syncSpacingControls} from './box-model-ui.mjs';
import {spacerUnits} from './spacer.mjs';
import {htmlDefinition} from './html-elements.mjs';
import {contentBlockControls} from './content-blocks-ui.mjs';
import {newsContentControls} from './news-ui.mjs';
import {formAreaControls} from './form-area-ui.mjs';
import {
  mediaFileControls,
  mediaPlaybackControls,
  modelContentControls,
  modelMotionControls
} from './media-options-ui.mjs';
import {buttonIcons, buttonIconNames, renderButtonIcon} from './button-icons.mjs';
import {sliderContentControls, sliderStyleControls, sliderMotionControls} from './slider-ui.mjs';
import {childPlacementControls} from './layout-container-ui.mjs';
import {elementStyleControls} from './element-style-ui.mjs';
import {
  motionControls,
  motionFieldRanges,
  motionDefaults,
  normalizeMotion,
  syncMotionControls,
  motionSettingDefaults,
  newMotionValues,
  normalizeMotionSettings,
  syncMotionSettingControls
} from './motion-effects.mjs';
import {selectionTrail} from './editor-selection.mjs';
import {markResponsiveControls} from './responsive-controls.mjs';
import {scopeCustomCSS} from './custom-css.mjs';
import {parseColor} from './colors.mjs';
import {fileMediaRanges, normalizeFileMedia, fileMediaURL} from './file-media.mjs';
import {cornerNames} from './corners.mjs';
import {textElementRanges, normalizeTextElementOptions} from './text-element-options.mjs';
import {sliderFields, normalizeSlider} from './slider.mjs';
import {stackFields, stackRank, normalizeStack as normalizeLayer} from './stack-layout.mjs';
import {textEffectFields, textImageURL, normalizeTextEffects} from './text-effects.mjs';
import {imageFilterFields, normalizeImageFilters, imageFilterOptions} from './image-filters.mjs';
import {newsStyleFields, newsDefaults, normalizeNewsElement} from './news.mjs';
import {boxResponsiveFields, isSpacingValue, spacingValue} from './box-model.mjs';
import {shadowFields, mediaFields, normalizeMedia, supportsMediaFit} from './visual-effects.mjs';
import {mediaPlayerStyleFields, mediaPlayerDefaults, normalizeMediaPlayer} from './media-player.mjs';
import {contentStyleFields, contentDefaults, contentFileURL, normalizeContent} from './content-blocks.mjs';
import {formStyleFields, formAreaDefaults, normalizeFormArea} from './form-area.mjs';
import {isDistanceKey, distanceNumber} from './distance-units.mjs';
import {
  normalizeElementFontSize,
  normalizeFontSizeUnit,
  normalizeElementFontSizeSetting,
  isTypographyUnitKey,
  changeTypographyUnit
} from './typography.mjs';
import {gradientColorKeys, setGradientStops, gradientStops} from './gradients.mjs';
import {normalizeHTMLEmbed} from './html-embed.mjs';
import {
  headingDefaultKeys,
  headingCustomKeyFor,
  applyHeadingDefaults,
  releaseHeadingLevels
} from './heading-defaults.mjs';
import {videoURL} from './section-background.mjs';
import {editGridArea} from './layout-editing.mjs';
import {setMediaHeight} from './media-resize.mjs';
import {setElementHeight} from './element-resize.mjs';
import {renameSection, automaticSectionAnchor} from './section-anchors.mjs';
import {syncColorField} from './color-picker.mjs';
import {normalizeIcon} from './icons.mjs';
import {quickControls, adoptQuickControls} from './inspector-quick.mjs';
import {arrangeLayoutPanel, arrangeCellPanel, addFinetuningLabel} from './inspector-layout-quick.mjs';
import {sectionQuickControls, cellStyleQuick} from './inspector-scope-quick.mjs';

export function createInspectorUI(context) {
  const {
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
  } = context;

  // Tablet and mobile can show their own picture (e.g. a portrait crop on phones).
  function deviceImageNote() {
    const original = section()?.elements.find(item => item.id === editorState.selected),
      own = Boolean(original?.responsive?.[editorState.device]?.src),
      name = editorState.device === 'tablet' ? t('Tablet') : t('Mobil');
    if (!original?.src) return '';
    return `<div class="device-image-note${own ? ' has-own' : ''}"><p class="small-note"><strong>${name}:</strong> ${own ? t('eigenes Bild. Auf den anderen Geräten bleibt das Desktop-Bild.') : t('zeigt das Desktop-Bild. „Bild austauschen“ setzt hier ein eigenes Bild nur fürs {device}, z. B. im Hochformat.', {device: name})}</p>${own ? button('device-image-reset', t('Desktop-Bild verwenden'), 'btn btn-wide btn-quiet') : ''}</div>`;
  }
  // Second picture that fades in while the pointer is over the first one.
  function hoverImageControls(e) {
    if (!e.src) return '';
    return `<div class="panel-section-label">${t('HOVER-BILD')}</div><label class="upload-button">${e.hoverSrc ? t('Hover-Bild ersetzen') : t('↑ Hover-Bild laden')}<input type="file" data-upload="hoverSrc" data-target-id="${esc(e.id)}" accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/svg+xml" hidden></label>${e.hoverSrc ? `<img class="section-background-thumb" src="${esc(e.hoverSrc)}" alt="${t('Hover-Bild')}"><button type="button" class="text-button" data-action="clear-hover-image">${t('Hover-Bild entfernen')}</button>` : ''}<p class="small-note">${e.imageLightbox ? t('Erscheint beim Darüberfahren mit der Maus. Auf Handy und Tablet öffnet Antippen die Lightbox.') : t('Erscheint beim Darüberfahren mit der Maus. Auf Handy und Tablet wechselt Antippen das Bild.')} ${t('Am schönsten wirkt es, wenn beide Bilder das gleiche Format haben.')}</p>`;
  }
  function renderInspector() {
    editorState.motionPreviewController?.destroy();
    editorState.motionPreviewController = null;
    const previousFrames = frameSelection(document.querySelector('#inspector'));
    const s = section() ? responsiveSection(section(), editorState.device) : null,
      e = s?.elements.find(item => item.id === editorState.selected);
    document.querySelector('#selection-status').textContent = e
      ? `${e.name} · ${t('Spalte')} ${e.col}–${e.col + e.span - 1} · ${t('Zeile')} ${e.row}`
      : t('12-Spalten-Raster · Elemente frei platzieren');
    let html = `<div class="inspector-header"><div class="panel-heading"><div><span class="overline">${t('FEINSCHLIFF')}</span><h2>${t('Eigenschaften')}</h2></div>${icon('settings')}</div>`;
    if (isContainer(e)) {
      const cell =
        editorState.cellSelected && editorState.activeContainerCell?.id === e.id
          ? layoutCells(e, s.elements).find(c => c.slot === editorState.activeContainerCell.slot)
          : null;
      document.querySelector('#inspector').innerHTML = layoutInspector(e, cell, {
        field,
        select,
        colorField,
        corners: elementCornerControls,
        active: inspectorTabsState.element,
        device: editorState.device,
        section: s,
        settingsIcon: icon('settings')
      });
      restoreFrameSelection(document.querySelector('#inspector'), previousFrames);
      decorateInspector(s, e, cell);
      return;
    }
    if (!e) {
      html += (s ? inspectorTabs(false) : '') + '</div>';
      html += s
        ? `<div class="inspector-body"><div class="selected-type"><span>▦</span><div><strong>${esc(s.name)}</strong><small>${s.elements.length === 1 ? t('1 Element · 12 Spalten') : t('{count} Elemente · 12 Spalten', {count: s.elements.length})}</small></div></div>
   ${inspectorPanel('content')}${field(t('Name des Abschnitts'), 'section.name', s.name)}${select(
     t('Abschnittstyp'),
     'section.kind',
     s.kind,
     [
       ['section', t('Inhaltsbereich')],
       ['full-width', t('Volle Breite')],
       ['custom', t('Eigene Breite')],
       ['form', t('Formularbereich')]
     ]
   )}${
     s.kind === 'custom'
       ? `<div class="field-row">${field(t('Inhaltsbreite'), 'section.contentWidth', s.contentWidth, 'number', 'min="0.001" max="100000" step="any"')}${select(
           t('Einheit'),
           'section.contentWidthUnit',
           s.contentWidthUnit,
           contentWidthUnits.map(unit => [unit, unit])
         )}</div><p class="small-note">${t('Die Inhalte werden zentriert und passen sich kleineren Ansichten an. Die Abschnittsabstände gelten zusätzlich.')}</p>`
       : s.kind === 'section'
         ? `<p class="small-note">${t('Verwendet die Inhaltsbreite aus den Voreinstellungen.')}</p>`
         : s.kind === 'full-width'
           ? `<p class="small-note">${t('Nutzt die gesamte verfügbare Breite innerhalb der Abschnittsabstände.')}</p>`
           : ''
   }${s.kind === 'form' ? field(t('HTTPS-Formular-Endpunkt'), 'section.endpoint', s.endpoint, 'url') + field(t('Empfänger-E-Mail (Alternative)'), 'section.recipient', s.recipient, 'email') : ''}${
     s.kind === 'form'
       ? ''
       : select(
           t('HTML-Element'),
           'section.semanticTag',
           s.semanticTag,
           semanticTags.map(tag => [tag, '<' + tag + '>'])
         )
   }${field(t('Anker / Sprungmarke'), 'section.anchor', s.anchor, 'text', `placeholder="${t('z. B. kontakt')}"`)}<button type="button" class="text-button" data-action="section-anchor-auto">${t('Aus Namen übernehmen')}</button><p class="small-note">${s.anchorMode === 'auto' ? t('Der Anker folgt automatisch dem Namen des Abschnitts.') : t('Eigener Anker: bleibt beim Umbenennen erhalten.')}</p>
   <div class="panel-section-label">${t('HÖHE')}</div>${field(t('Mindesthöhe (Rasterzeilen)'), 'section.minRows', s.minRows || 0, 'number', 'min="0" max="120" step="1"')}<p class="small-note">${t('0 = automatisch, so hoch wie der Inhalt. Oder den Griff ↕ unten am ausgewählten Abschnitt ziehen: Nach unten entstehen leere Rasterzeilen für weitere Elemente, nach oben schrumpft der Abschnitt bis auf seinen Inhalt. Eine Rasterzeile ist 26 px plus Abstand hoch.')}</p>
   <div class="panel-section-label">${t('SICHTBARKEIT')}</div>${deviceVisibilityControls(s, 'section')}<div class="panel-section-label">${t('ABSCHNITT ANORDNEN')}</div><div class="field-row">${button('section-up', t('↑ Nach oben'), 'btn btn-outline')}${button('section-down', t('↓ Nach unten'), 'btn btn-outline')}</div>${button('section-transfer', t('Auf andere Seite …'), 'btn btn-wide btn-outline', t('Auf eine andere Seite kopieren oder verschieben'))}
   <div class="selection-hint"><span>↖</span><strong>${t('Alles eine Frage des Details.')}</strong><p>${t('Wähle ein Element auf der Leinwand, um Inhalt, Stil und Animation zu bearbeiten.')}</p></div></div>
   ${inspectorPanel('style')}${styleGroup('Hintergrund', sectionBackgroundControls(s, 'section', editorState.device), false)}${styleGroup('Rahmen', frameControls(s, {scope: 'section'}), false)}${styleGroup('Abstände', spacingControls(s, {scope: 'section'}) + field(t('Rasterabstand'), 'section.gap', s.gap, 'number', 'min="0" max="48"'), false)}</div>
   </div>`
        : `<div class="inspector-body"><p>${t('Füge einen Abschnitt hinzu.')}</p></div>`;
    } else {
      html +=
        inspectorTabs(true) +
        `</div><div class="inspector-body"><div class="selected-type"><span>${catalog.find(c => c[0] === e.type)?.[3]}</span><div><label class="inline-name"><span class="visually-hidden">${t('Name im Editor')}</span><input type="text" data-field="element.name" value="${esc(e.name)}" title="${t('Name im Editor')}"><span aria-hidden="true">✎</span></label></div><button class="icon-button" data-action="deselect" title="${t('Auswahl aufheben')}">×</button></div>${inspectorPanel('content')}${
          e.type === 'spacer'
            ? `<div class="panel-section-label">${t('ABSTANDSHALTER')}</div><div class="field-row">${field(t('Höhe'), 'element.spacerHeight', e.spacerHeight, 'number', 'min="0" max="1600" step="any"')}${select(
                t('Einheit'),
                'element.spacerHeightUnit',
                e.spacerHeightUnit,
                spacerUnits.map(unit => [unit, unit])
              )}</div><p class="small-note">${t('Füllt automatisch die Breite der Spalte oder des Abschnitts. Prozentwerte benötigen eine festgelegte Höhe im übergeordneten Bereich.')}</p>`
            : ['hours', 'form', 'image', 'html-video', 'html-audio'].includes(e.type)
              ? ''
              : `<p class="small-note content-hint">${t('Texte direkt auf der Leinwand anklicken und schreiben · Strg/Cmd+Enter fertig · Esc verwirft.')}</p>${button('edit-on-canvas', t('↖ Auf der Leinwand bearbeiten'), 'btn btn-wide btn-outline')}${htmlDefinition(e.type) ? button('edit-media', t('Element konfigurieren'), 'btn btn-wide btn-quiet') : ''}`
        }`;
      if (e.type === 'text')
        html +=
          select(t('Inhaltstyp'), 'element.textMode', e.textMode, [
            ['text', t('Text')],
            ['html', t('HTML / Einbettung')]
          ]) +
          (e.textMode === 'html'
            ? area(t('HTML-Einbettungscode'), 'element.htmlContent', e.htmlContent, 8) +
              field(t('Titel der Einbettung'), 'element.embedTitle', e.embedTitle) +
              `<p class="small-note">${t('Hier den HTML-Code des Anbieters einfügen, z. B. den iframe-Code von Microsoft Forms. In der Vorschau ist das Formular bedienbar. Die Höhe stellst du unter „Stil → Größe“ ein.')}</p>`
            : '');
      html += contentBlockControls(e, {field, area, select, esc});
      if (e.type === 'news') html += newsContentControls(e, editorState.project, {field, select});
      if (e.type === 'form') html += formAreaControls(e, {field, settings: editorState.project.settings});
      if (e.type === 'hours') html += openingHoursControls(e, {field});
      if (['html-video', 'html-audio'].includes(e.type))
        html += mediaFileControls(e, {field, esc}) + mediaPlaybackControls(e, {select});
      if (e.type === 'html-progress')
        html +=
          field(t('Beschriftung'), 'element.label', e.label) +
          `<label class="config-check"><input type="checkbox" data-field="element.progressShowLabel" ${e.progressShowLabel ? 'checked' : ''}> ${t('Beschriftung anzeigen')}</label>` +
          field(t('Prozent (0?100)'), 'element.value', e.value, 'number', 'min="0" max="100"') +
          select(t('Darstellung'), 'element.progressDisplay', e.progressDisplay, [
            ['plain', t('Ohne Zahl im Balken')],
            ['percentage', t('Mit Prozentzahl im Balken')]
          ]);
      if (['hero', 'card', 'button', 'html-a'].includes(e.type))
        html += field(t('Link'), 'element.href', e.href, 'text', `placeholder="${t('Seite suchen, #abschnitt oder https://…')}" data-link-suggest autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false"`);
      if (e.type === 'button')
        html +=
          field(t('Button-Beschriftung'), 'element.label', e.label) +
          `<label class="config-check"><input type="checkbox" data-field="element.buttonNewTab" ${e.buttonNewTab ? 'checked' : ''}> ${t('Link in neuem Tab öffnen')}</label>${button('add-button-beside', t('+ Button daneben'), 'btn btn-wide btn-outline')}`;
      if (e.type === 'heading' || /^html-h[1-6]$/.test(e.type))
        html += select(
          t('Überschriftenebene'),
          'element.headingLevel',
          e.headingLevel || 'h2',
          [1, 2, 3, 4, 5, 6].map(level => [
            `h${level}`,
            `H${level} · ${[t('Hauptüberschrift'), t('Abschnittsüberschrift'), t('Unterüberschrift'), t('Zwischenüberschrift'), t('Kleine Überschrift'), t('Kleinste Überschrift')][level - 1]}`
          ])
        );
      if (['hero', 'button', 'download', 'form', 'html-button', 'html-dialog'].includes(e.type))
        // The icon is optional: folded away until one is chosen.
        html += `<details class="inspector-fold content-fold" data-group="Button-Icon"${e.buttonIcon ? ' open' : ''}><summary><span>${t('Icon im Button')}</span>${e.buttonIcon ? `<i class="fold-active" title="${t('Aktiv')}"></i>` : ''}</summary><div class="inspector-fold-body"><div class="button-icon-choices" role="group" aria-label="${t('Button-Icon auswählen')}"><button type="button" data-action="button-icon" data-icon="" aria-label="${t('Kein Icon')}" aria-pressed="${!e.buttonIcon}" title="${t('Kein Icon')}">×</button>${e.buttonIcon && !buttonIcons.some(([id]) => id === e.buttonIcon) ? `<button type="button" data-action="button-icon" data-icon="${esc(e.buttonIcon)}" aria-pressed="true" title="${t('Gewähltes Icon')}">${renderButtonIcon(e.buttonIcon)}</button>` : ''}${buttonIcons.map(([id, label]) => [id, buttonIconNames()[id] || label]).map(([id, label]) => `<button type="button" data-action="button-icon" data-icon="${id}" aria-label="${label}" title="${label}" aria-pressed="${e.buttonIcon === id}">${renderButtonIcon(id)}</button>`).join('')}</div><label class="field icon-search-field"><span>${t('Alle Icons durchsuchen')}</span><input type="search" data-button-icon-search data-selected="${esc(e.buttonIcon || '')}" placeholder="${t('z. B. Stern, star, rocket')}" autocomplete="off"></label><div class="button-icon-choices button-icon-results" data-button-icon-results role="group" aria-label="${t('Suchergebnisse')}"></div>${
          e.buttonIcon
            ? `<div class="quick-row"><span class="quick-label">${t('Position')}</span><div class="quick-chips" role="group" aria-label="${t('Icon-Position')}">${[
                ['before', t('Vor dem Text')],
                ['after', t('Nach dem Text')]
              ]
                .map(
                  ([value, label]) =>
                    `<button type="button" class="quick-chip" data-action="quick-set" data-quick='${JSON.stringify({buttonIconPosition: value})}' aria-pressed="${(e.buttonIconPosition || 'after') === value}">${label}</button>`
                )
                .join('')}</div></div>`
            : ''
        }</div></details>`;
      if (htmlDefinition(e.type)?.attribute === 'hidden')
        html += `<label class="config-check"><input type="checkbox" data-field="element.hidden" ${e.hidden ? 'checked' : ''}> ${t('Auf der Website ausblenden')}</label><p class="small-note">${t('Im Editor bleibt der Text zum Bearbeiten sichtbar.')}</p>`;
      if (htmlDefinition(e.type)?.attribute === 'translate')
        html +=
          select(t('Browser-Übersetzung'), 'element.translate', e.translate, [
            ['inherit', t('Vom Abschnitt übernehmen')],
            ['yes', t('Übersetzung erlauben')],
            ['no', t('Nicht übersetzen')]
          ]) + `<p class="small-note">${t('Legt fest, ob Browser diesen Text übersetzen dürfen.')}</p>`;
      if (e.type === 'image' || ['html-figure', 'html-picture', 'html-svg'].includes(e.type))
        html +=
          (e.imageDecorative ? '' : field(t('Alternativtext'), 'element.alt', e.alt)) +
          (e.type === 'image' ? `<label class="config-check"><input type="checkbox" data-field="element.imageDecorative" ${e.imageDecorative ? 'checked' : ''}> ${t('Rein dekoratives Bild ohne Alternativtext')}</label>` : '') +
          button('edit-media', t('▧ Bild auf der Leinwand austauschen'), 'btn btn-wide btn-outline') +
          (e.type === 'image' && editorState.device !== 'desktop' ? deviceImageNote() : '');
      if (e.type === 'image')
        html += hoverImageControls(e) + `<label class="config-check"><input type="checkbox" data-field="element.imageLightbox" ${e.imageLightbox ? 'checked' : ''}> ${t('Beim Anklicken in Lightbox öffnen')}</label><p class="small-note">${t('Vergrößerte Bildansicht in Vorschau und Export.')}</p><label class="config-check"><input type="checkbox" data-field="element.imageCaptionEnabled" ${e.imageCaptionEnabled ? 'checked' : ''}> ${t('Bildunterschrift (Figcaption) anzeigen')}</label>${e.imageCaptionEnabled ? area(t('Bildunterschrift'), 'element.imageCaption', e.imageCaption, 3) + `<p class="small-note">${t('Auch direkt unter dem Bild bearbeitbar. Schriftgröße, Textfarbe und Ausrichtung findest du unter Stil.')}</p>` : ''}`;
      if (e.type === 'slider') html += sliderContentControls(e, {esc, activeIndex: sliderIndices.get(e.id) || 0});
      if (e.type === 'scene') html += modelContentControls(e, {field, select, esc});
      html += `<div class="panel-section-label">${t('SICHTBARKEIT')}</div>${deviceVisibilityControls(e)}<div class="panel-section-label">${t('ANDERE SEITE')}</div>${button('element-transfer', t('Auf andere Seite …'), 'btn btn-wide btn-outline', t('Auf eine andere Seite kopieren oder verschieben'))}</div>${inspectorPanel('style')}${styleGroup(s.elements.find(parent => parent.id === e.parentId)?.type === 'stack-container' ? 'Position' : 'Container', e.parentId ? childPlacementControls(e, s, {field, select}) : '')}${elementStyleControls(e, {field, select, colorField, corners: elementCornerControls, colors: editorState.project.settings, extra: e.type === 'slider' ? sliderStyleControls(e, {field, select}) : ''})}</div>${inspectorPanel('motion')}${e.type === 'scene' ? modelMotionControls(e, {field, select, esc}) : ''}${e.type === 'slider' ? sliderMotionControls(e, {field, select}) : ''}<div class="panel-section-label">${t('ANIMATION')}</div>${e.type === 'html-progress' ? `<label class="config-check"><input type="checkbox" data-field="element.progressAnimated" ${e.progressAnimated ? 'checked' : ''}> ${t('Beim Laden animiert füllen')}</label>` : ''}${motionControls(e, {field, select})}<div class="info-note">${t('Animationen berücksichtigen die Bewegungseinstellungen deiner Besucher.')}</div></div></div>`;
    }
    document.querySelector('#inspector').innerHTML = html;
    restoreFrameSelection(document.querySelector('#inspector'), previousFrames);
    decorateInspector(s, e);
    const stylePanel = document.querySelector('#inspector-panel-style');
    if (stylePanel && (s || editorState.device !== 'desktop')) {
      const name = {desktop: t('Desktop'), tablet: t('Tablet'), mobile: t('Mobil')}[editorState.device];
      stylePanel.insertAdjacentHTML(
        'afterbegin',
        editorState.device === 'desktop'
          ? `<p class="responsive-pill"><strong>${t('Desktop · Grundwerte')}</strong><br>${t('Eigene Tablet- und Mobilwerte bleiben erhalten.')}</p>`
          : `<div class="info-note responsive-note"><strong>${t('{device}-Einstellungen', {device: name})}</strong><p>${t('Änderungen hier gelten nur für {device}. Inhalte bleiben in allen Ansichten gleich.', {device: name})}</p>${button('reset-responsive', esc(t('Alle {device}werte zurücksetzen · {name}', {device: name, name: e?.name || s?.name})), 'btn btn-wide btn-outline')}</div>`
      );
    }
  }

  function decorateInspector(viewSection, viewElement, viewCell) {
    const root = document.querySelector('#inspector'),
      body = root.querySelector('.inspector-body');
    if (body && section()) body.insertAdjacentHTML('afterbegin', selectionTrail(section(), selectedTarget()));
    if (viewElement && !viewCell) {
      const panel = root.querySelector('#inspector-panel-style');
      if (panel && !panel.querySelector('.custom-css-controls')) {
        const spacing = panel.querySelector(':scope > .inspector-property-group[data-group-key="Abstände"]'),
          markup = styleGroup(
            'Eigenes CSS',
            `<details class="custom-css-controls"><summary>${t('Eigenes CSS')}</summary><p class="small-note">${t('Mit &amp; sprichst du dieses Element an, z. B. &amp; { opacity: .9; }. Regeln werden diesem Element zugeordnet.')}</p>${area(t('Eigene CSS-Regeln'), 'element.customCSS', viewElement.customCSS || '', 7)}</details>`,
            false
          );
        if (spacing) spacing.insertAdjacentHTML('beforebegin', markup);
        else panel.insertAdjacentHTML('beforeend', markup);
      }
    }
    orderStyleGroups(root.querySelector('#inspector-panel-style'));
    // Designer view: quick chips on top, details folded below.
    const style = root.querySelector('#inspector-panel-style');
    if (style && viewElement && !viewCell) {
      style.insertAdjacentHTML(
        'afterbegin',
        quickControls(viewElement, {
          device: editorState.device,
          settings: editorState.project.settings,
          layer: viewSection?.elements.some(parent => parent.id === viewElement.parentId && parent.type === 'stack-container')
            ? stackRank(
                viewSection.elements
                  .filter(item => item.parentId === viewElement.parentId)
                  .map(item => ({id: item.id, z: normalizeLayer(item).stackZ})),
                viewElement.id
              )
            : false
        })
      );
      collapseStyleGroups(style);
      adoptQuickControls(style);
    }
    // Sections and selected columns get the same designer view.
    if (style && !viewElement) {
      style.insertAdjacentHTML('afterbegin', sectionQuickControls(viewSection, {settings: editorState.project.settings}));
      collapseStyleGroups(style);
      addFinetuningLabel(style);
    }
    if (style && viewCell) {
      style.insertAdjacentHTML('afterbegin', cellStyleQuick(viewCell, {settings: editorState.project.settings}));
      collapseStyleGroups(style);
      addFinetuningLabel(style);
    }
    // Containers and columns: the tab with their layout is the one holding the name field.
    const layoutPanel = root.querySelector('.inspector-panel [data-field="element.name"]')?.closest('.inspector-panel');
    if (viewElement && !viewCell) arrangeLayoutPanel(layoutPanel, viewElement, layoutCells(viewElement, viewSection.elements));
    if (viewCell) arrangeCellPanel(layoutPanel, viewCell);
    markFolds(root, {
      scope: viewElement ? 'element' : 'section',
      target: editTarget() || section(),
      view: viewCell || viewElement || viewSection,
      device: editorState.device,
      columns: viewElement?.containerColumns || 1
    });
    restoreFolds(
      root,
      viewCell ? `${viewElement?.id}:cell:${viewCell.slot}` : viewElement ? viewElement.id : `section:${viewSection?.id || ''}`
    );
    markResponsiveControls(root, {
      target: editTarget() || section(),
      view: viewCell || viewElement || viewSection,
      device: editorState.device,
      scope: viewElement ? 'element' : 'section',
      settings: editorState.project.settings
    });
  }

  function updateField(input, final = false) {
    if (input.dataset.field === 'element.customCSS') {
      try {
        scopeCustomCSS(input.value, '.preview');
        input.setCustomValidity('');
      } catch (error) {
        input.setCustomValidity(error.message);
        return;
      }
    }
    const [scope, key] = input.dataset.field.split('.'),
      target = scope === 'settings' ? editorState.project.settings : scope === 'section' ? section() : editTarget();
    if (!target) return;
    let value = input.type === 'checkbox' ? input.checked : input.value;
    if (final && input.matches('[data-color-value]') && parseColor(value)) value = color(value);
    // Own colours: the name or colour of one entry, never a setting of its own.
    if (scope === 'settings' && parseCustomKey(key)) {
      if (setCustomColor(target, key, value)) {
        refreshThemePreview();
        clearTimeout(editorState.saveTimer);
        editorState.saveTimer = setTimeout(persist, 500);
      }
      if (final) {
        commit(editorState.editingBefore || clone(editorState.project));
        editorState.editingBefore = null;
      }
      return;
    }
    if (['containerColumns', 'containerGrow', 'slot'].includes(key)) value = Number(value);
    const previousShape = target.buttonShape;
    if (scope === 'settings' && typeof defaultSettings[key] === 'number') value = Number(value);
    const ranges = {
      embedHeight: [100, 3000],
      ...fileMediaRanges,
      value: [0, 100],
      col: [1, 12],
      span: [1, 12],
      row: [1, 10000],
      rows: [1, 30],
      padding: [0, scope === 'section' ? 160 : 80],
      gap: [0, 48],
      cardSpan: [1, 12],
      minRows: [0, 120],
      radius: [0, 80],
      ...Object.fromEntries(cornerNames.map(([corner]) => [`radius${corner}`, [0, 80]])),
      fontSize: [0, 120],
      elementHeight: [0, 3000],
      backgroundGradientAngle: [0, 360],
      backgroundInterval: [2, 60],
      backgroundOpacity: [0, 100],
      ...textElementRanges,
      ...Object.fromEntries(
        Object.entries(sliderFields).filter(([, rule]) => Array.isArray(rule) && typeof rule[0] === 'number')
      )
    };
    for (const [name, rule] of Object.entries({
      ...stackFields,
      ...textEffectFields,
      ...imageFilterFields,
      ...newsStyleFields,
      ...boxResponsiveFields,
      ...containerResponsiveFields,
      ...cellResponsiveFields,
      ...shadowFields,
      ...mediaFields,
      ...mediaPlayerStyleFields,
      ...contentStyleFields,
      ...formStyleFields,
      ...motionFieldRanges
    }))
      if (Array.isArray(rule) && typeof rule[0] === 'number') ranges[name] = rule;
    if (input.type === 'number') {
      if (value === '' && !final) return;
      value = isDistanceKey(key)
        ? distanceNumber(
            {...responsiveValue(target, editorState.device), [key]: Number(value)},
            key,
            ...(ranges[key] || [Number(input.min) || 0, Number(input.max) || 240])
          )
        : isSpacingValue(key)
          ? spacingValue({[key]: value}, key, (ranges[key] || [0, 240])[1])
          : scope === 'settings'
            ? Number(value)
            : ['containerMinHeight', 'spacerHeight', 'cellFlexWidth'].includes(key)
              ? Math.round(Math.max(0, Math.min(key === 'cellFlexWidth' ? 100 : 1600, Number(value) || 0)) * 1000) /
                1000
              : clamp(value, ...(ranges[key] || [0, 160]));
    }
    if (key === 'contentWidth') value = normalizeContentWidth(Number(input.value));
    if (key === 'contentWidthUnit') value = normalizeContentWidthUnit(value);
    if (scope === 'element' && key === 'fontSize')
      value = normalizeElementFontSize(Number(input.value), responsiveValue(target, editorState.device).fontSizeUnit);
    if (scope === 'element' && key === 'fontSizeUnit') value = normalizeElementFontSizeSetting(0, value).fontSizeUnit;
    if (/^(frame|buttonFrame|buttonHoverFrame)(Top|Right|Bottom|Left)?Color$/.test(key)) {
      const valid = Boolean(parseColor(value));
      input.setCustomValidity(valid ? '' : t('Bitte eine gültige Rahmenfarbe eingeben.'));
      if (!valid) return;
      value = color(value);
    }
    if (['shadowColor', 'textShadowColor'].includes(key)) {
      const valid = Boolean(parseColor(value));
      input.setCustomValidity(valid ? '' : t('Bitte eine gültige Schattenfarbe eingeben.'));
      if (!valid) return;
      value = color(value);
    }
    if (scope === 'element' && Object.hasOwn(textEffectFields, key)) {
      const rule = textEffectFields[key];
      if ((rule === 'color' && value && !parseColor(value)) || (rule === 'image' && value && !textImageURL(value))) {
        input.setCustomValidity(t('Bitte eine gültige Farbe oder Bildadresse eingeben.'));
        return;
      }
      value = normalizeTextEffects({
        ...responsiveValue(target, editorState.device),
        [key]: input.type === 'number' ? Number(input.value) : value
      })[key];
    }
    if (scope === 'element' && Object.hasOwn(imageFilterFields, key)) {
      value = normalizeImageFilters({...responsiveValue(target, editorState.device), [key]: Number(input.value)})[key];
      const output = input.closest('.image-filter-control')?.querySelector('output'),
        unit = imageFilterOptions.find(([name]) => name === key)?.[6];
      if (output) output.value = String(value) + (unit === 'deg' ? '°' : unit);
    }
    if (scope === 'element' && Object.hasOwn(mediaFields, key))
      value = normalizeMedia({...responsiveValue(target, editorState.device), [key]: value})[key];
    if (
      scope === 'settings' &&
      [...palette.map(([k]) => k), ...buttonColorKeys, ...gradientColorKeys, 'backgroundOverlay', 'linkHover'].includes(
        key
      )
    ) {
      const valid =
        ((buttonColorKeys.includes(key) || key === 'linkHover') && value === '') || Boolean(parseColor(value));
      input.setCustomValidity(valid ? '' : t('Bitte eine gültige HEX- oder RGBA-Farbe eingeben.'));
      if (!valid) return;
    }
    if (scope === 'settings' && isTypographyUnitKey(key)) {
      const lengthKey = key.slice(0, -4);
      if (changeTypographyUnit(target, lengthKey, value)) {
        const numberInput = input.closest('.type-length-control')?.querySelector('input');
        if (numberInput) numberInput.value = target[lengthKey];
      }
      value = target[key];
    }
    if (scope === 'settings' && final) value = normalizeSettings({...target, [key]: value})[key];
    if (
      (scope === 'section' || (scope === 'element' && (isContainer(target) || target.type === 'layout-cell'))) &&
      [
        'background',
        'backgroundOverlay',
        'backgroundGradientStart',
        'backgroundGradientEnd',
        'color',
        'headingColor',
        'linkColor',
        'linkHoverColor',
        'cellScrollbarColor',
        'cellScrollbarTrackColor'
      ].includes(key)
    ) {
      const valid =
        ([
          'background',
          'color',
          'headingColor',
          'linkColor',
          'linkHoverColor',
          'cellScrollbarColor',
          'cellScrollbarTrackColor'
        ].includes(key) &&
          value === '') ||
        Boolean(parseColor(value));
      input.setCustomValidity(valid ? '' : t('Bitte eine gültige HEX- oder RGBA-Farbe eingeben.'));
      if (!valid) return;
      if (final && value) value = color(value);
    }
    if (scope === 'element' && ['lineColor', 'lineGradientEnd', 'barColor', 'trackColor'].includes(key)) {
      const valid = value === '' || Boolean(parseColor(value));
      input.setCustomValidity(valid ? '' : t('Bitte eine gültige HEX- oder RGBA-Farbe eingeben.'));
      if (!valid) return;
      if (final && value) value = color(value);
    }
    if (scope === 'element' && ['textMode', 'htmlContent', 'embedTitle', 'embedHeight'].includes(key))
      value = normalizeHTMLEmbed({...target, [key]: value})[key];
    if (scope === 'element' && Object.hasOwn(fileMediaRanges, key))
      value = normalizeFileMedia({...target, [key]: value})[key];
    if (scope === 'element' && ['mediaSrc', 'modelSrc'].includes(key)) {
      const kind = key === 'modelSrc' ? 'model' : target.type === 'html-audio' ? 'audio' : 'video',
        url = fileMediaURL(value, kind);
      input.setCustomValidity(value && !url ? t('Bitte eine gültige Medien-Adresse eingeben.') : '');
      if (value && !url) return;
      value = url;
    }
    if (scope === 'element' && key.startsWith('gallery')) target.galleryEnabled = true;
    if (scope === 'element' && Object.hasOwn(sliderFields, key)) {
      if (sliderFields[key] === 'color') {
        const valid = Boolean(parseColor(value));
        input.setCustomValidity(valid ? '' : t('Bitte eine gültige Farbe eingeben.'));
        if (!valid) return;
      }
      value = normalizeSlider({...target, [key]: input.type === 'number' ? Number(value) : value})[key];
      if (
        ['sliderTextPaint', 'sliderCaptionBackground'].includes(key) &&
        (value === 'gradient' || target[key] === 'gradient')
      ) {
        const prefix = key === 'sliderTextPaint' ? 'sliderText' : 'sliderCaption';
        if (!target[prefix + 'GradientStops']?.length) setGradientStops(target, prefix, gradientStops(target, prefix));
      }
    }
    if (scope === 'element' && Object.hasOwn(mediaPlayerDefaults, key)) {
      if (mediaPlayerStyleFields[key] === 'color' && value && !parseColor(value)) {
        input.setCustomValidity(t('Bitte eine gültige Farbe eingeben.'));
        return;
      }
      value = normalizeMediaPlayer({
        ...responsiveValue(target, editorState.device),
        [key]: input.type === 'number' ? Number(value) : value
      })[key];
    }
    if (scope === 'element' && target.type === 'news' && Object.hasOwn(newsDefaults, key))
      value = normalizeNewsElement({...responsiveValue(target, editorState.device), [key]: value})[key];
    if (scope === 'element' && Object.hasOwn(contentDefaults, key)) {
      if (contentStyleFields[key] === 'color' && value && !parseColor(value)) {
        input.setCustomValidity(t('Bitte eine gültige Farbe eingeben.'));
        return;
      }
      if (
        ['documentSrc', 'downloadSrc'].includes(key) &&
        value &&
        !contentFileURL(value, {pdf: key === 'documentSrc'})
      ) {
        input.setCustomValidity(t('Bitte eine gültige Datei-Adresse eingeben.'));
        return;
      }
      value = normalizeContent({
        ...responsiveValue(target, editorState.device),
        [key]: input.type === 'number' ? Number(value) : value
      })[key];
    }
    if (scope === 'element' && Object.hasOwn(formAreaDefaults, key)) {
      if (formStyleFields[key] === 'color' && value && !parseColor(value)) {
        input.setCustomValidity(t('Bitte eine gültige Farbe eingeben.'));
        return;
      }
      value = normalizeFormArea({
        ...responsiveValue(target, editorState.device),
        [key]: input.type === 'number' ? Number(value) : value
      })[key];
    }
    if (scope === 'element' && Object.hasOwn(motionDefaults, key))
      value = normalizeMotion({...target, [key]: ['number', 'range'].includes(input.type) ? Number(value) : value})[
        key
      ];
    // Dragging the curve makes it an own curve.
    if (scope === 'element' && key === 'motionCurve') target.motionEase = 'custom';
    if (scope === 'settings' && key === 'motionDefaultCurve') target.motionDefaultEase = 'custom';
    // A newly chosen animation starts with the project's starting values from the design settings.
    if (
      scope === 'element' &&
      key === 'animation' &&
      value !== 'none' &&
      (!target.animation || target.animation === 'none')
    )
      Object.assign(target, newMotionValues(editorState.project.settings));
    if (scope === 'settings' && Object.hasOwn(motionSettingDefaults, key))
      value = normalizeMotionSettings({...target, [key]: value})[key];
    if (scope === 'element' && ['linePaint', 'lineStyle', 'progressDisplay'].includes(key))
      value = normalizeTextElementOptions({...responsiveValue(target, editorState.device), [key]: value})[key];
    if (scope !== 'settings' && key.endsWith('Unit') && isDistanceKey(key.slice(0, -4))) {
      const lengthKey = key.slice(0, -4),
        view = responsiveValue(target, editorState.device),
        range = ranges[lengthKey] || [0, 240],
        next = distanceNumber({...view, [key]: value}, lengthKey, ...range);
      if (Number.isFinite(view[lengthKey]) && next !== view[lengthKey]) {
        setResponsive(target, editorState.device, lengthKey, next);
        const number = input.closest('[data-spacing-range-control]')?.querySelector('input[type=number]');
        if (number) number.value = next;
      }
    }
    if (
      (scope === 'section' || (scope === 'element' && (isContainer(target) || target.type === 'layout-cell'))) &&
      key === 'backgroundVideo'
    ) {
      const valid = !value || Boolean(videoURL(value));
      input.setCustomValidity(valid ? '' : t('Bitte eine Video-Adresse mit http:// oder https:// eingeben.'));
      if (!valid) return;
      if (final) value = videoURL(value);
    }
    if (scope === 'section' && key === 'semanticTag') {
      if (!semanticTags.includes(value)) value = 'section';
      if (value === 'main')
        for (const sec of page().sections)
          if (sec !== target && sec.semanticTag === 'main') sec.semanticTag = 'section';
    }
    if (
      target.type === 'layout-cell' &&
      /^cell(Column|Row|Width|Height)$/.test(key) &&
      element()?.type === 'grid-container'
    ) {
      const next = editGridArea(section(), editorState.selected, target.slot, editorState.device, key, value);
      if (next) input.value = next[key];
      renderCanvas();
      if (final) {
        commit(editorState.editingBefore || clone(editorState.project));
        editorState.editingBefore = null;
        renderInspector();
        if (editorState.tab === 'layers') renderLeft();
      }
      return;
    }
    let gridFit;
    if (target.type === 'grid-container' && ['containerColumns', 'containerRows'].includes(key)) {
      const view = {...responsiveValue(target, editorState.device), [key]: value};
      gridFit = fitGridAreas(
        layoutCells(target, section().elements).map(c => responsiveValue(c, editorState.device)),
        view.containerColumns,
        view.containerRows,
        view.containerOverlap
      );
      if (!gridFit) {
        input.value = responsiveValue(target, editorState.device)[key];
        if (final) {
          editorState.editingBefore = null;
          toast(
            t('Die vorhandenen Spalten passen nicht in dieses Raster. Erst Flächen verkleinern oder entfernen.')
          );
        }
        return;
      }
    }
    if (target.type === 'flex-container' && key === 'containerColumns' && final) {
      applyFlexLayout(target, editorState.device, normalizeWeights([], value), section().elements);
    }
    if (
      scope === 'element' &&
      key === 'radiusMode' &&
      value === 'individual' &&
      responsiveValue(target, editorState.device).radiusMode !== 'individual'
    )
      for (const [corner] of cornerNames)
        setResponsive(
          target,
          editorState.device,
          `radius${corner}`,
          responsiveValue(target, editorState.device).radius
        );
    if (
      scope === 'element' &&
      key === 'objectFit' &&
      value !== 'auto' &&
      supportsMediaFit(target) &&
      responsiveValue(target, editorState.device).mediaFrame === 'auto'
    )
      setResponsive(target, editorState.device, 'mediaFrame', 'container');
    if (scope === 'element' && key === 'mediaFrame') {
      setResponsive(target, editorState.device, 'mediaHeight', 0);
      const height = document.querySelector('[data-field="element.mediaHeight"]');
      if (height) height.value = 0;
    }
    if (key === 'backgroundOverlay') target.backgroundOpacity = 100;
    if (key === 'anchor') value = value.replace(/[^a-z\d_-]/gi, '');
    if (key === 'headingLevel' && !/^h[1-6]$/.test(value)) value = 'h2';
    if (key === 'href' && final) {
      const typed = String(value || '').trim();
      value = typed && safeUrl(typed);
      if (value === '#kontakt' && typed !== value) {
        // An unusable address must not silently turn into another target: keep the previous one.
        const {pages = [], news} = editorState.editingBefore || {};
        const before = [...pages, ...(news?.posts || []).filter(post => post.sections)]
          .flatMap(p => p.sections)
          .flatMap(s => s.elements)
          .find(e => e.id === target.id);
        value = before?.href ?? '';
        toast(t('Diese Adresse passt nicht. Beispiele: kontakt.html, #abschnitt, https://…, mailto:…'));
      }
    }
    if (key === 'endpoint' && value && !/^https:\/\/[^\s<>"']+$/i.test(value)) {
      if (!final) return;
      value = '';
      toast(t('Bitte einen gültigen HTTPS-Endpunkt eintragen.'));
    }
    if (target.type === 'flex-container' && key === 'containerColumns' && !target.containerCells?.length)
      target.containerCells = layoutCells(target, section().elements);
    if (
      scope !== 'settings' &&
      (responsiveField(scope, key) || (target.type === 'layout-cell' && Object.hasOwn(cellResponsiveFields, key)))
    ) {
      setResponsive(target, editorState.device, key, value);
      if (scope === 'section' && key === 'cardSpan') {
        setResponsive(target, editorState.device, 'layout', 'flow');
        target.elements
          .filter(e => e.type === 'card')
          .forEach(e => setResponsive(e, editorState.device, 'span', value));
      }
      if (scope === 'element' && key === 'span' && target.type === 'card')
        setResponsive(section(), editorState.device, 'layout', 'flow');
      if (scope === 'element' && ['col', 'span'].includes(key)) {
        const view = responsiveValue(target, editorState.device);
        setResponsive(
          target,
          editorState.device,
          'span',
          clamp(view.span, 1, responsiveValue(section(), editorState.device).layout === 'flow' ? 12 : 13 - view.col)
        );
      }
    } else {
      // A palette swatch carries along the field that still shows its colour; other fields never change the palette.
      if (scope === 'settings') {
        carrySwatch(target, key, value);
        pinSwatch(target, key, value);
        const frame = /^(buttonFrame|buttonHoverFrame)Enabled$/.exec(key);
        if (frame && value === true && !target[key]) startButtonFrame(target, frame[1]);
      }
      target[key] = value;
    }
    if (scope === 'settings' && headingDefaultKeys.includes(key)) {
      // A level changed on its own deviates; a shared value reaches every level.
      if (headingCustomKeyFor(key)) target[headingCustomKeyFor(key)] = true;
      releaseHeadingLevels(target, key);
      applyHeadingDefaults(target);
      if (editorState.wizard?.panel)
        for (const name of headingDefaultKeys) editorState.wizard.settings[name] = clone(target[name]);
    }
    if (scope === 'settings' && editorState.wizard?.panel) editorState.wizard.settings[key] = clone(value);
    if (scope === 'element' && key === 'mediaHeight' && value > 0)
      setMediaHeight(section(), target.id, value, editorState.device);
    if (scope === 'element' && key === 'elementHeight' && value > 0)
      setElementHeight(section(), target.id, value, editorState.device);
    // “Höhe (Zeilen)” sets the height again: a height dragged with ↕ would otherwise keep winning.
    if (scope === 'element' && key === 'rows' && responsiveValue(target, editorState.device).elementHeight > 0)
      setResponsive(target, editorState.device, 'elementHeight', 0);
    if (scope === 'element' && final && key === 'mediaSrc') {
      target.mediaFileName = '';
      target.mediaFileSize = 0;
    }
    if (scope === 'element' && final && key === 'modelSrc') {
      target.modelFileName = '';
      target.modelFileSize = 0;
      target.modelAnimations = [];
      target.modelAnimationName = '';
    }
    if (scope === 'element' && key === 'imageCaption') {
      target.imageCaption = String(value).slice(0, 12000);
      if (target.richText) delete target.richText.imageCaption;
    }
    if (scope === 'section' && key === 'name') {
      renameSection(page(), target, value);
      const anchorInput = document.querySelector('[data-field="section.anchor"]');
      if (anchorInput) anchorInput.value = target.anchor;
    }
    if (scope === 'section' && key === 'anchor') {
      target.anchorMode = value ? 'manual' : 'auto';
      if (!value) target.anchor = automaticSectionAnchor(page(), target);
    }
    if (scope === 'element' && ['containerColumns', 'containerRows'].includes(key)) {
      if (target.type === 'grid-container' && !target.containerFreeGrid && !target.containerCells?.length) {
        const original = editorState.editingBefore?.pages
          .flatMap(p => p.sections)
          .flatMap(s => s.elements)
          .find(e => e.id === target.id);
        if (original) target.containerCells = layoutCells(original, section().elements);
        target.containerFreeGrid = true;
      }
      const weightsKey = key === 'containerColumns' ? 'containerWeights' : 'containerRowWeights';
      setResponsive(
        target,
        editorState.device,
        weightsKey,
        normalizeWeights(responsiveValue(target, editorState.device)[weightsKey], value)
      );
    }
    if (gridFit) {
      target.containerFreeGrid = true;
      for (const area of gridFit.cells) {
        const cell = ensureCell(target, area.slot);
        for (const [name, v] of Object.entries(area))
          if (name !== 'slot') setResponsive(cell, editorState.device, name, v);
      }
      setResponsive(target, editorState.device, 'containerRows', gridFit.rows);
      setResponsive(
        target,
        editorState.device,
        'containerRowWeights',
        normalizeWeights(responsiveValue(target, editorState.device).containerRowWeights, gridFit.rows)
      );
    }
    if (scope === 'settings' && key === 'buttonShape' && value === 'individual' && previousShape !== 'individual')
      initializeButtonCorners(target, previousShape);
    if (scope === 'settings' && /^buttonRadius(TopLeft|TopRight|BottomRight|BottomLeft)(Unit)?$/.test(key)) {
      target.buttonShape = 'individual';
      const shape = document.querySelector('[data-field="settings.buttonShape"]');
      if (shape) shape.value = 'individual';
    }
    if (scope === 'element') syncElementCorners(responsiveValue(target, editorState.device));
    // Buttons and fields remember that their rounding is their own; columns always use their own.
    if (
      scope === 'element' &&
      target.type !== 'layout-cell' &&
      ['radius', 'radiusMode', ...cornerNames.map(([corner]) => `radius${corner}`)].includes(key)
    )
      setResponsive(target, editorState.device, 'customRadius', true);
    if (scope === 'section' || (scope === 'element' && (isContainer(target) || target.type === 'layout-cell'))) {
      const controls = document.querySelector('[data-section-background]');
      if (controls) syncSectionBackgroundControls(controls, target);
    }
    for (const sec of page().sections) reflowSection(sec);
    if (scope === 'settings' && ['buttonRadius', 'buttonRadiusUnit'].includes(key)) {
      target.buttonShape = 'custom';
      const shape = document.querySelector('[data-field="settings.buttonShape"]');
      if (shape) shape.value = 'custom';
    }
    input.closest('.color-field')?.querySelector('code')?.replaceChildren(document.createTextNode(value));
    const picker = input.closest('.theme-color')?.querySelector('[data-theme-picker]');
    if (picker && value) picker.value = color(value);
    refreshThemePreview();
    renderCanvas();
    renderPageSelect();
    clearTimeout(editorState.saveTimer);
    editorState.saveTimer = setTimeout(persist, 500);
    if (final) {
      commit(editorState.editingBefore || clone(editorState.project));
      editorState.editingBefore = null;
      const view = scope === 'settings' ? target : responsiveValue(target, editorState.device);
      input.value = view[key];
      if (
        scope === 'section' &&
        ['kind', 'layout', 'cardSpan', 'backgroundType', 'semanticTag', 'anchor', 'name'].includes(key)
      )
        renderInspector();
      if (scope === 'element') {
        const spanInput = document.querySelector('[data-field="element.span"]');
        if (spanInput) {
          spanInput.max = responsiveValue(section(), editorState.device).layout === 'flow' ? 12 : 13 - view.col;
          spanInput.value = view.span;
        }
      }
      if (editorState.tab === 'layers') renderLeft();
    }
    // Choices that show or hide motion fields rebuild the panel; dragged values only redraw the curve.
    if (scope === 'element' && (key === 'animation' || Object.hasOwn(motionDefaults, key))) {
      if (final && ['animation', 'motionTrigger', 'motionEase', 'motionSplit'].includes(key)) renderInspector();
      else syncMotionControls(input.closest('#inspector') || document, target);
    }
    if (scope === 'settings' && Object.hasOwn(motionSettingDefaults, key))
      syncMotionSettingControls(input.closest('[data-theme-group="motion"]') || document, target);
    if (final && input.matches('[data-color-value]'))
      syncColorField(
        input.closest('[data-color-field]'),
        scope === 'element' ? responsiveValue(target, editorState.device)[key] : target[key],
        {writeValue: true}
      );
    if (
      final &&
      scope === 'element' &&
      [
        'textMode',
        'modelSrc',
        'mediaSrc',
        'imageDecorative',
        'imageCaptionEnabled',
        'textPaint',
        'textGradientType',
        'textOutline',
        'sliderArrows',
        'sliderDots',
        'sliderCaptionBackground',
        'sliderTextPaint',
        'galleryLayout',
        'galleryLightbox'
      ].includes(key)
    )
      renderInspector();
    if (
      final &&
      scope === 'element' &&
      ['shadowEnabled', 'textShadowEnabled', 'objectFit', 'mediaFrame', 'mediaRotation', 'fontSizeUnit'].includes(key)
    )
      renderInspector();
    if (final && scope === 'element' && ['mediaControls', 'mediaControlsStyle', 'formShowLabels'].includes(key))
      renderInspector();
    if (
      final &&
      scope === 'element' &&
      [
        'embedMode',
        'embedRatio',
        'iconShape',
        'iconLibrary',
        'iconVariant',
        'listIconLibrary',
        'listIconVariant',
        'listStyle'
      ].includes(key)
    ) {
      if (key.endsWith('Library') || key.endsWith('Variant'))
        Object.assign(target, normalizeIcon(target, key.startsWith('list') ? 'listIcon' : 'icon'));
      renderInspector();
      renderCanvas();
    }
    if (
      final &&
      ((scope === 'element' &&
        [
          'linePaint',
          'lineGradientMode',
          'framePaint',
          'frameGradientMode',
          'backgroundType',
          'containerColumns',
          'containerRows',
          'cellDirection'
        ].includes(key)) ||
        ((scope === 'element' || scope === 'section') &&
          ['frameEnabled', 'framePaint', 'frameGradientMode'].includes(key)))
    ) {
      const contentOpen = input.closest('[data-cell-content-options]')?.open;
      renderInspector();
      if (contentOpen) {
        const details = document.querySelector('[data-cell-content-options]');
        if (details) details.open = true;
      }
    }
    if (
      final &&
      scope === 'settings' &&
      /^(frame|buttonFrame|buttonHoverFrame)(Enabled|Paint|GradientMode)$/.test(key) &&
      editorState.tab === 'design-tools'
    )
      renderLeft();
    if (scope !== 'settings') markResponsiveControls(document.querySelector('#inspector'));
    syncSpacingControls(input.closest('.spacing-controls'));
  }

  return {renderInspector, decorateInspector, updateField};
}
