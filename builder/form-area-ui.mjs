import {t} from './i18n.mjs';
import {formFieldTypes, normalizeFormArea, normalizeDelivery, formDeliveryFor, deliveryMissing} from './form-area.mjs';
import {colorControl} from './color-picker.mjs';
const esc = v =>
  String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
export function formAreaControls(e, {field, settings = {}}) {
  const n = normalizeFormArea(e);
  return `<div class="form-delivery-top">${deliveryStatus(e, settings)}<button type="button" class="btn btn-wide btn-soft" data-action="form-delivery">${formDeliveryFor(e, settings).action ? t('Versand & Spam-Schutz') : t('Versand einrichten')}</button></div><div class="panel-section-label">${t('FORMULARFELDER')}</div><label class="config-check"><input type="checkbox" data-field="element.formShowLabels" ${n.formShowLabels ? 'checked' : ''}> ${t('Feldbeschriftungen anzeigen')}</label><p class="small-note">${t('Checkbox-Texte und Auswahloptionen bleiben sichtbar. Ausgeblendete Beschriftungen bleiben für Screenreader erhalten.')}</p>${n.formFields
    .map(
      (f, index) =>
        `<details class="form-field-editor" data-form-field-index="${index}"><summary>${esc(f.label)} <small>${formFieldTypes.find(([type]) => type === f.type)?.[1] || f.type}${f.required ? ' · ' + t('Pflicht') : ''}</small></summary><label class="field"><span>${t('Feldtyp')}</span><select data-form-property="type">${formFieldTypes.map(([type, label]) => `<option value="${type}" ${type === f.type ? 'selected' : ''}>${label}</option>`).join('')}</select></label>${[
          ['label', t('Beschriftung')],
          ['placeholder', t('Platzhalter')]
        ]
          .map(
            ([key, label]) =>
              `<label class="field"><span>${label}</span><input type="text" data-form-property="${key}" value="${esc(f[key])}" maxlength="250"></label>`
          )
          .join(
            ''
          )}<details class="form-field-tech"><summary>${t('Technische Angaben')}</summary>${[
          ['name', t('Name beim Versand')],
          ['id', t('HTML-ID')]
        ]
          .map(
            ([key, label]) =>
              `<label class="field"><span>${label}</span><input type="text" data-form-property="${key}" value="${esc(f[key])}" maxlength="250"></label>`
          )
          .join('')}<p class="small-note">${t('Sind schon sinnvoll vergeben (leer = automatisch) und nur für den Versand und die Technik der Seite wichtig.')}</p></details>${f.type !== 'checkbox' ? `<label class="config-check"><input type="checkbox" data-form-property="hideLabel" ${f.hideLabel ? 'checked' : ''} ${n.formShowLabels ? '' : 'disabled'}> ${t('Beschriftung ausblenden')}</label>${n.formShowLabels ? '' : `<p class="small-note">${t('Der globale Schalter blendet bereits alle Feldbeschriftungen aus.')}</p>`}` : ''}${f.type === 'file' ? `<label class="field"><span>${t('Erlaubte Dateitypen (leer = alle)')}</span><input data-form-property="accept" value="${esc(f.accept)}" placeholder="${t('.pdf,.jpg,.png')}"></label><label class="field"><span>${t('Maximale Dateigröße (MB)')}</span><input type="number" data-form-property="maxFileSize" value="${f.maxFileSize}" min="1" max="25"></label><label class="config-check"><input type="checkbox" data-form-property="multiple" ${f.multiple ? 'checked' : ''}> ${t('Mehrere Dateien erlauben')}</label>${f.multiple ? `<label class="field"><span>${t('Maximale Anzahl')}</span><input type="number" data-form-property="maxFiles" value="${f.maxFiles}" min="1" max="10"></label>` : ''}<p class="small-note">${t('Beim Versand über deinen Webspace kommen die Dateien als E-Mail-Anhang an (zusammen höchstens 20 MB). Externe Dienste wie Formspree erlauben Uploads oft nur in kostenpflichtigen Tarifen.')}</p>` : ''}${['select', 'radio'].includes(f.type) ? `<label class="field"><span>${t('Auswahlmöglichkeiten (eine pro Zeile)')}</span><textarea data-form-property="options" rows="4">${esc(f.options.join('\n'))}</textarea></label>` : ''}<label class="config-check"><input type="checkbox" data-form-property="required" ${f.required ? 'checked' : ''}> ${t('Pflichtfeld')}</label><div class="field-row"><button type="button" class="btn btn-outline" data-form-action="up" ${index === 0 ? 'disabled' : ''}>↑</button><button type="button" class="btn btn-outline" data-form-action="down" ${index === n.formFields.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="btn btn-danger" data-form-action="remove">${t('Entfernen')}</button></div></details>`
    )
    .join(
      ''
    )}<button type="button" class="btn btn-wide btn-outline" data-form-action="add">${t('+ Formularfeld hinzufügen')}</button><button type="button" class="btn btn-wide btn-outline" data-form-action="add-file">${t('+ Datei-Upload hinzufügen')}</button>${field(t('Text auf dem Absende-Button'), 'element.formSubmitLabel', e.formSubmitLabel)}${field(t('Bestätigung nach dem Versand'), 'element.formSuccessMessage', n.formSuccessMessage)}`;
}
function deliveryStatus(e, settings) {
  const {delivery: s, action} = formDeliveryFor(e, settings);
  if (e.endpoint && action && action === s.formEndpoint)
    return `<p class="delivery-status is-ready" role="status">${t('✓ Dieses Formular sendet an eine eigene Formular-Adresse.')}</p>`;
  return action
    ? `<p class="delivery-status is-ready" role="status">${s.formDeliveryMode === 'php' ? t('✓ Versand eingerichtet: per E-Mail über deinen Webspace.') : t('✓ Versand eingerichtet: über einen externen Formular-Dienst.')}</p>`
    : `<p class="delivery-status" role="status">${t('Noch nicht eingerichtet:')} ${esc(deliveryMissing(s))}</p>`;
}
export function formStyleControls(e, {field, colors}) {
  if (e.type !== 'form') return '';
  const n = normalizeFormArea(e),
    paint = (label, key, fallback) =>
      colorControl(label, key, n[key], false, fallback, {
        scope: 'element',
        idPrefix: 'form-' + e.id,
        automatic: true,
        resetAction: 'element-color-reset'
      });
  return `<div class="panel-section-label">${t('FORMULAR GESTALTEN')}</div>${field(t('Spalten (maximal)'), 'element.formColumns', n.formColumns, 'number', 'min="1" max="2"')}${field(t('Abstand zwischen Feldern (px)'), 'element.formGap', n.formGap, 'number', 'min="0" max="60"')}${field(t('Innenabstand der Felder (px)'), 'element.formFieldPadding', n.formFieldPadding, 'number', 'min="0" max="40"')}${field(t('Feldrundung (px)'), 'element.formFieldRadius', n.formFieldRadius, 'number', 'min="0" max="80"')}${paint(t('Feldhintergrund'), 'formFieldBackground', colors.background)}${paint(t('Feldschrift'), 'formFieldColor', colors.text)}${paint(t('Feldrahmen'), 'formFieldBorder', colors.border)}${paint(t('Beschriftungen'), 'formLabelColor', colors.text)}${paint(t('Absende-Button Hintergrund'), 'formButtonBackground', colors.primary)}${paint(t('Absende-Button Schrift'), 'formButtonColor', '#ffffff')}`;
}
const deliveryInput = (name, label, value, type = 'text', extra = '', hint = '') =>
  `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${extra}>${hint ? `<small class="field-hint">${hint}</small>` : ''}</label>`;
function spamProtectionControls(s) {
  return `<details class="delivery-details" ${s.formCaptcha === 'turnstile' ? 'open' : ''}><summary>${t('Spam-Schutz')}</summary><p class="small-note">${t('Ohne dein Zutun aktiv: zwei unsichtbare Fallenfelder und eine Mindest-Ausfüllzeit. Beim Versand über deinen Webspace prüft der Server zusätzlich alle Angaben, begrenzt die Anzahl der Nachrichten pro Absender und blockiert Nachrichten mit sehr vielen Links.')}</p><label class="field"><span>${t('Zusätzliches Captcha')}</span><select name="formCaptcha"><option value="none" ${s.formCaptcha === 'none' ? 'selected' : ''}>${t('Kein Captcha (empfohlen für den Anfang)')}</option><option value="turnstile" ${s.formCaptcha === 'turnstile' ? 'selected' : ''}>${t('Cloudflare Turnstile')}</option></select></label><fieldset class="delivery-captcha" data-captcha-settings ${s.formCaptcha === 'turnstile' ? '' : 'hidden disabled'}><p class="small-note">${t('Bei')} <a href="https://dash.cloudflare.com/?to=/:account/turnstile" target="_blank" rel="noopener">${t('Cloudflare Turnstile')}</a> ${t('ein Widget im Modus „Managed“ für deine Domain anlegen und die beiden Schlüssel hier eintragen. Besucher laden Turnstile erst per Klick. Nenne Cloudflare in deinen Datenschutzhinweisen.')}</p>${deliveryInput('formCaptchaSiteKey', t('Öffentlicher Schlüssel (Site Key)'), s.formCaptchaSiteKey, 'text', 'pattern="[A-Za-z0-9_\\-]{10,100}" maxlength="100" autocomplete="off" spellcheck="false" required')}<div data-captcha-guide="php">${deliveryInput('formCaptchaSecret', t('Geheimer Schlüssel (Secret Key)'), s.formCaptchaSecret, 'password', 'pattern="[A-Za-z0-9_.\\-]{10,200}" maxlength="200" autocomplete="off" spellcheck="false" required', t('Landet nur in der Server-Datei formular/einstellungen.php – nie im HTML oder JavaScript. Er steht auch in deiner Projektdatei (.json); gib sie nur an Vertraute weiter.'))}</div><p class="small-note" data-captcha-guide="endpoint">${t('Den geheimen Schlüssel (Secret Key) hinterlegst du ausschließlich beim Formular-Dienst – bei Formspree unter Formular-Einstellungen → CAPTCHA.')} <a href="https://help.formspree.io/articles/form-and-project-settings/protecting-your-forms-with-cloudflare-turnstile" target="_blank" rel="noopener">${t('Anleitung')}</a></p></fieldset></details>`;
}
const phpHint = () => t('Lade den Ordner „formular“ mit hoch. Öffne anschließend formular/senden.php auf deiner Website und schicke eine Testnachricht.');
const serviceHint = () => t('Sende nach dem Hochladen eine Testnachricht und prüfe beim Dienst, ob sie angekommen ist.');

export function exportDeliveryNotice({missing, php, endpoints}) {
  const notice = (title, hint, warning = false) =>
    `<div class="${warning ? 'export-warnings' : 'export-ok'}" data-export-delivery><strong>${title}</strong><br>${hint}` +
    (warning ? `<br><button type="button" class="text-button" data-action="export-delivery">${t('Versand einrichten →')}</button>` : '') +
    '</div>';
  return [
    missing && notice(
      missing === 1 ? t('Dieses Formular sendet noch keine Nachrichten.') : t('{count} Formulare senden noch keine Nachrichten.', {count: missing}),
      missing === 1
        ? t('Auf der Website ist das Formular sichtbar. Richte den Versand ein, bevor du die Seite veröffentlichst.')
        : t('Die Formulare bleiben sichtbar. Richte den Versand ein, bevor du die Website veröffentlichst.'),
      true
    ),
    php && notice(t('Versand über deinen Webspace vorbereitet.'), phpHint()),
    endpoints.size && notice(t('Externer Formulardienst eingetragen.'), serviceHint())
  ].filter(Boolean).join('');
}

export function deliveryDialog(settings, {pages = [], continueExport = false} = {}) {
  const s = normalizeDelivery(settings),
    mode = s.formDeliveryMode;
  const choice = (value, title, text) =>
    `<label class="delivery-choice"><input type="radio" name="formDeliveryMode" value="${value}" ${mode === value ? 'checked' : ''}><span><strong>${title}</strong><small>${text}</small></span></label>`;
  const missingPages = pages.filter(page =>
    page.sections?.some(section =>
      section.elements.some(e => e.type === 'form' && !formDeliveryFor(e, settings, section).action)
    )
  ).map(page => page.name);
  const deliveryNote = missingPages.length === 1
    ? t('Auf der Seite „{page}“ fehlt noch ein Versandziel für das Formular.', {page: missingPages[0]})
    : t('Auf folgenden Seiten fehlt noch ein Versandziel für Formulare – {pages}.', {pages: missingPages.join(', ')});
  const pageOptions = pages
    .filter(page => page?.slug)
    .map(page => `<option value="${esc(page.slug)}.html">${esc(page.name || page.slug)}</option>`)
    .join('');
  return (
    `<form id="form-delivery-form" class="standard-modal delivery-modal"><span class="modal-eyebrow">${t('FORMULARVERSAND')}</span><h2>${t('Wohin mit den Nachrichten?')}</h2>` +
    (continueExport ? `<div class="delivery-start"><p>${esc(deliveryNote)}</p>
      <button type="button" class="btn btn-primary" data-action="focus-delivery">${t('Versand einrichten')}</button>
      <button type="button" class="btn btn-outline" data-action="form-delivery-skip">${t('Diesmal ohne Versand exportieren')}</button></div>` : '') +
    `<p data-delivery-guide="php" ${mode === 'php' ? '' : 'hidden'}>${t('Gib deine E-Mail-Adresse ein. Beim Export erhältst du ein PHP-Skript, das die Nachrichten von deinem Webspace an dich schickt.')}</p>` +
    `<p data-delivery-guide="endpoint" ${mode === 'endpoint' ? '' : 'hidden'}>${t('Gib die Formular-Adresse deines Dienstes ein. Auf der veröffentlichten Website gehen die Nachrichten direkt an diesen Dienst.')}</p>` +
    `<fieldset class="delivery-choices"><legend>${t('Versandweg')}</legend>${choice('php', `${t('Über meinen Webspace')} <em>${t('empfohlen')}</em>`, t('Klappt bei fast allen Hostern mit PHP, z. B. IONOS, Strato, all-inkl, Hetzner oder netcup. Anhänge inklusive.'))}${choice('endpoint', t('Externer Formular-Dienst'), t('Für Hosting ohne PHP, z. B. GitHub Pages oder Netlify. Du brauchst ein Konto bei einem Dienst wie Formspree.'))}</fieldset>` +
    `<fieldset class="delivery-mode" data-delivery-guide="php" ${mode === 'php' ? '' : 'hidden disabled'}>${deliveryInput('formRecipient', t('Deine E-Mail-Adresse'), s.formRecipient, 'email', `required autocomplete="email" maxlength="254" placeholder="${t('hallo@deine-domain.de')}"`, t('Hier kommen die Nachrichten an. Die Adresse steht nur in einer Server-Datei, nicht im HTML – Spam-Bots können sie nicht auslesen.'))}<details class="delivery-details"><summary>${t('Erweitert: Absender-Adresse')}</summary>${deliveryInput('formSender', t('Absender der Benachrichtigung (optional)'), s.formSender, 'email', `maxlength="254" placeholder="${t('webseite@deine-domain.de')}"`, t('Standard ist webseite@ plus deine Domain. Manche Hoster (z. B. IONOS, Strato) stellen nur zu, wenn der Absender ein echtes Postfach deiner Domain ist.'))}</details></fieldset>` +
    `<fieldset class="delivery-mode" data-delivery-guide="endpoint" ${mode === 'endpoint' ? '' : 'hidden disabled'}><ol class="small-note"><li>${t('Bei')} <a href="https://formspree.io/" target="_blank" rel="noopener">${t('Formspree')}</a> ${t('oder einem ähnlichen Dienst ein Formular anlegen und deine E-Mail-Adresse bestätigen.')}</li><li>${t('Die öffentliche Formular-Adresse kopieren und hier einfügen.')}</li></ol>${deliveryInput('formEndpoint', t('Formular-Adresse des Dienstes'), s.formEndpoint, 'url', 'required placeholder="https://formspree.io/f/' + t('DEINE-FORMULAR-ID') + '"', t('Nur die öffentliche https://-Adresse – keine Passwörter oder privaten Schlüssel. Eigene APIs nehmen FormData per POST an, erlauben CORS und antworten mit JSON <code>{"ok":true}</code>.'))}</fieldset>` +
    `${deliveryInput('formSubject', t('Betreff der E-Mail (optional)'), s.formSubject, 'text', `maxlength="200" placeholder="${t('Neue Nachricht über die Website')}"`)}${deliveryInput('formPrivacyURL', t('Link zu deinen Datenschutzhinweisen (optional)'), s.formPrivacyURL, 'text', `list="delivery-privacy-pages" maxlength="1000" placeholder="${t('datenschutz.html oder https://…')}" autocomplete="off" spellcheck="false"`, t('Wird neben der Einwilligungs-Checkbox verlinkt. Eine eigene Seite wählst du aus der Liste.'))}<datalist id="delivery-privacy-pages">${pageOptions}</datalist>` +
    `${spamProtectionControls(s)}<p class="form-error" role="alert" data-delivery-error></p>` +
    `<div class="delivery-actions"><button type="submit" class="btn btn-primary btn-wide">${continueExport ? t('Speichern und zum Export') : t('Versand speichern')}</button></div>` +
    `<p class="small-note" data-delivery-guide="php" ${mode === 'php' ? '' : 'hidden'}>${phpHint()}</p>` +
    `<p class="small-note" data-delivery-guide="endpoint" ${mode === 'endpoint' ? '' : 'hidden'}>${serviceHint()}</p>` +
    `<div class="delivery-remove"><button type="button" class="text-button text-button-danger" data-action="form-delivery-none">${t('Ich brauche kein Formular – alle Formulare entfernen')}</button><small>${t('Lässt sich mit „Rückgängig“ wiederherstellen.')}</small></div></form>`
  );
}
