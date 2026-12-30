import {t, studioLanguage} from './i18n.mjs';
// Saving the project file, listing and restoring disk backups,
// automatic backup and the restore offer on the start screen.
import {esc, clone, normalizeProject} from './core.mjs';
import {readProjectImport} from './project-import.mjs';
import {formatBytes} from './media.mjs';
import {websiteBasename} from './project-files.mjs';
import {resolveProjectAssets} from './file-media.mjs';
import {createAutoBackup, autoBackupID} from './auto-backup.mjs';

export function createBackupUI({
  window,
  document,
  modalRoot,
  getProject,
  getProjectID,
  getProjectName,
  isUploadBusy,
  beforeSave,
  openModal,
  toast,
  localClient,
  projectFiles,
  assetResolver,
  importProjectFile
}) {
  const brandOf = project => project.wizardDraft?.settings.brand || project.settings.brand;
  // Use the importer's exact byte, structure and media checks before replacing a file or rotating backups.
  async function serializeProject(source) {
    const text = JSON.stringify(await resolveProjectAssets(source, assetResolver));
    await readProjectImport({size: new window.Blob([text]).size, text: async () => text}, normalizeProject);
    return text;
  }

  // Automatic disk backup: after a quiet minute, at most every ten minutes, in its own slot next to the manual backups.
  let lastAutoBackup = '',
    autoBackupWarned = false;
  const autoBackup = createAutoBackup({
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: id => window.clearTimeout(id),
    snapshot: async () => {
      const source = clone(getProject());
      if (source.setupPending && !source.pages.some(p => p.sections.some(s => s.elements.length))) return null;
      const content = await serializeProject(source);
      if (content === lastAutoBackup) return null;
      return {
        content,
        id: autoBackupID(getProjectID()),
        name: `${brandOf(source) || getProjectName() || t('Mein Projekt')} ${t('(automatisch)')}`
      };
    },
    backup: async (content, meta) => {
      await localClient.backup(content, meta);
      lastAutoBackup = content;
    },
    onState: state => {
      const node = document.querySelector('#save-state');
      if (!node) return;
      if (state.kind === 'saved') {
        const time = new Date(state.at).toLocaleTimeString(studioLanguage(), {hour: '2-digit', minute: '2-digit'});
        node.innerHTML = '<i></i> ' + t('Sicherung auf Festplatte um {time} Uhr', {time});
        node.title = t('Automatische Sicherung auf der Festplatte um {time} Uhr. Unter „Projekt laden → Projekt verwalten → Festplatten-Sicherungen“ wiederherstellbar.', {time});
      } else if (state.kind === 'failed') {
        node.textContent = t('Sicherung fehlgeschlagen');
        node.title = state.error?.message || '';
        if (!autoBackupWarned) {
          autoBackupWarned = true;
          toast(
            t('Die automatische Sicherung auf der Festplatte hat nicht geklappt. Bitte sichere dein Projekt über „Projekt speichern“. {detail}', {
              detail: state.error?.message || ''
            })
          );
        }
      }
    }
  });

  let saving = false;
  async function saveProject(saveAs = false) {
    if (saving) return;
    if (isUploadBusy()) {
      toast(t('Die Dateien werden noch verarbeitet. Bitte anschließend erneut speichern.'));
      return;
    }
    beforeSave();
    const source = clone(getProject()),
      id = getProjectID(),
      name = `${websiteBasename(brandOf(source))}.json`;
    saving = true;
    try {
      let portable;
      const result = await projectFiles.save({
        id,
        name,
        saveAs: saveAs === true,
        serialize: async () => (portable = await serializeProject(source))
      });
      try {
        if (!localClient.online) await localClient.backup(portable, {id, name: brandOf(source) || getProjectName()});
      } catch (error) {
        toast(t('Projektdatei gespeichert. Die zusätzliche Sicherung fehlt: {detail}', {detail: error.message}));
        return;
      }
      toast(
        result.kind === 'file'
          ? t('Projektdatei „{name}“ gespeichert.', {name: result.name})
          : t('Dieser Browser unterstützt keine direkte Dateiauswahl. Das Projekt mit allen hochgeladenen Dateien wurde heruntergeladen.')
      );
    } catch (error) {
      if (error.name !== 'AbortError') toast(t('Projektdatei konnte nicht gespeichert werden. {detail}', {detail: error.message}));
    } finally {
      saving = false;
    }
  }

  async function showLocalBackups() {
    try {
      const entries = await localClient.listBackups();
      const list = entries.length
        ? entries
            .map(
              entry =>
                `<button type="button" class="project-library-entry" data-action="restore-local-backup" data-backup-file="${esc(entry.file)}"><strong>${esc(entry.name)}</strong><small>${esc(new Date(entry.createdAt).toLocaleString(studioLanguage()))} · ${formatBytes(entry.size)}</small><span>${t('Öffnen ↗')}</span></button>`
            )
            .join('')
        : `<p>${t('Noch keine Festplatten-Sicherung vorhanden. Ein Projekt über „Projekt speichern“ sichern.')}</p>`;
      openModal(
        `<div class="standard-modal"><span class="modal-eyebrow">${t('DEINE SICHERUNGEN')}</span><h2>${t('Ein guter Rückweg.')}</h2>` +
          `<p>${t('Das lokale Studio sichert dein Projekt mit allen Medien auf der Festplatte: beim Speichern einer Projektdatei und zusätzlich automatisch, sobald du eine Minute nicht gearbeitet hast (höchstens alle zehn Minuten). Pro Projekt bleiben je fünf unterschiedliche gespeicherte und fünf automatische Stände erhalten. Die Dateien liegen im Projektordner unter .backups. Öffnen stellt eine Kopie als neues Projekt wieder her.')}</p>` +
          `<div class="project-library-entries">${list}</div>` +
          `<p class="small-note">${t('Die Kopien liegen im Projektordner unter .backups. Für Schutz vor Festplattenausfall regelmäßig eine Projektdatei zusätzlich auf einem anderen Datenträger sichern.')}</p></div>`
      );
    } catch (error) {
      toast(t('Sicherungen konnten nicht geöffnet werden. {detail}', {detail: error.message}));
    }
  }

  async function restoreLocalBackup(file) {
    try {
      const blob = await localClient.readBackup(file);
      await importProjectFile(Object.assign(blob, {name: t('Sicherung') + '.json'}));
    } catch (error) {
      toast(t('Die Sicherung konnte nicht geöffnet werden. {detail}', {detail: error.message}));
    }
  }

  // Empty browser storage but backups on disk (e.g. browser data cleared): offer the newest one right away.
  async function offerRestore() {
    if (localClient.online) return;
    let entries;
    try {
      entries = await localClient.listBackups();
    } catch {
      return;
    }
    const latest = [...entries].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0],
      form = modalRoot.querySelector('[data-startup-form]');
    if (!latest || !form || form.querySelector('.startup-backup-offer')) return;
    const date = new Date(latest.createdAt).toLocaleString(studioLanguage(), {dateStyle: 'medium', timeStyle: 'short'});
    const box = document.createElement('div');
    box.className = 'startup-backup-offer';
    box.setAttribute('role', 'status');
    box.innerHTML =
      `<span><strong>${t('Sicherung gefunden.')}</strong> ${esc(latest.name)} · ${esc(date)}${entries.length > 1 ? ` · ${t('{count} Sicherungen insgesamt', {count: entries.length})}` : ''}</span>` +
      `<span class="startup-backup-actions"><button type="button" class="btn btn-primary" data-action="restore-local-backup" data-backup-file="${esc(latest.file)}">${t('Wiederherstellen')}</button>${entries.length > 1 ? `<button type="button" class="btn btn-quiet" data-action="local-backups">${t('Alle ansehen')}</button>` : ''}</span>`;
    (form.querySelector('.startup-project-load') || form.firstElementChild).before(box);
  }

  return {
    saveProject,
    showLocalBackups,
    restoreLocalBackup,
    offerRestore,
    // Call after every persisted change.
    changed: () => { if (!localClient.online) autoBackup.changed(); }
  };
}
