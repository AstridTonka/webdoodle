import {articlePage} from './news.mjs';
import {clone, uid} from './core.mjs';
import {descendantIds} from './layout-containers.mjs';
import {copyElementTrees} from './element-actions.mjs';
import {availableSectionSpot} from './section-placement.mjs';
import {responsiveSection, responsiveValue, setResponsive} from './responsive.mjs';
import {automaticSectionAnchor} from './section-anchors.mjs';
import {enterStack} from './stack-layout.mjs';

// Copies or moves whole sections and single elements (with everything inside) to another page.
const pageById = (project, id) => articlePage(project, id) || project.pages.find(page => page.id === id);

// A section anchor must stay unique on its new page; automatic anchors follow the name there.
function fitSectionToPage(target, section) {
  if (section.anchorMode === 'auto') section.anchor = automaticSectionAnchor(target, section);
  else if (section.anchor) {
    const used = new Set(target.sections.filter(other => other.id !== section.id).map(other => other.anchor));
    let anchor = section.anchor,
      suffix = 2;
    while (used.has(anchor)) anchor = `${section.anchor}-${suffix++}`;
    section.anchor = anchor;
  }
  // A page has a single <main>.
  if (section.semanticTag === 'main' && target.sections.some(other => other.id !== section.id && other.semanticTag === 'main'))
    section.semanticTag = 'section';
}

// Menu entries that pointed to a moved section follow it to its new page.
function followMovedSection(project, sectionId, pageId) {
  const lists = [project.navigation?.items, ...(project.menus || []).map(menu => menu.items)];
  for (const items of lists)
    for (const item of items || []) if (item.type === 'section' && item.sectionId === sectionId) item.pageId = pageId;
}

// Returns the section on the target page, or null if pages or section are unknown.
export function transferSection(project, {fromPageId, sectionId, toPageId, move = false}) {
  const from = pageById(project, fromPageId),
    to = pageById(project, toPageId),
    source = from?.sections.find(section => section.id === sectionId);
  if (!source || !to || from === to) return null;
  let section = source;
  if (move) from.sections = from.sections.filter(item => item !== source);
  else {
    section = clone(source);
    section.elements = copyElementTrees(
      source,
      source.elements.map(element => element.id)
    ).copies;
    section.id = uid();
  }
  fitSectionToPage(to, section);
  to.sections.push(section);
  if (move) followMovedSection(project, section.id, to.id);
  return section;
}

// Places a top-level element below everything else in the section, on every device that has its
// own position for it.
function placeAtEnd(section, element) {
  for (const device of ['desktop', 'tablet', 'mobile']) {
    if (device !== 'desktop' && element.responsive?.[device]?.row === undefined) continue;
    const view = responsiveSection(section, device),
      own = responsiveValue(element, device),
      roots = view.elements.filter(item => !item.parentId && item.id !== element.id),
      end = roots.length ? Math.max(...roots.map(item => item.row + item.rows)) : 1,
      spot = availableSectionSpot(view, own, own.col || 1, end);
    for (const [key, value] of Object.entries(spot)) setResponsive(element, device, key, value);
  }
}

// Puts an element tree at the end of a section on another page; without a target section a new
// section is created at the end of that page. Returns {section, element} or null.
export function transferElement(project, {fromPageId, elementId, toPageId, toSectionId = '', move = false, sectionName = ''}, makeSection) {
  const from = pageById(project, fromPageId),
    to = pageById(project, toPageId),
    source = from?.sections.find(section => section.elements.some(element => element.id === elementId));
  if (!source || !to || from === to) return null;
  let target = to.sections.find(section => section.id === toSectionId);
  if (!target) {
    target = makeSection(sectionName);
    fitSectionToPage(to, target);
    to.sections.push(target);
  }
  let group, root;
  if (move) {
    const ids = descendantIds(source, elementId);
    group = source.elements.filter(element => ids.has(element.id));
    source.elements = source.elements.filter(element => !ids.has(element.id));
    root = group.find(element => element.id === elementId);
  } else {
    const {copies, mapping} = copyElementTrees(source, [elementId]);
    group = copies;
    root = copies.find(element => element.id === mapping.get(elementId));
  }
  root.parentId = '';
  root.slot = 0;
  enterStack(root, null, target.elements);
  target.elements.push(...group);
  placeAtEnd(target, root);
  return {section: target, element: root};
}
