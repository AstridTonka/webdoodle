import {t} from './i18n.mjs';
import {deviceIcon} from './device-icons.mjs';
import {esc, uid, templateSections, clone, safeUrl} from './core.mjs';
import {pageFilename} from './page-address.mjs';
import {
  navigationItems,
  menuItems,
  normalizeExtraMenus,
  maxExtraMenus,
  resolveNavItem,
  sectionAnchor,
  normalizeNavigation,
  navigationView,
  setNavigationValue
} from './navigation.mjs';
import {parseColor, hexColor} from './colors.mjs';
import {normalizeNavItemAppearance} from './navigation-appearance.mjs';
import {
  structureNavigationDesign,
  structureItemAppearanceControls,
  navigationPreviewBody,
  navigationPreviewDocument
} from './navigation-design-ui.mjs';
import {bindNavigation} from './navigation-runtime.mjs';
import {navParent, navDescendants, moveNavItem, removeNavItem} from './navigation-tree.mjs';
import {navigationIconPicker} from './navigation-icons.mjs';
import {newsPosts} from './news.mjs';

const option = (value, label, current) =>
  `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(label)}</option>`;
const select = (label, key, value, options) =>
  `<label class="field"><span>${label}</span><select data-structure-field="${key}">${options.map(([id, label]) => option(id, label, value)).join('')}</select></label>`;
const button = (action, label, extra = '') =>
  `<button type="button" class="btn btn-outline" data-structure-action="${action}" ${extra}>${label}</button>`;
// menuId '' is the main menu; any other id one of the project's own menus (project.menus).
export function structureItems(project, menuId = '') {
  return menuItems(project, menuId);
}
export function customizeStructure(project, menuId = '') {
  if (menuId) {
    const menu = project.menus?.find(menu => menu.id === menuId);
    return menu ? menu.items : [];
  }
  if (project.navigation.mode === 'auto') {
    project.navigation.items = JSON.parse(JSON.stringify(navigationItems(project)));
    project.navigation.mode = 'custom';
  }
  return project.navigation.items;
}
function setStructureItems(project, menuId, items) {
  if (!menuId) project.navigation.items = items;
  else {
    const menu = project.menus?.find(menu => menu.id === menuId);
    if (menu) menu.items = items;
  }
}
// Sections are addressed as "page id|section id": they are only unique within their page.
const sectionSourceID = (page, section) => `${page.id}|${section.id}`;
export function insertStructureSource(project, kind, id, parentId = '', beforeId = '', menuId = '') {
  const [pageId, sectionId] = kind === 'section' ? id.split('|') : [kind === 'page' ? id : '', ''],
    target =
      kind === 'post'
        ? project.news?.posts.find(post => post.id === id)
        : project.pages.find(page => page.id === pageId && (kind === 'page' || page.sections.some(s => s.id === sectionId)));
  if (!target) return '';
  if (menuId && !project.menus?.some(menu => menu.id === menuId)) return '';
  const items = customizeStructure(project, menuId);
  if (items.length >= 100) return '';
  const item = {
    id: uid(),
    type: kind,
    pageId,
    sectionId,
    label: '',
    href: '',
    appearance: 'link',
    newTab: false,
    buttonIcon: '',
    buttonIconPosition: 'after',
    ...(kind === 'post' ? {postId: id} : {})
  };
  items.push(item);
  if (!moveNavItem(items, item.id, parentId, beforeId)) {
    items.pop();
    return '';
  }
  return item.id;
}
const sourceMatches = (item, kind, id) =>
  item.type === kind &&
  (kind === 'page' ? item.pageId : kind === 'section' ? `${item.pageId}|${item.sectionId}` : item.postId) === id;
export function placeStructureSource(project, kind, id, parentId = '', beforeId = '', menuId = '') {
  const existing = structureItems(project, menuId).find(item => sourceMatches(item, kind, id));
  if (!existing) return insertStructureSource(project, kind, id, parentId, beforeId, menuId);
  return moveNavItem(customizeStructure(project, menuId), existing.id, parentId, beforeId) ? existing.id : '';
}
export function removeStructureSource(project, kind, id, menuId = '') {
  const removed = customizeStructure(project, menuId)
    .filter(item => sourceMatches(item, kind, id))
    .map(item => item.id);
  for (const itemID of removed) setStructureItems(project, menuId, removeNavItem(customizeStructure(project, menuId), itemID));
  return removed;
}
export function reorderStructureSource(project, kind, id, beforeId) {
  if (kind === 'page') {
    const pages = project.pages,
      source = pages.find(page => page.id === id),
      target = pages.find(page => page.id === beforeId);
    if (!source || !target || source === target || source.slug === 'index' || target.slug === 'index') return false;
    customizeStructure(project);
    pages.splice(pages.indexOf(source), 1);
    pages.splice(pages.indexOf(target), 0, source);
    return true;
  }
  if (kind !== 'post') return false;
  const posts = newsPosts(project, {includeDrafts: true}),
    source = posts.find(post => post.id === id),
    target = posts.find(post => post.id === beforeId);
  if (!source || !target || source === target) return false;
  posts.splice(posts.indexOf(source), 1);
  posts.splice(posts.indexOf(target), 0, source);
  project.news.posts = posts;
  project.news.order = 'manual';
  return true;
}

