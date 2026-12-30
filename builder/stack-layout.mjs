import {fittedMargin} from './visual-effects.mjs';
export const stackDefaults = {stackX: 0, stackY: 0, stackWidth: 100, stackHeight: 100, stackZ: 1, stackInsetX: 0, stackInsetY: 0};
// Height 0 means automatic: the layer is as tall as its content.
export const stackFields = {
  stackX: [0, 100],
  stackY: [0, 100],
  stackWidth: [1, 100],
  stackHeight: [0, 100],
  stackZ: [0, 1000],
  // Distance of an anchored layer from the edges it is anchored to (% of the area), e.g. 6% below the top.
  stackInsetX: [0, 50],
  stackInsetY: [0, 50]
};
// Where a layer sits: freely by “Von links / Von oben” or anchored to one of nine places, which
// stays correct when the layer's height changes (e.g. text wrapping on a phone).
export const stackAnchors = [
  'free',
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'middle-center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right'
];
export const stackAnchorField = {stackAnchor: stackAnchors};
export function normalizeStack(input) {
  return {
    ...Object.fromEntries(
      Object.entries(stackFields).map(([key, [min, max]]) => {
        const scale = key === 'stackZ' ? 1 : 100;
        return [
          key,
          Number.isFinite(input[key])
            ? Math.round(Math.max(min, Math.min(max, input[key])) * scale) / scale
            : stackDefaults[key]
        ];
      })
    ),
    stackAnchor: stackAnchors.includes(input.stackAnchor) ? input.stackAnchor : 'free'
  };
}
export const isStackChild = (element, elements) =>
  elements.some(parent => parent.id === element.parentId && parent.type === 'stack-container');
export function normalizeStackSection(section) {
  const owners = section.elements.filter(element => element.type === 'stack-container'),
    ids = new Set(owners.map(owner => owner.id));
  for (const owner of owners) {
    owner.containerColumns = 1;
    owner.containerRows = 1;
    owner.containerWeights = [1];
    owner.containerRowWeights = [1];
    owner.containerCellCount = 1;
    owner.containerCells = owner.containerCells.filter(cell => cell.slot === 0);
    owner.stackClip = owner.stackClip !== false;
  }
  for (const element of section.elements) {
    if (ids.has(element.parentId)) {
      element.slot = 0;
      Object.assign(element, normalizeStack(element));
    } else
      for (const key of [...Object.keys(stackFields), 'stackAnchor']) {
        delete element[key];
        for (const values of Object.values(element.responsive || {})) delete values[key];
      }
    if (element.type !== 'stack-container') {
      delete element.stackClip;
      for (const values of Object.values(element.responsive || {})) delete values.stackClip;
    }
    for (const [device, values] of Object.entries(element.responsive || {}))
      if (!Object.keys(values).length) delete element.responsive[device];
  }
}
export function stackStyle(element, elements, {important = false} = {}) {
  if (!isStackChild(element, elements)) return '';
  const n = normalizeStack(element),
    mark = important ? '!important' : '',
    [y, x] = n.stackAnchor === 'free' ? [] : n.stackAnchor.split('-'),
    insetX = n.stackInsetX ? `${n.stackInsetX}%` : '0',
    insetY = n.stackInsetY ? `${n.stackInsetY}%` : '0',
    side = {
      left: x ? (x === 'left' ? insetX : x === 'center' ? '50%' : 'auto') : `${n.stackX}%`,
      right: x === 'right' ? insetX : 'auto',
      top: y ? (y === 'top' ? insetY : y === 'middle' ? '50%' : 'auto') : `${n.stackY}%`,
      bottom: y === 'bottom' ? insetY : 'auto'
    },
    shift = `${x === 'center' ? '-50%' : '0'} ${y === 'middle' ? '-50%' : '0'}`,
    // A picture is also aligned inside its layer, so the position works when the layer fills the area.
    picture =
      x && fillingLayers.includes(element.type)
        ? `--media-position:${{left: '0%', center: '50%', right: '100%'}[x]} ${{top: '0%', middle: '50%', bottom: '100%'}[y]}${mark};--media-fitted-margin:${fittedMargin({left: 0, center: 50, right: 100}[x], {top: 0, middle: 50, bottom: 100}[y])}${mark};`
        : '';
  // translate (not transform) keeps animations on the layer free to use transform.
  return `position:absolute${mark};${Object.entries(side)
    .map(([key, value]) => `${key}:${value}${mark}`)
    .join(';')};translate:${shift === '0 0' ? 'none' : shift}${mark};width:${n.stackWidth}%${mark};height:${n.stackHeight ? `${n.stackHeight}%` : 'auto'}${mark};z-index:${Math.round(n.stackZ)}${mark};${picture}`;
}
// Pictures fill the stage like a background; text and buttons start smaller and as tall as their
// content, so the stack and the layers below stay reachable.
const fillingLayers = ['image', 'slider', 'html-figure', 'html-picture', 'html-video', 'html-map', 'scene', 'embed'];
export const initialStack = element =>
  fillingLayers.includes(element.type)
    ? {stackX: 0, stackY: 0, stackWidth: 100, stackHeight: 100}
    : {stackX: 10, stackY: 10, stackWidth: 80, stackHeight: 0};
