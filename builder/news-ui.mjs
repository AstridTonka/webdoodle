import {copyPostLayout, createPostLayout, updatePostFields} from './news-layout.mjs';
import {t} from './i18n.mjs';
import {translationLanguages} from './project-translation.mjs';
import {normalizeNews, normalizeNewsElement, newsPosts, newsBase, newsSlug, newsPostURL} from './news.mjs';
import {colorControl} from './color-picker.mjs';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
const newsLanguages = project => {
  const name = lang => translationLanguages.find(([code]) => code === lang)?.[1] || lang.toUpperCase(),
    main = (project.settings.lang || 'de').split('-')[0];
  return [['', name(main)], ...project.localizations.map(({lang}) => [lang, name(lang)])];
};
export function newsContentControls(element, project, {field, select}) {
  const n = normalizeNewsElement(element),
    categories = [...new Set((project.news?.posts || []).map(post => post.category).filter(Boolean))].sort();
  if (n.newsCategory && !categories.includes(n.newsCategory)) categories.push(n.newsCategory);
  return `<button type="button" class="btn btn-wide btn-outline" data-action="news-manage">${t('Beiträge verwalten')}</button>${field(t('Überschrift der Übersicht'), 'element.newsHeading', n.newsHeading)}<label class="field"><span>${t('Kategorie anzeigen')}</span><select data-field="element.newsCategory"><option value="">${t('Alle Kategorien')}</option>${categories.map(category => `<option value="${esc(category)}" ${category === n.newsCategory ? 'selected' : ''}>${esc(category)}</option>`).join('')}</select></label>${field(t('Anzahl Beiträge'), 'element.newsLimit', n.newsLimit, 'number', 'min="1" max="100"')}${[
    ['newsShowImage', t('Vorschaubilder')],
    ['newsShowDate', t('Datum')],
    ['newsShowCategory', t('Kategorie')],
    ['newsShowAll', t('Link zur vollständigen Übersicht')]
  ]
    .map(
      ([key, label]) =>
        `<label class="config-check"><input type="checkbox" data-field="element.${key}" ${n[key] ? 'checked' : ''}> ${t('{item} anzeigen', {item: label})}</label>`
    )
    .join(
      ''
    )}<p class="small-note">${project.news?.order === 'manual' ? t('Eigene Reihenfolge aus dem Strukturplan.') : t('Angeheftete Beiträge zuerst, danach die neuesten.')} ${t('Nur veröffentlichte Beiträge erscheinen auf der Seite.')}</p>`;
}
export function newsStyleControls(element, {field, select}) {
  if (element.type !== 'news') return '';
  const n = normalizeNewsElement(element);
  return `<div class="panel-section-label">${t('NEWS-DARSTELLUNG')}</div>${select(
    t('Darstellung'),
    'element.newsLayout',
    n.newsLayout,
    [
      ['cards', t('Karten')],
      ['list', t('Liste')]
    ]
  )}${field(t('Spalten bei Karten'), 'element.newsColumns', n.newsColumns, 'number', 'min="1" max="4"')}${field(t('Abstand zwischen Beiträgen (px)'), 'element.newsGap', n.newsGap, 'number', 'min="0" max="80"')}${field(t('Bildhöhe (px)'), 'element.newsImageHeight', n.newsImageHeight, 'number', 'min="80" max="500"')}${field(t('Rundung der Karten (px)'), 'element.newsCardRadius', n.newsCardRadius, 'number', 'min="0" max="80"')}${field(t('Innenabstand der Karten (px)'), 'element.newsCardPadding', n.newsCardPadding, 'number', 'min="0" max="80"')}${colorControl(t('Kartenhintergrund'), 'newsCardBackground', n.newsCardBackground, false, '#f7f6f2', {scope: 'element', automatic: true, resetAction: 'element-color-reset'})}<p class="small-note">${t('Auf schmalen Flächen wechseln die Karten automatisch auf weniger Spalten. Die vollständige Beitragsseite übernimmt den Stil der ersten Beitragsübersicht.')}</p>`;
}
export function newsSidebar(project) {
  const posts = newsPosts(project, {includeDrafts: true}),
    published = posts.filter(post => post.status === 'published').length;
  const template = project.news?.template;
  const fromTemplate = template ? `<div class="news-post-entry"><strong>${t('Beitragsvorlage')}</strong>
    <p class="small-note">${esc(template.title)}</p>
    <button type="button" class="btn btn-wide btn-outline" data-action="news-from-template">${t('+ Aus Vorlage erstellen')}</button>
    <button type="button" class="text-button" data-action="news-remove-template">${t('Vorlage entfernen')}</button></div>` : '';
  return `<button type="button" class="btn btn-wide btn-primary" data-action="news-new">${t('+ Beitrag schreiben')}</button>${fromTemplate}<button type="button" class="btn btn-wide btn-outline" data-action="add-element" data-type="news">${t('+ Beitragsübersicht einfügen')}</button><p class="small-note">${t('{published} veröffentlicht · {drafts} Entwürfe. Änderungen werden erst mit dem nächsten Website-Export veröffentlicht.', {published, drafts: posts.length - published})}</p><form id="news-title-form"><label class="field"><span>${t('Titel der vollständigen Beitragsseite')}</span><input name="newsTitle" value="${esc(project.news?.title || 'Aktuelles')}" required maxlength="160"></label><button type="submit" class="btn btn-wide btn-outline">${t('Titel übernehmen')}</button></form><button type="button" class="btn btn-wide btn-quiet" data-action="news-index-preview">${t('Übersicht ansehen')}</button><p class="small-note">${t('Link für deine Navigation:')} <strong>${newsBase(project)}.html</strong></p><label class="field"><span>${t('Beiträge suchen')}</span><input type="search" data-news-search placeholder="${t('Titel oder Kategorie')}"></label><div class="news-post-list">${posts.map(post => `<article class="news-post-entry" data-news-search-item="${esc((post.title + ' ' + post.category).toLowerCase())}"><button type="button" class="news-post-title" data-action="news-edit" data-id="${esc(post.id)}">${post.image ? `<img src="${esc(post.image)}" alt="">` : ''}<span><strong>${esc(post.title)}</strong><small>${post.lang ? post.lang.toUpperCase() + ' · ' : ''}${post.status === 'published' ? t('Veröffentlicht') : t('Entwurf')}${post.pinned ? ` · ${t('Angeheftet')}` : ''}${post.category ? ' · ' + esc(post.category) : ''}${post.date ? ' · ' + esc(post.date) : ''}</small></span></button><div class="news-post-actions"><button type="button" data-action="news-design" data-id="${esc(post.id)}">${t('Gestalten')}</button><button type="button" data-action="news-preview" data-id="${esc(post.id)}">${t('Vorschau')}</button><button type="button" data-action="news-duplicate" data-id="${esc(post.id)}">${t('Kopieren')}</button><button type="button" data-action="news-delete" data-id="${esc(post.id)}">${t('Löschen')}</button></div></article>`).join('') || `<p class="info-note">${t('Hier ist Platz für deine erste Neuigkeit. Beginne mit einem Entwurf und schau ihn dir in der Vorschau an.')}</p>`}</div><p class="info-note">${t('Eine Beitragsübersicht links unter Layout auf eine Seite ziehen. Dort werden neue veröffentlichte Beiträge automatisch angezeigt. Alles wird mit dem Projekt lokal gespeichert; ein zusätzlicher Dienst ist nicht nötig.')}</p>`;
}
const placeholders = {
  title: t('z. B. Neues aus unserem Team'),
  slug: t('Automatisch aus dem Titel'),
  date: t('TT.MM.JJJJ'),
  category: t('z. B. Unternehmen'),
  author: t('Dein Name'),
  excerpt: t('Worum geht es in diesem Beitrag?'),
  body: t('Schreibe hier deinen Beitrag …'),
  imageAlt: t('Beschreibe kurz, was das Bild zeigt.')
};
const field = (label, name, value, extra = '') =>
  `<label class="field"><span>${label}</span><input name="${name}" value="${esc(value)}" placeholder="${esc(placeholders[name] || '')}" ${extra}></label>`;
