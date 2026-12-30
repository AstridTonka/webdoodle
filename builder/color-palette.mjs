import {t} from './i18n.mjs';
import {palette, defaultSettings, basePaletteColors} from './core.mjs';
import {parseColor, hexColor, rgbHex, formatColor} from './colors.mjs';
import {paletteValue} from './palette-swatches.mjs';

const hosts = '[data-color-field],.color-field,[data-rich-color-panel]';
const styles = `
.color-palette{display:flex;flex-direction:column;gap:6px;width:100%;min-width:0;margin-top:3px}
.color-palette-label{font:inherit;font-size:10px;line-height:1.5;color:#776a82}
.color-palette-options{display:flex;flex-wrap:wrap;align-items:center;gap:5px}
.color-palette .color-palette-option{box-sizing:border-box;display:grid;place-items:center;flex:0 0 24px;width:24px;height:24px;min-height:24px;margin:0;padding:2px;border:1px solid transparent;border-radius:50%;background:transparent;cursor:pointer}
.color-palette-option>i{display:block;box-sizing:border-box;width:18px;height:18px;border:1px solid #0003;border-radius:50%;background-color:#fff;background-image:linear-gradient(45deg,#ddd 25%,transparent 25%,transparent 75%,#ddd 75%),linear-gradient(45deg,#ddd 25%,#fff 25%,#fff 75%,#ddd 75%);background-size:8px 8px;background-position:0 0,4px 4px;overflow:hidden}
.color-palette-option>i>i{display:block;width:100%;height:100%;border-radius:50%}
.color-palette .color-palette-option:hover{background:#eee8fa;border-color:#b9a6d3}
.color-palette .color-palette-option[aria-pressed=true]{border-color:#7764df;box-shadow:0 0 0 1px #7764df}
.color-palette .color-palette-option:focus-visible{outline:2px solid #7764df;outline-offset:2px}
.theme-color-popup>.color-palette,.color-field>.color-palette{border:0;border-radius:0;padding:0;height:auto;min-height:0;align-items:stretch}
.theme-color-popup>.color-palette{margin:0 0 12px;padding-bottom:12px;border-bottom:1px solid #e5dfef}
.inline-text-panel>.color-palette{flex-basis:100%}
`;

// One palette source serves ordinary fields, popup pickers and the canvas toolbar.
export function bindColorPalettes(doc, getSettings) {
  const style = doc.createElement('style');
  style.dataset.colorPaletteStyles = '';
  style.textContent = styles;
  doc.head.append(style);
  const inputFor = host =>
    host.querySelector('[data-color-value],[data-rich-color-value]') || host.querySelector('input[type=color]');
  const settingsFor = host => getSettings(host) || defaultSettings;
  // The fixed palette colours first, then the project's own colours.
  const entriesFor = settings => [
    ...basePaletteColors.map(key => ({
      key,
      label: palette.find(([id]) => id === key)[1],
      value: paletteValue(settings, key) || defaultSettings[key]
    })),
    ...(Array.isArray(settings.customColors) ? settings.customColors : [])
      .filter(entry => parseColor(entry?.color))
      .map(entry => ({key: `custom-${entry.id}`, label: entry.name, value: entry.color}))
  ];
  const sync = () => {
    for (const host of doc.querySelectorAll(hosts)) {
      const input = inputFor(host);
      if (!input) continue;
      const settings = settingsFor(host),
        entries = entriesFor(settings),
        keys = entries.map(entry => entry.key);
      const container = host.querySelector('[data-color-popup]') || host;
      let group = container.querySelector(':scope > [data-color-palette]');
      if (!group) {
        group = doc.createElement('span');
        group.className = 'color-palette';
        group.dataset.colorPalette = '';
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', t('Deine Farben'));
        const label = doc.createElement('span');
        label.className = 'color-palette-label';
        label.textContent = t('Deine Farben');
        group.append(label);
        const options = doc.createElement('span');
        options.className = 'color-palette-options';
        group.append(options);
        const heading = container.querySelector('.color-popup-heading');
        if (heading) heading.after(group);
        else container.append(group);
      }
      const signature = JSON.stringify([entries, input.value]);
      if (group.__paletteSignature === signature) continue;
      group.__paletteSignature = signature;
      const options = group.querySelector('.color-palette-options');
      for (const button of options.children) if (!keys.includes(button.dataset.paletteColor)) button.remove();
      for (const [index, {key, label, value: raw}] of entries.entries()) {
        const value = hexColor(raw);
        let button = [...options.children].find(button => button.dataset.paletteColor === key);
        if (!button) {
          button = doc.createElement('button');
          button.type = 'button';
          button.className = 'color-palette-option';
          button.dataset.paletteColor = key;
          button.innerHTML = '<i aria-hidden="true"><i></i></i>';
          options.append(button);
        }
        if (options.children[index] !== button) options.insertBefore(button, options.children[index] || null);
        button.title = `${label}: ${value}`;
        button.setAttribute('aria-label', `${label}: ${value}`);
        button.setAttribute(
          'aria-pressed',
          String(Boolean(parseColor(input.value)) && hexColor(input.value) === value)
        );
        button.querySelector('i>i').style.background = value;
      }
    }
  };
  const click = event => {
    const button = event.target.closest('[data-palette-color]');
    if (!button) return;
    const host = button.closest(hosts),
      input = host && inputFor(host);
    if (!input) return;
    event.preventDefault(); // Swatches inside labels must not open the native picker.
    const value = entriesFor(settingsFor(host)).find(entry => entry.key === button.dataset.paletteColor)?.value;
    if (!parseColor(value)) return;
    if (host.matches('[data-rich-color-panel]')) {
      input.value = hexColor(value);
      input.setCustomValidity('');
      host.querySelector('[data-rich-color]').value = rgbHex(value);
      host.dispatchEvent(new doc.defaultView.CustomEvent('rich-color-pick', {bubbles: true, detail: hexColor(value)}));
    } else {
      input.value =
        input.type === 'color'
          ? rgbHex(value)
          : formatColor(value, host.querySelector('[data-color-format]')?.value || 'hex');
      input.setCustomValidity('');
      input.dispatchEvent(new doc.defaultView.Event('input', {bubbles: true}));
      input.dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
    }
    sync();
  };
  // Capture also reaches the inline toolbar, which keeps its click events local.
  doc.addEventListener('click', click, true);
  let queued = false,
    disposed = false;
  const schedule = () => {
    if (queued || disposed) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (!disposed) sync();
    });
  };
  doc.addEventListener('input', schedule);
  doc.addEventListener('change', schedule);
  const observer = new doc.defaultView.MutationObserver(records => {
    if (
      records.some(record =>
        [...record.addedNodes].some(node => node.nodeType === 1 && (node.matches(hosts) || node.querySelector(hosts)))
      )
    )
      schedule();
  });
  observer.observe(doc.body, {childList: true, subtree: true});
  sync();
  return {
    sync,
    destroy() {
      disposed = true;
      observer.disconnect();
      doc.removeEventListener('click', click, true);
      doc.removeEventListener('input', schedule);
      doc.removeEventListener('change', schedule);
      style.remove();
    }
  };
}