// Quick sizes: the whole area (free position at 0/0) or the full width.
export function stackPlacement(element, place) {
  if (place === 'fill') return {stackAnchor: 'free', stackX: 0, stackY: 0, stackWidth: 100, stackHeight: 100};
  if (place === 'width') return {stackX: 0, stackWidth: 100};
  return {};
}
export function enterStack(element, parent, elements, {preserveOrder = false} = {}) {
  if (parent?.type === 'stack-container') {
    element.slot = 0;
    const stackZ =
      preserveOrder && Number.isFinite(element.stackZ)
        ? element.stackZ
        : Math.min(
            1000,
            Math.max(
              0,
              ...elements
                .filter(item => item.parentId === parent.id && item.id !== element.id)
                .map(item => normalizeStack(item).stackZ)
            ) + 1
          );
    const fresh = !Object.keys(stackFields).some(key => key !== 'stackZ' && Number.isFinite(element[key]));
    Object.assign(element, normalizeStack({...element, ...(fresh ? initialStack(element) : {}), stackZ}));
  } else
    for (const key of Object.keys(stackFields)) {
      delete element[key];
      for (const values of Object.values(element.responsive || {})) delete values[key];
    }
}
export function stackDropPosition(rect, point, offset = {}, element = {}) {
  if (!(rect.width > 0 && rect.height > 0)) return {stackX: 0, stackY: 0};
  const n = normalizeStack(element),
    bound = (value, max) => Math.round(Math.max(0, Math.min(max, value)));
  return {
    stackX: bound(((point.x - rect.left - (offset.x || 0)) / rect.width) * 100, 100 - n.stackWidth),
    stackY: bound(((point.y - rect.top - (offset.y || 0)) / rect.height) * 100, 100 - n.stackHeight)
  };
}
// Stacking order from the quick bar: "front"/"back" moves a layer to the very front or back, "forward"/
// "backward" one step. `layers` are the layers of one Ebenen container as [{id, z}]; the result gives
// every layer a new z-index 1…n (front = highest), keeping the order of the others.
export const stackOrders = ['front', 'forward', 'backward', 'back'];
export function restackLayers(layers, id, order) {
  const sorted = [...layers].sort((a, b) => a.z - b.z || layers.indexOf(a) - layers.indexOf(b)),
    index = sorted.findIndex(layer => layer.id === id);
  if (index < 0 || !stackOrders.includes(order)) return null;
  const [layer] = sorted.splice(index, 1),
    target = {front: sorted.length, back: 0, forward: Math.min(sorted.length, index + 1), backward: Math.max(0, index - 1)}[order];
  sorted.splice(target, 0, layer);
  return sorted.map((entry, position) => ({id: entry.id, z: position + 1}));
}
// Place of a layer counted from the front (1 = frontmost) among `count` layers.
export function stackRank(layers, id) {
  const sorted = [...layers].sort((a, b) => b.z - a.z || layers.indexOf(b) - layers.indexOf(a));
  return {rank: sorted.findIndex(layer => layer.id === id) + 1, count: sorted.length};
}
