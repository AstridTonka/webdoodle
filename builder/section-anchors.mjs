export function anchorFromName(name) {
  return (
    String(name || '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/[äöüß]/g, char => ({ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss'})[char])
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 100)
      .replace(/-+$/, '') || 'abschnitt'
  );
}
export function automaticSectionAnchor(page, section) {
  const used = new Set([
      'website-root',
      'site-navigation-panel',
      ...page.sections.filter(other => other.id !== section.id).map(other => other.anchor || `section-${other.id}`)
    ]),
    base = anchorFromName(section.name);
  let anchor = base,
    suffix = 2;
  while (used.has(anchor)) anchor = `${base}-${suffix++}`;
  return anchor;
}
export function fillAutomaticSectionAnchors(page) {
  for (const section of page.sections)
    if (section.anchorMode === 'auto' && !section.anchor) section.anchor = automaticSectionAnchor(page, section);
}
export function renameSection(page, section, name) {
  section.name = String(name).slice(0, 100);
  if (section.anchorMode === 'auto' || !section.anchor) {
    section.anchorMode = 'auto';
    section.anchor = automaticSectionAnchor(page, section);
  }
}
