import {t} from './i18n.mjs';
// Page dialogs: create a new page, edit a page with its SEO details, confirm a question.
import {esc} from './core.mjs';
import {bindPageAddressForm} from './page-address.mjs';
import {pageSEOControls, bindPageSEOForm} from './page-seo-ui.mjs';

export function createPageDialogs({document, modalRoot, getProject, openModal, closeModal, button, field}) {
  function filenameControls(slug, home = false) {
    const input = field(
      t('Dateiname (ohne .html)'),
      'slug',
      slug,
      'text',
      `required pattern="[a-z0-9-]+" maxlength="60" aria-describedby="page-slug-note" placeholder="${t('z. B. ueber-uns')}" ${home ? 'readonly' : ''}`
    );
    const help = home
      ? `<p class="small-note" id="page-slug-note">${t('Die Startseite bleibt unter index.html erreichbar.')}</p>`
      : `<div class="page-filename-help"><p class="small-note" id="page-slug-note" data-page-slug-note></p><button type="button" class="btn btn-quiet" data-page-slug-auto>${t('Aus Seitennamen erzeugen')}</button></div>`;
    return input + help;
  }

  function addPage(template, fromNavigation = false) {
    const exampleName =
      {studio: t('Kreativstudio'), portfolio: 'Portfolio', business: t('Unternehmen')}[template] || t('Über uns');
    openModal(
      `<form id="page-form" class="standard-modal"><span class="modal-eyebrow">${t('RAUM FÜR MEHR')}</span><h2>${t('Eine neue Seite')}<span>.</span></h2>` +
        `<p>${template ? t('Die Vorlage wird mit deinen globalen Farben und Schriften eingefügt.') : t('Starte mit einer leeren Leinwand.')}</p>` +
        field(t('Name der Seite'), 'name', '', 'text', `required maxlength="60" placeholder="${esc(t('z. B. {name}', {name: exampleName}))}"`) +
        filenameControls('') +
        `<label class="nav-check"><input type="checkbox" name="inNavigation" checked>${t('Zur Navigation hinzufügen')}</label>` +
        (getProject().settings.siteHeaderEnabled === false
          ? `<div class="page-menu-note"><p>${t('Dein Menü ist gerade ausgeblendet.')}</p><label class="nav-check"><input type="checkbox" name="showHeader">${t('Kopfzeile anzeigen')}</label></div>`
          : '') +
        `<input type="hidden" name="fromNavigation" value="${fromNavigation ? '1' : ''}">` +
        `<input type="hidden" name="template" value="${template || 'blank'}">` +
        `<button type="submit" class="btn btn-primary btn-wide">${t('Seite anlegen →')}</button></form>`
    );
    bindPageAddressForm(modalRoot.querySelector('#page-form'), getProject().pages, {automatic: true});
  }

  // afterSave: optional callback that returns to the structure planner.
  function editPage(id, afterSave, {back: backLabel = t('← Zurück zur Struktur')} = {}) {
    const project = getProject();
    const p = project.pages.find(p => p.id === id);
    if (!p) return;
    openModal(
      `<form id="page-edit-form" data-page-id="${esc(p.id)}" class="standard-modal"><span class="modal-eyebrow">${t('SEITE BEARBEITEN')}</span><h2>${t('Seite, SEO & KI')}</h2>` +
        field(t('Seitenname'), 'name', p.name, 'text', 'required maxlength="60"') +
        filenameControls(p.slug, p.slug === 'index') +
        `<p class="small-note">${t('Navigationslinks zur Seite und ihren Abschnitten werden automatisch aktualisiert. Eigene Beschriftungen bleiben erhalten.')}</p>` +
        pageSEOControls(p, project.settings) +
        `<button type="submit" class="btn btn-primary btn-wide">${t('Änderungen übernehmen')}</button></form>`,
      'page-seo-modal'
    );
    const form = modalRoot.querySelector('#page-edit-form');
    form.structureReturn = afterSave;
    if (afterSave) {
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'text-button';
      back.textContent = backLabel;
      back.onclick = afterSave;
      form.prepend(back);
    }
    bindPageAddressForm(form, project.pages, {pageId: p.id});
    bindPageSEOForm(form, p, project.settings);
  }

  function confirm(title, text, callback) {
    openModal(
      `<div class="standard-modal"><span class="modal-eyebrow">${t('KURZ INNEHALTEN')}</span><h2>${esc(title)}</h2><p>${esc(text)}</p>` +
        `<div class="export-actions">${button('close-modal', t('Abbrechen'), 'btn btn-outline')}<button type="button" id="confirm-action" class="btn btn-primary">${t('Bestätigen')}</button></div></div>`
    );
    modalRoot.querySelector('#confirm-action').onclick = () => {
      closeModal();
      callback();
    };
  }

  return {addPage, editPage, confirm};
}
