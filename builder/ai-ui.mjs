import {t} from './i18n.mjs';
import {createAIClient} from './ai-client.mjs';
import {buildLayout, layoutContext} from './ai-layout.mjs';
import {esc} from './core.mjs';
import {prepareLayoutReference, layoutReferenceAccept} from './ai-reference.mjs';
import {translationLanguages, prepareProjectTranslation, buildProjectTranslation} from './project-translation.mjs';

export const aiSidebarMarkup = () =>
  `<div class="palette-ai"><button type="button" data-action="ai-page"><span aria-hidden="true">✧</span><strong>${t('Seite mit KI erstellen')}</strong><small>${t('Aus Beschreibung oder Layoutbild')}</small></button><button type="button" data-action="ai-section"><span aria-hidden="true">✧</span><strong>${t('Abschnitt mit KI erstellen')}</strong><small>${t('Aus Idee oder Bildvorlage')}</small></button><button type="button" data-action="ai-translate"><span aria-hidden="true">⚑</span><strong>${t('Projekt übersetzen')}</strong><small>${t('Sprachkopie mit Flaggenwechsel')}</small></button></div>`;

export function createAIAssistant({
  openModal,
  getContext,
  onApply,
  getLayoutPreview,
  client = createAIClient(),
  prepareReference = prepareLayoutReference
}) {
  let controller,
    timeout,
    generation = 0,
    clearReference = () => {};
  const dismiss = () => {
    generation++;
    controller?.abort();
    controller = null;
    clearTimeout(timeout);
    clearReference();
    clearReference = () => {};
  };
  return {
    dismiss,
    open(initialMode = 'text') {
      dismiss();
      const context = getContext();
      let result = null,
        reference = null,
        referenceBusy = false,
        referenceError = '',
        referenceVersion = 0;
      const isLayout = mode => ['page', 'section'].includes(mode);
      openModal(`<form id="ai-assistant" class="standard-modal ai-assistant">
   <span class="modal-eyebrow">${t('DEINE IDEE. DEINE ELEMENTE.')}</span><h2>${t('Mit KI gestalten.')}</h2>
   <p>${t('Beschreibe deine Idee oder lade für ein Layout eine Bildvorlage hoch. Prüfe den Entwurf und füge ihn dann ein. Alle Elemente bleiben einzeln bearbeitbar.')}</p>
   <label class="field"><span>${t('Was möchtest du erzeugen?')}</span><select name="mode"><option value="page">${t('Ganze Seite mit unseren Elementen')}</option><option value="section">${t('Einzelnen Abschnitt mit unseren Elementen')}</option><option value="text">${t('Text')}</option><option value="image">${t('Bild')}</option><option value="translate">${t('Projekt übersetzen · Sprachkopie')}</option></select></label>
   <label class="field"><span>${t('Dein OpenAI-API-Key')}</span><input type="password" name="apiKey" autocomplete="off" spellcheck="false" placeholder="${client.hasKey() ? t('Für diese Sitzung hinterlegt') : t('API-Key eingeben')}"></label>
   <button type="button" class="text-button" data-ai-forget>${t('API-Key aus dieser Sitzung entfernen')}</button>
   <p class="small-note">${t('Der Key bleibt nur im Arbeitsspeicher und wird nie im Projekt oder Website-Export gespeichert. Anfragen gehen direkt an OpenAI und verursachen API-Kosten. Nutze diese Funktion in deinem eigenen lokalen Studio.')}</p>
   <label class="field"><span data-ai-prompt-label>${t('Deine Beschreibung')}</span><textarea name="prompt" required maxlength="12000" rows="5"></textarea></label>
   <section data-ai-translation-options hidden>
    <label class="field"><span>${t('Zielsprache')}</span><select name="translationLanguage">${translationLanguages.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select></label>
    <label class="field"><span>${t('Sprachflaggen anzeigen')}</span><select name="translationPosition"><option value="header">${t('Oben in der Kopfzeile')}</option><option value="footer">${t('Unten in der Fußzeile')}</option></select></label>
    <p class="small-note">${t('Die Ausgangsseiten bleiben erhalten. Alle Seiten werden einmalig dupliziert und übersetzt; Layout, Bilder und Medien bleiben gleich. Sprachkopien sind anschließend unter Seiten bearbeitbar und werden gemeinsam exportiert. Spätere Änderungen bitte je Sprache pflegen.')}</p>
    <p class="small-note">${t('Seiteninhalte, SEO, Menüpunkte, Galerie- und Formulartexte sowie eigene Kopf-/Fußzeilentexte werden an OpenAI gesendet. Beiträge, eingebettetes HTML, Texte in Bildern/Dateien und feste Systemmeldungen werden nicht übersetzt. Bitte das Ergebnis vor Veröffentlichung prüfen.')}</p>
   </section>
   <section class="ai-reference" data-ai-reference hidden aria-label="${t('Layoutbild als Vorlage')}">
    <strong>${t('Layoutbild als Vorlage · optional')}</strong>
    <label class="upload-button"><span data-ai-reference-upload-label>${t('Layoutbild hochladen')}</span><input type="file" data-ai-reference-upload accept="${layoutReferenceAccept}" aria-describedby="ai-reference-info ai-reference-status" hidden></label>
    <p class="small-note" id="ai-reference-info">${t('PNG, JPG oder WebP bis 10 MB. Der Bildaufbau dient als Vorlage; deine Projektfarben und Schriften bleiben erhalten. Bildbereiche werden als austauschbare Platzhalter angelegt.')}</p>
    <div class="ai-reference-preview" data-ai-reference-preview hidden><img data-ai-reference-image alt="${t('Vorschau der Layoutvorlage')}" hidden><div><span data-ai-reference-name></span><button type="button" class="text-button" data-ai-reference-remove>${t('Vorlage entfernen')}</button></div></div>
    <p class="small-note" id="ai-reference-status" data-ai-reference-status role="status" aria-live="polite"></p>
    <p class="small-note">${t('Die Vorlage bleibt nur in diesem Dialog und wird erst beim Generieren zusammen mit deiner Beschreibung an OpenAI gesendet. Sie wird nicht im Projekt gespeichert.')}</p>
   </section>
   <p class="small-note" data-ai-layout-note hidden>${t('Der Entwurf übernimmt deine Projektfarben und Schriften. Markenname, Projektbeschreibung, Sprache und Farbpalette werden zusammen mit deiner Beschreibung an OpenAI gesendet. Bilder werden als austauschbare Platzhalter angelegt.')}</p>
   <div data-ai-image-options hidden><div class="field-row"><label class="field"><span>${t('Bildformat')}</span><select name="size"><option value="1536x1024">${t('Querformat')}</option><option value="1024x1024">${t('Quadratisch')}</option><option value="1024x1536">${t('Hochformat')}</option></select></label><label class="field"><span>${t('Qualität')}</span><select name="quality"><option value="low">${t('Entwurf')}</option><option value="medium" selected>${t('Normal')}</option><option value="high">${t('Hoch')}</option></select></label></div><label class="field"><span>${t('Bildbeschreibung für Besucher (Alternativtext)')}</span><input name="alt" maxlength="500" placeholder="${t('Was zeigt das Bild?')}"></label></div>
   <details><summary>${t('Modelle anpassen')}</summary><label class="field"><span>${t('Text- und Layoutmodell (optional)')}</span><input name="textModel" placeholder="${'gpt-5.4-mini'}" pattern="[a-zA-Z0-9._:-]+"></label><label class="field"><span>${t('Bildmodell (optional)')}</span><input name="imageModel" placeholder="${'gpt-image-1.5'}" pattern="[a-zA-Z0-9._:-]+"></label><p class="small-note">${t('Leer lassen für das Standardmodell. Die Verfügbarkeit hängt von deinem OpenAI-Konto ab.')}</p></details>
   <button type="submit" class="btn btn-primary btn-wide" data-ai-generate>${t('Kostenpflichtig generieren')}</button>
   <button type="button" class="btn btn-outline" data-ai-cancel hidden>${t('Generierung abbrechen')}</button>
   <p data-ai-status role="status" aria-live="polite"></p>
   <div data-ai-result hidden>
    <p data-ai-translation-summary hidden></p>
    <label class="field" data-ai-text><span>${t('Ergebnis – vor dem Einfügen bearbeitbar')}</span><textarea name="resultText" rows="8"></textarea></label>
    <img data-ai-preview alt="${t('Vorschau des generierten Bildes')}" hidden style="max-width:100%;max-height:300px;object-fit:contain">
    <div data-ai-layout hidden>
     <p data-ai-layout-summary></p><ol data-ai-layout-sections></ol>
     <label class="field"><span>${t('Vorschaugröße')}</span><select name="layoutDevice"><option value="1120">${t('Desktop')}</option><option value="768">${t('Tablet')}</option><option value="390">${t('Mobil')}</option></select></label>
     <div class="ai-layout-preview"><iframe title="${t('KI-Layout-Vorschau')}" sandbox="" referrerpolicy="no-referrer" data-ai-layout-frame></iframe></div>
     <label class="field" data-ai-layout-name><span>${t('Name der neuen Seite')}</span><input name="layoutName" maxlength="60"></label>
     <label class="field"><span>${t('Entwurf einfügen')}</span><select name="placement"></select></label>
     <p class="small-note" data-ai-placement-note></p>
    </div>
    <label class="config-check" data-ai-replace-label hidden><input type="checkbox" name="replace"> ${t('Ausgewähltes Element ersetzen')}</label>
    <button type="button" class="btn btn-primary btn-wide" data-ai-apply>${t('Ergebnis einfügen')}</button>
   </div>
  </form>`);
      const form = document.querySelector('#ai-assistant'),
        status = form.querySelector('[data-ai-status]'),
        generate = form.querySelector('[data-ai-generate]'),
        cancel = form.querySelector('[data-ai-cancel]'),
        frame = form.querySelector('[data-ai-layout-frame]');
      const referenceInput = form.querySelector('[data-ai-reference-upload]'),
        referencePreview = form.querySelector('[data-ai-reference-preview]'),
        referenceImage = form.querySelector('[data-ai-reference-image]'),
        referenceStatus = form.querySelector('[data-ai-reference-status]'),
        referenceRemove = form.querySelector('[data-ai-reference-remove]');
      const resetResult = () => {
        result = null;
        form.querySelector('[data-ai-result]').hidden = true;
        frame.removeAttribute('srcdoc');
      };
      const syncReference = () => {
        const layout = isLayout(form.elements.mode.value);
        form.querySelector('[data-ai-reference]').hidden = !layout;
        referenceInput.disabled = !layout || Boolean(controller);
        referenceRemove.disabled = Boolean(controller);
        const translating = form.elements.mode.value === 'translate';
        form.elements.prompt.required = !translating && (!layout || !reference);
        form.elements.prompt.closest('.field').hidden = translating;
        form.querySelector('[data-ai-prompt-label]').textContent =
          layout && reference ? t('Zusätzliche Wünsche · optional') : t('Deine Beschreibung');
        form.elements.translationLanguage.disabled = Boolean(controller);
        form.elements.translationPosition.disabled = Boolean(controller);
        generate.disabled = Boolean(controller) || (layout && (referenceBusy || Boolean(referenceError)));
      };
      const discardReference = () => {
        referenceVersion++;
        reference = null;
        referenceBusy = false;
        referenceError = '';
        referenceInput.value = '';
        referenceImage.removeAttribute('src');
        referenceImage.hidden = true;
        referencePreview.hidden = true;
        referenceStatus.textContent = '';
        form.querySelector('[data-ai-reference-name]').textContent = '';
        form.querySelector('[data-ai-reference-upload-label]').textContent = t('Layoutbild hochladen');
        resetResult();
        syncReference();
      };
      clearReference = discardReference;
      referenceInput.addEventListener('change', async () => {
        if (controller) return;
        const file = referenceInput.files?.[0];
        referenceInput.value = '';
        if (!file) return;
        discardReference();
        const version = referenceVersion,
          requestGeneration = generation;
        referenceBusy = true;
        referencePreview.hidden = false;
        form.querySelector('[data-ai-reference-name]').textContent = String(file.name || t('Layoutbild')).slice(0, 250);
        referenceStatus.textContent = t('Layoutbild wird lokal vorbereitet …');
        syncReference();
        try {
          const prepared = await prepareReference(file);
          if (!form.isConnected || version !== referenceVersion || generation !== requestGeneration) return;
          reference = prepared;
          referenceImage.src = prepared.data;
          referenceImage.hidden = false;
          form.querySelector('[data-ai-reference-name]').textContent = prepared.name;
          form.querySelector('[data-ai-reference-upload-label]').textContent = t('Layoutbild austauschen');
          referenceStatus.textContent =
            t('Vorlage bereit. Du kannst zusätzliche Wünsche beschreiben oder direkt generieren.');
        } catch (error) {
          if (!form.isConnected || version !== referenceVersion || generation !== requestGeneration) return;
          referenceError = error.message;
          referenceStatus.textContent = error.message;
        } finally {
          if (form.isConnected && version === referenceVersion && generation === requestGeneration) {
            referenceBusy = false;
            syncReference();
          }
        }
      });
      referenceRemove.addEventListener('click', () => {
        if (!controller) discardReference();
      });
      const sizePreview = () => {
        const width = Number(form.elements.layoutDevice.value),
          available = frame.parentElement.clientWidth || Math.min(560, document.documentElement.clientWidth || 560),
          scale = Math.min(1, available / width);
        frame.style.width = width + 'px';
        frame.style.height = Math.ceil(440 / scale) + 'px';
        frame.style.transform = `scale(${scale})`;
      };
      const placement = () => {
        const value = form.elements.placement.value;
        form.querySelector('[data-ai-layout-name]').hidden = value !== 'new-page';
        form.querySelector('[data-ai-placement-note]').textContent =
          value === 'new-page'
            ? t('Der Entwurf wird als neue Seite angelegt.')
            : value === 'append'
              ? t('Die Abschnitte werden am Ende der aktuellen Seite ergänzt.')
              : value === 'replace-section'
                ? t('Der beim Öffnen ausgewählte Abschnitt wird ersetzt. Das lässt sich mit Rückgängig wiederherstellen.')
                : t('Alle Abschnitte der aktuellen Seite werden ersetzt. Das lässt sich mit Rückgängig wiederherstellen.');
      };
      const sync = () => {
        const mode = form.elements.mode.value,
          layout = isLayout(mode);
        form.querySelector('[data-ai-translation-options]').hidden = mode !== 'translate';
        form.querySelector('[data-ai-translation-summary]').hidden = true;
        form.querySelector('[data-ai-apply]').textContent =
          mode === 'translate' ? t('Sprachkopie hinzufügen') : t('Ergebnis einfügen');
        result = null;
        form.querySelector('[data-ai-result]').hidden = true;
        form.querySelector('[data-ai-image-options]').hidden = mode !== 'image';
        form.querySelector('[data-ai-layout-note]').hidden = !layout;
        frame.removeAttribute('srcdoc');
        status.textContent = '';
        form.elements.imageModel.disabled = mode !== 'image';
        form.elements.textModel.disabled = mode === 'image';
        form.elements.prompt.placeholder = layout
          ? t('z. B. Eine moderne Seite für ein Fotostudio mit zweispaltigem Einstieg, Leistungen, Galerie und Kontakt. Luftig, klar und mit unseren Projektfarben.')
          : mode === 'image'
            ? t('z. B. Eine sonnige Landschaft im Querformat')
            : t('z. B. Ein freundlicher Begrüßungstext für mein Fotostudio');
        form.elements.placement.innerHTML =
          mode === 'section'
            ? `<option value="append">${t('Abschnitt an aktueller Seite ergänzen')}</option>` +
              (context.sectionID ? `<option value="replace-section">${t('Ausgewählten Abschnitt ersetzen')}</option>` : '')
            : `<option value="new-page">${t('Als neue Seite anlegen')}</option><option value="append">${t('Abschnitte an aktueller Seite ergänzen')}</option><option value="replace-page">${t('Aktuelle Seite ersetzen')}</option>`;
        placement();
        syncReference();
      };
      form.elements.mode.value = ['page', 'section', 'text', 'image', 'translate'].includes(initialMode)
        ? initialMode
        : 'text';
      sync();
      form.elements.translationLanguage.value =
        translationLanguages.find(
          ([lang]) =>
            lang !== (context.project.settings.lang || 'de').split('-')[0] &&
            !context.project.localizations?.some(item => item.lang === lang)
        )?.[0] || 'en';
      for (const name of ['translationLanguage', 'translationPosition'])
        form.elements[name].addEventListener('change', resetResult);
      form.elements.mode.addEventListener('change', sync);
      form.elements.placement.addEventListener('change', placement);
      form.elements.layoutDevice.addEventListener('change', sizePreview);
      frame.addEventListener('load', sizePreview);
      form.querySelector('[data-ai-forget]').onclick = () => {
        dismiss();
        clearReference = discardReference;
        client.clear();
        form.elements.apiKey.value = '';
        form.elements.apiKey.placeholder = t('API-Key eingeben');
        form.elements.mode.disabled = false;
        syncReference();
        cancel.hidden = true;
        status.textContent = t('API-Key entfernt.');
      };
      cancel.onclick = () => controller?.abort();
      form.onsubmit = async event => {
        event.preventDefault();
        event.stopPropagation();
        if (controller || !form.reportValidity()) return;
        const currentGeneration = generation;
        try {
          const layoutMode = isLayout(form.elements.mode.value);
          if (layoutMode && referenceBusy) throw Error(t('Bitte warten, bis das Layoutbild vorbereitet ist.'));
          if (layoutMode && referenceError) throw Error(referenceError);
          if (
            form.elements.mode.value !== 'translate' &&
            !form.elements.prompt.value.trim() &&
            !(layoutMode && reference)
          )
            throw Error(t('Bitte beschreibe zuerst deine Idee oder lade ein Layoutbild hoch.'));
          if (form.elements.apiKey.value.trim()) {
            client.setKey(form.elements.apiKey.value);
            form.elements.apiKey.value = '';
            form.elements.apiKey.placeholder = t('Für diese Sitzung hinterlegt');
          }
          if (!client.hasKey()) throw Error(t('Bitte deinen OpenAI-API-Key eingeben.'));
          const mode = form.elements.mode.value,
            layout = isLayout(mode),
            request = new AbortController();
          const translation =
              mode === 'translate'
                ? prepareProjectTranslation(context.project, form.elements.translationLanguage.value)
                : null,
            translationSnapshot = translation ? JSON.stringify(context.project) : null,
            translationPosition = form.elements.translationPosition.value;
          controller = request;
          result = null;
          syncReference();
          form.elements.mode.disabled = true;
          cancel.hidden = false;
          form.querySelector('[data-ai-result]').hidden = true;
          status.textContent = layout
            ? reference
              ? t('Deine Bildvorlage wird als Layout aus unseren Elementen umgesetzt. Das kann einige Minuten dauern …')
              : t('Dein Layout wird aus unseren Elementen zusammengestellt. Das kann einige Minuten dauern …')
            : mode === 'image'
              ? t('Das Bild wird erzeugt. Das kann einige Minuten dauern …')
              : t('Dein Text wird geschrieben …');
          timeout = setTimeout(
            () => request.abort(),
            translation ? 600000 : layout || mode === 'image' ? 240000 : 90000
          );
          const options = {
            prompt: form.elements.prompt.value.trim(),
            model: form.elements[mode === 'image' ? 'imageModel' : 'textModel'].value.trim() || undefined,
            size: form.elements.size.value,
            quality: form.elements.quality.value,
            signal: request.signal
          };
          const raw = translation
            ? await client.translate({
                ...options,
                ...translation,
                onProgress: (done, total) => {
                  if (form.isConnected && generation === currentGeneration)
                    status.textContent = t('Projekt wird übersetzt · {done} von {total} Texten fertig …', {done, total});
                }
              })
            : layout
              ? await client.layout({
                  ...options,
                  scope: mode,
                  context: layoutContext(context.project, context.pageID),
                  ...(reference ? {referenceImage: reference.data} : {})
                })
              : await client[mode](options);
          if (!form.isConnected || request.signal.aborted || generation !== currentGeneration) return;
          const value = translation
            ? buildProjectTranslation(context.project, translation, raw, {position: translationPosition})
            : layout
              ? buildLayout(raw, context.project.settings, {scope: mode})
              : raw;
          result = {mode, value, ...(translation ? {translationSnapshot} : {})};
          form.elements.resultText.value = mode === 'text' ? value : '';
          const preview = form.querySelector('[data-ai-preview]');
          preview.hidden = mode !== 'image';
          if (mode === 'image') preview.src = value;
          form.querySelector('[data-ai-text]').hidden = mode !== 'text';
          form.querySelector('[data-ai-layout]').hidden = !layout;
          form.querySelector('[data-ai-result]').hidden = false;
          if (translation) {
            const summary = form.querySelector('[data-ai-translation-summary]');
            summary.hidden = false;
            summary.textContent = t('{count} übersetzte Seiten vorbereitet: {pages}. Nach dem Hinzufügen kannst du jede Seite prüfen, bearbeiten und die Änderung mit Rückgängig zurücknehmen.', {count: value.pages.length, pages: value.pages.map(page => page.name + ' (' + page.slug + '.html)').join(', ')});
          }
          if (layout) {
            form.elements.layoutName.value = value.name;
            form.querySelector('[data-ai-layout-summary]').textContent = value.description;
            form.querySelector('[data-ai-layout-sections]').innerHTML = value.sections
              .map(section => `<li>${esc(section.name)} · ${section.elements.length === 1 ? t('1 Element') : t('{count} Elemente', {count: section.elements.length})}</li>`)
              .join('');
            if (getLayoutPreview) frame.srcdoc = getLayoutPreview(value, context);
            sizePreview();
          }
          const replace =
            !layout && !translation && Boolean(mode === 'text' ? context.textTarget : context.imageTarget);
          form.querySelector('[data-ai-replace-label]').hidden = !replace;
          form.elements.replace.checked = replace;
          status.textContent = t('Fertig. Prüfe dein Ergebnis vor dem Einfügen.');
        } catch (error) {
          if (form.isConnected && generation === currentGeneration) {
            result = null;
            form.querySelector('[data-ai-result]').hidden = true;
            status.textContent =
              error.name === 'AbortError'
                ? t('Generierung abgebrochen oder Zeitlimit erreicht. Ein bereits gestarteter API-Auftrag kann trotzdem berechnet werden.')
                : error.message;
          }
        } finally {
          if (generation === currentGeneration) {
            controller = null;
            clearTimeout(timeout);
            if (form.isConnected) {
              syncReference();
              form.elements.mode.disabled = false;
              cancel.hidden = true;
            }
          }
        }
      };
      form.querySelector('[data-ai-apply]').onclick = () => {
        if (!result || controller) return;
        const value = result.mode === 'text' ? form.elements.resultText.value.trim() : result.value;
        if (!value) {
          status.textContent = t('Bitte einen Text eingeben.');
          return;
        }
        const apply = form.querySelector('[data-ai-apply]');
        apply.disabled = true;
        try {
          onApply({
            ...result,
            value,
            alt: form.elements.alt.value.trim(),
            replace: form.elements.replace.checked,
            placement: form.elements.placement.value,
            name: form.elements.layoutName.value.trim(),
            context
          });
        } catch (error) {
          status.textContent = error.message;
          apply.disabled = false;
        }
      };
    }
  };
}
