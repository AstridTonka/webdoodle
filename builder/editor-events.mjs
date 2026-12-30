import {t} from './i18n.mjs';
// Editor input, changes, forms and keyboard shortcuts.
// Moved out of app.mjs: the code is unchanged, dependencies come in through the context.
import {filterFontPicker, handleFontPickerKeydown} from './font-picker.mjs';
import {clone, uid, webUrl, clamp, templateSections} from './core.mjs';
import {contentUploadType} from './content-actions.mjs';
import {projectElements, inspectModel, fileType} from './file-media.mjs';
import {isContainer} from './layout-containers.mjs';
import {setResponsive} from './responsive.mjs';
import {prepareImage, readData, uploadSummary} from './media.mjs';
import {prepareGalleryFiles, applyGalleryFiles} from './gallery-upload.mjs';
import {prepareVideoPoster, galleryVideo} from './gallery-media.mjs';
import {normalizeSlider} from './slider.mjs';
import {videoURL} from './section-background.mjs';
import {pageBackgroundImageKeys} from './page-background.mjs';
import {customFontKey, fontFamilyName, isVariableFont} from './custom-fonts.mjs';
import {pageSEOFromForm} from './page-seo-ui.mjs';
import {applyTextElementOptions} from './text-element-options.mjs';
import {wizardSteps} from './wizard.mjs';
import {customizeNavigation} from './navigation-editor.mjs';
import {isEditingTarget} from './editor-selection.mjs';

