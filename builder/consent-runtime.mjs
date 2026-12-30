export function bindConsent(doc) {
  const wall = doc.querySelector('[data-consent-wall]');
  if (!wall) return;
  const win = doc.defaultView,
    key = 'webdoodle-consent:' + win.location.pathname.replace(/[^/]*$/, '') + ':' + wall.dataset.consentVersion,
    root = wall.closest('.site-root'),
    siblings = [...root.children].filter(node => node !== wall && !node.matches('[data-consent-settings]')),
    prior = new Map();
  let previousFocus,
    oldBody,
    oldHtml,
    open = false;
  const managed =
    '[data-consent-src],[data-consent-srcdoc],[data-consent-poster],[data-consent-model-src],[data-consent-style]';
  const resourceAttributes = [
    ['src', 'src'],
    ['srcdoc', 'srcdoc'],
    ['poster', 'poster'],
    ['model-src', 'data-model-src'],
    ['style', 'style']
  ];
  const notify = () => doc.dispatchEvent(new win.Event('webdoodle-consent-change'));
  const release = () => {
    doc.querySelectorAll('[data-consent-blocked]').forEach(node => {
      for (const [key, attr] of resourceAttributes)
        if (node.hasAttribute('data-consent-' + key)) node.setAttribute(attr, node.getAttribute('data-consent-' + key));
      node.hidden = false;
      node.removeAttribute('data-consent-blocked');
      if (node.matches('source')) node.parentElement?.load?.();
    });
    doc.querySelectorAll('[data-consent-placeholder]').forEach(node => (node.hidden = true));
    notify();
  };
  const lock = () => {
    if (open) return;
    open = true;
    previousFocus = doc.activeElement;
    oldBody = doc.body.style.overflow;
    oldHtml = doc.documentElement.style.overflow;
    doc.body.style.overflow = 'hidden';
    doc.documentElement.style.overflow = 'hidden';
    for (const node of siblings) {
      prior.set(node, {inert: node.inert, hidden: node.getAttribute('aria-hidden')});
      node.inert = true;
      node.setAttribute('aria-hidden', 'true');
    }
    wall.hidden = false;
    wall.querySelector('button')?.focus();
  };
  const unlock = () => {
    if (!open) return;
    open = false;
    wall.hidden = true;
    doc.body.style.overflow = oldBody;
    doc.documentElement.style.overflow = oldHtml;
    for (const [node, value] of prior) {
      node.inert = value.inert;
      if (value.hidden === null) node.removeAttribute('aria-hidden');
      else node.setAttribute('aria-hidden', value.hidden);
    }
    previousFocus?.focus?.();
  };
  const choose = choice => {
    try {
      win.localStorage.setItem(key, choice);
    } catch {}
    if (choice === 'all') release();
    else {
      // A later withdrawal also unloads external media and frames that were active.
      doc.querySelectorAll(managed).forEach(node => {
        node.setAttribute('data-consent-blocked', '');
        node.pause?.();
        for (const [key, attr] of resourceAttributes)
          if (node.hasAttribute('data-consent-' + key)) node.removeAttribute(attr);
        node.hidden = true;
        if (node.matches('video,audio')) node.load?.();
        if (node.matches('source')) node.parentElement?.load?.();
      });
      doc.querySelectorAll('[data-consent-placeholder]').forEach(node => (node.hidden = false));
      notify();
    }
    unlock();
  };
  doc.addEventListener('click', event => {
    const choice = event.target.closest('[data-consent-choice]');
    if (choice) {
      event.preventDefault();
      choose(choice.dataset.consentChoice);
      return;
    }
    if (event.target.closest('[data-consent-settings]')) {
      event.preventDefault();
      lock();
    }
  });
  wall.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      wall.querySelector('button')?.focus();
    }
    if (event.key === 'Tab') {
      const buttons = [...wall.querySelectorAll('button,a[href],input')].filter(node => !node.disabled),
        first = buttons[0],
        last = buttons.at(-1);
      if (event.shiftKey && doc.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && doc.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  });
  let saved;
  try {
    saved = win.localStorage.getItem(key);
  } catch {}
  if (saved === 'all') release();
  else if (saved !== 'necessary') lock();
}
export const consentRuntime = () => `(${bindConsent.toString()})(document);\n`;
