// Kept self-contained: the same function runs in the editor and script.js export.
export function bindNavigation(
  doc,
  {device = '', open = false, editing = false, scrollTarget = null, getScrollPosition = null, onChange = () => {}} = {}
) {
  doc.__navigationCleanup?.();
  const win = doc.defaultView,
    cleanups = [],
    controllers = [];
  const listen = (node, type, fn, options) => {
    node.addEventListener(type, fn, options);
    cleanups.push(() => node.removeEventListener(type, fn, options));
  };
  doc.querySelectorAll('[data-navigation]').forEach(header => {
    const toggle = header.querySelector('[data-nav-toggle]'),
      panel = header.querySelector('.nav-panel'),
      close = header.querySelector('[data-nav-close]'),
      backdrop = header.querySelector('[data-nav-backdrop]');
    let expanded = false,
      locked = false,
      oldOverflow = '',
      previousFocus = null,
      inert = [];
    const viewport = () =>
      header.getAttribute('data-nav-device') ||
      device ||
      (win.innerWidth <= 760 ? 'mobile' : win.innerWidth <= 1024 ? 'tablet' : 'desktop');
    let currentViewport = viewport();
    const root = header.closest('.site-root'),
      sticky = header.classList.contains('is-sticky'),
      smart = sticky && header.getAttribute('data-scroll-behavior') === 'smart';
    const readScroll = () =>
      Math.max(0, Number(getScrollPosition ? getScrollPosition() : win.scrollY || doc.documentElement.scrollTop) || 0);
    let headerHeight = 0,
      previousScroll = readScroll(),
      direction = 0,
      distance = 0;
    const measure = () => {
      headerHeight = header.getBoundingClientRect().height;
      header.style.setProperty('--nav-header-height', `${headerHeight}px`);
      root?.style.setProperty('--nav-anchor-offset', `${sticky ? headerHeight + 16 : 16}px`);
    };
    const updateScroll = (trackDirection = true) => {
      const y = readScroll(),
        delta = y - previousScroll;
      previousScroll = y;
      if (sticky && scrollTarget) header.style.setProperty('--nav-sticky-top', `${y}px`);
      if (!smart || expanded || y <= headerHeight + 24 || header.contains(doc.activeElement)) {
        header.classList.remove('is-scroll-hidden');
        direction = 0;
        distance = 0;
        return;
      }
      if (!trackDirection || !delta) return;
      const nextDirection = Math.sign(delta);
      distance = nextDirection === direction ? distance + Math.abs(delta) : Math.abs(delta);
      direction = nextDirection;
      if (distance >= 8) {
        header.classList.toggle('is-scroll-hidden', direction > 0);
        distance = 0;
      }
    };
    if (!toggle || !panel || !close || !backdrop) {
      const refresh = () => {
        measure();
        updateScroll(false);
      };
      refresh();
      listen(scrollTarget || win, 'scroll', () => updateScroll(), {passive: true});
      listen(win, 'resize', refresh);
      if (win.ResizeObserver) {
        const observer = new win.ResizeObserver(refresh);
        observer.observe(header);
        cleanups.push(() => observer.disconnect());
      }
      controllers.push({
        open() {},
        close() {},
        refresh,
        get expanded() {
          return false;
        }
      });
      cleanups.push(() => {
        header.classList.remove('is-scroll-hidden');
        header.style.removeProperty('--nav-sticky-top');
        header.style.removeProperty('--nav-header-height');
      });
      return;
    }
    const refresh = () => {
      configureSubmenus();
      measure();
      updateScroll(false);
    };
    const mode = () =>
      header.getAttribute(`data-menu-${viewport()}`) === 'false'
        ? 'links'
        : header.getAttribute(`data-layout-${viewport()}`) || 'links';
    const modal = () => mode() === 'toggle' && header.getAttribute(`data-open-${viewport()}`) !== 'dropdown';
    const submenuButton = branch => branch?.querySelector(':scope > [data-nav-submenu-toggle]');
    const megaRoot = branch => {
      let root = branch,
        ancestor = root?.parentElement.closest('.nav-branch');
      while (ancestor) {
        root = ancestor;
        ancestor = root.parentElement.closest('.nav-branch');
      }
      return mode() === 'links' &&
        viewport() !== 'mobile' &&
        (root?.dataset.submenuStyle || header.getAttribute(`data-submenus-${viewport()}`)) === 'mega'
        ? root
        : null;
    };
    const configureSubmenus = () => {
      const columns = parseInt(win.getComputedStyle(header).getPropertyValue('--nav-mega-columns')) || 3;
      for (const entry of header.querySelectorAll('[data-nav-column-span]'))
        entry.style.setProperty(
          '--nav-column-span',
          String(Math.min(Number(entry.dataset.navColumnSpan) || 1, columns))
        );
    };
    const setSubmenu = (branch, value) => {
      const button = submenuButton(branch),
        submenu = branch?.querySelector(':scope > .nav-submenu');
      if (!button || !submenu) return;
      const mega = megaRoot(branch);
      if (value && (!mega || mega === branch))
        for (const sibling of branch.parentElement.children)
          if (sibling !== branch && sibling.classList.contains('nav-branch')) setSubmenu(sibling, false);
      branch.classList.toggle('is-submenu-open', value);
      button.setAttribute('aria-expanded', String(value));
      submenu.hidden = !value;
      if (value && mega === branch)
        for (const child of submenu.querySelectorAll('.nav-branch')) {
          child.classList.add('is-submenu-open');
          submenuButton(child)?.setAttribute('aria-expanded', 'true');
          const panel = child.querySelector(':scope > .nav-submenu');
          if (panel) panel.hidden = false;
        }
      if (value && !mega && mode() === 'links' && viewport() !== 'mobile') {
        branch.classList.remove('nav-opens-left');
        if (submenu.getBoundingClientRect().right > win.innerWidth - 12) branch.classList.add('nav-opens-left');
      }
      if (!value)
        for (const child of submenu.querySelectorAll('.nav-branch')) {
          child.classList.remove('is-submenu-open');
          submenuButton(child)?.setAttribute('aria-expanded', 'false');
          const panel = child.querySelector(':scope > .nav-submenu');
          if (panel) panel.hidden = true;
        }
    };
    const closeSubmenus = () => {
      for (const branch of header.querySelectorAll('.nav-branch')) setSubmenu(branch, false);
    };
    for (const branch of header.querySelectorAll('.nav-branch')) {
      const button = submenuButton(branch);
      let hoverTimer;
      listen(button, 'click', event => {
        if (
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey ||
          event.button > 0 ||
          button.hasAttribute('data-edit-nav-item')
        )
          return;
        const mega = megaRoot(branch);
        if (mega && mega !== branch) return;
        const expanded = button.getAttribute('aria-expanded') === 'true';
        // First tap opens the submenu; the open parent remains a usable page link.
        if (expanded && !editing) return;
        event.preventDefault();
        event.stopPropagation();
        setSubmenu(branch, !expanded);
      });
      listen(button, 'keydown', event => {
        if (event.key !== ' ') return;
        const mega = megaRoot(branch);
        if (mega && mega !== branch) return;
        event.preventDefault();
        setSubmenu(branch, button.getAttribute('aria-expanded') !== 'true');
      });
      listen(branch, 'mouseenter', () => {
        win.clearTimeout(hoverTimer);
        if (
          mode() === 'links' &&
          viewport() !== 'mobile' &&
          win.matchMedia?.('(hover: hover)').matches &&
          (!megaRoot(branch) || megaRoot(branch) === branch)
        )
          setSubmenu(branch, true);
      });
      listen(branch, 'mouseleave', () => {
        if (mode() === 'links' && (!megaRoot(branch) || megaRoot(branch) === branch))
          hoverTimer = win.setTimeout(() => {
            if (!branch.matches(':hover') && !branch.contains(doc.activeElement)) setSubmenu(branch, false);
          }, 180);
      });
      listen(branch, 'focusout', event => {
        if (
          event.relatedTarget &&
          !branch.contains(event.relatedTarget) &&
          (!megaRoot(branch) || megaRoot(branch) === branch)
        )
          setSubmenu(branch, false);
      });
      cleanups.push(() => win.clearTimeout(hoverTimer));
    }
    const unlock = () => {
      if (!locked) return;
      locked = false;
      doc.body.style.overflow = oldOverflow;
      for (const [node, prior] of inert) node.inert = prior;
      inert = [];
    };
    const setOpen = (value, restoreFocus = true, focusMenu = true) => {
      const next = Boolean(value) && mode() === 'toggle';
      if (next && !expanded) previousFocus = doc.activeElement;
      expanded = next;
      header.classList.toggle('is-menu-open', expanded);
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.setAttribute('aria-label', expanded ? 'Menü schließen' : 'Menü öffnen');
      panel.hidden = mode() === 'toggle' && !expanded;
      if (!expanded) closeSubmenus();
      if (expanded && modal()) {
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        if (!locked) {
          oldOverflow = doc.body.style.overflow;
          locked = true;
          doc.body.style.overflow = 'hidden';
          for (const node of [...(header.closest('.site-root')?.children || [])].filter(node => node !== header)) {
            inert.push([node, node.inert]);
            node.inert = true;
          }
        }
      } else {
        panel.removeAttribute('role');
        panel.removeAttribute('aria-modal');
        unlock();
      }
      if (expanded && focusMenu) close.focus();
      else if (!expanded && restoreFocus && previousFocus?.isConnected) {
        previousFocus.focus();
        previousFocus = null;
      }
      updateScroll(false);
      onChange(expanded);
    };
    const shut = () => setOpen(false);
    listen(toggle, 'click', () => setOpen(!expanded));
    listen(close, 'click', shut);
    listen(backdrop, 'click', shut);
    listen(panel, 'click', event => {
      if (!editing && event.target.closest('a[href]')) shut();
    });
    listen(doc, 'click', event => {
      if (!header.contains(event.target)) {
        closeSubmenus();
        if (expanded) setOpen(false, false);
      }
    });
    listen(doc, 'keydown', event => {
      if (event.key === 'Escape') {
        let opened = event.target.closest?.('.nav-branch.is-submenu-open');
        const mega = opened && megaRoot(opened);
        if (mega) opened = mega;
        if (opened && header.contains(opened)) {
          event.preventDefault();
          setSubmenu(opened, false);
          submenuButton(opened).focus();
          return;
        }
      }
      const branch = event.target.closest?.('.nav-branch'),
        button = submenuButton(branch);
      if (branch && header.contains(branch)) {
        const submenu = branch.querySelector(':scope > .nav-submenu'),
          controls = [...submenu.querySelectorAll('a[href],button')].filter(node => !node.closest('[hidden]'));
        if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
          event.preventDefault();
          setSubmenu(branch, false);
          button.focus();
          return;
        }
        if (
          ['ArrowDown', 'ArrowRight'].includes(event.key) &&
          (event.target === button || event.target === branch.querySelector(':scope > a'))
        ) {
          event.preventDefault();
          setSubmenu(branch, true);
          submenu.querySelector('a[href],button')?.focus();
          return;
        }
        if (event.key === 'ArrowLeft' && submenu.contains(event.target)) {
          event.preventDefault();
          setSubmenu(branch, false);
          button.focus();
          return;
        }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) && controls.includes(event.target)) {
          event.preventDefault();
          const index = controls.indexOf(event.target),
            next =
              event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? controls.length - 1
                  : (index + (event.key === 'ArrowDown' ? 1 : controls.length - 1)) % controls.length;
          controls[next]?.focus();
          return;
        }
      }
      if (!expanded) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        shut();
        return;
      }
      if (event.key === 'Tab' && modal()) {
        const focusable = [
            ...panel.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),[tabindex="0"]')
          ].filter(node => !node.closest('[hidden]')),
          first = focusable[0],
          last = focusable.at(-1);
        if (event.shiftKey && (doc.activeElement === first || !panel.contains(doc.activeElement))) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && (doc.activeElement === last || !panel.contains(doc.activeElement))) {
          event.preventDefault();
          first?.focus();
        }
      }
    });
    listen(scrollTarget || win, 'scroll', () => updateScroll(), {passive: true});
    listen(header, 'focusin', () => {
      header.classList.remove('is-scroll-hidden');
      previousScroll = readScroll();
      direction = 0;
      distance = 0;
    });
    listen(win, 'resize', () => {
      refresh();
      const nextViewport = viewport();
      if (nextViewport !== currentViewport) {
        currentViewport = nextViewport;
        setOpen(false);
      } else panel.hidden = mode() === 'toggle' && !expanded;
    });
    if (win.ResizeObserver) {
      const observer = new win.ResizeObserver(refresh);
      observer.observe(header);
      cleanups.push(() => observer.disconnect());
    }
    configureSubmenus();
    measure();
    setOpen(open, false, !editing);
    controllers.push({
      open: (focus = true) => setOpen(true, true, focus),
      close: (restoreFocus = true) => setOpen(false, restoreFocus),
      refresh,
      get expanded() {
        return expanded;
      }
    });
    cleanups.push(() => {
      unlock();
      header.classList.remove('is-scroll-hidden');
      header.style.removeProperty('--nav-sticky-top');
      header.style.removeProperty('--nav-header-height');
    });
  });
  const destroy = () => {
    for (const fn of cleanups) fn();
  };
  doc.__navigationCleanup = destroy;
  return {controllers, destroy, refresh: () => controllers.forEach(controller => controller.refresh())};
}
export const navigationRuntime = () =>
  `/* Navigation: Tastatur, Fokus und Menüansichten */\n(${bindNavigation.toString()})(document);\n`;
