// Serialized into previews and exported websites; keep browser behavior self-contained (no imports, no outer names).
export function bindSiteSearch(doc) {
  const dialog = doc.querySelector('[data-site-search]'),
    opener = doc.querySelector('[data-site-search-open]');
  if (!dialog || !opener) return () => {};
  const win = doc.defaultView,
    input = dialog.querySelector('[data-site-search-input]'),
    status = dialog.querySelector('[data-site-search-status]'),
    list = dialog.querySelector('[data-site-search-results]'),
    text = key => dialog.getAttribute('data-text-' + key) || '',
    lang = String(dialog.dataset.siteSearchLang || '').toLowerCase().split('-')[0],
    cleanups = [];
  let index = null,
    loading = false,
    timer = 0,
    previousFocus = null;
  const listen = (node, type, fn) => {
    node.addEventListener(type, fn);
    cleanups.push(() => node.removeEventListener(type, fn));
  };
  // Same length as the input, so match positions stay valid for highlighting: ä → a, é → e, ß → s.
  const fold = value =>
    String(value || '')
      .toLowerCase()
      .replace(/[^\x00-\x7f]/g, c => (c === 'ß' ? 's' : c.normalize('NFD')[0] || c));
  const variants = term => [...new Set([term, term.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u')])];
  const terms = query =>
    fold(query)
      .split(/[^a-z0-9À-￿]+/)
      .filter(term => term.length > 1)
      .map(variants);
  const find = (haystack, options) => {
    for (const option of options) {
      const at = haystack.indexOf(option);
      if (at >= 0) return {at, length: option.length};
    }
    return null;
  };
  const wordStart = (haystack, at) => at === 0 || /[^a-z0-9]/.test(haystack[at - 1]);
  function score(entry, words) {
    const title = fold(entry.t),
      description = fold(entry.d);
    let best = null,
      total = 0;
    for (const options of words) {
      let found = false;
      for (const [field, weight] of [
        [title, 10],
        [description, 4]
      ]) {
        const hit = find(field, options);
        if (hit) {
          total += weight + (wordStart(field, hit.at) ? 3 : 0);
          found = true;
        }
      }
      for (const section of entry.s || []) {
        const heading = fold(section.h),
          body = fold(section.x),
          inHeading = find(heading, options),
          inBody = find(body, options);
        if (!inHeading && !inBody) continue;
        found = true;
        // A named destination is more useful than the same term in a table of contents.
        const anchor = fold(section.a).split('-');
        const destination = options.some(term => anchor.includes(term));
        section.score = (section.score || 0) + (destination ? 4 : 0) + (inHeading ? 6 : 0) +
          (inBody ? 2 + (wordStart(body, inBody.at) ? 1 : 0) : 0);
      }
      // Every word must appear somewhere on the page.
      if (!found) {
        for (const section of entry.s || []) section.score = 0;
        return null;
      }
    }
    for (const section of entry.s || []) {
      if (section.score && (!best || section.score > best.score)) best = section;
    }
    // Repeated mentions across unrelated sections must not outrank a focused answer.
    const result = {entry, section: best, total: total + (best?.score || 0)};
    for (const section of entry.s || []) section.score = 0;
    return result;
  }
  // Builds “… text with <mark>word</mark> …” as DOM nodes, never as HTML.
  function snippet(source, words) {
    const value = String(source || ''),
      folded = fold(value),
      hits = [];
    for (const options of words) {
      const hit = find(folded, options);
      if (hit) hits.push(hit);
    }
    hits.sort((a, b) => a.at - b.at);
    const start = Math.max(0, (hits[0]?.at || 0) - 60),
      end = Math.min(value.length, start + 220),
      fragment = doc.createDocumentFragment();
    let cursor = start;
    if (start > 0) fragment.append('… ');
    for (const hit of hits) {
      if (hit.at < cursor || hit.at >= end) continue;
      fragment.append(value.slice(cursor, hit.at));
      const mark = doc.createElement('mark');
      mark.textContent = value.slice(hit.at, hit.at + hit.length);
      fragment.append(mark);
      cursor = hit.at + hit.length;
    }
    fragment.append(value.slice(cursor, end));
    if (end < value.length) fragment.append(' …');
    return fragment;
  }
  function render() {
    const query = input.value.trim(),
      words = terms(query);
    list.textContent = '';
    if (!words.length) {
      status.textContent = text('hint');
      return;
    }
    if (!index) {
      status.textContent = text(loading ? 'loading' : 'failed');
      return;
    }
    const sameLanguage = index.filter(entry => String(entry.l || '').toLowerCase().split('-')[0] === lang),
      results = (sameLanguage.length ? sameLanguage : index)
        .map(entry => score(entry, words))
        .filter(Boolean)
        .sort((a, b) => b.total - a.total)
        .slice(0, 20);
    status.textContent = results.length
      ? results.length === 1
        ? text('one')
        : text('many').replace('{count}', results.length)
      : text('empty').replace('{query}', query);
    for (const {entry, section} of results) {
      const item = doc.createElement('li'),
        link = doc.createElement('a'),
        title = doc.createElement('strong');
      link.href = entry.u + (section?.a ? '#' + section.a : '');
      title.textContent = entry.t;
      link.append(title);
      if (section?.h && fold(section.h) !== fold(entry.t)) {
        const sub = doc.createElement('span');
        sub.className = 'site-search-section';
        sub.textContent = section.h;
        link.append(sub);
      }
      const excerpt = doc.createElement('span');
      excerpt.className = 'site-search-excerpt';
      excerpt.append(snippet(section?.x || entry.d, words));
      link.append(excerpt);
      item.append(link);
      list.append(item);
    }
  }
  function load() {
    if (index || loading) return;
    if (Array.isArray(win.webdoodleSearchIndex)) {
      index = win.webdoodleSearchIndex;
      return;
    }
    loading = true;
    const script = doc.createElement('script');
    script.src = dialog.dataset.siteSearchIndex;
    script.onload = () => {
      loading = false;
      index = Array.isArray(win.webdoodleSearchIndex) ? win.webdoodleSearchIndex : null;
      render();
    };
    script.onerror = () => {
      loading = false;
      render();
    };
    doc.head.append(script);
  }
  const close = () => {
    if (dialog.open && dialog.close) dialog.close();
    else dialog.removeAttribute('open');
  };
  listen(opener, 'click', event => {
    event.preventDefault();
    previousFocus = doc.activeElement;
    load();
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
    input.focus();
    input.select();
    render();
  });
  listen(input, 'input', () => {
    win.clearTimeout(timer);
    timer = win.setTimeout(render, 120);
  });
  listen(dialog.querySelector('[data-site-search-close]'), 'click', close);
  // A click on the dimmed backdrop (the dialog itself, outside the box) closes the search.
  listen(dialog, 'click', event => {
    if (event.target === dialog) close();
    else if (event.target.closest('a')) {
      // Following a result: do not jump back to the magnifier, the page scrolls to the hit.
      previousFocus = null;
      close();
    }
  });
  listen(dialog, 'close', () => {
    if (previousFocus?.isConnected) previousFocus.focus();
  });
  return () => cleanups.splice(0).forEach(cleanup => cleanup());
}
export const siteSearchRuntime = () => `(${bindSiteSearch.toString()})(document);\n`;
