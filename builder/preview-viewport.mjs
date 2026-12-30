export function previewViewportWidth(settings, device = 'desktop') {
  if (device === 'tablet') return 768;
  if (device === 'mobile') return 390;
  return settings.pageLayout === 'boxed' ? settings.pageWidth + 100 : settings.desktopViewport || 1120;
}
