import {t} from './i18n.mjs';
import {esc} from './core.mjs';
import {transferSection, transferElement} from './page-transfer.mjs';

// Dialog “To another page”: copy or move the selected section or element to another page.
export function createPageTransferUI({editorState, modalRoot, openModal, closeModal, button, mutate, toast, page, section, element, makeSection}) {
  const sectionOptions = target =>
    `<option value="">${t('Neuer Abschnitt am Ende')}</option>` +
    target.sections.map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');

  function run(kind, source, move) {
    const form = modalRoot.querySelector('[data-page-transfer]'),
      toPageId = form.querySelector('[data-transfer-page]').value,
      toSectionId = form.querySelector('[data-transfer-section]')?.value || '',
      fromPageId = page().id,
      target = editorState.project.pages.find(item => item.id === toPageId);
    let result = null;
    mutate(() => {
      result =
        kind === 'section'
          ? transferSection(editorState.project, {fromPageId, sectionId: source.id, toPageId, move})
          : transferElement(
              editorState.project,
              {fromPageId, elementId: source.id, toPageId, toSectionId, move, sectionName: t('Neuer Abschnitt')},
              makeSection
            );
      if (!result) return;
      // Continue on the target page with the transferred block selected.
      const placed = kind === 'section' ? result : result.section;
      editorState.pageId = toPageId;
      editorState.sectionId = placed.id;
      editorState.selected = kind === 'section' ? null : result.element.id;
      editorState.sectionSelected = kind === 'section';
      editorState.cellSelected = false;
      editorState.activeContainerCell = null;
    });
    closeModal();
    if (result)
      toast(
        move
          ? t('„{name}“ auf „{page}“ verschoben.', {name: source.name, page: target.name})
          : t('„{name}“ auf „{page}“ kopiert.', {name: source.name, page: target.name})
      );
  }

  function open(kind) {
    const current = page(),
      others = editorState.project.pages.filter(item => item.id !== current.id),
      source = kind === 'section' ? section() : element();
    if (!source) return;
    if (!others.length) {
      toast(t('Lege zuerst eine weitere Seite an.'));
      return;
    }
    openModal(
      `<div class="standard-modal" data-page-transfer><span class="modal-eyebrow">${t('AUF ANDERE SEITE')}</span>` +
        `<h2>${esc(t('„{name}“ auf eine andere Seite', {name: source.name}))}</h2>` +
        `<p>${kind === 'section' ? t('Der Abschnitt kommt mit allen Elementen ans Ende der Zielseite.') : t('Das Element kommt mit allem, was darin liegt, ans Ende des gewählten Abschnitts.')} ${t('Kopieren lässt das Original hier, Verschieben nimmt es von dieser Seite.')}</p>` +
        `<label class="field"><span>${t('Zielseite')}</span><select data-transfer-page>${others.map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('')}</select></label>` +
        (kind === 'section'
          ? ''
          : `<label class="field"><span>${t('Zielabschnitt')}</span><select data-transfer-section>${sectionOptions(others[0])}</select></label>`) +
        `<div class="export-actions">${button('close-modal', t('Abbrechen'), 'btn btn-outline')}<button type="button" class="btn btn-outline" data-transfer-move>${t('Verschieben')}</button><button type="button" class="btn btn-primary" data-transfer-copy>${t('Kopieren')}</button></div></div>`
    );
    const form = modalRoot.querySelector('[data-page-transfer]');
    form.querySelector('[data-transfer-page]').addEventListener('change', event => {
      const sections = form.querySelector('[data-transfer-section]'),
        target = others.find(item => item.id === event.target.value);
      if (sections && target) sections.innerHTML = sectionOptions(target);
    });
    form.querySelector('[data-transfer-copy]').addEventListener('click', () => run(kind, source, false));
    form.querySelector('[data-transfer-move]').addEventListener('click', () => run(kind, source, true));
  }

  return {open};
}
