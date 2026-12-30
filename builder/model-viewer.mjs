import {normalizeFileMedia} from './file-media.mjs';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
export const modelViewerFiles = [
  'model-viewer.min.js',
  'draco/draco_decoder.js',
  'draco/draco_wasm_wrapper.js',
  'draco/draco_decoder.wasm',
  'basis/basis_transcoder.js',
  'basis/basis_transcoder.wasm',
  'meshopt_decoder.module.js',
  'meshopt_decoder.js',
  'LICENSE-model-viewer.txt',
  'LICENSE-three.txt',
  'README.txt'
];
export const hasImportedModels = project =>
  project.pages.some(p => p.sections.some(s => s.elements.some(e => e.type === 'scene' && e.modelSrc)));
export function renderCSSScene(input) {
  const e = {...input, ...normalizeFileMedia(input)};
  return `<div class="scene" data-scene data-scene-interactive="${e.modelInteractive}" data-scene-animation="${e.modelAnimationEnabled}" style="--scene-duration:${700 / e.modelAnimationSpeed}s" tabindex="0" aria-label="${esc(e.alt || '3D-Objekt')}"><span class="scene-orbit orbit-one"></span><span class="scene-orbit orbit-two"></span>${e.shape === 'orb' ? '<div class="scene-orb"></div>' : `<div class="cube">${['front', 'back', 'right', 'left', 'top', 'bottom'].map(face => `<span class="cube-face ${face}"><i>✦</i></span>`).join('')}</div>`}<span class="scene-label">EINE NEUE PERSPEKTIVE <span>↗</span></span><span class="scene-caption">${e.modelInteractive ? 'Mit Maus oder Pfeiltasten drehen.' : '3D-Objekt'}</span></div>`;
}
export function renderModel(input) {
  const e = {...input, ...normalizeFileMedia(input)};
  return `<div class="content-model" data-model-container><model-viewer data-model-src="${esc(e.modelSrc)}" alt="${esc(e.alt || e.modelFileName || '3D-Modell')}" ${e.modelInteractive ? 'camera-controls' : ''} ${e.modelZoom ? '' : 'disable-zoom'} touch-action="pan-y" shadow-intensity="1" data-model-animation="${e.modelAnimationEnabled}" data-model-loop="${e.modelAnimationLoop}" data-model-speed="${e.modelAnimationSpeed}" data-model-clip="${esc(e.modelAnimationName)}" data-model-rotate="${e.modelAutoRotate}" rotation-per-second="${e.modelRotationSpeed}deg" auto-rotate-delay="0"></model-viewer><p class="model-load-status" role="status">3D-Modell wird geladen …</p><button type="button" class="model-playback" data-model-playback hidden>Animation pausieren</button></div>`;
}
