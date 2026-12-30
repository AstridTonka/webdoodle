import {t, studioLanguage} from '../../builder/i18n.mjs';
const description = () => t('Die KI-Werkzeuge stehen dir im lokalen Studio zur Verfügung. So bleibt dein privater API-Schlüssel außerhalb dieser Website.');
export const aiSidebarMarkup = () => '<p class="info-note">' + description() + '</p>';
export function createAIAssistant({openModal}) {
  return {
    dismiss() {},
    open() {
      openModal('<div class="standard-modal"><h2>' + t('KI im lokalen Studio') +
        '</h2><p>' + description() + '</p><a class="btn btn-primary" href="../' + (studioLanguage() === 'de' ? 'ki.html' : 'en-ki.html') + '" target="_blank" rel="noopener">' +
        t('Zur Anleitung') + '</a></div>');
    }
  };
}