export function createStructureEditor(api) {
  let selected = '',
    menuId = '',
    query = '',
    drag = null,
    designDevice = api.getDevice?.() || 'desktop',
    designBefore = null,
    previewController = null,
    previewObserver = null,
    previewVisible = false,
    previewMenuOpen = true,
    // Design group to open and reveal on the next open() (set by openDesign).
    revealGroup = '';
  const collapsed = new Set(),
    // Pages whose sections are folded open or closed by hand; the open page starts open.
    sectionFolds = new Map();
  const project = api.getProject;
  const normalize = () => {
    const p = project();
    p.navigation = normalizeNavigation(p.navigation, p.pages, {image: value => safeUrl(value, true)});
    if (p.menus) p.menus = normalizeExtraMenus(p.menus);
    if (menuId && !p.menus?.some(menu => menu.id === menuId)) menuId = '';
  };
  const syncHistory = () => {
    for (const [action, key] of [
      ['undo', 'canUndo'],
      ['redo', 'canRedo']
    ]) {
      const control = api.document.querySelector(`[data-structure-action="${action}"]`);
      if (control) control.disabled = !api[key]?.();
    }
  };
  const finishDesign = () => {
    if (designBefore) {
      const before = designBefore;
      designBefore = null;
      api.commit(before);
      syncHistory();
    }
  };
  const destroyPreview = () => {
    previewController?.destroy();
    previewController = null;
    previewObserver?.disconnect();
    previewObserver = null;
  };
  const change = fn => {
    finishDesign();
    api.finish?.();
    api.mutate(() => {
      fn();
      normalize();
    });
    open();
  };
  const scalePreview = () => {
    const frame = api.document.querySelector('[data-structure-preview]'),
      stage = frame?.parentElement;
    if (!stage) return;
    const width = {desktop: 1120, tablet: 900, mobile: 390}[designDevice],
      scale = Math.min(1, (stage.clientWidth || width) / width);
    Object.assign(frame.style, {
      width: width + 'px',
      height: Math.max(260, (stage.clientHeight || 200) / scale) + 'px',
      transform: `scale(${scale})`
    });
  };
  const bindPreview = doc => {
    previewController?.destroy();
    const p = project();
    doc.body.innerHTML = navigationPreviewBody(p, api.getPage(), designDevice);
    doc.onclick = event => {
      if (event.target.closest('a[href]')) event.preventDefault();
    };
    previewController = bindNavigation(doc, {
      device: designDevice,
      open: previewMenuOpen,
      editing: true,
      onChange: open => {
        previewMenuOpen = open;
      }
    });
    const items = structureItems(p, menuId),
      path = [];
    let current = items.find(item => item.id === selected),
      seen = new Set();
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      path.unshift(current.id);
      current = items.find(item => item.id === current.parentId);
    }
    if (!path.length) {
      const first = doc.querySelector('[data-nav-submenu-toggle]');
      if (first) path.push(first.getAttribute('aria-controls').replace('nav-submenu-', ''));
    }
    for (const id of path) {
      const panel = doc.getElementById('nav-submenu-' + id),
        control = panel?.parentElement.querySelector(':scope > [data-nav-submenu-toggle]');
      if (control?.getAttribute('aria-expanded') === 'false') control.click();
    }
    scalePreview();
  };
  const refreshDesign = () => {
    api.renderCanvas?.();
    api.saveDraft?.();
    const frame = api.document.querySelector('[data-structure-preview]');
    if (frame?.contentDocument?.querySelector('.navigation-preview-context')) bindPreview(frame.contentDocument);
  };
  const updateDesign = (control, final = false) => {
    if (!control || (control.type === 'number' && control.value === '' && !final)) return;
    const itemField = control.dataset.structureItemField,
      key = itemField || control.dataset.structureNavField;
    if (!key) return;
    const color = control.matches('[data-color-value]');
    if (color) {
      const valid =
        Boolean(parseColor(control.value)) ||
        (control.value === '' && control.closest('[data-color-field]').dataset.colorAuto === 'true');
      control.setCustomValidity(valid ? '' : t('Bitte eine gültige HEX- oder RGBA-Farbe eingeben.'));
      if (!valid) return;
    }
    if (!designBefore) {
      api.finish?.();
      designBefore = clone(project());
    }
    const value =
      control.type === 'checkbox'
        ? control.checked
        : ['number', 'range'].includes(control.type)
          ? Number(control.value)
          : color && control.value
            ? hexColor(control.value)
            : control.value;
    const p = project();
    if (itemField) {
      const item = customizeStructure(p, menuId).find(item => item.id === selected);
      if (!item) return;
      const normalized = normalizeNavItemAppearance({...item, [key]: value});
      if (Object.hasOwn(normalized, key)) item[key] = normalized[key];
      else delete item[key];
    } else if (key === 'scrollBehavior') {
      p.navigation.sticky = value !== 'static';
      p.navigation.hideOnScroll = value === 'smart';
    } else {
      setNavigationValue(p.navigation, designDevice, key, value);
      if (key === 'toggleRadius') setNavigationValue(p.navigation, designDevice, 'toggleRadiusMode', 'all');
      if (key.endsWith('Display')) previewMenuOpen = true;
    }
    normalize();
    refreshDesign();
    if (final) {
      finishDesign();
      if (!color && control.tagName !== 'SELECT') {
        const source = itemField
            ? structureItems(project(), menuId).find(item => item.id === selected)
            : navigationView(project().navigation, designDevice),
          [property, child] = key.split('.'),
          normalized = child ? source?.[property]?.[child] : source?.[property];
        if (control.type === 'checkbox') control.checked = Boolean(normalized);
        else if (key !== 'scrollBehavior') control.value = normalized ?? (control.type === 'number' ? 0 : '');
      }
      if (control.tagName === 'SELECT') open();
    }
  };
  const sourceCard = (kind, entry) => {
    const name = kind === 'post' ? entry.title : entry.name,
      id = entry.id,
      inMenu = structureItems(project(), menuId).some(item => sourceMatches(item, kind, id));
    const status =
      kind === 'post'
        ? entry.status === 'published'
          ? t('Veröffentlicht')
          : t('Entwurf')
        : entry.slug === 'index'
          ? t('Startseite')
          : entry.slug + '.html';
    return `<article class="structure-source ${inMenu ? 'is-in-menu' : ''}" draggable="true" data-structure-source="${kind}" data-id="${esc(id)}" data-structure-search="${esc(name.toLocaleLowerCase('de'))}" title="${esc(name + ' · ' + status)}"><input type="checkbox" data-structure-source-select data-kind="${kind}" data-id="${esc(id)}" ${inMenu ? 'checked' : ''} aria-label="${esc(t('{name} für das Menü auswählen', {name}))}"><span class="structure-grip" aria-hidden="true">⠿</span><div><strong>${esc(name)}</strong></div>${button('source-edit', '✎', `data-kind="${kind}" data-id="${esc(id)}" aria-label="${esc(t('{name} bearbeiten', {name}))}"`)}</article>`;
  };
  // Jump targets: every section of every page, with its anchor.
  const sectionCard = (page, section) => {
    const id = sectionSourceID(page, section),
      anchor = '#' + sectionAnchor(page, section),
      inMenu = structureItems(project(), menuId).some(item => sourceMatches(item, 'section', id));
    return `<article class="structure-source ${inMenu ? 'is-in-menu' : ''}" draggable="true" data-structure-source="section" data-id="${esc(id)}" data-structure-search="${esc((section.name + ' ' + anchor).toLocaleLowerCase('de'))}" title="${esc(section.name + ' · ' + anchor)}"><input type="checkbox" data-structure-source-select data-kind="section" data-id="${esc(id)}" ${inMenu ? 'checked' : ''} aria-label="${esc(t('{name} für das Menü auswählen', {name: section.name}))}"><span class="structure-grip" aria-hidden="true">⠿</span><div><strong>${esc(section.name)}</strong><small class="structure-anchor">${esc(anchor)}</small></div></article>`;
  };
  const sectionList = p => {
    const current = p.pages.find(page => page.id === api.getPage()?.id) || p.pages[0];
    return p.pages
      .filter(page => page.sections.length)
      .map(
        page =>
          `<details class="structure-sections" data-structure-sections="${esc(page.id)}" ${(sectionFolds.get(page.id) ?? page === current) ? 'open' : ''}><summary>${esc(page.name)} <span>${page.sections.length}</span></summary>${page.sections.map(section => sectionCard(page, section)).join('')}</details>`
      )
      .join('');
  };
  function tree(items, parent = '', depth = 0) {
    if (depth > 100) return '';
    const siblings = items.filter(item => navParent(item) === parent);
    return `<div class="structure-children ${parent ? '' : 'structure-root'}" data-structure-drop data-parent="${esc(parent)}" ${parent && collapsed.has(parent) ? 'hidden' : ''}>${siblings
      .map(item => {
        const resolved = resolveNavItem(project(), api.getPage(), item),
          post = item.type === 'post' ? project().news.posts.find(post => post.id === item.postId) : null;
        const childCount = items.filter(entry => navParent(entry) === item.id).length;
        const label = resolved.label || t('Menüpunkt'),
          warning = post?.status === 'draft' ? t('Entwurf') : resolved.missing ? t('Ziel fehlt') : '';
        return `<div class="structure-drop-line" data-structure-drop data-parent="${esc(parent)}" data-before="${esc(item.id)}" aria-hidden="true"></div><article class="structure-node ${item.id === selected ? 'is-selected' : ''}" data-structure-node="${esc(item.id)}"><div class="structure-node-card" data-structure-drop data-structure-row="${esc(item.id)}" data-parent="${esc(item.id)}"><div class="structure-node-head" draggable="true" data-structure-drag="${esc(item.id)}">${childCount ? button('collapse', collapsed.has(item.id) ? '▸' : '▾', `data-id="${esc(item.id)}" aria-expanded="${!collapsed.has(item.id)}" aria-label="${collapsed.has(item.id) ? t('Unterseiten von {label} aufklappen', {label: esc(label)}) : t('Unterseiten von {label} einklappen', {label: esc(label)})}"`) : '<span class="structure-leaf" aria-hidden="true"></span>'}<span class="structure-grip" aria-hidden="true">⠿</span><button type="button" class="structure-node-select" data-structure-action="select" data-id="${esc(item.id)}" aria-pressed="${item.id === selected}" title="${esc(label)}${warning ? ' · ' + esc(warning) : ''}"><strong>${esc(label)}</strong></button>${warning ? `<small class="structure-warning">${warning}</small>` : ''}<button type="button" class="structure-node-remove" data-structure-action="remove" data-id="${esc(item.id)}" draggable="false" aria-label="${esc(t('{label} aus dem Menü entfernen', {label}))}" title="${t('Aus dem Menü entfernen')}">&times;</button></div></div>${childCount ? tree(items, item.id, depth + 1) : ''}</article>`;
      })
      .join(
        ''
      )}<div class="structure-drop-line structure-drop-end" data-structure-drop data-parent="${esc(parent)}">${parent ? '' : t('Hier Menüpunkt ablegen')}</div></div>`;
  }
  // Own menus are plain link lists: only label, address and order per entry. Colours and sizes are
  // set on the element “Weiteres Menü” in the header or footer designer.
  function extraMenuSettings(items) {
    const p = project(),
      menu = p.menus?.find(menu => menu.id === menuId),
      item = items.find(item => item.id === selected),
      siblings = item ? items.filter(entry => navParent(entry) === navParent(item)) : [],
      index = siblings.indexOf(item);
    return `<h3>${esc(menu?.name || t('Menü'))}</h3><p class="small-note">${t('Dieses Menü erscheint als Linkliste, wo du in Kopf- oder Fußzeile das Element „Weiteres Menü“ einfügst und es dort auswählst. Farben und Größen stellst du an diesem Element ein.')}</p>${
      item
        ? `<h3>${t('Menüpunkt bearbeiten')}</h3><strong class="structure-selection-title">${esc(resolveNavItem(p, api.getPage(), item).label || t('Menüpunkt'))}</strong><div class="structure-selection-tools" role="group" aria-label="${t('Ausgewählten Menüpunkt anordnen')}">${button('up', '↑', `data-id="${esc(item.id)}" ${index === 0 ? 'disabled' : ''} aria-label="${t('Nach oben')}"`)}${button('down', '↓', `data-id="${esc(item.id)}" ${index === siblings.length - 1 ? 'disabled' : ''} aria-label="${t('Nach unten')}"`)}</div><label class="field"><span>${t('Beschriftung (leer = Zielname)')}</span><input data-structure-field="label" maxlength="100" placeholder="${esc(resolveNavItem(p, api.getPage(), item).label || 'z. B. Impressum')}" value="${esc(item.label)}"></label>${item.type === 'external' ? `<label class="field"><span>${t('Adresse')}</span><input type="url" data-structure-field="href" value="${esc(item.href)}" placeholder="https://example.org"></label>` : ''}<label class="config-check"><input type="checkbox" data-structure-field="newTab" ${item.newTab ? 'checked' : ''}> ${t('In neuem Tab öffnen')}</label>${button('remove', t('Aus Menü entfernen'), `data-id="${esc(item.id)}"`)}`
        : `<p class="info-note">${t('Wähle einen Menüpunkt, um seine Beschriftung zu ändern.')}</p>`
    }`;
  }
  function settings(items, openGroups) {
    if (menuId) return extraMenuSettings(items);
    const p = project(),
      nav = navigationView(p.navigation, designDevice),
      item = items.find(item => item.id === selected),
      excluded = item ? navDescendants(items, item.id) : new Set();
    const siblings = item ? items.filter(entry => navParent(entry) === navParent(item)) : [],
      index = siblings.indexOf(item);
    const actions = item
      ? `<div class="structure-selection-tools" role="group" aria-label="${t('Ausgewählten Menüpunkt anordnen')}">${button('up', '↑', `data-id="${esc(item.id)}" ${index === 0 ? 'disabled' : ''} aria-label="${t('Nach oben')}"`)}${button('down', '↓', `data-id="${esc(item.id)}" ${index === siblings.length - 1 ? 'disabled' : ''} aria-label="${t('Nach unten')}"`)}${button('indent', '↳', `data-id="${esc(item.id)}" ${index === 0 ? 'disabled' : ''} aria-label="${t('Als Unterseite einordnen')}"`)}${button('outdent', '↰', `data-id="${esc(item.id)}" ${!navParent(item) ? 'disabled' : ''} aria-label="${t('Eine Ebene nach außen')}"`)}</div>`
      : '';
    return `<h3>${t('Menü gestalten')}</h3>${select(t('Untermenüs'), 'submenuStyle', nav.submenuStyle, [
      ['flyout', t('Flyout · aufklappbare Liste')],
      ['mega', t('Mega-Menü · mehrere Spalten')]
    ])}${select(
      t('Spalten im Mega-Menü'),
      'megaColumns',
      String(nav.megaColumns),
      [2, 3, 4, 5, 6].map(n => [String(n), String(n)])
    )}<label class="field"><span>${t('Rundung Untermenü (px)')}</span><input type="number" data-structure-nav-field="submenuRadius" value="${nav.submenuRadius < 0 ? nav.menuRadius : nav.submenuRadius}" min="0" max="80" step="1"></label><p class="small-note">${t('Im Mega-Menü bilden die direkten Unterpunkte die Spalten. Weitere Ebenen erscheinen darunter. Mobil öffnen Unterpunkte als Akkordeon.')}</p><hr>${
      item
        ? `<h3>${t('Menüpunkt bearbeiten')}</h3><strong class="structure-selection-title">${esc(resolveNavItem(p, api.getPage(), item).label || t('Menüpunkt'))}</strong>${actions}<label class="field"><span>${t('Beschriftung (leer = Zielname)')}</span><input data-structure-field="label" maxlength="100" placeholder="${esc(resolveNavItem(p, api.getPage(), item).label || t('z. B. Kontakt'))}" value="${esc(item.label)}"></label>${navigationIconPicker(item.icon, {id: item.id})}${structureItemAppearanceControls(item)}<label class="field"><span>${t('Kurzbeschreibung')}</span><textarea data-structure-field="description" maxlength="300" rows="3">${esc(item.description || '')}</textarea></label>${select(t('Übergeordneter Menüpunkt'), 'parentId', navParent(item), [['', t('Hauptebene')], ...items.filter(entry => entry.id !== item.id && !excluded.has(entry.id)).map(entry => [entry.id, resolveNavItem(p, api.getPage(), entry).label || entry.label || t('Menüpunkt')])])}${
            !navParent(item)
              ? select(t('Untermenü dieses Eintrags'), 'itemSubmenuStyle', item.submenuStyle || '', [
                  ['', t('Globale Einstellung')],
                  ['flyout', t('Flyout')],
                  ['mega', t('Mega-Menü')]
                ])
              : `<p class="small-note">${t('Flyout oder Mega-Menü stellst du beim zugehörigen Eintrag der Hauptebene ein.')}</p>`
          }${select(
            t('Spaltenbreite im Mega-Menü'),
            'columnSpan',
            String(item.columnSpan || 1),
            [1, 2, 3, 4, 5, 6].map(n => [String(n), n === 1 ? t('1 Spalte') : t('{n} Spalten', {n})])
          )}${item.type === 'external' ? `<label class="field"><span>${t('Adresse')}</span><input type="url" data-structure-field="href" value="${esc(item.href)}" placeholder="https://example.org"></label>` : ''}${select(
            t('Darstellung'),
            'appearance',
            item.appearance,
            [
              ['link', t('Textlink')],
              ['button', t('Button')]
            ]
          )}<label class="config-check"><input type="checkbox" data-structure-field="newTab" ${item.newTab ? 'checked' : ''}> ${t('In neuem Tab öffnen')}</label>${button('remove', t('Aus Menü entfernen'), `data-id="${esc(item.id)}"`)}<p class="small-note">${t('Entfernt nur den Menüpunkt. Seine Unterpunkte bleiben erhalten.')}</p>`
        : `<p class="info-note">${t('Wähle einen Menüpunkt, um Icon, Beschriftung und Untermenü einzustellen.')}</p>`
    }${structureNavigationDesign(p, designDevice, {openGroups})}`;
  }
  function open() {
    finishDesign();
    api.finish?.();
    destroyPreview();
    const previous = api.document.querySelector('.structure-navigation-design'),
      openGroups = revealGroup
        ? [revealGroup]
        : previous
          ? [...previous.querySelectorAll('[data-structure-style-group][open]')].map(
              node => node.dataset.structureStyleGroup
            )
          : ['header'];
    const focused = api.document.activeElement,
      focusAction = focused?.dataset.structureAction,
      focusID = focused?.dataset.id;
    const scrolls = [
        ...api.document.querySelectorAll(
          '.structure-library,.structure-map,.structure-settings,.structure-board-viewport'
        )
      ].map(node => ({top: node.scrollTop, left: node.scrollLeft})),
      p = project(),
      items = structureItems(p, menuId);
    api.openModal(
      `<div class="structure-editor"><header class="structure-header"><div><span class="overline">${t('DEINE WEBSITE PLANEN')}</span><h2>${t('Seiten, Beiträge & Menü')}</h2><p>${t('Seiten auswählen, Titel ziehen und Unterseiten einrücken.')}</p></div><div class="structure-history">${button('undo', t('↶ Rückgängig'), api.canUndo?.() ? '' : 'disabled')}${button('redo', t('↷ Wiederholen'), api.canRedo?.() ? '' : 'disabled')}</div><span class="structure-save" role="status">${t('Änderungen werden automatisch gespeichert')}</span></header><div class="structure-grid"><section class="structure-library" aria-label="${t('Seiten und Beiträge')}"><h3>${t('Für das Menü auswählen')}</h3><p class="small-note">${t('Häkchen setzen oder in die Mitte ziehen. Nur aufgenommene Einträge erscheinen in der Hierarchie.')}</p><label class="field"><span>${t('Inhalte suchen')}</span><input type="search" data-structure-search-input value="${esc(query)}" placeholder="${t('Seite, Abschnitt oder Beitrag …')}"></label><details class="structure-create"><summary>${t('+ Neue Seite erstellen')}</summary><form data-structure-page-form><label class="field"><span>${t('Seitenname')}</span><input name="name" required maxlength="60" placeholder="${t('z. B. Über uns')}"></label><label class="config-check"><input type="checkbox" name="inMenu" checked> ${t('Gleich ins Menü aufnehmen')}</label><button type="submit" class="btn btn-primary">${t('Seite erstellen')}</button></form></details>${button('new-post', t('+ Beitrag schreiben'))}<h4>${t('Seiten')} <span>${p.pages.length}</span></h4><div data-structure-source-list="page">${p.pages.map(page => sourceCard('page', page)).join('')}</div><p class="small-note">${t('Die Startseite bleibt die erste Projektseite. Im Menü lässt sie sich frei verschieben.')}</p><h4>${t('Abschnitte (Anker)')}</h4><p class="small-note">${t('Ein Menüpunkt springt direkt zu diesem Abschnitt. Neue Abschnitte hier anhaken, damit sie im Menü erscheinen.')}</p><div data-structure-source-list="section">${sectionList(p)}</div><h4>${t('Beiträge')} <span>${p.news.posts.length}</span></h4><div data-structure-source-list="post">${
        newsPosts(p, {includeDrafts: true})
          .map(post => sourceCard('post', post))
          .join('') || `<p class="small-note">${t('Hier erscheint dein erster Beitrag.')}</p>`
      }</div>${p.news.order === 'manual' ? button('post-order-reset', t('Beiträge wieder nach Datum sortieren')) : ''}</section><section class="structure-map" aria-label="${t('Menüstruktur')}"><div class="structure-menus" role="group" aria-label="${t('Menüs')}">${[['', t('Hauptmenü')], ...(p.menus || []).map(menu => [menu.id, menu.name])]
        .map(
          ([id, name]) =>
            `<button type="button" class="structure-menu-tab" data-structure-action="menu-select" data-menu="${esc(id)}" aria-pressed="${id === menuId}">${esc(name)}</button>`
        )
        .join('')}${(p.menus || []).length < maxExtraMenus ? button('menu-add', t('+ Menü anlegen')) : ''}</div>${
        menuId
          ? `<div class="structure-menu-tools"><label class="field"><span>${t('Name des Menüs')}</span><input data-structure-menu-name maxlength="40" value="${esc(p.menus.find(menu => menu.id === menuId)?.name || '')}"></label>${button('menu-remove', t('Menü löschen'))}</div>`
          : ''
      }<div class="structure-map-title"><h3>${menuId ? t('Einträge') : t('Menü-Hierarchie')} <span class="structure-count">${items.length}</span></h3>${button('external', t('+ Externer Link'))}</div><div class="structure-view-tabs" ${menuId ? 'hidden' : ''} role="tablist" aria-label="${t('Menüplanung')}">${[
        ['hierarchy', t('Hierarchie')],
        ['preview', t('Menüvorschau')]
      ]
        .map(
          ([id, label]) =>
            `<button type="button" role="tab" id="structure-tab-${id}" data-structure-action="view" data-view="${id}" aria-controls="structure-panel-${id}" aria-selected="${previewVisible === (id === 'preview')}" tabindex="${previewVisible === (id === 'preview') ? 0 : -1}">${label}</button>`
        )
        .join(
          ''
        )}</div><div class="structure-hierarchy-panel" id="structure-panel-hierarchy" role="tabpanel" aria-labelledby="structure-tab-hierarchy" ${previewVisible ? 'hidden' : ''}><div class="structure-board-tools">${button('collapse-all', t('Einklappen'))}${button('expand-all', t('Aufklappen'))}<span>${t('Reihenfolge von oben nach unten')}</span></div><p class="small-note structure-drag-help">${t('Zum Sortieren an den Zeilenrand ziehen · Zum Unterordnen auf den Titel ziehen.')}</p><div class="structure-board-viewport" tabindex="0" role="region" aria-label="${t('Seitenhierarchie')}">${items.length ? tree(items) : `<div class="structure-empty" data-structure-drop data-parent="">${t('Noch keine Seiten ausgewählt. Links anhaken oder hierher ziehen.')}</div>`}</div><p class="small-note structure-map-note">${t('Die Reihenfolge hier bestimmt dein Menü. Unterseiten sind eingerückt.')}</p></div><section class="structure-live-preview" id="structure-panel-preview" role="tabpanel" aria-labelledby="structure-tab-preview" ${previewVisible ? '' : 'hidden'}><div class="structure-preview-tools"><strong>${t('Live-Menüvorschau')}</strong><div role="group" aria-label="${t('Vorschaugerät')}">${[
        ['desktop', t('Desktop')],
        ['tablet', t('Tablet')],
        ['mobile', t('Mobil')]
      ]
        .map(([id, label]) =>
          button(
            'design-device',
            deviceIcon(id) + label,
            `data-preview-device="${id}" aria-pressed="${id === designDevice}"`
          )
        )
        .join(
          ''
        )}</div>${button('preview', t('Website-Vorschau'))}</div><div class="structure-preview-stage"><iframe data-structure-preview title="${t('Menüvorschau')}" sandbox="allow-same-origin"></iframe></div></section></section><aside class="structure-settings" aria-label="${t('Menüeinstellungen')}">${settings(items, openGroups)}</aside></div></div>`,
      'structure-modal'
    );
    const root = api.document.querySelector('.structure-editor');
    const mountPreview = () => {
      const frame = root.querySelector('[data-structure-preview]');
      if (frame.hasAttribute('srcdoc')) return;
      frame.onload = () => {
        if (frame.isConnected) bindPreview(frame.contentDocument);
      };
      frame.srcdoc = navigationPreviewDocument(p, api.getPage(), designDevice, api.getNavigationCSS?.() || '');
    };
    if (previewVisible) mountPreview();
    const Observer = api.document.defaultView.ResizeObserver;
    if (Observer) {
      previewObserver = new Observer(scalePreview);
      previewObserver.observe(root.querySelector('.structure-preview-stage'));
    }
    scalePreview();
    root
      .querySelectorAll('.structure-library,.structure-map,.structure-settings,.structure-board-viewport')
      .forEach((node, index) => {
        node.scrollTop = scrolls[index]?.top || 0;
        node.scrollLeft = scrolls[index]?.left || 0;
      });
    if (revealGroup) {
      root.querySelector(`[data-structure-style-group="${revealGroup}"]`)?.scrollIntoView({block: 'start'});
      revealGroup = '';
    }
    if (focusAction)
      api.document.defaultView.requestAnimationFrame(() => {
        if (root.isConnected)
          Array.from(root.querySelectorAll('[data-structure-action]'))
            .find(node => node.dataset.structureAction === focusAction && node.dataset.id === focusID)
            ?.focus({preventScroll: true});
      });
    const filter = () => {
      for (const row of root.querySelectorAll('[data-structure-search]'))
        row.hidden = !row.dataset.structureSearch.includes(query.toLocaleLowerCase('de'));
      // A search looks into folded pages as well.
      for (const fold of root.querySelectorAll('[data-structure-sections]')) {
        const found = Boolean(fold.querySelector('[data-structure-search]:not([hidden])'));
        fold.hidden = !found;
        if (query && found) fold.open = true;
      }
    };
    for (const summary of root.querySelectorAll('[data-structure-sections] > summary'))
      summary.addEventListener('click', () => {
        const fold = summary.parentElement;
        sectionFolds.set(fold.dataset.structureSections, !fold.open);
      });
    filter();
    root.querySelector('[data-structure-search-input]').oninput = event => {
      query = event.target.value;
      filter();
    };
    root.querySelector('[data-structure-page-form]').onsubmit = event => {
      event.preventDefault();
      event.stopPropagation();
      const form = event.target;
      if (!form.reportValidity()) return;
      if (project().pages.length >= 30) {
        api.toast(t('Maximal 30 Seiten pro Projekt.'));
        return;
      }
      const name = form.elements.name.value.trim();
      if (!name) return;
      change(() => {
        const p = project();
        customizeStructure(p);
        const page = {id: uid(), name, slug: pageFilename(name, p.pages), sections: templateSections('blank')};
        p.pages.push(page);
        if (form.elements.inMenu.checked) selected = insertStructureSource(p, 'page', page.id, '', '', menuId);
      });
    };
    root.onclick = event => {
      const control = event.target.closest('[data-structure-action]');
      if (!control) return;
      const {structureAction: action, id, kind} = control.dataset;
      if (action === 'nav-color-reset') {
        const input = control.closest('[data-color-field]').querySelector('[data-color-value]');
        input.value = '';
        input.dispatchEvent(new api.document.defaultView.Event('input', {bubbles: true}));
        input.dispatchEvent(new api.document.defaultView.Event('change', {bubbles: true}));
        return;
      }
      if (action === 'design-device') {
        finishDesign();
        designDevice = control.dataset.previewDevice;
        previewMenuOpen = true;
        open();
        return;
      }
      if (action === 'view') {
        finishDesign();
        previewVisible = control.dataset.view === 'preview';
        root.querySelector('.structure-hierarchy-panel').hidden = previewVisible;
        root.querySelector('.structure-live-preview').hidden = !previewVisible;
        for (const tab of root.querySelectorAll('[data-structure-action="view"]')) {
          const active = tab === control;
          tab.setAttribute('aria-selected', String(active));
          tab.tabIndex = active ? 0 : -1;
        }
        if (previewVisible) {
          mountPreview();
          scalePreview();
        }
        return;
      }
      if (action === 'nav-reset-device') {
        change(() => {
          delete project().navigation.responsive[designDevice];
        });
        return;
      }
      if (action === 'nav-image-remove') {
        change(() => setNavigationValue(project().navigation, designDevice, control.dataset.key, ''));
        return;
      }
      finishDesign();
      if (action === 'collapse') {
        if (collapsed.has(id)) collapsed.delete(id);
        else collapsed.add(id);
        open();
        return;
      }
      if (action === 'collapse-all' || action === 'expand-all') {
        collapsed.clear();
        if (action === 'collapse-all')
          for (const item of structureItems(project(), menuId))
            if (structureItems(project(), menuId).some(child => navParent(child) === item.id)) collapsed.add(item.id);
        open();
        return;
      }
      if (action === 'select') {
        selected = id;
        open();
        return;
      }
      if (action === 'menu-select') {
        menuId = control.dataset.menu || '';
        selected = '';
        if (menuId) previewVisible = false;
        open();
        return;
      }
      if (action === 'menu-add') {
        change(() => {
          const p = project();
          p.menus = normalizeExtraMenus(p.menus);
          if (p.menus.length >= maxExtraMenus) return;
          // A first own menu is meant for the footer: legal pages go in right away.
          const legal = p.menus.length
              ? []
              : p.pages.filter(page => /datenschutz|impressum|privacy|imprint/i.test(page.slug + ' ' + page.name)),
            menu = {
              id: 'menu-' + uid().slice(0, 8),
              name: p.menus.length ? t('Menü {n}', {n: p.menus.length + 2}) : t('Fußzeilen-Menü'),
              items: legal.map(page => ({id: uid(), type: 'page', pageId: page.id, sectionId: '', label: '', href: '', appearance: 'link', newTab: false}))
            };
          p.menus.push(menu);
          menuId = menu.id;
          selected = '';
        });
        return;
      }
      if (action === 'menu-remove') {
        change(() => {
          const p = project();
          p.menus = (p.menus || []).filter(menu => menu.id !== menuId);
          menuId = '';
          selected = '';
        });
        return;
      }
      if (action === 'undo' || action === 'redo') {
        api[action]?.();
        open();
        return;
      }
      if (action === 'preview') {
        api.preview();
        return;
      }
      if (action === 'new-post') {
        api.editPost(undefined, open);
        return;
      }
      if (action === 'source-edit') {
        if (kind === 'post') api.editPost(id, open);
        else api.editPage(id, open);
        return;
      }
      if (action === 'source-add') {
        change(() => {
          selected = placeStructureSource(project(), kind, id, '', '', menuId);
        });
        return;
      }
      if (action === 'post-order-reset') {
        change(() => {
          delete project().news.order;
        });
        return;
      }
      change(() => {
        const items = customizeStructure(project(), menuId),
          item = items.find(item => item.id === id);
        if (action === 'external') {
          if (items.length >= 100) return;
          const entry = {
            id: uid(),
            type: 'external',
            pageId: '',
            sectionId: '',
            href: '',
            label: '',
            appearance: 'link',
            newTab: false
          };
          items.push(entry);
          selected = entry.id;
          return;
        }
        if (!item) return;
        if (action === 'remove') {
          setStructureItems(project(), menuId, removeNavItem(items, id));
          if (selected === id) selected = '';
          return;
        }
        const parent = navParent(item),
          siblings = items.filter(entry => navParent(entry) === parent),
          index = siblings.indexOf(item);
        if (action === 'up' && index > 0) moveNavItem(items, id, parent, siblings[index - 1].id);
        if (action === 'down' && index < siblings.length - 1)
          moveNavItem(items, id, parent, siblings[index + 2]?.id || '');
        if (action === 'indent' && index > 0) moveNavItem(items, id, siblings[index - 1].id);
        if (action === 'outdent' && parent) {
          const owner = items.find(entry => entry.id === parent),
            uncles = items.filter(entry => navParent(entry) === navParent(owner));
          moveNavItem(items, id, navParent(owner), uncles[uncles.indexOf(owner) + 1]?.id || '');
        }
      });
    };
    root.onkeydown = event => {
      const tab = event.target.closest('[data-structure-action="view"]');
      if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const tabs = [...root.querySelectorAll('[data-structure-action="view"]')],
          next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[1] : tabs.find(node => node !== tab);
        next.click();
        next.focus();
      }
    };
    root.oninput = event => {
      const control = event.target.closest('[data-structure-nav-field],[data-structure-item-field]');
      if (control) updateDesign(control);
    };
    root.onchange = async event => {
      if (event.target.matches('[data-structure-menu-name]')) {
        const name = event.target.value.trim().slice(0, 40);
        change(() => {
          const menu = project().menus?.find(menu => menu.id === menuId);
          if (menu && name) menu.name = name;
        });
        return;
      }
      const style = event.target.closest('[data-structure-nav-field],[data-structure-item-field]');
      if (style) {
        updateDesign(style, true);
        return;
      }
      if (event.target.matches('[data-structure-nav-upload]')) {
        const input = event.target,
          file = input.files?.[0];
        input.value = '';
        if (!file) return;
        finishDesign();
        const original = project(),
          device = designDevice,
          path = input.dataset.structureNavUpload;
        try {
          const result = await api.prepareImage(file, {
            kind: path === 'toggleImage' || file.type === 'image/svg+xml' ? 'logo' : 'photo',
            maxWidth: original.settings.imageMaxWidth,
            quality: original.settings.imageQuality
          });
          if (original !== project()) return;
          change(() => setNavigationValue(original.navigation, device, path, result.data));
        } catch (error) {
          api.toast(error.message);
        }
        return;
      }
      const source = event.target.closest('[data-structure-source-select]');
      if (source) {
        const {kind, id} = source.dataset,
          included = source.checked;
        change(() => {
          if (included) selected = placeStructureSource(project(), kind, id, '', '', menuId);
          else {
            const removed = removeStructureSource(project(), kind, id, menuId);
            if (removed.includes(selected)) selected = '';
          }
        });
        return;
      }
      const control = event.target.closest('[data-structure-field]');
      if (!control) return;
      if (!control.checkValidity()) {
        control.reportValidity();
        return;
      }
      const key = control.dataset.structureField,
        value = control.type === 'checkbox' ? control.checked : control.value;
      change(() => {
        const p = project();
        if (['submenuStyle', 'megaColumns'].includes(key)) {
          setNavigationValue(p.navigation, designDevice, key, key === 'megaColumns' ? Number(value) : value);
          return;
        }
        const items = customizeStructure(p, menuId),
          item = items.find(item => item.id === selected);
        if (!item) return;
        if (key === 'parentId') moveNavItem(items, item.id, value);
        else if (key === 'itemSubmenuStyle') {
          if (value) item.submenuStyle = value;
          else delete item.submenuStyle;
        } else item[key] = key === 'columnSpan' ? Number(value) : value;
      });
    };
    root.ondragstart = event => {
      const source = event.target.closest('[data-structure-source]'),
        node = event.target.closest('[data-structure-drag]');
      if (!source && !node) return;
      if (event.target.closest('input,textarea,select,.structure-node-remove')) {
        event.preventDefault();
        return;
      }
      drag = source
        ? {kind: source.dataset.structureSource, id: source.dataset.id}
        : {kind: 'menu', id: node.dataset.structureDrag};
      event.dataTransfer.setData('application/x-webdoodle-structure', JSON.stringify(drag));
      event.dataTransfer.setData('text/plain', JSON.stringify(drag));
      event.dataTransfer.effectAllowed = source ? 'copyMove' : 'move';
      root.classList.add('is-dragging');
    };
    const clear = () => {
      root.querySelectorAll('.is-drop-target').forEach(node => {
        node.classList.remove('is-drop-target');
        delete node.dataset.dropPosition;
      });
    };
    const dropTarget = event => {
      const target = event.target.closest('[data-structure-drop],[data-structure-source]');
      if (!target || !drag) return null;
      const source = target.dataset.structureSource;
      // Sections keep the order of their page; only pages and posts are sorted in the list.
      if (source === 'section') return null;
      if (source) return source === drag.kind && target.dataset.id !== drag.id ? {target, source} : null;
      const items = structureItems(project(), menuId);
      let parent = target.dataset.parent || '',
        before = target.dataset.before || '',
        position = 'inside';
      if (target.hasAttribute('data-structure-row')) {
        const item = items.find(item => item.id === target.dataset.structureRow),
          rect = target.getBoundingClientRect();
        if (!item) return null;
        if (rect.height && event.clientY < rect.top + rect.height * 0.25) {
          parent = navParent(item);
          before = item.id;
          position = 'before';
        } else if (rect.height && event.clientY > rect.bottom - rect.height * 0.25) {
          const siblings = items.filter(entry => navParent(entry) === navParent(item));
          parent = navParent(item);
          before = siblings[siblings.indexOf(item) + 1]?.id || '';
          position = 'after';
        }
      }
      const movingID = drag.kind === 'menu' ? drag.id : items.find(item => sourceMatches(item, drag.kind, drag.id))?.id;
      if (
        movingID &&
        (parent === movingID ||
          before === movingID ||
          navDescendants(items, movingID).has(parent) ||
          target.dataset.structureRow === movingID)
      )
        return null;
      return {target, parent, before, position, movingID};
    };
    root.ondragover = event => {
      if (!drag) return;
      const viewport = root.querySelector('.structure-board-viewport'),
        rect = viewport.getBoundingClientRect();
      if (
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom
      ) {
        if (event.clientY < rect.top + 36) viewport.scrollTop -= 14;
        else if (event.clientY > rect.bottom - 36) viewport.scrollTop += 14;
      }
      clear();
      const drop = dropTarget(event);
      if (!drop) {
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = drop.source || drop.movingID ? 'move' : 'copy';
      drop.target.classList.add('is-drop-target');
      drop.target.dataset.dropPosition = drop.position || 'inside';
    };
    root.ondrop = event => {
      const drop = dropTarget(event);
      if (!drop) return;
      event.preventDefault();
      event.stopPropagation();
      const payload = drag;
      drag = null;
      clear();
      change(() => {
        const p = project();
        if (drop.source) {
          reorderStructureSource(p, payload.kind, payload.id, drop.target.dataset.id);
          return;
        }
        const {parent, before} = drop;
        if (payload.kind === 'menu') {
          if (moveNavItem(customizeStructure(p, menuId), payload.id, parent, before)) selected = payload.id;
        } else selected = placeStructureSource(p, payload.kind, payload.id, parent, before, menuId);
        collapsed.delete(parent);
      });
    };
    root.ondragend = () => {
      drag = null;
      clear();
      root.classList.remove('is-dragging');
    };
  }
  return {
    open,
    // Opens the editor on one design group, e.g. 'panel' for the menu that unfolds from the switch.
    openDesign(group, device) {
      revealGroup = group;
      selected = '';
      menuId = '';
      if (device) designDevice = device;
      previewVisible = true;
      previewMenuOpen = true;
      open();
    },
    finishDesign,
    spacingUnit: key => navigationView(project().navigation, designDevice)[key + 'Unit'],
    close() {
      finishDesign();
      destroyPreview();
    },
    gradientSettings(editor) {
      const key = editor.closest('[data-structure-background]').dataset.structureBackground,
        fields = {backgroundGradientStart: 'color', backgroundGradientEnd: 'color2', backgroundGradientStops: 'stops'};
      return new Proxy(
        {},
        {
          get: (_, field) => navigationView(project().navigation, designDevice)[key][fields[field]],
          set: (_, field, value) => {
            if (fields[field]) setNavigationValue(project().navigation, designDevice, key + '.' + fields[field], value);
            return true;
          }
        }
      );
    },
    gradientChanged({final, before}) {
      normalize();
      refreshDesign();
      if (final) {
        api.commit(before);
        syncHistory();
      }
    }
  };
}
