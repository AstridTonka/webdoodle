import {hexColor, parseColor} from './colors.mjs';
import {plainAddress} from './link-address.mjs';

export const richTextKeys = ['title', 'text', 'eyebrow', 'imageCaption'];
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
export function inlineLink(value) {
  const href = String(value || '').trim();
  return /^(?:https?:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:[+\d() -]+|#[\w-]*)$/i.test(href)
    ? href
    : plainAddress(href);
}
const marks = run => ({
  ...Object.fromEntries(['bold', 'italic', 'underline'].filter(key => run[key] === true).map(key => [key, true])),
  ...(parseColor(run.color) ? {color: hexColor(run.color)} : {}),
  ...(inlineLink(run.href) ? {href: inlineLink(run.href), ...(run.newTab === true ? {newTab: true} : {})} : {})
});
export function mergeRuns(runs) {
  const result = [];
  for (const run of runs) {
    if (!run.text) continue;
    const clean = {text: run.text, ...marks(run)},
      prior = result.at(-1);
    if (prior && JSON.stringify(marks(prior)) === JSON.stringify(marks(clean))) prior.text += clean.text;
    else result.push(clean);
  }
  return result;
}
export function normalizeRuns(input, text) {
  if (
    !Array.isArray(input) ||
    input.length > 2000 ||
    input.some(run => !run || typeof run.text !== 'string') ||
    input.map(run => run.text).join('') !== text
  )
    return [];
  return mergeRuns(input);
}
export function normalizeRichText(input, element) {
  const result = {};
  for (const key of richTextKeys) {
    const runs = normalizeRuns(input?.[key], element[key]);
    if (runs.some(run => Object.keys(run).length > 1)) result[key] = runs;
  }
  return result;
}
export function renderRuns(runs) {
  return runs
    .map(run => {
      let html = esc(run.text).replace(/\n/g, '<br>');
      if (run.bold) html = `<strong>${html}</strong>`;
      if (run.italic) html = `<em>${html}</em>`;
      if (run.underline) html = `<u>${html}</u>`;
      if (parseColor(run.color)) html = `<span style="color:${hexColor(run.color)}">${html}</span>`;
      if (inlineLink(run.href))
        html = `<a href="${esc(inlineLink(run.href))}"${run.newTab === true ? ' target="_blank" rel="noopener noreferrer"' : ''}>${html}</a>`;
      return html;
    })
    .join('');
}
export function richRuns(element, key) {
  const text = String(element[key] ?? '');
  return normalizeRuns(element.richText?.[key], text).length ? normalizeRuns(element.richText[key], text) : [{text}];
}
export const renderRichText = (element, key) => renderRuns(richRuns(element, key));
// Lists keep one line per entry. Each line has its own runs (bold, italic, links …); the stored text
// and runs stay one string with line breaks, so normalization and older projects keep working.
export function runLines(element, key = 'text') {
  const lines = [[]];
  for (const run of richRuns(element, key))
    run.text.split('\n').forEach((part, index) => {
      if (index) lines.push([]);
      if (part) lines.at(-1).push({...run, text: part});
    });
  return lines;
}
export function setRunLines(element, key, lines) {
  const clean = lines.map(line => mergeRuns(line.map(run => ({...run, text: String(run.text).replace(/[\n\t]/g, ' ')}))));
  element[key] = clean.map(line => line.map(run => run.text).join('')).join('\n');
  const runs = mergeRuns(clean.flatMap((line, index) => (index ? [{text: '\n'}, ...line] : line)));
  element.richText = {...(element.richText || {})};
  if (runs.some(run => Object.keys(run).length > 1)) element.richText[key] = runs;
  else delete element.richText[key];
  return element;
}
export function sliceRuns(runs, start, end = Infinity) {
  let offset = 0;
  const result = [];
  for (const run of runs) {
    const from = Math.max(0, start - offset),
      to = Math.min(run.text.length, end - offset);
    if (from < to) result.push({...run, text: run.text.slice(from, to)});
    offset += run.text.length;
  }
  return result;
}
export function formatRuns(runs, start, end, patch) {
  let offset = 0;
  const result = [];
  for (const run of runs) {
    const from = Math.max(0, start - offset),
      to = Math.min(run.text.length, end - offset);
    if (from < to) {
      if (from > 0) result.push({...run, text: run.text.slice(0, from)});
      result.push({...run, ...patch, text: run.text.slice(from, to)});
      if (to < run.text.length) result.push({...run, text: run.text.slice(to)});
    } else result.push({...run});
    offset += run.text.length;
  }
  return mergeRuns(result);
}
export function selectedRuns(runs, start, end) {
  let at = 0;
  return runs.filter(run => {
    const hit = at < end && at + run.text.length > start;
    at += run.text.length;
    return hit;
  });
}
export function runsFromDOM(root) {
  const runs = [],
    blocks = ['DIV', 'P', 'LI', 'DT', 'DD'];
  const walk = (node, inherited = {}) => {
    if (node.nodeType === 3) {
      runs.push({text: node.textContent.replace(/\u00a0/g, ' '), ...inherited});
      return;
    }
    if (node.nodeName === 'BR') {
      runs.push({text: '\n', ...inherited});
      return;
    }
    const style = {...inherited};
    if (['STRONG', 'B'].includes(node.nodeName)) style.bold = true;
    if (['EM', 'I'].includes(node.nodeName)) style.italic = true;
    if (node.nodeName === 'U') style.underline = true;
    if (parseColor(node.style?.color)) style.color = hexColor(node.style.color);
    if (node.nodeName === 'A' && inlineLink(node.getAttribute('href'))) {
      style.href = inlineLink(node.getAttribute('href'));
      if (node.getAttribute('target')?.toLowerCase() === '_blank') style.newTab = true;
      else delete style.newTab;
    }
    for (const [index, child] of [...node.childNodes].entries()) {
      if (index && blocks.includes(child.nodeName)) runs.push({text: '\n', ...style});
      walk(child, style);
    }
  };
  // The outer heading/paragraph already supplies its own typography.
  for (const [index, child] of [...root.childNodes].entries()) {
    if (index && blocks.includes(child.nodeName)) runs.push({text: '\n'});
    walk(child);
  }
  return mergeRuns(runs);
}
