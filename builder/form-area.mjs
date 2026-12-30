import {contentPages} from './news-content.mjs';
import {t} from './i18n.mjs';
import {distanceCSS, distanceNumber, isDistanceKey, copyDistanceUnits, addDistanceRules} from './distance-units.mjs';
import {parseColor, hexColor} from './colors.mjs';
import {buttonContents} from './button-icons.mjs';
const esc = v =>
  String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
export const formFieldTypes = [
  ['text', t('Text')],
  ['email', t('E-Mail')],
  ['tel', t('Telefon')],
  ['number', t('Zahl')],
  ['date', t('Datum')],
  ['textarea', t('Nachricht / mehrzeilig')],
  ['select', t('Auswahl')],
  ['radio', t('Einzelauswahl')],
  ['checkbox', 'Checkbox'],
  ['file', t('Datei-Upload')]
];
export const formAreaDefaults = {
  formFields: [],
  formShowLabels: true,
  formSuccessMessage: t('Danke! Deine Nachricht wurde versendet.'),
  formGap: 22,
  formColumns: 1,
  formFieldPadding: 14,
  formFieldRadius: 10,
  formFieldBackground: '',
  formFieldColor: '',
  formFieldBorder: '',
  formLabelColor: '',
  formButtonBackground: '',
  formButtonColor: ''
};
export const formStyleFields = {
  formGap: [0, 60],
  formColumns: [1, 2],
  formFieldPadding: [0, 40],
  formFieldRadius: [0, 80],
  formFieldBackground: 'color',
  formFieldColor: 'color',
  formFieldBorder: 'color',
  formLabelColor: 'color',
  formButtonBackground: 'color',
  formButtonColor: 'color'
};
addDistanceRules(formStyleFields);
// php: the export ships formular/senden.php, which mails submissions from the visitor's own webspace.
// endpoint: an external HTTPS form service (e.g. Formspree) for hosting without PHP.
export const deliveryDefaults = {
  formDeliveryMode: 'php',
  formRecipient: '',
  formSender: '',
  formSiteURL: '',
  formEndpoint: '',
  formSubject: '',
  formPrivacyURL: '',
  formCaptcha: 'none',
  formCaptchaSiteKey: '',
  formCaptchaSecret: ''
};
export const phpFormAction = 'formular/senden.php';
// Deliberately stricter than RFC 5322: the address ends up in mail headers and in the PHP configuration.
export const validEmail = value => {
  const v = String(value || '').trim();
  return v.length <= 254 &&
    /^[a-z\d.!#%&*+=?^_{|}~-]+@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)+$/i.test(v)
    ? v
    : '';
};
const privacyLink = value => {
  const v = String(value || '').trim();
  if (/^[a-z\d][a-z\d_-]{0,80}\.html(?:#[\w-]{1,80})?$/i.test(v)) return v;
  try {
    const url = new URL(v);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
};
// Named form controls can shadow browser methods/properties (DOM clobbering).
const reservedFormNames = new Set([
  '_token',
  '_elapsed',
  'form_id',
  'company_website',
  '_gotcha',
  'subject',
  'submit',
  'reset',
  'reportValidity',
  'checkValidity',
  'requestSubmit',
  'addEventListener',
  'removeEventListener',
  'dispatchEvent',
  'querySelector',
  'querySelectorAll',
  'getAttribute',
  'setAttribute',
  'hasAttribute',
  'removeAttribute',
  'dataset',
  'tagName',
  'ownerDocument',
  'parentElement',
  'parentNode',
  'children',
  'attributes',
  'elements',
  'length',
  'id',
  'className',
  'style',
  'action',
  'method',
  'enctype',
  'target',
  'constructor',
  '__proto__',
  'prototype',
  'contains',
  'closest',
  'matches',
  'append',
  'remove',
  'focus',
  'blur',
  'innerHTML',
  'outerHTML',
  'textContent',
  'onsubmit',
  'onchange',
  'onclick'
]);
export const isReservedFormName = value =>
  reservedFormNames.has(String(value)) ||
  ['cf-turnstile-response', 'g-recaptcha-response', 'h-captcha-response'].includes(String(value));
export function normalizeUploadOptions(field) {
  const accept =
    field.accept === undefined
      ? '.pdf,.jpg,.jpeg,.png,.webp'
      : String(field.accept)
          .split(',')
          .map(token => token.trim().toLowerCase())
          .filter(token => /^(?:\.[a-z\d]{1,12}|[a-z][a-z\d.+-]*\/(?:[a-z\d.+-]+|\*))$/.test(token))
          .slice(0, 30)
          .join(',');
  return {
    accept,
    maxFileSize: Math.max(1, Math.min(25, Number(field.maxFileSize) || 5)),
    multiple: field.multiple === true,
    maxFiles: Math.max(1, Math.min(10, Math.round(Number(field.maxFiles) || 3)))
  };
}
export function defaultFormFields(e) {
  return [
    {
      id: 'name',
      name: 'name',
      type: 'text',
      label: e.formNameLabel || t('Dein Name'),
      placeholder: t('Vor- und Nachname'),
      required: true,
      options: []
    },
    {
      id: 'email',
      name: 'email',
      type: 'email',
      label: e.formEmailLabel || t('E-Mail-Adresse'),
      placeholder: t('hallo@beispiel.de'),
      required: true,
      options: []
    },
    ...(e.formTemplate === 'newsletter'
      ? []
      : [
          {
            id: 'message',
            name: 'message',
            type: 'textarea',
            label: e.formMessageLabel || t('Deine Nachricht'),
            placeholder: t('Was möchtest du uns mitteilen?'),
            required: true,
            options: []
          }
        ]),
    {
      id: 'consent',
      name: 'consent',
      type: 'checkbox',
      label: e.formConsentLabel || t('Ich habe die Datenschutzhinweise gelesen.'),
      placeholder: '',
      required: true,
      options: []
    }
  ];
}
export function normalizeFormArea(e) {
  const n = {...formAreaDefaults};
  n.formFields =
    e.type === 'form'
      ? (Array.isArray(e.formFields) && e.formFields.length ? e.formFields : defaultFormFields(e))
          .slice(0, 40)
          .map((field, index) => ({
            id:
              String(field.id || 'field-' + index)
                .replace(/[^a-z\d_-]/gi, '')
                .slice(0, 80) || 'field-' + index,
            name:
              String(field.name || 'field_' + index)
                .replace(/[^a-z\d_-]/gi, '')
                .slice(0, 80) || 'field_' + index,
            type: formFieldTypes.some(([type]) => type === field.type) ? field.type : 'text',
            label: String(field.label || t('Feld') + ' ' + (index + 1)).slice(0, 250),
            placeholder: String(field.placeholder || '').slice(0, 250),
            required: field.required === true,
            hideLabel: field.type !== 'checkbox' && field.hideLabel === true,
            ...(field.type === 'file' ? normalizeUploadOptions(field) : {}),
            options: (Array.isArray(field.options) ? field.options : String(field.options || '').split('\n'))
              .map(v => String(v).slice(0, 250))
              .filter(Boolean)
              .slice(0, 60)
          }))
      : [];
  const ids = new Set(),
    names = new Set();
  for (const [index, field] of n.formFields.entries()) {
    if (isReservedFormName(field.name)) field.name = 'field_' + index;
    const id = field.id,
      name = field.name;
    let suffix = index;
    while (ids.has(field.id)) field.id = id + '-' + suffix++;
    suffix = index;
    while (names.has(field.name)) field.name = name + '_' + suffix++;
    ids.add(field.id);
    names.add(field.name);
  }
  n.formSuccessMessage = String(e.formSuccessMessage || n.formSuccessMessage).slice(0, 1000);
  n.formShowLabels = e.formShowLabels !== false;
  for (const [key, rule] of Object.entries(formStyleFields))
    if (rule === 'color') n[key] = parseColor(e[key]) ? hexColor(e[key]) : '';
    else if (Number.isFinite(e[key]))
      n[key] = isDistanceKey(key)
        ? distanceNumber(e, key, ...rule, n[key])
        : Math.max(rule[0], Math.min(rule[1], Math.round(e[key])));
  return copyDistanceUnits(n, e);
}
export function formAreaStyle(e) {
  if (e.type !== 'form') return '';
  const n = normalizeFormArea(e);
  return Object.entries({
    gap: distanceCSS(n, 'formGap'),
    columns: n.formColumns,
    padding: distanceCSS(n, 'formFieldPadding'),
    radius: distanceCSS(n, 'formFieldRadius'),
    background: n.formFieldBackground || 'var(--paper)',
    color: n.formFieldColor || 'var(--ink)',
    border: n.formFieldBorder || 'var(--border)',
    label: n.formLabelColor || 'var(--ink)',
    'button-bg': n.formButtonBackground || 'var(--button-fill)',
    'button-color': n.formButtonColor || 'var(--button-color)'
  })
    .map(([key, value]) => `--form-${key}:${value};`)
    .join('');
}
export function normalizeDelivery(s) {
  const result = {...deliveryDefaults};
  for (const key of ['formSiteURL', 'formEndpoint', 'formSubject'])
    result[key] = String(s[key] || '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 1000);
  for (const key of ['formSiteURL', 'formEndpoint']) {
    try {
      const url = new URL(result[key]);
      if (url.protocol !== 'https:' || url.username || url.password) result[key] = '';
    } catch {
      result[key] = '';
    }
  }
  result.formPrivacyURL = privacyLink(s.formPrivacyURL);
  result.formRecipient = validEmail(s.formRecipient);
  result.formSender = validEmail(s.formSender);
  // Older projects stored 'formspree' as the default even without a service. Only a configured endpoint keeps the external mode.
  result.formDeliveryMode =
    s.formDeliveryMode === 'endpoint' || (s.formDeliveryMode === 'formspree' && result.formEndpoint)
      ? 'endpoint'
      : 'php';
  result.formCaptcha = s.formCaptcha === 'turnstile' ? 'turnstile' : 'none';
  const key = String(s.formCaptchaSiteKey || '').trim();
  result.formCaptchaSiteKey = /^[a-z\d_-]{10,100}$/i.test(key) ? key : '';
  // The Turnstile secret is only written into the server-side PHP configuration, never into HTML or JavaScript.
  const secret = String(s.formCaptchaSecret || '').trim();
  result.formCaptchaSecret = result.formDeliveryMode === 'php' && /^[a-z\d_.-]{10,200}$/i.test(secret) ? secret : '';
  return result;
}
export const projectHasForms = project =>
  contentPages(project).some(page => page.sections.some(section => section.elements.some(e => e.type === 'form')));
export function deliveryReady(settings) {
  const s = normalizeDelivery(settings);
  if (s.formCaptcha === 'turnstile' && !s.formCaptchaSiteKey) return false;
  return s.formDeliveryMode === 'php'
    ? Boolean(s.formRecipient) && (s.formCaptcha !== 'turnstile' || Boolean(s.formCaptchaSecret))
    : /^https:\/\/[^\s<>"']+$/.test(s.formEndpoint);
}
export function deliveryMissing(settings) {
  const s = normalizeDelivery(settings);
  if (s.formDeliveryMode === 'php' && !s.formRecipient)
    return t('Deine E-Mail-Adresse für eingehende Nachrichten fehlt noch.');
  if (s.formDeliveryMode === 'endpoint' && !s.formEndpoint)
    return t('Die HTTPS-Adresse des Formular-Dienstes fehlt noch.');
  if (s.formCaptcha === 'turnstile' && !s.formCaptchaSiteKey)
    return t('Der öffentliche Turnstile-Schlüssel (Site Key) fehlt noch.');
  if (s.formCaptcha === 'turnstile' && s.formDeliveryMode === 'php' && !s.formCaptchaSecret)
    return t('Der geheime Turnstile-Schlüssel (Secret Key) fehlt noch.');
  return '';
}
// Older projects can override the website's delivery settings on individual forms.
export function formDeliveryFor(e, settings, section) {
  const endpoint = e.endpoint && normalizeDelivery({formEndpoint: e.endpoint}).formEndpoint;
  const delivery = normalizeDelivery(endpoint ? {...settings, formDeliveryMode: 'endpoint', formEndpoint: endpoint} : settings);
  const mode = delivery.formDeliveryMode;
  const action = deliveryReady(delivery) ? (mode === 'php' ? phpFormAction : delivery.formEndpoint) : '';
  // A form embedded in a legacy contact section falls back to the enclosing form's action.
  if (!action && section?.kind === 'form' && section.endpoint)
    return formDeliveryFor({endpoint: section.endpoint}, settings);
  return {delivery, mode, action};
}

export function projectFormDelivery(project) {
  const plan = {missing: 0, php: 0, endpoints: new Set()};
  for (const page of contentPages(project))
    for (const section of page.sections)
      for (const e of section.elements) {
        if (e.type !== 'form') continue;
        const {mode, action} = formDeliveryFor(e, project.settings, section);
        if (!action) plan.missing++;
        else if (mode === 'php') plan.php++;
        else plan.endpoints.add(action);
      }
  return plan;
}

export function renderFormArea(e, s, {editing = false, withinForm = false} = {}) {
  const n = normalizeFormArea(e),
    {delivery, mode, action} = formDeliveryFor(e, s),
    tag = withinForm ? 'div' : 'form';
  const fieldMarkup = field => {
    const showLabel = n.formShowLabels && !field.hideLabel,
      labelClass = showLabel ? '' : ' class="form-label-hidden"',
      id = `form-${e.id}-${field.id}`,
      common = `id="${esc(id)}" name="${esc(field.name)}${field.type === 'file' && field.multiple && mode === 'php' ? '[]' : ''}" ${field.required ? 'required' : ''}`,
      label = `${esc(field.label)}${field.required ? ' <span aria-hidden="true">*</span>' : ''}`;
    if (field.type === 'checkbox')
      return `<label class="builder-form-check form-full"><input type="checkbox" ${common} value="yes"><span>${label}${field.name === 'consent' && delivery.formPrivacyURL ? ` <a href="${esc(delivery.formPrivacyURL)}" target="_blank" rel="noopener">Datenschutzhinweise</a>` : ''}</span></label>`;
    if (field.type === 'file')
      return `<label class="builder-form-field form-full" for="${esc(id)}"><span${labelClass}>${label}</span><input class="input form-upload" type="file" ${common} accept="${esc(field.accept)}" ${field.multiple ? 'multiple' : ''} data-file-max-size="${field.maxFileSize}" data-file-max-count="${field.multiple ? field.maxFiles : 1}" aria-describedby="${esc(id)}-hint"><small id="${esc(id)}-hint">${field.multiple ? `Bis zu ${field.maxFiles} Dateien` : 'Eine Datei'} · maximal ${field.maxFileSize} MB pro Datei${field.accept ? ' · ' + esc(field.accept) : ''}</small></label>`;
    if (field.type === 'radio')
      return `<fieldset class="builder-form-radio form-full"><legend${labelClass}>${label}</legend>${field.options.map((option, index) => `<label><input type="radio" id="${esc(id + '-' + index)}" name="${esc(field.name)}" value="${esc(option)}" ${field.required ? 'required' : ''}> ${esc(option)}</label>`).join('')}</fieldset>`;
    const control =
      field.type === 'textarea'
        ? `<textarea class="input" ${common} rows="4" maxlength="12000" placeholder="${esc(field.placeholder)}"></textarea>`
        : field.type === 'select'
          ? `<select class="select" ${common}><option value="">${esc(field.placeholder || 'Bitte auswählen')}</option>${field.options.map(option => `<option value="${esc(option)}">${esc(option)}</option>`).join('')}</select>`
          : `<input class="input" type="${field.type}" ${common} ${field.type === 'email' ? 'autocomplete="email"' : field.name === 'name' ? 'autocomplete="name"' : ''} ${!['date', 'number'].includes(field.type) ? 'maxlength="1000"' : ''} placeholder="${esc(field.placeholder)}">`;
    const legacyKey = {name: 'formNameLabel', email: 'formEmailLabel', message: 'formMessageLabel'}[field.name];
    return `<label class="builder-form-field ${field.type === 'textarea' ? 'form-full' : ''}" for="${esc(id)}"><span${labelClass}${editing && legacyKey && showLabel ? ` data-inline-field="${legacyKey}" tabindex="0"` : ''}>${label}</span>${control}</label>`;
  };
  const captcha =
    delivery.formCaptcha === 'turnstile'
      ? `<section class="form-captcha form-full" data-form-captcha="turnstile" data-sitekey="${esc(delivery.formCaptchaSiteKey)}"><p>Spam-Schutz mit Cloudflare Turnstile. Beim Laden wird eine Verbindung zu Cloudflare hergestellt.</p><button type="button" class="site-button" data-captcha-load ${editing ? 'disabled' : ''}>Spam-Schutz laden</button><div data-captcha-widget></div><p data-captcha-status role="status" aria-live="polite">${editing ? t('Vorschau: Der Spam-Schutz wird auf der fertigen Website geprüft.') : ''}</p></section>`
      : '';
  return `<${tag} class="site-form builder-form" data-builder-form="${esc(e.id)}" data-form-mode="${mode}" data-form-success="${esc(n.formSuccessMessage)}" ${withinForm ? '' : `action="${esc(action)}" method="post" enctype="multipart/form-data"`} ${withinForm ? `data-form-action="${esc(action)}"` : ''}><h3 class="form-full" ${editing ? 'data-inline-field="title" tabindex="0"' : ''}>${esc(e.title || 'Schreib uns')}</h3><input type="hidden" name="form_id" value="${esc(e.id)}"><input type="hidden" name="subject" value="${esc(delivery.formSubject || 'Neue Nachricht über die Website')}"><div class="form-honeypot" aria-hidden="true"><label>Website<input type="text" name="company_website" tabindex="-1" autocomplete="off"></label><label>Dieses Feld bitte leer lassen<input type="text" name="_gotcha" tabindex="-1" autocomplete="off"></label></div>${n.formFields.map(fieldMarkup).join('')}${captcha}<button class="site-button btn btn-brand form-full" type="submit">${buttonContents(e, `<span${editing ? ' data-inline-field="formSubmitLabel" tabindex="0"' : ''}>${esc(e.formSubmitLabel || 'Nachricht senden')}</span>`)}</button><p class="form-status form-full" role="status" aria-live="polite"></p></${tag}>`;
}
