import {t} from './i18n.mjs';
export function createUploadProgress(doc) {
  const panel = doc.createElement('aside');
  panel.className = 'upload-progress';
  panel.dataset.uploadProgress = '';
  panel.hidden = true;
  panel.setAttribute('role', 'status');
  panel.setAttribute('aria-live', 'polite');
  panel.setAttribute('aria-atomic', 'true');
  panel.innerHTML =
    '<strong data-upload-progress-label></strong><span data-upload-progress-file></span><progress data-upload-progress-bar aria-label="' + t('Upload-Fortschritt') + '"></progress>';
  doc.body.append(panel);
  let count = 0,
    label = '';
  const update = (completed, filename = '') => {
    panel.querySelector('strong').textContent = t('{label} · {done} von {count} fertig', {label, done: completed, count});
    panel.querySelector('[data-upload-progress-file]').textContent = filename;
    panel.querySelector('progress').value = completed;
  };
  return {
    start(total, title = 'Bilder verarbeiten') {
      count = total;
      label = title;
      panel.querySelector('progress').max = total;
      panel.hidden = false;
      update(0);
    },
    update,
    finish() {
      panel.hidden = true;
    }
  };
}
