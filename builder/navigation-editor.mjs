import {t} from './i18n.mjs';
import {moveNavItem, navParent, removeNavItem} from './navigation-tree.mjs';
import {clone, uid, safeUrl} from './core.mjs';
import {normalizeNavigation, navigationItems, navigationView, setNavigationValue} from './navigation.mjs';
import {prepareImage, uploadSummary} from './media.mjs';
import {parseColor} from './colors.mjs';
import {cornerNames} from './corners.mjs';
export function customizeNavigation(project) {
  if (project.navigation.mode === 'auto') {
    project.navigation.items = clone(navigationItems(project));
    project.navigation.mode = 'custom';
  }
  return project.navigation.items;
}
export function createNavigationEditor(api) {
  let before = null,
    busy = false;
  const editor = {panel: 'links', actions: {}};
  const project = api.getProject,
    normalize = () => {
      project().navigation = normalizeNavigation(project().navigation, project().pages, {
        image: value => safeUrl(value, true)
      });
    };
  const finish = () => {
    if (before) {
      api.commit(before);
      before = null;
    }
  };
  editor.finish = finish;
  editor.gradientSettings = element => {
    const key = element.closest('[data-nav-background]').dataset.navBackground;
    const fields = {
      backgroundGradientStart: 'color',
      backgroundGradientEnd: 'color2',
      backgroundGradientStops: 'stops'
    };
    return new Proxy(
      {},
      {
        get: (_, field) => navigationView(project().navigation, api.getDevice())[key][fields[field]],
        set: (_, field, value) => {
          if (fields[field])
            setNavigationValue(project().navigation, api.getDevice(), key + '.' + fields[field], value);
          return true;
        }
      }
    );
  };
  const update = input => {
    if (input.matches('[data-color-value]')) {
      const valid =
        Boolean(parseColor(input.value)) ||
        (input.value === '' && input.closest('[data-color-field]')?.dataset.colorAuto === 'true');
      input.setCustomValidity(valid ? '' : t('Bitte eine gültige Rahmenfarbe eingeben.'));
      if (!valid) return;
    }
    if (!before) before = clone(project());
    const nav = project().navigation,
      device = api.getDevice();
    let value =
      input.type === 'checkbox'
        ? input.checked
        : ['number', 'range'].includes(input.type)
          ? Number(input.value)
          : input.value;
    if (input.hasAttribute('data-nav-field')) {
      const path = input.dataset.navField;
      if (path === 'mode') {
        if (value === 'custom') customizeNavigation(project());
        else nav.mode = 'auto';
      } else if (path === 'scrollBehavior') {
        nav.sticky = value !== 'static';
        nav.hideOnScroll = value === 'smart';
      } else {
        if (
          ['toggleRadiusMode', 'closeRadiusMode'].includes(path) &&
          value === 'individual' &&
          navigationView(nav, device)[path] !== 'individual'
        ) {
          const prefix = path.replace('RadiusMode', ''),
            radius = navigationView(nav, device)[prefix + 'Radius'];
          for (const [corner] of cornerNames) setNavigationValue(nav, device, prefix + 'Radius' + corner, radius);
        }
        setNavigationValue(nav, device, path, value);
      }
      normalize();
      if (input.type === 'range') {
        const label = `${value} %`;
        input.setAttribute('aria-valuetext', label);
        input.closest('.nav-range')?.querySelector('output')?.replaceChildren(document.createTextNode(label));
      }
      if (path === `${device}Display`) api.setMenuOpen(value === 'toggle');
      input
        .closest('.color-field')
        ?.querySelector('code')
        ?.replaceChildren(document.createTextNode(value || t('Automatisch')));
    } else {
      const id = input.closest('[data-nav-item]').dataset.navItem,
        item = customizeNavigation(project()).find(item => item.id === id);
      if (!item) return;
      const key = input.dataset.navItemField;
      if (key === 'parentId') moveNavItem(project().navigation.items, item.id, String(value));
      else if (key === 'sectionTarget') {
        [item.pageId, item.sectionId] = String(value).split('|');
      } else if (key === 'type' && item.type !== value) {
        item.type = value;
        item.pageId = project().pages[0].id;
        item.sectionId = project().pages[0].sections[0]?.id || '';
        item.href = '';
      } else if (
        [
          'label',
          'pageId',
          'postId',
          'href',
          'appearance',
          'newTab',
          'buttonIcon',
          'buttonIconPosition',
          'icon'
        ].includes(key)
      )
        item[key] = value;
      normalize();
      if (key === 'href')
        input.setCustomValidity(
          value && !project().navigation.items.find(entry => entry.id === id)?.href
            ? t('Bitte https://…, mailto:… oder tel:… eingeben.')
            : ''
        );
    }
    api.renderCanvas();
    api.saveDraft();
  };
  document.addEventListener('focusin', event => {
    if (event.target.matches('[data-nav-field],[data-nav-item-field]') && !before) before = clone(project());
  });
  document.addEventListener('input', event => {
    if (event.target.matches('[data-nav-field],[data-nav-item-field]')) update(event.target);
  });
  document.addEventListener('change', async event => {
    const input = event.target;
    if (input.matches('[data-nav-field],[data-nav-item-field]')) {
      update(input);
      finish();
      if (input.type !== 'range' && !input.matches('[data-color-value]')) api.renderPanel();
      return;
    }
    if (!input.matches('[data-nav-upload]')) return;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (busy) {
      api.toast(t('Bitte den laufenden Bild-Upload abwarten.'));
      return;
    }
    finish();
    busy = true;
    const original = project(),
      device = api.getDevice(),
      path = input.dataset.navUpload;
    try {
      api.toast(t('Navigationsbild wird optimiert …'));
      const settings = original.settings;
      const result = await prepareImage(file, {
        kind: file.type === 'image/svg+xml' ? 'logo' : 'photo',
        maxWidth: path === 'toggleImage' ? 256 : settings.imageMaxWidth,
        quality: settings.imageQuality
      });
      if (project() !== original) {
        api.toast(t('Das Projekt wurde gewechselt. Bitte das Bild erneut wählen.'));
        return;
      }
      api.mutate(() => {
        setNavigationValue(original.navigation, device, path, result.data);
        normalize();
      });
      api.toast(uploadSummary([result]));
    } catch (error) {
      api.toast(error.message);
    } finally {
      busy = false;
    }
  });
  const selectPanel = value => {
    finish();
    editor.panel = value;
    if (['menu', 'close'].includes(value) && project().navigation[`${api.getDevice()}Display`] === 'toggle')
      api.setMenuOpen(true);
    api.renderPanel();
    document.querySelector(`[data-nav-panel="${editor.panel}"]`)?.focus();
  };
  document.addEventListener('click', event => {
    const tab = event.target.closest('[data-nav-panel]');
    if (tab) selectPanel(tab.dataset.navPanel);
  });
  document.addEventListener('keydown', event => {
    const tab = event.target.closest('[data-nav-panel]');
    if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const values = ['links', 'header', 'menu', 'close'],
      index = values.indexOf(editor.panel);
    selectPanel(
      event.key === 'Home'
        ? 'links'
        : event.key === 'End'
          ? 'close'
          : values[(index + (event.key === 'ArrowRight' ? 1 : values.length - 1)) % values.length]
    );
  });
  const mutate = fn => {
    finish();
    api.mutate(() => {
      fn();
      normalize();
    });
  };
  const move = (id, delta) =>
    mutate(() => {
      const items = customizeNavigation(project()),
        item = items.find(item => item.id === id);
      if (!item) return;
      const siblings = items.filter(entry => navParent(entry) === navParent(item)),
        index = siblings.indexOf(item);
      if (index + delta < 0 || index + delta >= siblings.length) return;
      moveNavItem(items, id, navParent(item), delta < 0 ? siblings[index - 1].id : siblings[index + 2]?.id || '');
    });
  editor.actions = {
    'nav-item-add': () =>
      mutate(() => {
        const items = customizeNavigation(project());
        if (items.length >= 100) {
          api.toast(t('Maximal 100 Menüeinträge.'));
          return;
        }
        // While a post layout is open, link the post instead of an editor-only page id.
        const current = api.getPage();
        items.push({
          id: uid(),
          ...(current.newsPage?.postID
            ? {type: 'post', pageId: '', postId: current.newsPage.postID}
            : {type: 'page', pageId: current.id}),
          sectionId: '',
          href: '',
          label: '',
          appearance: 'link',
          newTab: false
        });
        editor.panel = 'links';
      }),
    'nav-item-up': button => move(button.dataset.id, -1),
    'nav-item-down': button => move(button.dataset.id, 1),
    'nav-item-delete': button =>
      mutate(() => {
        project().navigation.items = removeNavItem(customizeNavigation(project()), button.dataset.id);
      }),
    'nav-clear': button =>
      mutate(() => setNavigationValue(project().navigation, api.getDevice(), button.dataset.key, '')),
    'nav-reset-device': () =>
      mutate(() => {
        delete project().navigation.responsive[api.getDevice()];
      }),
    'nav-test-menu': () => {
      finish();
      api.setMenuOpen(!api.isMenuOpen());
    },
    'nav-new-page': () => {
      finish();
      api.addPage();
    },
    'nav-manage-pages': () => {
      finish();
      api.managePages();
    }
  };
  return editor;
}
