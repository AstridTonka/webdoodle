import {contentPages} from './news-content.mjs';
import {t} from './i18n.mjs';
// Export dialog, ZIP export and form delivery setup.
// Moved out of app.mjs; the editor state comes in through the context (getProject, mutate …).
import {esc, projectWarningDetails, websiteFiles, exportWebsiteFiles, zipFiles} from './core.mjs';
import {projectFormDelivery, deliveryReady, deliveryMissing, normalizeDelivery} from './form-area.mjs';
import {deliveryDialog, exportDeliveryNotice} from './form-area-ui.mjs';
import {newsPages} from './news.mjs';
import {seoCheckMarkup} from './seo-check.mjs';
import {publicAddress} from './page-seo.mjs';
import {optimizeProjectImages} from './image-optimization.mjs';
import {createImageVariants} from './responsive-images.mjs';
import {websiteBasename} from './project-files.mjs';
import {formatBytes} from './media.mjs';

export function imageOptimizationSummary(stats) {
  const optimized = stats.before
    ? t('{count} Bilder verkleinert · {before} → {after}', {count: stats.optimized, before: formatBytes(stats.before), after: formatBytes(stats.after)})
    : t('Keine weiteren Bilder verkleinert');
  const skipped = stats.skipped
    ? ' · ' + t('{count} Bilder unverändert (nicht erreichbar oder nicht unterstützt).', {count: stats.skipped})
    : '.';
  return optimized + skipped;
}

// A sitemap only works with full addresses. Without the public address the export dialog asks for it right here.
export function sitemapNotice(sitemap, siteUrl) {
  if (!siteUrl)
    return `<form class="export-warnings export-sitemap" id="export-address-form" novalidate><strong>${t('Für die Sitemap fehlt noch die Adresse deiner Website')}</strong>` +
      `<label class="field"><span>${t('Adresse deiner Website')}</span><input class="input" name="siteUrl" type="text" inputmode="url" autocomplete="url" placeholder="${t('https://www.deine-website.de/')}" aria-describedby="export-address-error"></label>` +
      `<p id="export-address-error" class="form-error" role="alert"></p>` +
      `<button type="submit" class="btn btn-outline">${t('Adresse übernehmen')}</button>` +
      `<p class="small-note">${t('Damit kommt eine sitemap.xml in den Export, mit der du deine Website bei Google anmelden kannst.')}</p></form>`;
  const count = (String(sitemap || '').match(/<loc>/g) || []).length;
  if (!count) return '';
  return `<div class="export-ok export-sitemap" data-export-sitemap><strong>${count === 1 ? t('✓ Sitemap mit 1 Seite ist dabei.') : t('✓ Sitemap mit {count} Seiten ist dabei.', {count})}</strong>` +
    `<p class="small-note">${t('Nach dem Hochladen in der Google Search Console unter „Sitemaps“ diese Adresse einreichen:')} <code>${esc(new URL('sitemap.xml', siteUrl).href)}</code></p></div>`;
}

