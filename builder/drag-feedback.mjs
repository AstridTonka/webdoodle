import {t} from './i18n.mjs';
export function createDragFeedback(doc) {
  const node = doc.createElement('output');
  node.className = 'editor-drag-feedback';
  node.setAttribute('role', 'status');
  node.setAttribute('aria-live', 'polite');
  node.setAttribute('aria-atomic', 'true');
  doc.body.append(node);
  return {
    update(message, {x = 8, y = 8, limited = false} = {}) {
      if (node.textContent !== message) node.textContent = message;
      node.classList.toggle('is-limited', limited);
      node.style.left = `${Math.max(8, Math.min(x + 14, doc.defaultView.innerWidth - 258))}px`;
      node.style.top = `${Math.max(8, y + 16)}px`;
    },
    destroy() {
      node.remove();
    }
  };
}
export function gridDragMessage(plan, slot, requested) {
  const actual = plan?.cells.find(cell => cell.slot === slot);
  if (!actual) return {message: t('Hier ist kein freier Platz.'), limited: true};
  if (plan.placement) return {message: t('Hier ablegen'), limited: false};
  const limited = ['cellColumn', 'cellRow', 'cellWidth', 'cellHeight'].some(key => actual[key] !== requested[key]);
  if (Object.hasOwn(actual, 'cellGridWidth') && !limited)
    return {
      message: plan.widthLimited
        ? t('Kein weiterer Platz in dieser Zeile.')
        : t('Breite: {value} %', {value: Math.round(actual.cellGridWidth)}),
      limited: plan.widthLimited
    };
  if (plan.containerWeights && !limited) {
    const index = plan.trackIndex,
      total = plan.containerWeights[index] + plan.containerWeights[index + 1],
      share = Math.round((plan.containerWeights[index] / total) * 100);
    return {
      message: plan.trackLimited ? t('Mindestbreite erreicht.') : t('Spaltenaufteilung: {left} % / {right} %', {left: share, right: 100 - share}),
      limited: plan.trackLimited
    };
  }
  return {
    message: limited
      ? t('Kein Platz mehr · maximal 24 Rasterzeilen.')
      : `${actual.cellWidth} × ${actual.cellHeight} Rasterfelder`,
    limited
  };
}
export const dragFeedbackCSS =
  '.editor-drag-feedback{position:fixed;z-index:1200;pointer-events:none;max-width:250px;padding:7px 10px;border-radius:5px;background:#493361;color:#fff;box-shadow:0 2px 12px #24133226;font:12px/1.4 system-ui}.editor-drag-feedback.is-limited{background:#805314}.layout-cell.is-area-limited{outline:2px solid #be8b32!important}';
