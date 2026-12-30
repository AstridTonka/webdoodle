// Live preview of the editor: renders the current page into an isolated iframe on the
// preview origin of the local server and follows links to other project pages.
import {t} from './i18n.mjs';
import {esc, clone, makeHTML} from './core.mjs';
import {newsPages} from './news.mjs';
import {previewViewportWidth} from './preview-viewport.mjs';
import {deviceIcon} from './device-icons.mjs';
import {resolveProjectAssets, projectAssetEntries, localAssetPattern} from './file-media.mjs';

// Also protect the editor frames before their submit handlers have been attached.
export const previewFormPolicy = `<meta http-equiv="Content-Security-Policy" content="form-action 'none'">`;

// Injected into the preview document: marks the preview (forms only simulate sending)
// and reports clicks on internal page links to the editor instead of navigating.
const previewBridge = `<script>window.webdoodlePreview=true;document.addEventListener('click',function(e){var a=e.target.closest('a');if(!a)return;var href=a.getAttribute('href'),match=href&&href.match(/^([a-z0-9-]+)\\.html(?:#([a-z0-9_-]+))?$/i);if(match){e.preventDefault();parent.postMessage({type:'raster-preview-page',slug:match[1],anchor:match[2]||''},'*');}});<\/script>`;

export function createPreview({
  window,
  document,
  modalRoot,
  getProject,
  getPage,
  getDevice,
  openModal,
  localClient,
  siteCSS,
  runtime,
  assetResolver
}) {
  // The preview has its own device switch: it starts with the editor's device and can be changed
  // without closing the preview (the editor keeps its device).
  const previewDevices = [
    ['desktop', 'Desktop'],
    ['tablet', 'Tablet'],
    ['mobile', t('Mobil')]
  ];
  let device = 'desktop';
  function showDevice() {
    for (const button of modalRoot.querySelectorAll('[data-preview-device]')) {
      const active = button.dataset.previewDevice === device;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    const label = modalRoot.querySelector('[data-preview-width]');
    if (label) label.textContent = `${previewViewportWidth(getProject().settings, device)} px`;
  }
  function resize() {
    const frame = modalRoot.querySelector('#preview-frame'),
      stage = modalRoot.querySelector('.preview-stage');
    if (!frame || !stage) return;
    const available =
      stage.clientWidth || modalRoot.querySelector('.preview-modal').clientWidth || window.innerWidth - 56;
    const width = previewViewportWidth(getProject().settings, device),
      scale = Math.min(1, available / width);
    frame.style.width = width + 'px';
    frame.style.height = (stage.clientHeight || window.innerHeight - 160) / scale + 'px';
    frame.style.transform = `scale(${scale})`;
    frame.style.left = Math.max(0, (available - width * scale) / 2) + 'px';
  }

  function open(target) {
    device = previewDevices.some(([id]) => id === getDevice()) ? getDevice() : 'desktop';
    openModal(
      `<div class="preview-toolbar"><span>${t('LIVE-VORSCHAU')}</span><strong id="preview-page-name">${esc(getPage().name)}</strong><div class="device-switch preview-device-switch" role="group" aria-label="${t('Vorschau-Gerät')}">${previewDevices
        .map(([id, name]) => `<button type="button" data-preview-device="${id}" title="${name}" aria-label="${name}">${deviceIcon(id)}</button>`)
        .join('')}</div><small class="preview-width" data-preview-width></small><span>${t('Links, Formulare & Animationen testen')}</span></div><div class="preview-stage"><span class="preview-progress" role="status"></span><iframe id="preview-frame" title="${t('Website-Vorschau')}" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads allow-top-navigation-by-user-activation"></iframe></div>`,
      'preview-modal'
    );
    modalRoot.querySelector('.preview-device-switch')?.addEventListener('click', event => {
      const button = event.target.closest('[data-preview-device]');
      if (!button) return;
      event.stopPropagation();
      device = button.dataset.previewDevice;
      showDevice();
      resize();
    });
    showDevice();
    resize();
    showPage(target?.slug ? target : getPage());
  }

  async function showPage(p, anchor = '') {
    const iframe = modalRoot.querySelector('#preview-frame');
    if (!iframe) return;
    iframe.allowFullscreen = true;
    // Only the newest request may update the frame (pages can be switched quickly).
    const request = (iframe.previewRequest || 0) + 1;
    iframe.previewRequest = request;
    const status = modalRoot.querySelector('.preview-progress');
    status.hidden = false;
    status.textContent = t('Vorschau für „{page}“ wird geladen …', {page: p.name});
    iframe.onload = null;
    document.querySelector('#preview-page-name').textContent = p.name;
    const scroll = /^[a-z0-9_-]+$/i.test(anchor)
      ? `<script>addEventListener('load',function(){document.getElementById(${JSON.stringify(anchor)})?.scrollIntoView();});<\/script>`
      : '';
    try {
      const project = getProject();
      const snapshot = projectAssetEntries(project).some(({owner, key}) => localAssetPattern.test(owner[key] || ''))
        ? await resolveProjectAssets(project, assetResolver)
        : clone(project);
      if (!iframe.isConnected || iframe.previewRequest !== request) return;
      const current = [...snapshot.pages, ...newsPages(snapshot, {includeDrafts: p.newsPage?.preview === true})].find(
        page => page.slug === p.slug
      );
      iframe.dataset.newsDraftPreview = String(p.newsPage?.preview === true);
      if (!current) throw Error(t('Seite nicht gefunden.'));
      const options = await localClient.assetOptions();
      const html = makeHTML(snapshot, current, siteCSS, runtime, {...options, externalStyles: true})
        .replace('</head>', previewFormPolicy + previewBridge + '</head>')
        .replace('</body>', scroll + '</body>');
      if (!iframe.isConnected || iframe.previewRequest !== request) return;
      if (localClient.online) {
        await localClient.mount(iframe, html);
        if (iframe.previewRequest === request) status.hidden = true;
        return;
      }
      const url = await localClient.publish(html);
      if (!iframe.isConnected || iframe.previewRequest !== request) return;
      iframe.onload = () => {
        if (iframe.previewRequest === request) status.hidden = true;
      };
      iframe.src = url;
      iframe.removeAttribute('srcdoc');
    } catch (error) {
      if (iframe.isConnected && iframe.previewRequest === request) {
        status.textContent = error.message;
        const retry = document.createElement('button');
        retry.className = 'btn btn-outline';
        retry.textContent = t('Erneut versuchen');
        retry.onclick = () => showPage(p, anchor);
        status.append(retry);
      }
    }
  }

  // Link clicks inside the preview arrive as messages; only the preview origin is accepted.
  window.addEventListener('message', async event => {
    const iframe = modalRoot.querySelector('#preview-frame'),
      value = event.data;
    if (
      value?.type !== 'raster-preview-page' ||
      typeof value.slug !== 'string' ||
      !/^[a-z\d-]{1,80}$/.test(value.slug) ||
      typeof value.anchor !== 'string' ||
      !/^[a-z\d_-]{0,160}$/i.test(value.anchor)
    )
      return;
    try {
      if (!(await localClient.acceptsMessage(event, iframe)) || !iframe.isConnected) return;
      const project = getProject();
      const p = [
        ...project.pages,
        ...newsPages(project, {includeDrafts: iframe.dataset.newsDraftPreview === 'true'})
      ].find(p => p.slug === value.slug);
      if (p) showPage(p, value.anchor);
    } catch {}
  });

  return {open, resize};
}
