import {t} from './i18n.mjs';
import {normalizePageSEO, pageCopy, pageMetadata, pageSchemaTypes, pageSEOSuggestions, seoURL} from './page-seo.mjs';
import {bindSEOAI, seoAIMarkup} from './seo-ai-ui.mjs';
import {seoMeterMarkup, updateSEOMeter, openFoldOnInvalid} from './seo-meter.mjs';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
const input = (label, key, value, extra = '') =>
  `<label class="field"><span>${label}</span><input name="seo.${key}" value="${esc(value)}" ${extra}></label>`;
const area = (label, key, value, max, placeholder = '') =>
  `<label class="field"><span>${label}</span><textarea name="seo.${key}" rows="3" maxlength="${max}" placeholder="${esc(placeholder)}">${esc(value)}</textarea></label>`;
const typeName = (id, label) =>
  ({
    WebPage: t('Allgemeine Seite'),
    AboutPage: t('Über uns / Über mich'),
    ContactPage: t('Kontaktseite'),
    CollectionPage: t('Übersicht / Sammlung'),
    ItemPage: t('Detailseite')
  })[id] || label;
const hiddenNotice = () => t('Für Suchmaschinen ausgeblendet · über die Adresse erreichbar');
export function seoOrigin(settings, page, key) {
  if (page.seo?.[key]?.trim()) return t('Eigener Text');
  if (key === 'description') return settings.description ? t('Von der Website') : t('Noch keine Beschreibung');
  if (page.slug === 'index' && (settings.title || settings.brand)) return t('Von der Website');
  return settings.brand ? t('Aus Seitenname und Marke') : t('Aus dem Seitennamen');
}
const originRow = key =>
  `<div class="seo-origin"><span data-seo-origin="${key}"></span><button type="button" class="text-button" data-seo-default="${key}" hidden>${t('Standard verwenden')}</button></div>`;