export function createEditorEvents(context) {
  const {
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
  } = context;

  const onInput = event => {
    if (event.target.matches('[data-slide-field]')) {
      updateSlideCaption(event.target);
      return;
    }
    if (event.target.closest('[data-gradient-editor]')) return;
    if (event.target.matches('[data-color-format],[data-color-alpha],[data-color-hsv],[data-color-code],[data-theme-picker]')) return;
    if (event.target.matches('[data-color-value]') && !event.target.checkValidity()) return;
    if (event.target.matches('[data-heading-level]')) {
      if (event.target.closest('#wizard-form')) editorState.wizard.headingLevel = event.target.value;
      else editorState.designHeadingLevel = event.target.value;
      refreshThemePreview();
      return;
    }
    if (event.target.matches('[data-font-search]')) {
      filterFontPicker(event.target);
      return;
    }
    if (event.target.closest('#wizard-form') && !event.target.matches('[type=file]')) {
      const previousShape = editorState.wizard.settings.buttonShape;
      collectWizard();
      if (event.target.name === 'buttonShape' && event.target.value === 'individual' && previousShape !== 'individual')
        initializeButtonCorners(editorState.wizard.settings, previousShape);
      if (/^buttonRadius(TopLeft|TopRight|BottomRight|BottomLeft)(Unit)?$/.test(event.target.name)) {
        editorState.wizard.settings.buttonShape = 'individual';
        const shape = modalRoot.querySelector('[name="buttonShape"]');
        if (shape) shape.value = 'individual';
      }
      if (['buttonRadius', 'buttonRadiusUnit'].includes(event.target.name)) {
        editorState.wizard.settings.buttonShape = 'custom';
        const shape = modalRoot.querySelector('[name="buttonShape"]');
        if (shape) shape.value = 'custom';
      }
      refreshThemePreview();
      return;
    }
    if (event.target.id === 'element-search') {
      editorState.search = event.target.value;
      const start = event.target.selectionStart;
      renderLeft();
      const input = document.querySelector('#element-search');
      input.focus();
      input.setSelectionRange(start, start);
      return;
    }
    if (event.target.matches('[data-field]')) {
      if (!editorState.editingBefore) editorState.editingBefore = clone(editorState.project);
      updateField(event.target);
    }
  };

  const onChange = async event => {
    const input = event.target;
    if (input.matches('#form-delivery-form [name=formDeliveryMode],#form-delivery-form [name=formCaptcha]')) {
      exportUI.syncDeliveryDialog();
      return;
    }
    if (input.matches('[data-content-upload]')) {
      const file = input.files?.[0],
        kind = input.dataset.contentUpload,
        id = input.dataset.targetId;
      input.value = '';
      if (!file) return;
      if (editorState.uploadBusy) {
        toast(t('Bitte den laufenden Upload abwarten.'));
        return;
      }
      const reference = editorState.project;
      editorState.uploadBusy = true;
      try {
        const mime = await contentUploadType(file, kind),
          ref = await assetStore.put(file, mime),
          target = projectElements(editorState.project).find(e => e.id === id);
        if (editorState.project !== reference || !target) return;
        mutate(() =>
          Object.assign(
            target,
            kind === 'document'
              ? {documentSrc: ref, documentFileName: file.name, documentFileSize: file.size, embedMode: 'pdf'}
              : {downloadSrc: ref, downloadFileName: file.name, downloadFileSize: file.size}
          )
        );
        toast(t('Datei gespeichert. Sie wird mit der Website exportiert.'));
      } catch (error) {
        toast(error.message);
      } finally {
        editorState.uploadBusy = false;
      }
      return;
    }
    if (input.matches('[data-slide-field]')) {
      updateSlideCaption(input, true);
      return;
    }
    if (
      input.closest('#wizard-form') &&
      /^(frame|buttonFrame|buttonHoverFrame)(Enabled|Paint|GradientMode)$/.test(input.name)
    ) {
      collectWizard();
      renderWizard();
      return;
    }
    if (input.matches('[data-container-preset]')) {
      if (input.value && isContainer(element()))
        mutate(() => {
          const weights = input.value.split(',').map(Number);
          setResponsive(element(), editorState.device, 'containerColumns', weights.length);
          setResponsive(element(), editorState.device, 'containerWeights', weights);
        });
      return;
    }
    if (input.closest('[data-gradient-editor]')) return;
    if (input.matches('[data-color-format],[data-color-alpha],[data-color-hsv],[data-color-code],[data-theme-picker]')) return;
    if (input.matches('[data-field]')) {
      updateField(input, true);
      return;
    }
    if (input.id === 'page-select') {
      switchPage(input.value);
      return;
    }
    if (input.id === 'project-import') {
      const file = input.files?.[0];
      if (!file) return;
      input.value = '';
      await importProjectFile(file);
      return;
    }
    if (input.matches('[data-gallery-upload],[data-gallery-poster]')) {
      const files = [...(input.files || [])],
        targetId = input.dataset.targetId,
        slideId = input.dataset.slideId,
        posterUpload = input.hasAttribute('data-gallery-poster');
      input.value = '';
      if (!files.length) return;
      if (editorState.uploadBusy) {
        toast(t('Bitte den laufenden Upload abwarten.'));
        return;
      }
      const reference = editorState.project,
        target = projectElements(editorState.project).find(e => e.id === targetId);
      if (target?.type !== 'slider') return;
      const index = slideId ? target.slideCaptions.findIndex(c => c.id === slideId) : -1,
        oldSource = target.slides[index],
        oldPoster = target.slideCaptions[index]?.poster,
        oldKind = target.slideCaptions[index]?.kind;
      if (slideId && index < 0) {
        toast(t('Das ausgewählte Medium wurde entfernt.'));
        return;
      }
      const count = slideId ? 1 : Math.min(files.length, 100 - target.slides.length);
      if (!count) {
        toast(t('Die Galerie enthält bereits 100 Medien.'));
        return;
      }
      editorState.uploadBusy = true;
      uploadProgress.start(count, posterUpload ? t('Vorschaubild verarbeiten') : t('Galerie-Medien verarbeiten'));
      try {
        const settings = reference.settings,
          entries = posterUpload
            ? [
                {
                  src: (
                    await prepareImage(files[0], {
                      kind: 'photo',
                      maxWidth: settings.imageMaxWidth,
                      quality: settings.imageQuality
                    })
                  ).data
                }
              ]
            : await prepareGalleryFiles(files.slice(0, count), {
                settings,
                put: (file, mime) => assetStore.put(file, mime),
                prepareImage,
                preparePoster: file => prepareVideoPoster(file, {document, URL: window.URL}),
                onProgress: (done, name) => uploadProgress.update(done, name)
              });
        if (editorState.project !== reference) {
          toast(t('Das Projekt wurde während des Uploads gewechselt. Bitte erneut wählen.'));
          return;
        }
        const current = projectElements(editorState.project).find(e => e.id === targetId),
          currentIndex = slideId ? current?.slideCaptions.findIndex(c => c.id === slideId) : -1;
        if (!current) return;
        if (
          slideId &&
          (currentIndex < 0 ||
            current.slides[currentIndex] !== oldSource ||
            (posterUpload &&
              (current.slideCaptions[currentIndex].poster !== oldPoster || !galleryVideo(current, currentIndex))))
        ) {
          toast(
            oldKind === 'video'
              ? t('Das ausgewählte Medium wurde inzwischen entfernt oder ersetzt. Es wurde kein anderes Medium überschrieben.')
              : t('Das ausgewählte Medium wurde inzwischen entfernt oder ersetzt. Es wurde kein anderes Bild überschrieben.')
          );
          return;
        }
        mutate(() => {
          if (posterUpload) current.slideCaptions[currentIndex].poster = entries[0].src;
          else sliderIndices.set(current.id, applyGalleryFiles(current, entries, {replaceId: slideId}));
          Object.assign(current, normalizeSlider(current));
        });
        toast(
          posterUpload
            ? t('Vorschaubild übernommen.')
            : entries.length === 1
              ? t('1 Medium übernommen. Videos werden im ZIP mitgeliefert.')
              : t('{count} Medien übernommen. Videos werden im ZIP mitgeliefert.', {count: entries.length})
        );
      } catch (error) {
        toast(error.message);
      } finally {
        editorState.uploadBusy = false;
        uploadProgress.finish();
      }
      return;
    }
    if (input.dataset.fileMedia) {
      const kind = input.dataset.fileMedia,
        file = input.files?.[0],
        targetId = input.dataset.targetId;
      input.value = '';
      if (!file) return;
      if (editorState.uploadBusy) {
        toast(t('Bitte den laufenden Upload abwarten.'));
        return;
      }
      const reference = editorState.project,
        target = projectElements(editorState.project)
          .find(e => e.id === targetId);
      if (!target) return;
      editorState.uploadBusy = true;
      try {
        const info = kind === 'model' ? await inspectModel(file) : {mime: fileType(file, kind)},
          ref = await assetStore.put(file, info.mime);
        if (
          editorState.project !== reference ||
          !projectElements(editorState.project).includes(target)
        )
          return;
        mutate(() => {
          if (kind === 'model')
            Object.assign(target, {
              modelSrc: ref,
              modelFileName: file.name,
              modelFileSize: file.size,
              modelAnimations: info.animations,
              modelAnimationName: ''
            });
          else Object.assign(target, {mediaSrc: ref, mediaFileName: file.name, mediaFileSize: file.size});
        });
        toast(t('Datei lokal gespeichert. Sie wird im ZIP unter Medien mitgeliefert.'));
      } catch (error) {
        toast(error.message);
      } finally {
        editorState.uploadBusy = false;
      }
      return;
    }
    if (input.dataset.sectionUpload) {
      const key = input.dataset.sectionUpload,
        id = input.dataset.sectionId,
        files = [...(input.files || [])];
      input.value = '';
      if (!files.length) return;
      if (editorState.uploadBusy) {
        toast(t('Bitte den laufenden Upload abwarten.'));
        return;
      }
      const reference = editorState.project,
        device = editorState.device,
        target = backgroundTargets().find(section => section.id === id);
      if (!target || !['backgroundImage', 'backgroundPoster', 'backgroundVideo', 'backgroundSlides'].includes(key))
        return;
      editorState.uploadBusy = true;
      try {
        let values;
        if (key === 'backgroundVideo') {
          const file = files[0];
          if (file.size > 50 * 1024 * 1024 || !/^video\/(mp4|webm)$/.test(file.type))
            throw new Error(t('Bitte ein MP4- oder WebM-Video bis 50 MB wählen.'));
          const data = await readData(file);
          if (!videoURL(data)) throw new Error(t('Das Video konnte nicht gelesen werden.'));
          values = [data];
        } else {
          const count = key === 'backgroundSlides' ? 20 - target.backgroundSlides.length : 1;
          if (count <= 0) throw new Error(t('Maximal 20 Hintergrundbilder.'));
          values = [];
          for (const file of files.slice(0, count)) {
            const result = await prepareImage(file, {
              kind: file.type === 'image/svg+xml' ? 'logo' : 'photo',
              maxWidth: editorState.project.settings.imageMaxWidth,
              quality: editorState.project.settings.imageQuality
            });
            values.push(result.data);
          }
        }
        if (editorState.project !== reference || !backgroundTargets().includes(target)) return;
        mutate(() => {
          if (key === 'backgroundSlides') target.backgroundSlides.push(...values);
          else if (key === 'backgroundImage') setResponsive(target, device, key, values[0]);
          else target[key] = values[0];
        });
        toast(key === 'backgroundVideo' ? t('Video hinterlegt.') : t('Hintergrundbilder übernommen.'));
      } catch (error) {
        toast(error.message);
      } finally {
        editorState.uploadBusy = false;
      }
      return;
    }
    if (input.dataset.upload) {
      const wizardUpload = input.dataset.upload.startsWith('wizard-'),
        kind = input.dataset.upload.replace(/^wizard-/, ''),
        files = [...(input.files || [])];
      input.value = '';
      if (!files.length) return;
      if (editorState.uploadBusy) {
        toast(t('Bitte den laufenden Upload abwarten.'));
        return;
      }
      editorState.uploadBusy = true;
      if (wizardUpload) collectWizard();
      const draft = editorState.wizard,
        projectRef = editorState.project,
        settings = wizardUpload ? draft?.settings : editorState.project.settings,
        targetId = input.dataset.targetId || editorState.selected,
        slideIndex = input.dataset.slideIndex,
        uploadDevice = editorState.device;
      if (!settings) {
        editorState.uploadBusy = false;
        return;
      }
      try {
        if (kind === 'font') {
          const added = [];
          for (const file of files) {
            if (!/\.(woff2?|ttf|otf)$/i.test(file.name) || file.size > 2 * 1024 * 1024)
              throw new Error(t('Bitte WOFF-, WOFF2-, TTF- oder OTF-Dateien mit jeweils höchstens 2 MB wählen.'));
            const bytes = new Uint8Array(await file.arrayBuffer()),
              signature = String.fromCharCode(...bytes.slice(0, 4)),
              format =
                {wOFF: 'woff', wOF2: 'woff2', OTTO: 'otf'}[signature] ||
                (bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0 ? 'ttf' : '');
            if (!format) throw new Error(t('Eine der Dateien ist keine gültige Schriftdatei.'));
            const data = await readData(file),
              sfnt = ['ttf', 'otf'].includes(format),
              variable = sfnt && isVariableFont(bytes);
            added.push({
              id: uid(),
              name: (sfnt && fontFamilyName(bytes, {variable})) || file.name.replace(/\.(woff2?|ttf|otf)$/i, ''),
              data: `data:font/${format};base64,${data.split(',')[1]}`,
              ...(variable ? {variable: true} : {})
            });
          }
          const apply = () => {
            settings.customFonts = [...(settings.customFonts || []), ...added];
            settings.font = customFontKey(added[0].id);
          };
          if (wizardUpload) {
            if (editorState.wizard !== draft) return;
            apply();
            renderWizard();
          } else {
            if (editorState.project !== projectRef) return;
            mutate(apply);
          }
          toast(added.length === 1 ? t('1 eigene Schrift eingebettet.') : t('{count} eigene Schriften eingebettet.', {count: added.length}));
          return;
        }
        const globalAsset = ['logo', 'favicon', ...pageBackgroundImageKeys, 'surroundImage', 'cookieNoticeImage'].includes(kind);
        const target = projectElements(editorState.project)
          .find(e => e.id === targetId);
        if (!globalAsset && !target) return;
        const replacement =
          slideIndex !== undefined
            ? {id: target?.slideCaptions?.[Number(slideIndex)]?.id, source: target?.slides?.[Number(slideIndex)]}
            : null;
        if (replacement && !replacement.id) {
          toast(t('Das zu ersetzende Bild ist nicht mehr vorhanden. Bitte erneut auswählen.'));
          return;
        }
        const count = kind === 'slides' ? Math.min(files.length, Math.max(0, 100 - target.slides.length)) : 1;
        if (!count) {
          toast(t('Die Bildergalerie enthält bereits 100 Bilder.'));
          return;
        }
        uploadProgress.start(count, count === 1 ? t('Bild verarbeiten') : t('Bilder verarbeiten'));
        const results = [];
        for (const file of files.slice(0, count)) {
          uploadProgress.update(results.length, file.name || t('Bild'));
          try {
            results.push(
              await prepareImage(file, {
                kind:
                  kind === 'favicon' ? 'favicon' : kind === 'logo' || file.type === 'image/svg+xml' ? 'logo' : 'photo',
                maxWidth: settings.imageMaxWidth,
                quality: settings.imageQuality
              })
            );
          } catch (error) {
            throw new Error((file.name ? file.name + ': ' : '') + error.message);
          }
          uploadProgress.update(results.length, file.name || t('Bild'));
        }
        if (wizardUpload) {
          if (editorState.wizard !== draft) return;
          draft.settings[kind] = results[0].data;
          renderWizard();
        } else {
          if (editorState.project !== projectRef) {
            toast(t('Das Projekt wurde während des Uploads gewechselt. Bitte das Bild erneut wählen.'));
            return;
          }
          const currentTarget = projectElements(editorState.project)
            .find(e => e.id === targetId);
          if (!globalAsset && !currentTarget) return;
          const replacementIndex = replacement
            ? currentTarget?.slideCaptions?.findIndex(caption => caption.id === replacement.id)
            : -1;
          if (replacement && (replacementIndex < 0 || currentTarget.slides[replacementIndex] !== replacement.source)) {
            toast(
              t('Das ausgewählte Bild wurde während des Uploads entfernt oder ersetzt. Es wurde kein anderes Bild überschrieben.')
            );
            return;
          }
          mutate(() => {
            if (globalAsset) editorState.project.settings[kind] = results[0].data;
            else if (replacement) currentTarget.slides[replacementIndex] = results[0].data;
            else if (kind === 'slides')
              currentTarget.slides.push(...results.map(r => r.data).slice(0, 100 - currentTarget.slides.length));
            else if (kind === 'textImage') setResponsive(currentTarget, uploadDevice, 'textImage', results[0].data);
            else if (kind === 'hoverSrc') currentTarget.hoverSrc = results[0].data;
            else if (kind === 'poster') currentTarget.poster = results[0].data;
            else if (currentTarget.type === 'image' && uploadDevice !== 'desktop' && currentTarget.src)
              setResponsive(currentTarget, uploadDevice, 'src', results[0].data);
            else currentTarget.src = results[0].data;
            if (currentTarget?.type === 'slider') Object.assign(currentTarget, normalizeSlider(currentTarget));
          });
        }
        toast(uploadSummary(results));
      } catch (error) {
        toast(error.message);
      } finally {
        editorState.uploadBusy = false;
        uploadProgress.finish();
      }
    }
  };

  const onSubmit = event => {
    if (event.target.id === 'page-edit-form') {
      event.preventDefault();
      const target = editorState.project.pages.find(p => p.id === event.target.dataset.pageId);
      if (!target) return;
      const data = new FormData(event.target),
        slug = String(data.get('slug')).toLowerCase();
      if (
        !/^[a-z0-9-]{1,60}$/.test(slug) ||
        editorState.project.pages.some(p => p.id !== target.id && p.slug === slug)
      ) {
        toast(t('Bitte einen eindeutigen Dateinamen aus Kleinbuchstaben, Zahlen und Bindestrichen wählen.'));
        return;
      }
      if (!event.target.reportValidity()) return;
      const seo = pageSEOFromForm(event.target);
      mutate(() => {
        target.name = String(data.get('name')).trim().slice(0, 60) || target.name;
        if (target.slug !== 'index') target.slug = slug;
        target.seo = seo;
      });
      const afterSave = event.target.structureReturn;
      closeModal();
      afterSave?.();
      toast(t('Seite, SEO und Navigationsziele aktualisiert.'));
      return;
    }
    if (event.target.id === 'element-config-form') {
      event.preventDefault();
      const form = event.target,
        data = new FormData(form),
        target = projectElements(editorState.project)
          .find(e => e.id === form.dataset.elementId);
      if (!target) return;
      mutate(() => {
        for (const key of ['fieldName', 'placeholder', 'options', 'title', 'label', 'text', 'quoteSource'])
          if (data.has(key)) {
            target[key] = String(data.get(key)).slice(0, 12000);
            if (target.richText) delete target.richText[key];
          }
        if (data.has('mediaSrc')) target.mediaSrc = webUrl(data.get('mediaSrc'));
        if (form.elements.namedItem('required')) target.required = data.has('required');
        if (data.has('value')) target.value = clamp(data.get('value'), 0, 100, 60);
        applyTextElementOptions(target, data);
      });
      closeModal();
      return;
    }
    if (event.target.id === 'wizard-form') {
      event.preventDefault();
      if (editorState.uploadBusy) {
        toast(t('Das Bild wird noch verarbeitet. Bitte kurz warten.'));
        return;
      }
      collectWizard();
      if (editorState.wizard.startup) {
        editorState.wizard.startup = false;
        if (!editorState.wizard.settings.title) editorState.wizard.settings.title = editorState.wizard.settings.brand;
      }
      if (editorState.wizard.step < wizardSteps - 1) {
        editorState.wizard.step++;
        renderWizard();
        return;
      }
      applyWizard();
    }
    if (event.target.id === 'page-form') {
      event.preventDefault();
      const form = event.target;
      if (!form.reportValidity()) return;
      const data = new FormData(form),
        name = String(data.get('name')).trim();
      if (!name) {
        form.elements.namedItem('name').setCustomValidity(t('Bitte einen Seitennamen eingeben.'));
        form.reportValidity();
        return;
      }
      const slug = String(data.get('slug')).trim();
      if (!/^[a-z0-9-]{1,60}$/.test(slug) || editorState.project.pages.some(p => p.slug === slug)) {
        toast(t('Bitte einen eindeutigen Dateinamen aus Kleinbuchstaben, Zahlen und Bindestrichen wählen.'));
        return;
      }
      if (editorState.project.pages.length >= 30) {
        toast(t('Maximal 30 Seiten pro Projekt.'));
        return;
      }
      mutate(() => {
        if (data.has('showHeader')) editorState.project.settings.siteHeaderEnabled = true;
        if (!data.has('inNavigation')) customizeNavigation(editorState.project);
        const p = {id: uid(), name: name.slice(0, 60), slug, sections: templateSections(String(data.get('template')))};
        editorState.project.pages.push(p);
        if (data.has('inNavigation') && editorState.project.navigation.mode === 'custom')
          editorState.project.navigation.items.push({
            id: uid(),
            type: 'page',
            pageId: p.id,
            sectionId: '',
            href: '',
            label: '',
            appearance: 'link',
            newTab: false
          });
        editorState.pageId = p.id;
        editorState.sectionId = p.sections[0]?.id;
        editorState.selected = null;
        editorState.tab = data.get('fromNavigation') ? 'navigation' : 'pages';
      });
      closeModal();
      toast(t('Neue Seite angelegt.'));
    }
  };

  const onKeydown = event => {
    if (event.defaultPrevented || event.isComposing) return;
    const preferences = document.querySelector('[data-action="preferences"][aria-expanded="true"]');
    if (preferences && event.key === 'Escape' && !modalRoot.firstElementChild) {
      preferences.setAttribute('aria-expanded', 'false');
      preferences.focus();
      return;
    }
    const saveMenu = document.querySelector('.header-save-menu');
    if (event.key === 'Escape' && saveMenu?.open) {
      event.preventDefault();
      saveMenu.open = false;
      saveMenu.querySelector('summary').focus();
      return;
    }
    if (handleFontPickerKeydown(event)) return;
    if (editorState.wizard && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      backupUI.saveProject(event.shiftKey);
      return;
    }
    // Advancing the wizard requires activating its button, never implicit submission.
    if (event.key === 'Enter' && event.target.closest('#wizard-form') && event.target.matches('input:not([type=file]),select')) {
      if (!event.isComposing) event.preventDefault();
      return;
    }
    if (event.key === 'Escape') {
      if (modalRoot.innerHTML) closeModal(false, {byUser: true});
      else {
        editorState.selected = null;
        editorState.sectionSelected = false;
        editorState.cellSelected = false;
        editorState.activeContainerCell = null;
        syncSelection();
        renderInspector();
      }
      return;
    }
    if (modalRoot.innerHTML) {
      if (event.key === 'Tab') {
        const focusable = [
          ...modalRoot.querySelectorAll('button,input,select,textarea,a[href],iframe,summary,[tabindex]')
        ].filter(
          el =>
            el.tabIndex >= 0 &&
            !el.matches(':disabled') &&
            el.offsetParent !== null &&
            // Contents of a closed “details” cannot be focused, only its heading.
            !(el.matches('summary') ? el.parentElement.parentElement : el.parentElement).closest('details:not([open])')
        );
        const first = focusable[0],
          last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
      return;
    }
    const inspectorTab = event.target.closest('[data-inspector-tab]');
    if (inspectorTab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const tabs = [...inspectorTab.parentElement.querySelectorAll('[role="tab"]')],
        index = tabs.indexOf(inspectorTab);
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? tabs.length - 1
            : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      switchInspectorTab(tabs[next].dataset.inspectorTab);
      tabs[next].focus();
      return;
    }
    const typing = isEditingTarget(event);
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      backupUI.saveProject(event.shiftKey);
    }
    if (!typing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undo(event.shiftKey);
    }
    if (!typing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      undo(true);
    }
    if (
      !typing &&
      // Only Entf removes the selection; Backspace deletes text only.
      event.key === 'Delete' &&
      (editorState.selected || editorState.sectionSelected)
    ) {
      event.preventDefault();
      removeSelected();
    }
    if (!typing && event.key === '/') {
      event.preventDefault();
      editorState.tab = 'elements';
      renderLeft();
      document.querySelector('#element-search')?.focus();
    }
  };

  return {onInput, onChange, onSubmit, onKeydown};
}