const area = (label, name, value, rows) =>
  `<label class="field"><span>${label}</span><textarea name="${name}" rows="${rows}" placeholder="${esc(placeholders[name] || '')}" maxlength="${name === 'body' ? 60000 : 1200}">${esc(value)}</textarea></label>`;
export function createNewsManager({
  document,
  getProject,
  mutate,
  openModal,
  closeModal,
  confirm,
  prepareImage,
  toast,
  editLayout,
  uid
}) {
  document.addEventListener('submit', event => {
    if (event.target.id !== 'news-title-form') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.target.reportValidity()) return;
    const title = event.target.elements.newsTitle.value.trim();
    if (title) mutate(() => (getProject().news.title = title));
  });
  document.addEventListener('input', event => {
    if (!event.target.matches('[data-news-search]')) return;
    const query = event.target.value.toLowerCase().trim();
    for (const row of document.querySelectorAll('[data-news-search-item]'))
      row.hidden = !row.dataset.newsSearchItem.includes(query);
  });
  const savePosts = (project, posts) => {
    project.news = normalizeNews({...project.news, posts});
  };
  return {
    design(id) {
      const post = getProject().news.posts.find(p => p.id === id);
      if (!post) return;
      if (!post.sections) mutate(() => {
        post.sections = createPostLayout(post);
        post.body = '';
      });
      editLayout(post.id);
    },
    saveTemplate(id) {
      const project = getProject(), post = project.news.posts.find(p => p.id === id);
      if (!post?.sections?.some(s => s.elements.length)) return toast(t('Gestalte zuerst deinen Beitrag.'));
      const save = () => {
        if (getProject() !== project) return;
        mutate(() => {
          project.news.template = {title: post.title, sections: copyPostLayout(post.sections)};
        });
        toast(t('Vorlage gespeichert. Du findest sie unter „Beiträge“.'));
      };
      if (project.news.template)
        confirm(t('Vorlage ersetzen?'), t('Bereits erstellte Beiträge bleiben unverändert.'), save);
      else save();
    },
    removeTemplate() {
      const project = getProject();
      confirm(t('Vorlage entfernen?'), t('Alle Beiträge bleiben erhalten.'), () => {
        if (getProject() === project) mutate(() => { delete project.news.template; });
      });
    },
    open(id, afterSave, useTemplate = false) {
      const project = getProject(),
        original = project.news?.posts.find(post => post.id === id);
      if (id && !original) return;
      if (!original && project.news.posts.length >= 200) {
        toast(t('Maximal 200 Beiträge pro Projekt. Bitte zunächst ältere Beiträge entfernen.'));
        return;
      }
      const template = useTemplate && project.news.template;
      const layout = original?.sections || template?.sections;
      const designButton = type => `<button type="${type}" class="btn btn-wide btn-outline" data-news-design>${t('Speichern & gestalten')}</button>`;
      const content = layout
        ? `<p class="info-note">${template ? t('Du startest mit einer Kopie der Vorlage inklusive Texten und Bildern. Tausche die Beispiele im Editor aus.') : t('Den Inhalt bearbeitest du auf der Leinwand. Hier stellst du die Angaben für die Übersicht ein.')}</p>`
        : '';
      let image = original?.image || '',
        busy = false;
      const post = original || {
        id: uid(),
        title: '',
        slug: '',
        date: '',
        category: '',
        author: '',
        excerpt: '',
        body: '',
        imageAlt: '',
        status: 'draft',
        pinned: false
      };
      openModal(
        `<form id="news-post-form" class="standard-modal news-editor"><span class="modal-eyebrow">${t('DEINE NEUIGKEIT')}</span><h2>${original ? t('Beitrag bearbeiten') : t('Beitrag schreiben')}</h2>${content}${field(t('Titel'), 'title', post.title, 'required maxlength="160"')}${designButton('button')}${field(t('Dateiname – leer lassen für automatische Adresse'), 'slug', post.slug, 'maxlength="60"')}<p class="small-note" data-news-filename></p><div class="field-row">${field(t('Datum'), 'date', post.date, 'type="date"')}${field(t('Kategorie'), 'category', post.category, 'maxlength="80" list="news-category-options"')}</div><datalist id="news-category-options">${[...new Set(project.news?.posts.map(post => post.category).filter(Boolean))].map(category => `<option value="${esc(category)}"></option>`).join('')}</datalist>${field(t('Autor/in (optional)'), 'author', post.author, 'maxlength="100"')}${area(t('Kurztext für die Übersicht'), 'excerpt', post.excerpt, 3)}${layout ? '' : area(t('Inhalt – Leerzeilen beginnen einen neuen Absatz'), 'body', post.body, 12)}<label class="upload-button">${t('Vorschaubild hochladen')}<input type="file" data-news-image accept="image/png,image/jpeg,image/webp,image/avif,image/gif" hidden></label><div class="news-editor-image" data-news-image-panel ${image ? '' : 'hidden'}><img data-news-image-preview src="${esc(image)}" alt="${t('Bildvorschau')}"><button type="button" class="text-button" data-news-image-remove>${t('Bild entfernen')}</button></div>${field(t('Alternativtext zum Bild'), 'imageAlt', post.imageAlt, 'maxlength="500"')}${project.localizations?.length ? `<label class="field"><span>${t('Sprache des Beitrags')}</span><select name="lang">${newsLanguages(project).map(([code, name]) => `<option value="${code}" ${code === (post.lang || '') ? 'selected' : ''}>${name}</option>`).join('')}</select></label><p class="small-note">${t('Seiten in dieser Sprache zeigen nur ihre eigenen Beiträge.')}</p>` : ''}<label class="field"><span>${t('Status')}</span><select name="status"><option value="draft" ${post.status === 'draft' ? 'selected' : ''}>${t('Entwurf – bleibt im Baukasten')}</option><option value="published" ${post.status === 'published' ? 'selected' : ''}>${t('Veröffentlicht – beim nächsten Export dabei')}</option></select></label><label class="config-check"><input type="checkbox" name="pinned" ${post.pinned ? 'checked' : ''}> ${t('In Übersichten oben anheften')}</label><p class="small-note">${t('Das Datum ist das angezeigte Beitragsdatum. Der Status bestimmt die Veröffentlichung; es gibt keinen automatischen Zeitplan.')}</p><p data-news-editor-status role="status" aria-live="polite"></p><button type="submit" class="btn btn-wide btn-primary" data-news-save>${t('Beitrag speichern')}</button>${designButton('submit')}</form>`
      );
      const form = document.querySelector('#news-post-form'),
        status = form.querySelector('[data-news-editor-status]'),
        save = form.querySelector('[data-news-save]'),
        panel = form.querySelector('[data-news-image-panel]'),
        preview = panel.querySelector('img');
      // Enter in a field should still use the ordinary save action for simple posts.
      const designActions = form.querySelectorAll('[data-news-design]');
      designActions[0].onclick = () => form.requestSubmit(designActions[1]);
      if (template) {
        form.elements.status.disabled = true;
        form.querySelector('[data-news-save]').hidden = true;
      }
      if (afterSave) {
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'text-button';
        back.textContent = t('← Zurück zur Struktur');
        back.onclick = afterSave;
        form.prepend(back);
      }
      const filename = () =>
        (form.querySelector('[data-news-filename]').textContent =
          `Export: ${newsBase(project, form.elements.lang?.value)}-${newsSlug(form.elements.slug.value) || newsSlug(form.elements.title.value) || 'mein-beitrag'}.html`);
      form.elements.title.oninput = filename;
      form.elements.slug.oninput = filename;
      if (form.elements.lang) form.elements.lang.onchange = filename;
      filename();
      form.querySelector('[data-news-image-remove]').onclick = () => {
        image = '';
        panel.hidden = true;
        preview.removeAttribute('src');
      };
      form.querySelector('[data-news-image]').onchange = async event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file || busy) return;
        busy = true;
        save.disabled = true;
        for (const action of designActions) action.disabled = true;
        status.textContent = t('Bild wird lokal optimiert …');
        try {
          const result = await prepareImage(file, {
            maxWidth: project.settings.imageMaxWidth,
            quality: project.settings.imageQuality
          });
          if (!form.isConnected || getProject() !== project) return;
          image = result.data;
          preview.src = image;
          panel.hidden = false;
          status.textContent = t('Bild übernommen.');
        } catch (error) {
          if (form.isConnected) status.textContent = error.message;
        } finally {
          busy = false;
          if (form.isConnected) save.disabled = false;
          for (const action of designActions) action.disabled = false;
        }
      };
      form.onsubmit = event => {
        event.preventDefault();
        event.stopPropagation();
        if (busy || !form.reportValidity()) return;
        if (getProject() !== project) {
          status.textContent = t('Das Projekt wurde gewechselt. Bitte den Beitrag neu öffnen.');
          return;
        }
        const design = !!event.submitter?.hasAttribute('data-news-design') || !!template;
        if (form.elements.status.value === 'published' && !(layout ? layout.some(s => s.elements.length) : form.elements.body.value.trim())) {
          status.textContent = t('Bitte vor dem Veröffentlichen den Inhalt ergänzen.');
          form.elements.body?.focus();
          return;
        }
        const values = Object.fromEntries(
          ['title', 'slug', 'date', 'category', 'author', 'excerpt', 'body', 'imageAlt', 'status'].map(key => [
            key,
            form.elements[key]?.value || ''
          ])
        );
        if (form.elements.lang) values.lang = form.elements.lang.value;
        const updated = {...post, ...values, image, pinned: form.elements.pinned.checked};
        if (template) {
          updated.sections = copyPostLayout(template.sections);
          updated.status = 'draft';
        }
        mutate(() => {
          if (updated.sections) updatePostFields(template || post, updated, !!template);
          else if (design) {
            updated.sections = createPostLayout(updated);
            updated.body = '';
          }
          const posts = project.news.posts.filter(item => item.id !== post.id);
          const index = project.news.posts.findIndex(item => item.id === post.id);
          posts.splice(index < 0 ? posts.length : index, 0, updated);
          savePosts(project, posts);
        });
        closeModal();
        if (design) editLayout(updated.id);
        else afterSave?.();
        toast(
          updated.status === 'published'
            ? t('Beitrag gespeichert. Beim nächsten Website-Export ist er dabei.')
            : t('Entwurf gespeichert.')
        );
      };
    },
    duplicate(id) {
      const project = getProject(),
        post = project.news.posts.find(post => post.id === id);
      if (!post) return;
      if (project.news.posts.length >= 200) {
        toast(t('Maximal 200 Beiträge pro Projekt.'));
        return;
      }
      const copy = {...post, id: uid(), title: post.title + t(' Kopie'), slug: '', status: 'draft', pinned: false};
      if (post.sections) {
        copy.sections = copyPostLayout(post.sections);
        updatePostFields(post, copy);
      }
      mutate(() => savePosts(project, [...project.news.posts, copy]));
      toast(t('Beitrag als Entwurf kopiert.'));
    },
    remove(id) {
      const project = getProject(),
        post = project.news.posts.find(post => post.id === id);
      if (!post) return;
      confirm(
        t('Beitrag löschen?'),
        t('„{title}“ aus diesem Projekt entfernen? Falls der Beitrag bereits online ist, beim nächsten Hochladen auch {url} auf dem Webspace entfernen.', {title: post.title, url: newsPostURL(project, post)}),
        () => {
          if (getProject() === project)
            mutate(() =>
              savePosts(
                project,
                project.news.posts.filter(post => post.id !== id)
              )
            );
        }
      );
    }
  };
}