export function pageSEOControls(page, settings) {
  const seo = normalizePageSEO(page.seo);
  return `<section class="page-seo-group page-seo-main"><h3>${t('SEO für diese Seite')}</h3><p class="small-note">${t('Leer lassen heißt: automatisch aus Seitenname und Website-Angaben. Nur ausfüllen, wenn diese Seite in Suchergebnissen anders erscheinen soll. Der Name im Menü bleibt davon unberührt.')}</p><p class="page-seo-tip" data-seo-hidden hidden>${hiddenNotice()}</p><div class="page-seo-preview" aria-label="${t('Suchergebnis-Vorschau')}"><small data-seo-preview-url></small><strong data-seo-preview-title></strong><p data-seo-preview-description></p></div><p class="small-note">${t('Ungefähre Vorschau. Suchmaschinen können Titel und Text anders anzeigen.')}</p>${input(t('Titel in Google'), 'title', seo.title, `maxlength="200" placeholder="${t('Leer = automatisch')}"`)}${seoMeterMarkup('title')}${originRow('title')}${area(t('Text unter dem Titel'), 'description', seo.description, 500, t('Ein bis zwei Sätze: Was finden Besucher auf dieser Seite?'))}${seoMeterMarkup('description')}${originRow('description')}<button type="button" class="btn btn-outline btn-wide" data-seo-suggest aria-expanded="false">${t('Vorschläge aus Seiteninhalt')}</button><div class="seo-proposals" data-seo-proposals hidden></div>${seoAIMarkup()}<label class="config-check seo-visible"><input type="checkbox" name="seo.visible" ${seo.noIndex ? '' : 'checked'}> ${t('Diese Seite in Google & Co. anzeigen')}</label><p class="small-note">${t('Ausschalten für Seiten, die niemand über die Suche finden soll, zum Beispiel eine Danke-Seite. Das ist kein Passwortschutz: Wer die Adresse kennt, kann die Seite öffnen.')}</p>${input(t('Bild beim Teilen in WhatsApp, Facebook & Co. (optional)'), 'image', seo.image, `type="url" placeholder="${t('https://…/vorschau.jpg')}"`)}<p class="small-note">${t('Vollständige Adresse eines Bildes auf deiner veröffentlichten Website. Ohne Bild zeigen viele Dienste nur Titel und Text.')}</p>${settings.siteUrl ? '' : `<p class="page-seo-tip">${t('Tipp: Trag unter Seiteneinstellungen → SEO für die Website die Adresse deiner Website ein. Dann entstehen beim Export eine Sitemap und feste Seitenadressen für Google.')}</p>`}</section><details class="page-seo-group page-seo-expert"><summary>${t('Für Profis')} <small>${t('Alles optional, die Voreinstellungen passen für die meisten Seiten')}</small></summary><label class="config-check"><input type="checkbox" name="seo.noFollow" ${seo.noFollow ? 'checked' : ''}> ${t('Links auf dieser Seite nicht folgen (nofollow)')}</label>${input(t('Canonical-Adresse'), 'canonical', seo.canonical, `type="url" placeholder="${t('Leer = eigene Seitenadresse')}"`)}<p class="small-note">${t('Nur nötig, wenn derselbe Inhalt auch unter einer anderen Adresse steht: Dann zeigt Google die hier eingetragene.')}</p>${input(t('Sprache dieser Seite'), 'lang', seo.lang, `maxlength="35" pattern="[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*" placeholder="${t('Leer = Website-Sprache, z. B. de oder en-GB')}"`)}<label class="config-check"><input type="checkbox" name="seo.structuredData" ${seo.structuredData ? 'checked' : ''}> ${t('Strukturierte Seitendaten (JSON-LD) ausgeben')}</label><p class="small-note">${t('Unsichtbare Zusatzangaben, die Suchmaschinen und KI-Suchen helfen, die Seite einzuordnen. Sie entstehen automatisch aus den Angaben oben und hier.')}</p><label class="field"><span>${t('Art der Seite')}</span><select name="seo.type">${pageSchemaTypes.map(([id, label]) => `<option value="${id}" ${seo.type === id ? 'selected' : ''}>${typeName(id, label)}</option>`).join('')}</select></label>${area(t('Sachliche Kurzfassung des Seiteninhalts'), 'summary', seo.summary, 1500)}${input(t('Schlagworte / Themen (mit Komma trennen)'), 'topics', seo.topics, `maxlength="500" placeholder="${t('z. B. Webdesign, Beratung, Berlin')}"`)}<p class="small-note">${t('Kurzfassung und Schlagworte sollen zum sichtbaren Seiteninhalt passen. Google nutzt Schlagworte nicht für die Reihenfolge der Suchergebnisse.')}</p>${settings.siteUrl ? `<p class="small-note">${t('Sitemap und robots.txt werden beim Export automatisch erstellt.')}</p>` : ''}</details>`;
}
export function pageSEOFromForm(form) {
  const values = {};
  for (const key of [
    'title',
    'description',
    'image',
    'canonical',
    'lang',
    'summary',
    'topics',
    'type',
    'noIndex',
    'noFollow',
    'structuredData'
  ]) {
    const input = form.elements.namedItem('seo.' + key);
    values[key] = input?.type === 'checkbox' ? input.checked : input?.value || '';
  }
  // The dialog asks the positive question (“show in search engines”); the data keeps noIndex.
  const visible = form.elements.namedItem('seo.visible');
  if (visible) values.noIndex = !visible.checked;
  return normalizePageSEO(values);
}
export function bindPageSEOForm(form, page, settings) {
  const refresh = () => {
    const draft = {
      ...page,
      name: form.elements.namedItem('name').value,
      slug: form.elements.namedItem('slug').value,
      seo: pageSEOFromForm(form)
    };
    const m = pageMetadata(settings, draft);
    for (const [key, value] of [
      ['url', m.canonical || `${m.url || draft.slug + '.html'}`],
      ['title', m.title],
      ['description', m.description]
    ])
      form.querySelector('[data-seo-preview-' + key + ']').textContent = value;
    form.querySelector('[data-seo-hidden]').hidden = !m.noIndex;
    for (const key of ['title','description']) {
      form.querySelector(`[data-seo-origin="${key}"]`).textContent = seoOrigin(settings, draft, key);
      form.querySelector(`[data-seo-default="${key}"]`).hidden = !draft.seo[key];
    }
    const automatic = pageMetadata(settings, {...draft, seo: {}});
    for (const key of ['title', 'description'])
      updateSEOMeter(
        form.querySelector(`[data-seo-meter="${key}"]`),
        key,
        form.elements.namedItem('seo.' + key).value,
        form.elements.namedItem('seo.' + key).value.trim() || automatic[key]
      );
    for (const key of ['canonical', 'image']) {
      const input = form.elements.namedItem('seo.' + key);
      input.setCustomValidity(
        input.value.trim() && !seoURL(input.value)
          ? t('Bitte eine vollständige HTTP- oder HTTPS-Adresse ohne Zugangsdaten eingeben.')
          : ''
      );
    }
  };
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  openFoldOnInvalid(form);
  bindSEOAI(form, {
    collect: () => ({
      language: form.elements.namedItem('seo.lang')?.value || settings.lang || 'de',
      brand: settings.brand,
      siteTitle: settings.title,
      siteDescription: settings.description,
      pageName: form.elements.namedItem('name').value,
      homepage: page.slug === 'index',
      text: pageCopy(page).slice(0, 12000)
    }),
    apply: result => {
      for (const key of ['title', 'description', 'summary', 'topics', 'type']) {
        const input = form.elements.namedItem('seo.' + key);
        if (input) input.value = result[key];
      }
      refresh();
    }
  });
  const proposals = form.querySelector('[data-seo-proposals]'),
    suggest = form.querySelector('[data-seo-suggest]');
  function hideProposals() {
    proposals.hidden = true;
    suggest.setAttribute('aria-expanded', 'false');
  }
  for (const reset of form.querySelectorAll('[data-seo-default]'))
    reset.addEventListener('click', () => {
      const field = form.elements.namedItem('seo.' + reset.dataset.seoDefault);
      field.value = '';
      hideProposals();
      refresh();
      field.focus();
    });
  suggest.addEventListener('click', () => {
    if (!proposals.hidden) return hideProposals();
    const suggestions = pageSEOSuggestions({...page, name: form.elements.namedItem('name').value}, settings);
    const labels = {title: t('Titel'), description: t('Beschreibung'), summary: t('Kurzfassung')};
    const options = Object.entries(suggestions).filter(([, value]) => value);
    proposals.innerHTML = options.length
      ? `<p>${t('Wähle die Texte aus, die du ersetzen möchtest. Sie bleiben bei späteren Änderungen fest.')}</p>` +
        options.map(([key, value]) => `<label class="config-check"><input type="checkbox" data-use-seo="${key}"><span><strong>${labels[key]}</strong><br>${esc(value)}</span></label>`).join('') +
        `<button type="button" class="btn btn-soft" data-apply-seo disabled>${t('Auswahl übernehmen')}</button>`
      : `<p>${t('Diese Seite hat noch keinen Text.')}</p>`;
    proposals.hidden = false;
    suggest.setAttribute('aria-expanded', 'true');
    const apply = proposals.querySelector('[data-apply-seo]');
    proposals.onchange = () => { apply.disabled = !proposals.querySelector(':checked'); };
    if (apply) apply.onclick = () => {
      for (const box of proposals.querySelectorAll(':checked'))
        form.elements.namedItem('seo.' + box.dataset.useSeo).value = suggestions[box.dataset.useSeo];
      hideProposals();
      refresh();
      suggest.focus();
    };
  });
  form.elements.namedItem('name').addEventListener('input', hideProposals);
  refresh();
}