export function createExportUI({
  document,
  modalRoot,
  getProject,
  getPage,
  showWarningTarget,
  mutate,
  openModal,
  closeModal,
  toast,
  button,
  download,
  siteCSS,
  runtime,
  assetResolver,
  prepareImage
}) {
  let exportBusy = false;
  // After saving the delivery settings, continue with the export dialog that asked for them.
  let continueExport = false;
  // Only this dialog's download button may skip setup, and only for this project.
  const skippedDownloads = new WeakMap();

  function syncDeliveryDialog() {
    const form = document.querySelector('#form-delivery-form');
    if (!form) return;
    const mode = form.elements.formDeliveryMode.value || 'php';
    const toggle = (box, active) => {
      box.hidden = !active;
      if (box.matches('fieldset')) box.disabled = !active;
      for (const input of box.querySelectorAll('input')) input.disabled = !active;
    };
    for (const guide of form.querySelectorAll('[data-delivery-guide]'))
      toggle(guide, guide.dataset.deliveryGuide === mode);
    const captcha = form.elements.formCaptcha.value === 'turnstile';
    toggle(form.querySelector('[data-captcha-settings]'), captcha);
    form.elements.formCaptchaSiteKey.required = captcha;
    for (const guide of form.querySelectorAll('[data-captcha-guide]')) {
      guide.hidden = guide.dataset.captchaGuide !== mode;
      for (const input of guide.querySelectorAll('input'))
        input.disabled = !captcha || guide.dataset.captchaGuide !== mode;
    }
    form.querySelector('[data-delivery-error]').textContent = '';
  }

  function openDelivery(afterSave = false) {
    const project = getProject();
    continueExport = afterSave;
    openModal(deliveryDialog(project.settings, {pages: contentPages(project), continueExport: afterSave}));
    syncDeliveryDialog();
    const first = modalRoot.querySelector(
      project.settings.formDeliveryMode === 'endpoint' ? '[name=formEndpoint]' : '[name=formRecipient]'
    );
    if (afterSave) {
      const setup = modalRoot.querySelector('[data-action="focus-delivery"]');
      setup.focus({preventScroll: true});
      setup.onclick = () => {
        const input = modalRoot.querySelector('[name=formRecipient]:enabled, [name=formEndpoint]:enabled');
        input?.focus();
        input?.scrollIntoView?.({block: 'center'});
      };
    } else if (first && !first.disabled && !first.value) first.focus();
  }

  function saveDelivery(event) {
    if (event.target.id !== 'form-delivery-form') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const form = event.target;
    const error = form.querySelector('[data-delivery-error]');
    if (!form.reportValidity()) return;
    const project = getProject();
    const data = Object.fromEntries(new FormData(form));
    const values = normalizeDelivery({...project.settings, ...data});
    if (String(data.formPrivacyURL || '').trim() && !values.formPrivacyURL) {
      error.textContent =
        t('Bitte beim Datenschutz-Link eine Seite wie datenschutz.html oder eine https://-Adresse eintragen.');
      form.elements.formPrivacyURL.focus();
      return;
    }
    if (!deliveryReady(values)) {
      error.textContent = deliveryMissing(values) || t('Bitte die Angaben prüfen.');
      return;
    }
    const after = continueExport;
    continueExport = false;
    mutate(() => Object.assign(getProject().settings, values));
    closeModal();
    if (after) exportDialog();
    else toast(t('Formularversand eingerichtet.'));
  }
  document.addEventListener('submit', saveDelivery);

  function skipDelivery() {
    continueExport = false;
    closeModal();
    exportDialog({skipDelivery: true});
  }

  // Returns whether the delivery dialog was opened from the export, and resets that state.
  function takeContinueExport() {
    const after = continueExport;
    continueExport = false;
    return after;
  }

  async function exportZIP(trigger) {
    if (projectFormDelivery(getProject()).missing && skippedDownloads.get(trigger) !== getProject()) {
      openDelivery(true);
      return;
    }
    if (exportBusy) return;
    exportBusy = true;
    trigger.disabled = true;
    trigger.textContent = t('Export wird vorbereitet …');
    const status = modalRoot.querySelector('[data-export-status]');
    const say = text => {
      if (status) status.textContent = text;
    };
    if (status) status.hidden = false;
    say(t('Website-Dateien und gegebenenfalls Google Fonts werden vorbereitet …'));
    try {
      say(t('Bilder werden für die fertige Website optimiert …'));
      const optimized = await optimizeProjectImages(getProject());
      const files = await exportWebsiteFiles(optimized.project, siteCSS, runtime, {
        assetResolver,
        createImageVariants: snapshot =>
          createImageVariants(snapshot, {
            prepare: prepareImage,
            onProgress: (done, total) =>
              say(t('Bildgrößen für Smartphones und Tablets werden erzeugt … {done} von {total}', {done, total}))
          })
      });
      download(zipFiles(files), `${websiteBasename(optimized.project.settings.brand)}.zip`);
      skippedDownloads.delete(trigger);
      say(t('Export fertig.') + ' ' + imageOptimizationSummary(optimized.stats));
      if (!status?.isConnected) toast(t('Website mit lokalen Schriften und getrennten HTML-, CSS-, JS- und Mediendateien exportiert.'));
    } catch (error) {
      const message = t('Export nicht erstellt: {reason} Bitte Verbindung prüfen und erneut versuchen.', {reason: error.message || t('Schriften konnten nicht geladen werden.')});
      say(message);
      if (!status?.isConnected) toast(message);
    } finally {
      exportBusy = false;
      if (trigger.isConnected) {
        trigger.disabled = false;
        trigger.textContent = t('Website herunterladen (.zip)');
      }
    }
  }

  function exportDialog({skipDelivery = false} = {}) {
    const project = getProject();
    const delivery = projectFormDelivery(project);
    if (delivery.missing && !skipDelivery) {
      openDelivery(true);
      return;
    }
    const warnings = projectWarningDetails(project);
    const files = websiteFiles(project, siteCSS, runtime, {estimate: true});
    const kb = (new Blob([files[`${getPage().slug}.html`]]).size / 1024).toFixed(1);
    const totalKB = (new Blob(Object.values(files)).size / 1024).toFixed(1);
    const pageCount = project.pages.length + newsPages(project).length;
    const deliveryNotice = exportDeliveryNotice(delivery);
    const checks = warnings.length
      ? `<div class="export-warnings"><strong>${t('Vor dem Hochladen prüfen')} (${warnings.length})</strong><ul>${warnings.map((w, index) => `<li>${w.pageId ? `<button type="button" class="text-button" data-warning-index="${index}">${esc(w.message)}</button>` : esc(w.message)}</li>`).join('')}</ul></div>`
      : deliveryNotice ? '' : `<div class="export-ok">${t('✓ Bilder sind konfiguriert.')}</div>`;
    openModal(
      `<div class="standard-modal website-download">` +
        `<span class="modal-eyebrow">${t('BEREIT FÜR DIE WELT')}</span>` +
        `<h2>${t('Deine Website.')}<br>${t('Zum Mitnehmen')}<span>.</span></h2>` +
        `<div class="export-downloads"><div>${button('download-zip', t('Website herunterladen (.zip)'), 'btn btn-primary btn-wide')}<p>${t('Entpacke die ZIP-Datei und lade den Inhalt auf deinen Webspace.')}</p></div>` +
        `<div>${button('save-project', t('Projektdatei speichern (.json)'), 'btn btn-wide btn-outline')}<p>${t('Öffne diese Datei später in webdoodle, um deine Website weiterzubearbeiten.')}</p></div></div>` +
        `<p class="small-note" data-export-status role="status" aria-live="polite" hidden></p>` +
        deliveryNotice + checks + sitemapNotice(files['sitemap.xml'], project.settings.siteUrl) + seoCheckMarkup(project, esc) +
        `<details class="zip-contents"><summary>${t('Was steckt im ZIP?')}</summary>` +
        `<p>${t('Lesbar formatiertes HTML, eine gemeinsame css/site.css und bei Bedarf js/site.js. Bilder und Schriften liegen unter assets, Dokumente unter Downloads, lokale Videos, Audios und 3D-Modelle im Ordner Medien. Alles wird zusammen als ZIP exportiert. Die verwendeten Google Fonts werden erst beim Herunterladen lokalisiert; die endgültige Dateigröße steht nach dem Schrift-Download fest.')}</p>` +
        `<div class="export-stats">` +
        `<div><strong>${pageCount}</strong><span>${pageCount > 1 ? t('Seiten') : t('Seite')}</span></div>` +
        `<div><strong>${kb} <small>${'KB'}</small></strong><span>${t('HTML dieser Seite')}</span></div>` +
        `<div><strong>${totalKB} <small>${'KB'}</small></strong><span>${t('Vorläufig gesamt')}</span></div>` +
        `</div>` +
        `</details><p class="small-note">${t('Rechtliche Inhalte und Bildrechte vor Veröffentlichung selbst prüfen.')}</p>` +
        `</div>`
    );
    for (const link of modalRoot.querySelectorAll('[data-warning-index]')) {
      link.addEventListener('click', () => {
        closeModal();
        showWarningTarget(warnings[Number(link.dataset.warningIndex)]);
      });
    }
    modalRoot.querySelector('#export-address-form')?.addEventListener('submit', event => {
      event.preventDefault();
      event.stopPropagation();
      const input = event.target.elements.siteUrl,
        siteUrl = publicAddress(input.value);
      if (!siteUrl) {
        event.target.querySelector('[role="alert"]').textContent = t('Bitte eine Adresse wie https://www.deine-website.de/ eintragen.');
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      mutate(() => Object.assign(getProject().settings, {siteUrl: siteUrl.replace(/\/?$/, '/')}));
      closeModal();
      exportDialog({skipDelivery});
    });
    if (skipDelivery) skippedDownloads.set(modalRoot.querySelector('[data-action="download-zip"]'), project);
  }

  return {
    exportDialog,
    exportZIP,
    openDelivery,
    syncDeliveryDialog,
    skipDelivery,
    takeContinueExport,
    isBusy: () => exportBusy
  };
}
