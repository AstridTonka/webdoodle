export const navParent = item => item.parentId || '';
export function navDescendants(items, id) {
  const found = new Set(),
    visit = parent => {
      for (const item of items)
        if (navParent(item) === parent && !found.has(item.id)) {
          found.add(item.id);
          visit(item.id);
        }
    };
  visit(id);
  return found;
}
export function normalizeNavTree(items) {
  const byID = new Map(items.map(item => [item.id, item]));
  for (const item of items) {
    if (!item.parentId) continue;
    const visited = new Set([item.id]);
    let parent = item.parentId,
      valid = true;
    while (parent) {
      if (visited.has(parent) || !byID.has(parent)) {
        valid = false;
        break;
      }
      visited.add(parent);
      parent = navParent(byID.get(parent));
    }
    if (!valid) delete item.parentId;
  }
  return items;
}
export function moveNavItem(items, id, parentId = '', beforeId = '') {
  const item = items.find(entry => entry.id === id);
  if (!item) return false;
  const children = navDescendants(items, id);
  if (parentId === id || children.has(parentId) || (parentId && !items.some(entry => entry.id === parentId)))
    return false;
  const before = items.find(entry => entry.id === beforeId);
  if (beforeId && (!before || before.id === id || navParent(before) !== parentId)) return false;
  if (parentId) item.parentId = parentId;
  else delete item.parentId;
  items.splice(items.indexOf(item), 1);
  const position = beforeId ? items.findIndex(entry => entry.id === beforeId) : items.length;
  items.splice(position, 0, item);
  return true;
}
export function removeNavItem(items, id) {
  const item = items.find(entry => entry.id === id);
  if (!item) return items;
  for (const child of items)
    if (navParent(child) === id) {
      if (item.parentId) child.parentId = item.parentId;
      else delete child.parentId;
    }
  return items.filter(entry => entry.id !== id);
}
