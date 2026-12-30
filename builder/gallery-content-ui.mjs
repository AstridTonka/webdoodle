import {t} from './i18n.mjs';
import {normalizeSlider, sliderPositions} from './slider.mjs';
import {galleryLayoutControls} from './gallery-ui.mjs';
import {galleryMediaAccept, galleryVideo, galleryPlayIcon} from './gallery-media.mjs';

export function galleryContentControls(input, {esc, activeIndex = 0}) {
  const e = {...input, ...normalizeSlider(input)},
    positionNames = [
      t('Oben links'),
      t('Oben mittig'),
      t('Oben rechts'),
      t('Mitte links'),
      t('Zentriert'),
      t('Mitte rechts'),
      t('Unten links'),
      t('Unten mittig'),
      t('Unten rechts')
    ];
  return (
    galleryLayoutControls(e) +
    `<div class="panel-section-label">${t('BILDER, VIDEOS & BESCHRIFTUNG')}</div><p class="small-note">${t('Bilder und Videos lassen sich in allen acht Ansichten mischen. Videos starten per Klick und pausieren beim Wechseln. MP4, WebM oder OGV · bis 200 MB je Video.')}</p><p class="small-note">${t('Bildausschnitte direkt auf der Leinwand ziehen oder mit Alt + Pfeiltasten verschieben. Titel, Text und Gestaltung findest du auch unter Stil.')}</p><label class="config-check"><input type="checkbox" data-field="element.sliderCaptions" ${e.sliderCaptions ? 'checked' : ''}> ${t('Beschriftungen anzeigen')}</label><label class="upload-button">${t('↑ Bilder / Videos hinzufügen')} (${e.slides.length}/100)<input type="file" data-gallery-upload data-upload="slides" data-target-id="${esc(e.id)}" accept="${galleryMediaAccept}" multiple hidden ${e.slides.length >= 100 ? 'disabled' : ''}></label>${e.slides.length > 1 ? `<div class="slide-order-tools"><span class="small-note">${t('Reihenfolge: Bilder in der Liste ziehen')}</span><button type="button" class="btn btn-outline" data-action="slider-shuffle" title="${t('Alle Bilder in eine zufällige Reihenfolge bringen (rückgängig mit Strg+Z)')}">${t('⤮ Mischen')}</button></div><label class="config-check"><input type="checkbox" data-field="element.galleryRandom" ${e.galleryRandom ? 'checked' : ''}> ${t('Bei jedem Seitenaufruf zufällig anordnen')}</label><p class="small-note">${t('Auf der Website und in der Vorschau. Im Editor bleibt die Reihenfolge der Liste.')}</p>` : ''}<div class="slider-slide-list">${e.slides
      .map((src, i) => {
        const c = e.slideCaptions[i],
          video = galleryVideo(e, i),
          label = video ? t('Video') : t('Bild'),
          field = (label, key, value, multiline = false) =>
            `<label class="field"><span>${label}</span>${multiline ? `<textarea data-slide-index="${i}" data-slide-field="${key}" rows="3">${esc(value)}</textarea>` : `<input data-slide-index="${i}" data-slide-field="${key}" value="${esc(value)}">`}</label>`;
        return `<details class="slider-slide-editor" data-slider-slide="${i}" ${i === activeIndex ? 'open' : ''}><summary draggable="true" data-slide-drag="${i}" title="${t('Ziehen, um die Reihenfolge zu ändern')}">${video ? (c.poster ? `<img src="${esc(c.poster)}" alt="">` : `<span class="gallery-editor-video" aria-hidden="true">${galleryPlayIcon}</span>`) : `<img src="${esc(src)}" alt="">`}<span>${label} ${i + 1}${video && c.fileName ? ` · ${esc(c.fileName)}` : ''}</span></summary><div class="slider-slide-body"><div class="slider-slide-actions"><button type="button" data-action="slider-show" data-index="${i}">${t('Anzeigen')}</button><button type="button" data-action="slider-replace" data-index="${i}">${t('Medium tauschen')}</button><button type="button" data-action="slider-up" data-index="${i}" aria-label="${t('{item} {n} nach oben', {item: label, n: i + 1})}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-action="slider-down" data-index="${i}" aria-label="${t('{item} {n} nach unten', {item: label, n: i + 1})}" ${i === e.slides.length - 1 ? 'disabled' : ''}>↓</button><button type="button" data-action="remove-slide" data-index="${i}" aria-label="${t('{item} {n} entfernen', {item: label, n: i + 1})}">×</button></div>${video ? `<label class="upload-button">${t('Vorschaubild wählen')}<input type="file" data-gallery-poster data-target-id="${esc(e.id)}" data-slide-id="${esc(c.id)}" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden></label><p class="small-note">${t('Ein Vorschaubild wird nach Möglichkeit aus dem Video erstellt. Du kannst es hier ersetzen. Der Browser muss den Video-Codec unterstützen.')}</p>` : ''}${field(t('Titel'), 'title', c.title)}${field(t('Beschreibung'), 'text', c.text, true)}${field(video ? 'Beschreibung des Videos' : 'Alternativtext des Bildes', 'alt', c.alt)}<label class="field"><span>${t('Textposition dieses Mediums')}</span><select data-slide-index="${i}" data-slide-field="position">${[['inherit', t('Von der Galerie übernehmen')], ...sliderPositions.map((value, index) => [value, positionNames[index]])].map(([value, label]) => `<option value="${value}" ${c.position === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div></details>`;
      })
      .join('')}</div>`
  );
}
