import {imageRatioCSS} from './image-dimensions.mjs';
import {contentProject, contentPages} from './news-content.mjs';
import {t, studioLanguage} from './i18n.mjs';
import {normalizeHideOn, hideOnAttribute, deviceVisibilityCSS, deviceVisibilityControls, deviceVisibilityEditorCSS, toggleDeviceVisibility} from './device-visibility.mjs';
import {imageFilterDefaults, normalizeImageFilters} from './image-filters.mjs';
import {textEffectDefaults, normalizeTextEffects, hasTextEffects} from './text-effects.mjs';
import {
  responsiveTypographyDefaults,
  normalizeResponsiveTypography,
  responsiveTypographyStyle
} from './responsive-typography.mjs';
import {headingSharedDefaults, applyHeadingDefaults} from './heading-defaults.mjs';
import {renderImageLightbox, imageLightboxRuntime} from './image-lightbox.mjs';
import {swapsImage, renderSwapImage, imageSwapRuntime} from './image-swap.mjs';
import {
  normalizeGoogleFonts,
  googleFontCatalog,
  googleFontKey,
  googleFontCSS,
  googleFontLink,
  selectedGoogleFonts,
  usedGoogleFonts,
  fontAssets,
  loadGoogleFont,
  nearestFontWeight,
  requestedFontWeights,
  headingFontKey,
  selectedFontKeys
} from './google-fonts.mjs';
import {
  typographyDefaults,
  normalizeTypography,
  lengthCSS,
  bodyBaseCSS,
  headingSizeKey,
  textCaseDefaults,
  textCaseOptions,
  textCaseVariables,
  normalizeElementFontSize,
  normalizeFontSizeUnit,
  normalizeElementFontSizeSetting,
  elementContentFontSizeCSS
} from './typography.mjs';
import {normalizeCustomFonts, findCustomFont, customFontsCSS} from './custom-fonts.mjs';
import {fonts, fontStack} from './font-stack.mjs';
import {pageBackgroundDeviceDefaults, normalizePageBackgroundDevices} from './page-background.mjs';
import {hexColor, parseColor, contrastText, mixColor} from './colors.mjs';
import {gradientDefaults, normalizeGradients, themeGradient, gradientPaint} from './gradients.mjs';
import {normalizeButtonIcon, buttonContents} from './button-icons.mjs';
import {shadowDefaults, mediaDefaults, normalizeShadows, normalizeMedia} from './visual-effects.mjs';
import {normalizeRichText, renderRichText} from './rich-text.mjs';
import {textElementDefaults, normalizeTextElementOptions} from './text-element-options.mjs';
import {
  frameDefaults,
  normalizeFrame,
  spacingDefaults,
  normalizeSpacing,
  frameCSS,
  paddingCSS,
  marginCSS,
  spacingValue
} from './box-model.mjs';
import {
  isContainer,
  containerDefaults,
  normalizeContainer,
  normalizeParents,
  semanticTags
} from './layout-containers.mjs';
import {renderElements} from './layout-render.mjs';
import {separateSectionElements, sectionRowCount} from './section-placement.mjs';
import {cornerNames, cornerDefaults, normalizeCorners, cornerCSS} from './corners.mjs';
import {spacerDefaults, normalizeSpacer} from './spacer.mjs';
import {
  backgroundOverlayColor,
  sectionBackgroundDefaults,
  normalizeSectionBackground,
  renderSectionBackground,
  sectionBackgroundNeedsRuntime
} from './section-background.mjs';
import {backgroundRuntime} from './background-runtime.mjs';
import {formatHTML, formatCSS, externalizeStyles, moveInlineStyles} from './export-format.mjs';
import {htmlCatalog, htmlDefinition, renderHTMLElement, inlineAttributes} from './html-elements.mjs';
import {
  normalizeResponsive,
  responsiveSection,
  mobileSectionPaddingCSS,
  responsiveCSS,
  hasResponsiveGrid,
  elementFontCSS
} from './responsive.mjs';
import {
  newNavigation,
  normalizeNavigation,
  renderNavigation,
  navigationCSS,
  navigationNeedsRuntime,
  sectionAnchor,
  navigationItems,
  resolveNavItem,
  normalizeExtraMenus,
  automaticLegalPages
} from './navigation.mjs';
import {navigationRuntime} from './navigation-runtime.mjs';
import {siteSearchEnabled, searchIndexFile, searchIndexScript} from './site-search.mjs';
import {siteSearchRuntime} from './site-search-runtime.mjs';
import {normalizeSlider, renderSlider} from './slider.mjs';
import {normalizeContentSlider} from './content-slider.mjs';
import {normalizeOpeningHours, renderOpeningHours, hoursRuntime, hasOpeningHours} from './opening-hours.mjs';
import {panelTypes, panelElementExtra, normalizePanels} from './content-panels.mjs';
import {sliderRuntime} from './slider-runtime.mjs';
import {
  fileMediaDefaults,
  normalizeFileMedia,
  fileMediaURL,
  resolveProjectAssets,
  projectElements,
  projectAssetEntries,
  localAssetPattern
} from './file-media.mjs';
import {gallerySourceURL} from './gallery-media.mjs';
import {
  normalizeLocalizations,
  localizedProject,
  renderLanguageLinks,
  renderLanguageSwitcher,
  translationHead,
  translatePageLinks
} from './project-translation.mjs';
import {htmlEmbedDefaults, normalizeHTMLEmbed, renderHTMLEmbed} from './html-embed.mjs';
import {renderModel, renderCSSScene, hasImportedModels, modelViewerFiles} from './model-viewer.mjs';
import {modelRuntime} from './model-runtime.mjs';
import {mediaPlayersNeedRuntime} from './media-player.mjs';
import {mediaPlayerRuntime} from './media-player-runtime.mjs';
import {contentDefaults, normalizeContent, contentFileURL, renderContentBlock} from './content-blocks.mjs';
import {iconFontCSS, usedIconFonts} from './icons.mjs';
import {normalizePageSEO, pageMetadata, pageSEOHead, seoDiscoveryFiles} from './page-seo.mjs';
import {distanceCSS, distanceNumber, copyDistanceUnits} from './distance-units.mjs';
import {projectCustomCSS, inlineStyleText} from './custom-css.mjs';
import {assertProjectBudget} from './project-import.mjs';
import {consentDefaults, normalizeConsent, renderCookieNotice, gateExternalContent} from './consent.mjs';
import {consentRuntime} from './consent-runtime.mjs';
import {
  motionDefaults,
  motionPresets,
  motionSettingDefaults,
  normalizeMotion,
  normalizeMotionSettings
} from './motion-effects.mjs';
import {motionRuntime} from './motion-runtime.mjs';
import {normalizeSwatches, swatchDefaults} from './palette-swatches.mjs';
import {normalizeCustomColors} from './custom-colors.mjs';
import {motionLicense} from './motion-source.mjs';
import {
  formAreaDefaults,
  normalizeFormArea,
  deliveryDefaults,
  normalizeDelivery,
  renderFormArea,
  projectHasForms,
  formDeliveryFor,
  isReservedFormName
} from './form-area.mjs';
import {formAreaRuntime} from './form-area-runtime.mjs';
import {localizeMarkup, localizeRuntime, usesEnglishTexts} from './visitor-texts.mjs';
import {formDeliveryFiles} from './form-delivery-export.mjs';
import {legalWarnings} from './legal-check.mjs';
import {readableClassNames} from './export-names.mjs';
import {addImageSrcset, variantPath} from './responsive-images.mjs';
import {pruneExportCSS, pruneUnusedCustomProperties, putExportAssetsInFolders} from './export-css.mjs';
import {normalizeStackSection} from './stack-layout.mjs';
import {hasElementHeight, normalizeElementHeight, elementHeightContentCSS} from './element-height.mjs';
import {
  newsDefaults,
  normalizeNews,
  normalizeNewsElement,
  newsPages,
  renderNewsFeed,
  renderNewsPage,
  newsDescription
} from './news.mjs';
import {
  contentWidthDefaults,
  normalizeContentWidth,
  normalizeContentWidthUnit,
  sectionWidthCSS
} from './section-width.mjs';
import {normalizeChromeLayout, renderChromeFooter} from './site-chrome.mjs';
import {plainAddress} from './link-address.mjs';
import {deadLinks} from './link-check.mjs';
export const VERSION = 1;
export const uid = () => globalThis.crypto?.randomUUID?.() || `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const clone = value => JSON.parse(JSON.stringify(value));
export const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]
  );
export const clamp = (value, min, max, fallback = min) => {
  const numeric = Number(value);
  return Math.min(max, Math.max(min, Math.round(Number.isFinite(numeric) ? numeric : fallback)));
};
export const color = hexColor;
export const safeUrl = (value, image = false) => {
  const s = String(value || '').trim();
  if (image) return /^(data:image\/(png|jpeg|gif|webp|avif);base64,[a-z\d+/=]+)$/i.test(s) || safeSVGData(s) ? s : '';
  if (/^(https?:\/\/|mailto:|tel:|#)/i.test(s)) return s;
  return plainAddress(s) || '#kontakt';
};
export function safeSVGData(value) {
  if (!/^data:image\/svg\+xml;base64,[a-z\d+/=]+$/i.test(value || '')) return false;
  try {
    const xml = atob(value.slice(value.indexOf(',') + 1));
    const tags =
      'svg g path rect circle ellipse line polyline polygon text tspan defs lineargradient radialgradient stop clippath mask pattern use symbol title desc filter feblend fecolormatrix fecomponenttransfer fecomposite feconvolvematrix fediffuselighting fedisplacementmap fedistantlight fedropshadow feflood fefunca fefuncb fefuncg fefuncr fegaussianblur femerge femergenode femorphology feoffset fepointlight fespecularlighting fespotlight fetile feturbulence'.split(
        ' '
      );
    return (
      /^\s*<svg\b[^>]*\bxmlns=["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(xml) &&
      /(?:<\/svg\s*>|\/>)\s*$/i.test(xml) &&
      [...xml.matchAll(/<\/?\s*([a-z][\w:.-]*)/gi)].every(m => tags.includes(m[1].toLowerCase())) &&
      !/\bon\w+\s*=|\bstyle\s*=|\bxml:base\s*=|<!|<\?|\b(?:href|src)\s*=\s*["'](?!#)|javascript\s*:|expression\s*\(|\\/i.test(
        xml
      ) &&
      [...xml.matchAll(/url\s*\(([^)]*)\)/gi)].every(m => /^\s*["']?#[\w.-]+["']?\s*$/.test(m[1]))
    );
  } catch {
    return false;
  }
}
export function webUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
export {fonts, fontStack};
export const palette = [
  ['primary', t('Primärfarbe')],
  ['secondary', t('Sekundärfarbe')],
  ['accent', t('Akzent')],
  ['background', t('Seitenhintergrund')],
  ['surface', t('Flächen & Karten')],
  ['text', t('Fließtext')],
  ['headingColor', t('Überschriften')],
  ['muted', t('Dezenter Text')],
  ['border', t('Rahmen')],
  ['link', t('Links##Verweise')],
  ['success', t('Erfolg')],
  ['danger', t('Fehler')],
  ['selectionColor', t('Textauswahl (Markierung)')]
];
// The palette always shows these colours; further ones are the project's own colours (customColors).
export const basePaletteColors = ['primary', 'accent', 'background', 'text', 'headingColor', 'selectionColor'];
export const buttonColorKeys = [
  'buttonColor',
  'buttonBackground',
  'buttonText',
  'buttonHoverColor',
  'buttonHoverText',
  'buttonHoverBorder'
];
export const defaultSettings = {
  ...consentDefaults,
  ...swatchDefaults,
  ...motionSettingDefaults,
  ...deliveryDefaults,
  ...contentWidthDefaults,
  ...frameDefaults(),
  ...frameDefaults('buttonFrame'),
  ...frameDefaults('buttonHoverFrame'),
  brand: '',
  title: '',
  description: '',
  keywords: '',
  author: '',
  lang: 'de',
  paletteColors: [...basePaletteColors],
  customColors: [],
  primary: '#7764df',
  secondary: '#38354f',
  accent: '#e5eece',
  background: '#ffffff',
  surface: '#f7f6f2',
  text: '#22232b',
  headingColor: '#22232b',
  muted: '#73727b',
  border: '#dedce5',
  link: '#7764df',
  linkHover: '',
  success: '#287c55',
  danger: '#b74450',
  selectionColor: '#e5eece',
  font: 'modern',
  fontData: '',
  customFonts: [],
  googleFonts: [],
  fontSize: 16,
  headingFont: 'inherit',
  headingSize: 40,
  heroSize: 60,
  lineHeight: 1.65,
  bodyWeight: '400',
  bodyLetterSpacing: 0,
  ...textCaseDefaults,
  ...typographyDefaults,
  ...responsiveTypographyDefaults,
  ...pageBackgroundDeviceDefaults,
  ...headingSharedDefaults,
  ...gradientDefaults,
  ...Object.fromEntries(cornerNames.map(([corner]) => [`buttonRadius${corner}`, 0])),
  ...Object.fromEntries(
    [1, 2, 3, 4, 5, 6].flatMap(level => [
      [`h${level}Font`, 'heading'],
      // New projects start consistent: every level follows the shared heading values.
      [`h${level}Weight`, headingSharedDefaults.headingWeight],
      [`h${level}LetterSpacing`, headingSharedDefaults.headingLetterSpacing],
      [`h${level}LineHeight`, headingSharedDefaults.headingLineHeight],
      ...(level > 2 ? [[`h${level}Size`, [24, 20, 18, 16][level - 3]]] : [])
    ])
  ),
  radius: 0,
  logo: '',
  favicon: '',
  siteUrl: '',
  logoUrl: '',
  faviconUrl: '',
  siteHeaderEnabled: true,
  siteFooterEnabled: true,
  siteSearch: false,
  headerBuilder: null,
  footerBuilder: null,
  buttonStyle: 'solid',
  buttonShape: 'square',
  buttonRadius: 0,
  buttonFont: 'inherit',
  buttonSize: 14,
  buttonWeight: '600',
  buttonPaddingX: 24,
  buttonPaddingY: 12,
  buttonBorderWidth: 1,
  buttonColor: '',
  buttonBackground: '',
  buttonText: '',
  buttonHoverColor: '',
  buttonHoverText: '',
  buttonHoverBorder: '',
  buttonHover: 'lift',
  pageLayout: 'fluid',
  pageWidth: 1120,
  desktopViewport: 1120,
  surroundColor: '#f1f0f5',
  surroundImage: '',
  surroundMode: 'cover',
  backgroundImage: '',
  backgroundMode: 'cover',
  backgroundPosition: 'center',
  backgroundOverlay: '#ffffff',
  backgroundOpacity: 0,
  imageMaxWidth: 1920,
  imageQuality: 82
};
export function normalizeSettings(input = {}) {
  if (!input || typeof input !== 'object') input = {};
  const s = Object.fromEntries(
    Object.keys(defaultSettings).map(k => [
      k,
      typeof input[k] === typeof defaultSettings[k] ? input[k] : defaultSettings[k]
    ])
  );
  // Remove only the complete, unchanged sample identity from earlier versions.
  if (
    ['Dein Firmenname', 'Studio Nord'].includes(s.brand) &&
    s.title === `${s.brand} – Ideen mit Charakter` &&
    s.description ===
      'Wir gestalten Ideen mit Charakter. Entdecke unser Studio, unsere Arbeit und neue Möglichkeiten.' &&
    s.keywords === 'Studio, Design, Kreativität'
  )
    for (const key of ['brand', 'title', 'description', 'keywords']) s[key] = '';
  for (const [key] of palette) s[key] = color(s[key], defaultSettings[key]);
  if (input.headingColor === undefined) s.headingColor = s.text;
  if (input.link === undefined) s.link = s.primary;
  s.linkHover = s.linkHover ? color(s.linkHover, s.link) : '';
  normalizeSwatches(s);
  // Colours an earlier project had added to the palette become its own colours, once.
  const addedBefore = Array.isArray(input.paletteColors)
    ? input.paletteColors.filter(key => !basePaletteColors.includes(key) && palette.some(([id]) => id === key))
    : [];
  s.customColors = normalizeCustomColors(
    Array.isArray(input.customColors)
      ? input.customColors
      : addedBefore.map((key, index) => ({id: `c${index + 1}`, name: palette.find(([id]) => id === key)[1], color: s[key]}))
  );
  s.paletteColors = [...basePaletteColors];
  for (const key of ['logo', 'favicon', 'backgroundImage', 'surroundImage']) s[key] = safeUrl(s[key], true);
  if (s.favicon && !s.favicon.startsWith('data:image/png;base64,')) s.favicon = '';
  for (const key of ['siteUrl', 'logoUrl', 'faviconUrl']) s[key] = webUrl(s[key]);
  if (s.siteUrl) {
    const url = new URL(s.siteUrl);
    url.hash = '';
    url.search = '';
    url.pathname = url.pathname.replace(/\/index\.html?$/i, '/');
    s.siteUrl = url.href.replace(/\/?$/, '/');
  }
  for (const key of buttonColorKeys) s[key] = s[key] ? color(s[key], defaultSettings.primary) : '';
  s.backgroundOverlay = color(s.backgroundOverlay, '#ffffff');
  s.surroundColor = color(s.surroundColor, '#f1f0f5');
  s.pageLayout = s.pageLayout === 'boxed' ? 'boxed' : 'fluid';
  s.surroundMode = ['cover', 'contain', 'tile'].includes(s.surroundMode) ? s.surroundMode : 'cover';
  normalizeGradients(s);
  Object.assign(
    s,
    normalizeFrame(input),
    normalizeFrame(input, 'buttonFrame'),
    normalizeFrame(input, 'buttonHoverFrame')
  );
  for (const [key, min, max] of [
    ['pageWidth', 320, 3840],
    ['desktopViewport', 960, 3840],
    ['radius', 0, 60],
    ['backgroundOpacity', 0, 100],
    ['imageMaxWidth', 640, 3840],
    ['imageQuality', 50, 95]
  ])
    s[key] = clamp(s[key], min, max, defaultSettings[key]);
  s.contentWidth = normalizeContentWidth(s.contentWidth);
  s.contentWidthUnit = normalizeContentWidthUnit(s.contentWidthUnit);
  s.lineHeight = Math.min(2.2, Math.max(1.2, Number.isFinite(s.lineHeight) ? s.lineHeight : 1.65));
  s.googleFonts = normalizeGoogleFonts(s.googleFonts);
  s.customFonts = normalizeCustomFonts(s.customFonts);
  for (const key of Object.keys(textCaseDefaults))
    if (!textCaseOptions.some(([value]) => value === s[key])) s[key] = 'none';
  for (const key of ['font', 'headingFont', 'buttonFont'])
    if (
      !fonts[s[key]] &&
      !findCustomFont(s[key], s) &&
      !googleFontCatalog.some(font => googleFontKey(font.id) === s[key]) &&
      !(key !== 'font' && s[key] === 'inherit')
    )
      s[key] = defaultSettings[key];
  for (let level = 1; level <= 6; level++) {
    const key = `h${level}Font`;
    if (
      !['heading', 'inherit'].includes(s[key]) &&
      !fonts[s[key]] &&
      !findCustomFont(s[key], s) &&
      !googleFontCatalog.some(font => googleFontKey(font.id) === s[key])
    )
      s[key] = 'heading';
  }
  s.bodyWeight = nearestFontWeight(s.font, /^(?:[1-9]\d{0,2}|1000)$/.test(s.bodyWeight) ? s.bodyWeight : 400, s);
  const decimal = (value, min, max, fallback) =>
    Math.round(Math.min(max, Math.max(min, Number.isFinite(value) ? value : fallback)) * 10000) / 10000;
  normalizeTypography(s, input, defaultSettings);
  Object.assign(s, normalizeResponsiveTypography(input));
  Object.assign(s, normalizePageBackgroundDevices(input, value => safeUrl(value, true)));
  s.headingWeight = nearestFontWeight(
    s.headingFont,
    /^(?:[1-9]\d{0,2}|1000)$/.test(s.headingWeight) ? s.headingWeight : 600,
    s
  );
  s.headingLineHeight = decimal(s.headingLineHeight, 0.5, 2.2, defaultSettings.headingLineHeight);
  applyHeadingDefaults(s, input);
  for (let level = 1; level <= 6; level++) {
    const prefix = `h${level}`;
    s[`${prefix}Weight`] = nearestFontWeight(
      headingFontKey(s, level),
      /^(?:[1-9]\d{0,2}|1000)$/.test(s[`${prefix}Weight`]) ? s[`${prefix}Weight`] : 600,
      s
    );
    s[`${prefix}LineHeight`] = decimal(s[`${prefix}LineHeight`], 0.5, 2.2, defaultSettings[`${prefix}LineHeight`]);
  }
  if (!/^data:font\/(woff2?|ttf|otf);base64,[a-z\d+/=]+$/i.test(s.fontData)) s.fontData = '';
  for (const [key, options] of Object.entries({
    buttonStyle: ['solid', 'outline', 'soft', 'text'],
    buttonShape: ['square', 'soft', 'pill', 'custom', 'individual'],
    buttonWeight: ['400', '500', '600', '700'],
    buttonHover: ['lift', 'darken', 'none'],
    backgroundMode: ['cover', 'contain', 'tile'],
    backgroundPosition: ['center', 'top', 'bottom']
  }))
    if (!options.includes(s[key])) s[key] = defaultSettings[key];
  s.lang = /^[a-z]{2}(-[A-Z]{2})?$/.test(s.lang) ? s.lang : 'de';
  Object.assign(
    s,
    normalizeConsent(s, {image: value => safeUrl(value, true), color}),
    normalizeDelivery(s),
    normalizeMotionSettings(s)
  );
  s.headerBuilder = normalizeChromeLayout(input.headerBuilder, 'header');
  s.footerBuilder = normalizeChromeLayout(input.footerBuilder, 'footer');
  return s;
}
export {contrastText};
export const catalog = [
  ['stack-container', t('Ebenen-Container'), t('Elemente frei übereinander stapeln'), '▱', 12, 12],
  ['news', t('Beitragsübersicht'), t('Neuigkeiten als Karten oder Liste anzeigen'), '▤', 12, 10],
  ['hours', t('Öffnungszeiten'), t('Wochenplan, Feiertage je Bundesland, Sommerzeiten'), '◷', 4, 10],
  ['embed', t('Einbettung'), t('Responsiven Einbettungscode einfügen'), '▣', 6, 8],
  ['pdf', t('PDF'), t('PDF hochladen und auf der Seite anzeigen'), '▤', 8, 10],
  ['download', t('Download-Button'), t('Datei zum Herunterladen anbieten'), '⇩', 4, 2],
  ['icon', t('Icon'), t('Material Design oder Font Awesome auswählen'), '★', 2, 3],
  ['list', t('Liste'), t('Eine Liste, alle Darstellungen'), '≡', 6, 5],
  ['table', t('Tabelle'), t('Eine Tabelle mit eigener Gestaltung'), '▤', 8, 6],
  ['flex-container', t('Flex-Container'), t('Flexible Spalten und Ausrichtung'), '▥', 12, 6],
  ['grid-container', t('Grid-Container'), t('Raster mit ziehbaren Spalten'), '▦', 12, 6],
  ['hero', t('Titelbereich'), t('Ein starker erster Eindruck'), '✦', 7, 8],
  ['heading', t('Überschrift'), t('Klare Worte, große Wirkung'), 'H', 6, 3],
  ['text', t('Fließtext'), t('Raum für deine Geschichte'), '¶', 6, 3],
  ['image', t('Bild'), t('Deine Bilder im Mittelpunkt'), '▧', 6, 8],
  ['button', t('Button'), t('Der nächste Schritt'), '↗', 4, 2],
  ['card', t('Karte'), t('Leistungen & Besonderheiten'), '▤', 4, 6],
  ['slider', t('Bildergalerie'), t('Raster, Karussell und Bilder zum Entdecken'), '▣', 6, 8],
  ['content-slider', t('Freier Slider'), t('Folien mit beliebigen Elementen, z. B. Testimonials'), '▣', 12, 8],
  ['accordion', t('Akkordeon'), t('Aufklappbare Einträge, z. B. FAQ'), '☰', 12, 8],
  ['tabs', t('Tabs'), t('Inhalte in Reitern nebeneinander'), '⊟', 12, 8],
  ['modal', t('Modal'), t('Button öffnet ein Fenster mit Inhalt'), '⧉', 4, 2],
  ['form', t('Formular'), t('Einfach in Kontakt kommen'), '☷', 6, 10],
  ['scene', t('3D-Objekt'), t('Eine neue Perspektive'), '◇', 5, 8],
  ['spacer', t('Abstandshalter'), t('Höhe einstellen, Breite automatisch'), '↕', 12, 1],
  ...htmlCatalog
];
function withoutContainerRadius(e) {
  const clean = {...e, radius: 0, radiusMode: 'all'};
  for (const [corner] of cornerNames) if (Object.hasOwn(clean, 'radius' + corner)) clean['radius' + corner] = 0;
  if (clean.responsive)
    clean.responsive = Object.fromEntries(
      Object.entries(clean.responsive).map(([device, values]) => [
        device,
        Object.fromEntries(Object.entries(values || {}).filter(([key]) => !/^radius/.test(key)))
      ])
    );
  return clean;
}
export function makeElement(type, extra = {}) {
  // Accordion, tabs and modal are free sliders with their own display.
  if (Object.hasOwn(panelTypes, type)) return makeElement('content-slider', panelElementExtra(type, extra));
  const entry = catalog.find(x => x[0] === type) || catalog[0];
  const element = {
    id: uid(),
    type: entry[0],
    name: entry[1],
    col: 1,
    span: entry[4],
    row: 1,
    rows: entry[5],
    responsive: {},
    parentId: '',
    slot: 0,
    ...frameDefaults(),
    ...spacingDefaults,
    ...shadowDefaults,
    ...mediaDefaults,
    ...imageFilterDefaults,
    title:
      type === 'hero'
        ? t('Gute Ideen.\nGroß gemacht.')
        : type === 'card'
          ? t('Mit Liebe zum Detail')
          : t('Hier beginnt etwas Gutes.'),
    eyebrow: t('FÜR IDEEN MIT ZUKUNFT'),
    text:
      type === 'hero'
        ? t('Wir machen aus deiner Vision einen Ort, der begeistert. Persönlich, durchdacht und mit Raum für das Wesentliche.')
        : t('Erzähle, was dich besonders macht. Mit klaren Worten, einer eigenen Haltung und dem Blick für das Wesentliche.'),
    label: type === 'hero' ? t('Lass uns kennenlernen') : t('Mehr erfahren'),
    href: t('#kontakt'),
    src: '',
    hoverSrc: '',
    alt: '',
    imageDecorative: false,
    imageCaptionEnabled: false,
    imageCaption: '',
    imageLightbox: false,
    slides: [],
    background: '',
    color: '',
    richText: {},
    headingLevel: /^html-h[1-6]$/.test(type) ? type.slice(5) : 'h2',
    hidden: htmlDefinition(type)?.attribute === 'hidden',
    translate: htmlDefinition(type)?.attribute === 'translate' ? 'yes' : 'inherit',
    buttonIcon: '',
    buttonIconPosition: 'after',
    padding: type === 'card' ? 24 : 0,
    radius: 0,
    ...cornerDefaults,
    customRadius: false,
    align: 'left',
    fontSize: 0,
    fontSizeUnit: 'px',
    animation: 'none',
    formTemplate: 'contact',
    endpoint: '',
    recipient: '',
    shape: 'cube',
    ...fileMediaDefaults,
    modelAnimations: [],
    ...htmlEmbedDefaults,
    ...contentDefaults,
    ...motionDefaults,
    ...formAreaDefaults,
    fieldName: 'feld',
    placeholder: t('Hier eingeben …'),
    required: false,
    options: t('Option 1\nOption 2\nOption 3'),
    mediaSrc: '',
    value: 60,
    ...textElementDefaults,
    ...textEffectDefaults,
    lineGradientStops: [],
    quoteSource: '',
    ...(type === 'spacer'
      ? spacerDefaults
      : type === 'html-hr'
        ? {rows: 1}
        : type === 'html-blockquote'
          ? {quoteSource: t('Quelle / Autor')}
          : type === 'html-progress'
            ? {label: t('Fortschritt')}
            : type === 'html-code'
              ? {codeDisplay: 'inline'}
              : {}),
    formNameLabel: t('Dein Name'),
    formEmailLabel: t('E-Mail-Adresse'),
    formMessageLabel: t('Deine Nachricht'),
    formConsentLabel: t('Ich stimme der Verarbeitung meiner Angaben zur Bearbeitung meiner Anfrage zu.'),
    formSubmitLabel: t('Nachricht senden'),
    ...(htmlDefinition(type)?.group === 'data'
      ? {
          text: /table|caption|thead|tbody|tfoot|tr|th|td|col/.test(htmlDefinition(type).tag)
            ? t('Spalte 1\tSpalte 2\nEintrag 1\tEintrag 2\nEintrag 3\tEintrag 4')
            : t('Erster Eintrag\nZweiter Eintrag\nDritter Eintrag')
        }
      : {}),
    ...(isContainer({type})
      ? {
          ...containerDefaults,
          containerWeights: [1, 1],
          ...sectionBackgroundDefaults,
          backgroundSlides: [],
          backgroundGradientStops: [],
          containerRowWeights: [1],
          text: '',
          title: '',
          label: ''
        }
      : {}),
    ...extra,
    ...(isContainer({type}) ? normalizeContainer({...containerDefaults, ...extra}) : {})
  };
  if (type === 'list') element.text = extra.text ?? t('Erster Eintrag\nZweiter Eintrag\nDritter Eintrag');
  if (type === 'table') {
    element.text = extra.text ?? t('Spalte 1\tSpalte 2\nEintrag 1\tEintrag 2');
    element.title = extra.title ?? '';
  }
  if (type === 'download') {
    element.label = extra.label ?? t('Datei herunterladen');
    element.buttonIcon = extra.buttonIcon ?? 'download';
    element.buttonIconPosition = extra.buttonIconPosition ?? 'before';
  }
  if (type === 'stack-container')
    Object.assign(
      element,
      {
        containerColumns: 1,
        containerRows: 1,
        containerWeights: [1],
        containerRowWeights: [1],
        containerCellCount: 1,
        containerMinHeight: 420,
        stackClip: true
      },
      extra
    );
  if (type === 'news') Object.assign(element, newsDefaults, normalizeNewsElement(extra));
  if (type === 'hours') Object.assign(element, normalizeOpeningHours(extra));
  if (type === 'pdf') {
    element.embedMode = 'pdf';
    element.embedHeight = extra.embedHeight ?? 600;
  }
  if (hasElementHeight(element)) element.elementHeight = normalizeElementHeight(element.elementHeight);
  if (type === 'form') {
    Object.assign(element, {
      title: extra.title ?? (element.formTemplate === 'newsletter' ? t('Bleib auf dem Laufenden.') : t('Schreib uns.')),
      padding: extra.padding ?? 32,
      radius: extra.radius ?? 16,
      customRadius: extra.customRadius ?? true,
      formColumns: extra.formColumns ?? 2,
      responsive:
        extra.padding === undefined
          ? {...element.responsive, mobile: {padding: 24, paddingUnit: 'px', ...element.responsive?.mobile}}
          : element.responsive
    });
    Object.assign(element, normalizeFormArea(element));
  }
  if (type === 'slider') Object.assign(element, normalizeSlider(element));
  if (type === 'content-slider')
    Object.assign(
      element,
      normalizeContainer({
        ...element,
        containerColumns: 1,
        containerCells: [
          {slot: 0, name: t('Folie') + ' 1', padding: 24},
          {slot: 1, name: t('Folie') + ' 2', padding: 24}
        ],
        ...extra
      }),
      normalizePanels(extra),
      normalizeContentSlider({
        sliderArrowColor: '#222222',
        sliderArrowBackground: '#ffffffcc',
        sliderDotColor: '#88888880',
        sliderDotActiveColor: '#222222',
        ...extra
      })
    );
  return element;
}
export function makeSection(name = t('Neuer Abschnitt'), extra = {}) {
  const section = {
    id: uid(),
    name,
    anchor: '',
    anchorMode: extra.anchorMode === 'manual' || (extra.anchor && extra.anchorMode !== 'auto') ? 'manual' : 'auto',
    semanticTag: 'section',
    kind: 'section',
    ...contentWidthDefaults,
    endpoint: '',
    recipient: '',
    background: '',
    ...frameDefaults(),
    ...spacingDefaults,
    ...sectionBackgroundDefaults,
    backgroundSlides: [],
    backgroundGradientStops: [],
    padding: 56,
    gap: 16,
    layout: 'manual',
    cardSpan: 4,
    responsive: {},
    elements: [],
    ...extra
  };
  reflowSection(section);
  return section;
}
export function reflowSection(section) {
  if (section.layout !== 'flow') {
    separateSectionElements(section);
    return;
  }
  let col = 1,
    row = 1,
    height = 0;
  for (const element of section.elements) {
    if (element.parentId) continue;
    const full = element.type === 'spacer' || element.type === 'heading' || /^html-h[1-6]$/.test(element.type),
      span = full ? 12 : clamp(element.span, 1, 12, 4);
    if (col + span > 13) {
      col = 1;
      row += height;
      height = 0;
    }
    element.col = col;
    element.row = row;
    if (full) element.span = 12;
    height = Math.max(height, element.rows);
    col += span;
  }
}
export function templateSections(name = 'studio') {
  const hero = makeSection(t('Willkommen'), {
    anchor: 'start',
    elements: [makeElement('hero'), makeElement('scene', {col: 8, span: 5, shape: 'cube'})]
  });
  const benefits = makeSection(t('Was uns ausmacht'), {
    anchor: t('leistungen'),
    layout: 'flow',
    elements: [
      makeElement('heading', {title: t('Kleine Details.\nGroßer Unterschied.'), span: 8, rows: 3}),
      ...[t('Ideen mit Charakter'), t('Raum für Neues'), t('Ein gutes Gefühl')].map((title, i) =>
        makeElement('card', {title, col: i * 4 + 1, row: 4, span: 4, rows: 6, eyebrow: `0${i + 1}`})
      )
    ]
  });
  const contact = makeSection(t('Kontakt'), {
    anchor: t('kontakt'),
    elements: [
      makeElement('hero', {
        title: t('Etwas Gutes beginnt\nmit einem Hallo.'),
        eyebrow: t('WIR FREUEN UNS AUF DICH'),
        label: t('Eine E-Mail schreiben'),
        href: 'mailto:hallo@example.de',
        span: 6,
        rows: 10
      }),
      makeElement('form', {col: 8, span: 5, padding: 24})
    ]
  });
  if (name === 'blank') return [makeSection(t('Dein erster Abschnitt'))];
  if (name === 'portfolio') {
    hero.elements[0].title = t('Eine eigene Sicht.\nNeue Perspektiven.');
    hero.elements[0].eyebrow = t('DESIGN & KREATIVE ARBEIT');
    hero.elements[1] = makeElement('image', {col: 8, span: 5});
    benefits.name = t('Ausgewählte Arbeiten');
    benefits.elements[0].title = t('Arbeit, die für sich spricht.');
    benefits.elements.slice(1).forEach((e, i) => {
      e.title = [t('Identität & Marke'), t('Digitale Erlebnisse'), t('Neue Räume')][i];
    });
  }
  if (name === 'business') {
    hero.elements[0].title = t('Dein Vorhaben.\nUnser Antrieb.');
    hero.elements[0].eyebrow = t('PERSÖNLICH. VERLÄSSLICH. FÜR DICH.');
    benefits.elements.slice(1).forEach((e, i) => {
      e.title = [t('Beratung'), t('Umsetzung'), t('Begleitung')][i];
    });
  }
  reflowSection(benefits);
  return [hero, benefits, contact];
}
export function newProject(template = 'studio') {
  return {
    version: VERSION,
    settings: {
      ...clone(defaultSettings),
      // A new website starts in the language of the studio; the user can change it at any time.
      lang: studioLanguage(),
      ...(template === 'blank' ? {siteHeaderEnabled: false, siteFooterEnabled: false} : {})
    },
    news: normalizeNews(),
    navigation: newNavigation(),
    pages: [{id: uid(), name: t('Startseite'), slug: 'index', sections: templateSections(template)}]
  };
}
export function normalizeProject(input) {
  assertProjectBudget(input);
  if (
    !input ||
    input.version !== VERSION ||
    !Array.isArray(input.pages) ||
    input.pages.length < 1 ||
    input.pages.length > 30
  )
    throw new Error(t('Wähle eine webdoodle-Projektdatei (.json).'));
  const settings = normalizeSettings(input.settings);
  const usedIds = new Set(),
    usedSlugs = new Set();
  const id = value => {
    const result = typeof value === 'string' && /^[\w-]{1,80}$/.test(value) && !usedIds.has(value) ? value : uid();
    usedIds.add(result);
    return result;
  };
  const pages = input.pages.map((p, i) => {
    let slug =
      i === 0
        ? 'index'
        : String(p.slug || `seite-${i + 1}`)
            .toLowerCase()
            .replace(/[^a-z\d-]/g, '')
            .slice(0, 60) || `seite-${i + 1}`;
    while (usedSlugs.has(slug)) slug += '-2';
    usedSlugs.add(slug);
    return {
      id: id(p.id),
      name: String(p.name || t('Seite')).slice(0, 100),
      slug,
      ...(typeof p.translationOf === 'string' && /^[\w-]{1,80}$/.test(p.translationOf)
        ? {translationOf: p.translationOf}
        : {}),
      ...(p.seo && typeof p.seo === 'object' && !Array.isArray(p.seo) ? {seo: normalizePageSEO(p.seo)} : {}),
      sections: normalizeSections(p.sections)
    };
  });
  const news = normalizeNews(input.news, {image: value => safeUrl(value, true), sections: normalizeSections});
  function normalizeSections(sections) {
    if (!Array.isArray(sections) || sections.length > 100) throw new Error(t('Ungültige Abschnitte.'));
    return sections.map(
      section => {
        if (!Array.isArray(section.elements) || section.elements.length > 200) throw new Error(t('Ungültige Elemente.'));
        const normalizedSection = {
          ...makeSection(),
          ...normalizeSectionBackground(section, value => safeUrl(value, true)),
          id: id(section.id),
          name: String(section.name || t('Abschnitt')).slice(0, 100),
          anchor: String(section.anchor || '').replace(/[^a-z\d_-]/gi, ''),
          anchorMode: section.anchorMode === 'auto' ? 'auto' : 'manual',
          background: section.background ? color(section.background, '#ffffff') : '',
          padding: spacingValue(section, 'padding', 160, 56),
          gap: distanceNumber(section, 'gap', 0, 48, 16),
          kind: ['form', 'full-width', 'custom'].includes(section.kind) ? section.kind : 'section',
          contentWidth: normalizeContentWidth(section.contentWidth),
          contentWidthUnit: normalizeContentWidthUnit(section.contentWidthUnit),
          endpoint: /^https:\/\/[^\s<>"']+$/i.test(section.endpoint || '') ? section.endpoint : '',
          recipient: String(section.recipient || '').slice(0, 300),
          layout: section.layout === 'flow' ? 'flow' : 'manual',
          cardSpan: clamp(section.cardSpan, 1, 12, 4),
          ...(Object.hasOwn(section, 'minRows') ? {minRows: clamp(section.minRows, 0, 120, 0)} : {}),
          ...(normalizeHideOn(section.hideOn).length ? {hideOn: normalizeHideOn(section.hideOn)} : {}),
          elements: section.elements.map(e => {
            const base = makeElement(e.type),
              result = {...base, id: id(e.id)};
            Object.assign(
              result,
              normalizeFrame(e),
              normalizeSpacing(e),
              normalizeShadows(e),
              normalizeMedia(e),
              normalizeImageFilters(e)
            );
            if (['title', 'image', 'excerpt', 'byline'].includes(e.newsRole)) result.newsRole = e.newsRole;
            result.parentId = typeof e.parentId === 'string' ? e.parentId : '';
            result.slot = clamp(e.slot, 0, 95, 0);
            if (result.type === 'stack-container') result.stackClip = e.stackClip !== false;
            if (isContainer(result))
              Object.assign(
                result,
                normalizeContainer(e, value => safeUrl(value, true) || webUrl(value)),
                normalizeSectionBackground(e, value => safeUrl(value, true))
              );
            if (result.type === 'content-slider') {
              Object.assign(result, normalizeContentSlider(e), normalizePanels(e));
              // Accordion and tabs round their entries/tabs; a rounded container box only clips them.
              if (['accordion', 'tabs'].includes(result.panelMode)) e = withoutContainerRadius(e);
              if (!result.containerCells.length) result.containerCells = base.containerCells.slice(0, 1);
            }
            for (const k of [
              'title',
              'eyebrow',
              'text',
              'label',
              'name',
              'alt',
              'imageCaption',
              'recipient',
              'fieldName',
              'placeholder',
              'options',
              'formNameLabel',
              'formEmailLabel',
              'formMessageLabel',
              'formConsentLabel',
              'formSubmitLabel'
            ])
              result[k] = String(e[k] ?? base[k]).slice(0, 12000);
            if (isReservedFormName(result.fieldName)) result.fieldName = 'field_' + result.id;
            result.imageDecorative = e.type === 'image' && e.imageDecorative === true;
            result.imageCaptionEnabled = e.imageCaptionEnabled === true;
            result.imageLightbox = e.imageLightbox === true;
            if (result.type === 'news') Object.assign(result, normalizeNewsElement(e));
            if (result.type === 'hours') Object.assign(result, normalizeOpeningHours(e));
            Object.assign(
              result,
              normalizeFileMedia(e),
              normalizeHTMLEmbed(e),
              normalizeContent(e),
              normalizeMotion(e),
              normalizeFormArea(e),
              normalizeTextEffects(e)
            );
            result.richText = normalizeRichText(e.richText, result);
            result.headingLevel = /^h[1-6]$/.test(e.headingLevel) ? e.headingLevel : base.headingLevel;
            result.quoteSource = String(e.quoteSource ?? '').slice(0, 12000);
            result.hidden = e.hidden === undefined ? base.hidden : e.hidden === true;
            if (normalizeHideOn(e.hideOn).length) result.hideOn = normalizeHideOn(e.hideOn);
            else delete result.hideOn;
            result.translate = ['inherit', 'yes', 'no'].includes(e.translate) ? e.translate : base.translate;
            result.mediaSrc = ['html-video', 'html-audio'].includes(e.type)
              ? fileMediaURL(e.mediaSrc, e.type === 'html-audio' ? 'audio' : 'video')
              : webUrl(e.mediaSrc);
            result.required = e.required === true;
            result.value = clamp(e.value, 0, 100, 60);
            Object.assign(result, normalizeTextElementOptions({...base, ...e}));
            result.href = e.href === '' ? '' : safeUrl(e.href);
            result.src = safeUrl(e.src, true);
            result.hoverSrc = e.type === 'image' ? safeUrl(e.hoverSrc, true) : '';
            result.buttonIcon = normalizeButtonIcon(e.buttonIcon);
            result.buttonIconPosition = e.buttonIconPosition === 'before' ? 'before' : 'after';
            const slideEntries = Array.isArray(e.slides)
              ? e.slides
                  .slice(0, 100)
                  .map((src, index) => ({
                    src: gallerySourceURL(src, e.slideCaptions?.[index], value => safeUrl(value, true)),
                    caption: e.slideCaptions?.[index]
                  }))
                  .filter(slide => slide.src)
              : [];
            result.slides = slideEntries.map(slide => slide.src);
            if (result.type === 'slider')
              Object.assign(
                result,
                normalizeSlider({...e, slides: result.slides, slideCaptions: slideEntries.map(slide => slide.caption)})
              );
            result.col = clamp(e.col, 1, 12);
            result.span = clamp(e.span, 1, 13 - result.col, 6);
            result.row = clamp(e.row, 1, 10000);
            result.rows = clamp(e.rows, 1, 30, 6);
            result.background = e.background ? color(e.background, '#ffffff') : '';
            result.color = e.color ? color(e.color, '#22232b') : '';
            result.padding = spacingValue(e, 'padding', 80, 0);
            result.radius = clamp(e.radius, 0, 80, 0);
            Object.assign(result, normalizeElementFontSizeSetting(e.fontSize, e.fontSizeUnit));
            result.customRadius =
              e.customRadius === true || (e.customRadius === undefined && e.radius !== undefined && e.radius !== 20);
            if (hasElementHeight(result)) result.elementHeight = normalizeElementHeight(e.elementHeight);
            if (e.type === 'html-hr') result.rows = 1;
            if (e.type === 'spacer') {
              Object.assign(result, normalizeSpacer(e));
              result.rows = 1;
              result.col = 1;
              result.span = 12;
              if (result.name === 'Freiraum') result.name = 'Abstandshalter';
            }
            Object.assign(result, normalizeCorners(e));
            result.align = ['left', 'center', 'right'].includes(e.align) ? e.align : 'left';
            result.animation = motionPresets.some(([key]) => key === e.animation) ? e.animation : 'none';
            result.formTemplate = ['contact', 'newsletter', 'request'].includes(e.formTemplate)
              ? e.formTemplate
              : 'contact';
            result.endpoint = /^https:\/\/[^\s<>"']+$/i.test(e.endpoint || '') ? e.endpoint : '';
            result.shape = ['cube', 'orb'].includes(e.shape) ? e.shape : 'cube';
            result.responsive = normalizeResponsive(e.responsive, 'element', result);
            // Device sizes given in % (of the surrounding text) become em, like the desktop size.
            for (const [device, raw] of Object.entries(e.responsive || {}))
              if ((raw?.fontSizeUnit ?? e.fontSizeUnit) === '%') {
                const values = (result.responsive[device] ??= {});
                if (typeof raw.fontSize === 'number') values.fontSize = normalizeElementFontSize(raw.fontSize / 100, 'em');
                if (raw.fontSizeUnit === '%') values.fontSizeUnit = 'em';
                if (!Object.keys(values).length) delete result.responsive[device];
              }
            if (typeof e.stackZ === 'number')
              Object.assign(
                result,
                Object.fromEntries(
                  ['stackX', 'stackY', 'stackWidth', 'stackHeight', 'stackZ', 'stackAnchor'].map(key => [key, e[key]])
                )
              );
            return result;
          })
        };
        Object.assign(normalizedSection, normalizeFrame(section), normalizeSpacing(section));
        copyDistanceUnits(normalizedSection, section, ['gap']);
        normalizedSection.semanticTag = semanticTags.includes(section.semanticTag) ? section.semanticTag : 'section';
        normalizeParents(normalizedSection);
        normalizeStackSection(normalizedSection);
        normalizedSection.responsive = normalizeResponsive(section.responsive, 'section', normalizedSection);
        reflowSection(normalizedSection);
        return normalizedSection;
      }
    );
  }
  for (const page of contentPages({pages, news}, true, true)) {
    let main = false;
    for (const section of page.sections)
      if (section.semanticTag === 'main' && section.kind !== 'form') {
        if (main) section.semanticTag = 'section';
        main = true;
      }
  }
  const wizardDraft =
    input.wizardDraft?.settings && typeof input.wizardDraft.settings === 'object'
      ? {
          settings: normalizeSettings(input.wizardDraft.settings),
          step: Math.trunc(clamp(input.wizardDraft.step, 0, 100, 0)),
          template: ['studio', 'portfolio', 'business', 'blank'].includes(input.wizardDraft.template)
            ? input.wizardDraft.template
            : 'studio',
          initial: input.wizardDraft.initial === true,
          headingLevel: /^h[1-6]$/.test(input.wizardDraft.headingLevel) ? input.wizardDraft.headingLevel : 'h2',
          savedAt: Number.isFinite(input.wizardDraft.savedAt) ? input.wizardDraft.savedAt : 0
        }
      : null;
  const result = {
    version: VERSION,
    settings,
    pages,
    news,
    navigation: normalizeNavigation(input.navigation, pages, {image: value => safeUrl(value, true)}),
    ...(normalizeExtraMenus(input.menus).length ? {menus: normalizeExtraMenus(input.menus)} : {}),
    ...(wizardDraft ? {wizardDraft} : {}),
    ...(input.setupPending === true ? {setupPending: true} : {})
  };
  const localizations = normalizeLocalizations(input.localizations, result);
  if (localizations.length) result.localizations = localizations;
  return result;
}
// Own pictures for tablet/mobile: every device shows exactly one <img>; CSS hides the others. A device
// without its own picture shows the desktop picture. (The editor shows the picture of its device.)
function deviceImages(e, image) {
  const own = ['tablet', 'mobile'].filter(device => safeUrl(e.responsive?.[device]?.src || '', true));
  if (!e.src || !own.length) return image(e.src);
  const tag = (src, devices) => image(src).replace('<img ', `<img data-device-image="${devices.join(' ')}" `);
  return (
    tag(e.src, ['desktop', ...['tablet', 'mobile'].filter(device => !own.includes(device))]) +
    own.map(device => tag(e.responsive[device].src, [device])).join('')
  );
}
export function renderContent(e, s, editing = false, headingTag = 'h1', withinForm = false, newsProject) {
  if (e.type === 'news') return renderNewsFeed(e, newsProject, {editing});
  if (e.type === 'hours') return renderOpeningHours(e, {esc, lang: newsProject?.settings?.lang});
  if (e.type === 'form') return renderFormArea(e, s, {editing, withinForm});
  const block = renderContentBlock(e, {editing, renderEmbed: renderHTMLEmbed});
  if (block !== null) return block;
  const effectText = value => (hasTextEffects(e) ? `<span class="text-effect-text">${value}</span>` : value);
  const text = effectText(renderRichText(e, 'text')),
    title = effectText(renderRichText(e, 'title')),
    editable = key => inlineAttributes(key, editing);
  const button = `<a class="btn btn-brand site-button" href="${esc(e.href === '' ? '#' : safeUrl(e.href))}"${e.buttonNewTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${buttonContents(e, `<span${editable('label')}>${esc(e.label)}</span>`)}</a>`;
  const image = (src, index, alt = e.imageDecorative ? '' : e.alt) => {
    const media = editing
      ? ` data-inline-media${index !== undefined ? ` data-inline-slide="${index}"` : ''} tabindex="0" role="button" title="${src ? t('Bildelement auswählen') : t('Bild auswählen')}"`
      : '';
    return src
      ? `<img class="img-fluid" src="${esc(safeUrl(src, true))}" alt="${esc(alt)}" loading="lazy"${media}>`
      : `<div class="image-placeholder"${media}><span aria-hidden="true">▧</span><strong>Raum für deine Perspektive.</strong>${editing ? `<small>${t('Hier klicken und Bild auswählen')}</small>` : ''}</div>`;
  };
  switch (e.type) {
    case 'hero':
      return `<div class="hero-content"><p class="eyebrow"${editable('eyebrow')}>${renderRichText(e, 'eyebrow')}</p><${headingTag} class="hero-title"${editable('title')}>${title}</${headingTag}><p class="hero-description"${editable('text')}>${text}</p>${e.label || editing ? button : ''}</div>`;
    case 'heading': {
      const tag = /^h[1-6]$/.test(e.headingLevel) ? e.headingLevel : 'h2';
      return `<${tag}${editable('title')}${e.fontSize ? ` style="font-size:${elementContentFontSizeCSS(e)}"` : ''}>${title}</${tag}>`;
    }
    case 'text':
      return e.textMode === 'html'
        ? renderHTMLEmbed(e, {editing})
        : `<p${editable('text')}${e.fontSize ? ` style="font-size:${elementContentFontSizeCSS(e)}"` : ''}>${text}</p>`;
    case 'button':
      return button;
    case 'image': {
      const pictures = (editing ? image(e.src) : deviceImages(e, image)) + renderSwapImage(e, {esc});
      return (
        (e.imageCaptionEnabled
          ? `<figure class="content-image-figure">${pictures}<figcaption${editable('imageCaption')}>${renderRichText(e, 'imageCaption')}</figcaption></figure>`
          : pictures) + renderImageLightbox({...e, alt: e.imageDecorative ? '' : e.alt, src: safeUrl(e.src, true)}, {editing, esc})
      );
    }
    case 'card':
      return `<div class="card-number"${editable('eyebrow')}>${e.eyebrow ? renderRichText(e, 'eyebrow') : '✦'}</div><h3${editable('title')}>${title}</h3><p${editable('text')}>${text}</p>${e.label || editing ? `<a class="text-link" href="${esc(safeUrl(e.href))}"><span${editable('label')}>${esc(e.label)}</span> ↗</a>` : ''}`;
    case 'slider':
      return renderSlider(e, {editing, esc, image});
    case 'scene':
      return e.modelSrc ? renderModel(e) : renderCSSScene(e);
    case 'spacer':
      return '';
    default:
      return renderHTMLElement(e, {editing, esc, safeUrl});
  }
}
export function buttonTheme(input) {
  const s = normalizeSettings(input),
    bg = s.buttonColor || s.primary;
  const gradient = themeGradient(s, 'button'),
    ownHoverGradient = themeGradient(s, 'buttonHover');
  const inheritGradient = s.buttonHoverGradientMode === 'inherit' && gradient && !s.buttonHoverColor;
  // An outline button stays an outline on hover; it only fills once a hover colour or gradient is chosen.
  const keepsOutline = s.buttonStyle === 'outline' && !gradient && !ownHoverGradient && !s.buttonHoverColor;
  const fill =
    gradient ||
    s.buttonBackground ||
    {solid: bg, outline: 'transparent', soft: `color-mix(in srgb,${bg} 12%,${s.background})`, text: 'transparent'}[
      s.buttonStyle
    ];
  const paint = gradient
    ? gradientPaint(s, 'button')
    : s.buttonBackground ||
      {solid: bg, outline: '#00000000', soft: mixColor(bg, s.background, 0.12), text: '#00000000'}[s.buttonStyle];
  const hoverFill =
    ownHoverGradient ||
    (inheritGradient ? gradient : '') ||
    s.buttonHoverColor ||
    {
      solid: `color-mix(in srgb,${bg} 88%,black)`,
      outline: keepsOutline ? s.buttonBackground || 'transparent' : bg,
      soft: `color-mix(in srgb,${bg} 22%,${s.background})`,
      text: 'transparent'
    }[s.buttonStyle];
  const hoverPaint = ownHoverGradient
    ? gradientPaint(s, 'buttonHover')
    : inheritGradient
      ? paint
      : s.buttonHoverColor ||
        {
          solid: mixColor(bg, '#000000', 0.88),
          outline: keepsOutline ? (parseColor(paint).a ? paint : hexColor(bg).slice(0, 7) + '00') : bg,
          soft: mixColor(bg, s.background, 0.22),
          text: '#00000000'
        }[s.buttonStyle];
  const normalText =
    s.buttonText ||
    (parseColor(paint).a === 0
      ? bg
      : gradient || s.buttonBackground || s.buttonStyle === 'solid'
        ? contrastText(paint, s.background)
        : bg);
  const hoverText =
    s.buttonHoverText ||
    (inheritGradient || keepsOutline
      ? normalText
      : parseColor(hoverPaint).a === 0
        ? normalText
        : ownHoverGradient || s.buttonHoverColor
          ? contrastText(hoverPaint, s.background)
          : s.buttonText || (['solid', 'outline'].includes(s.buttonStyle) ? contrastText(bg, s.background) : bg));
  const hoverBorder =
    s.buttonHoverBorder ||
    (['solid', 'outline'].includes(s.buttonStyle)
      ? parseColor(hoverPaint).a === 0
        ? bg
        : s.buttonHoverColor || bg
      : 'transparent');
  return {
    bg,
    fill,
    paint,
    normalText,
    hoverFill,
    hoverPaint,
    hoverText,
    hoverBorder,
    outline: ['solid', 'outline'].includes(s.buttonStyle) ? bg : 'transparent'
  };
}
// Switching on “Rahmen gestalten” for buttons keeps the colour the border had so far, instead of the
// neutral frame default; colours the user already chose for the frame stay.
export function startButtonFrame(s, prefix) {
  const theme = buttonTheme(normalizeSettings(s)),
    value = prefix === 'buttonHoverFrame' ? theme.hoverBorder : theme.outline,
    rgba = parseColor(value);
  if (!rgba || rgba.a === 0) return;
  const neutral = frameDefaults(prefix)[`${prefix}Color`];
  for (const key of Object.keys(frameDefaults(prefix)))
    if (/(^|[a-z])Color$/.test(key) && key.startsWith(prefix) && !key.includes('Gradient') && (!s[key] || s[key] === neutral))
      s[key] = hexColor(value);
}
export function rootStyle(s) {
  s = normalizeSettings(s);
  const {bg, fill, normalText, hoverFill, hoverText, hoverBorder, outline} = buttonTheme(s),
    br = {
      square: '0px',
      soft: '8px',
      pill: '999px',
      custom: lengthCSS(s, 'buttonRadius'),
      individual: cornerNames.map(([corner]) => lengthCSS(s, `buttonRadius${corner}`)).join(' ')
    }[s.buttonShape];
  const hoverFrame =
    !s.buttonHoverFrameEnabled && s.buttonFrameEnabled && s.buttonHoverBorder
      ? {
          ...s,
          ...Object.fromEntries(
            Object.keys(frameDefaults('buttonFrame')).map(key => [
              key.replace(/^buttonFrame/, 'buttonHoverFrame'),
              key.endsWith('Color') ? s.buttonHoverBorder : s[key]
            ])
          ),
          buttonHoverFramePaint: 'color'
        }
      : s;
  return [
    frameCSS(s, 'frame', {variable: 'page-frame'}),
    frameCSS(s, 'buttonFrame', {variable: 'button-frame'}),
    frameCSS(hoverFrame, 'buttonHoverFrame', {variable: 'button-hover-frame'}),
    `--primary:${s.primary}`,
    `--brand:${s.primary}`,
    `--accent:${s.accent}`,
    `--secondary:${s.secondary}`,
    `--paper:${s.background}`,
    `--ink:${s.text}`,
    `--heading:${s.headingColor}`,
    `--surface:${s.surface}`,
    `--muted:${s.muted}`,
    `--border:${s.border}`,
    `--link:${s.link}`,
    `--link-hover:${s.linkHover || s.link}`,
    `--success:${s.success}`,
    `--danger:${s.danger}`,
    `--selection-background:${s.selectionColor}`,
    `--selection-text:${contrastText(s.selectionColor, s.background)}`,
    `--light:${s.surface}`,
    `--dark:${s.text}`,
    `--neutral:${s.muted}`,
    `--info:${s.secondary}`,
    `--warning:${s.accent}`,
    `--font:${fontStack(s.font, s)}`,
    `--font-body:${fontStack(s.font, s)}`,
    `--font-heading:${fontStack(s.headingFont, s)}`,
    `--font-button:${fontStack(s.buttonFont, s)}`,
    textCaseVariables(s.bodyTextCase, 'body'),
    textCaseVariables(s.buttonTextCase, 'button'),
    ...[1, 2, 3, 4, 5, 6].map(level => textCaseVariables(s[`h${level}TextCase`], `h${level}`)),
    `--body-size:${lengthCSS(s, 'fontSize')}`,
    `--body-text-size:${['em', '%'].includes(s.fontSizeUnit) ? '1em' : lengthCSS(s, 'fontSize')}`,
    `--body-absolute-size:${bodyBaseCSS(s)}`,
    `--heading-size:${lengthCSS(s, 'headingSize')}`,
    `--hero-size:${lengthCSS(s, 'heroSize')}`,
    `--body-leading:${s.lineHeight}`,
    `--body-weight:${s.bodyWeight}`,
    `--body-tracking:${lengthCSS(s, 'bodyLetterSpacing')}`,
    ...[1, 2, 3, 4, 5, 6].flatMap(level => [
      `--h${level}-font:${fontStack(headingFontKey(s, level), s)}`,
      `--h${level}-size:${lengthCSS(s, headingSizeKey(level))}`,
      `--h${level}-weight:${s[`h${level}Weight`]}`,
      `--h${level}-tracking:${lengthCSS(s, `h${level}LetterSpacing`)}`,
      `--h${level}-leading:${s[`h${level}LineHeight`]}`
    ]),
    `--radius:${s.radius}px`,
    `--button-radius:${br}`,
    `--radius-btn:${br}`,
    `--button-size:${lengthCSS(s, 'buttonSize')}`,
    `--button-size-default:${lengthCSS(s, 'buttonSize')}`,
    `--button-weight:${s.buttonWeight}`,
    `--button-x:${lengthCSS(s, 'buttonPaddingX')}`,
    `--button-y:${lengthCSS(s, 'buttonPaddingY')}`,
    `--button-border:${lengthCSS(s, 'buttonBorderWidth')}`,
    `--button-bg:${bg}`,
    `--button-ink:${s.buttonText || contrastText(bg, s.background)}`,
    `--button-fill:${fill}`,
    `--button-color:${normalText}`,
    `--button-outline:${outline}`,
    `--button-hover-fill:${hoverFill}`,
    `--button-hover-color:${hoverText}`,
    `--button-hover-border:${hoverBorder}`,
    `--button-lift:${s.buttonHover === 'lift' ? '-2px' : '0px'}`,
    `--button-filter:none`,
    `--content-width:${s.contentWidth}${s.contentWidthUnit}`,
    `--site-width:${s.pageLayout === 'boxed' ? s.pageWidth + 'px' : 'none'}`,
    // Window-width sizes (vw) never grow beyond a boxed page: 100% of the window, at most the box.
    `--site-vw-base:${s.pageLayout === 'boxed' ? `min(100vw, ${s.pageWidth}px)` : '100vw'}`,
    `--page-gradient:${themeGradient(s, 'background') || 'none'}`,
    `--page-image:${s.backgroundImage ? `url("${s.backgroundImage}")` : 'none'}`,
    `--page-overlay:${backgroundOverlayColor(s)}`,
    `--page-image-size:${s.backgroundMode === 'tile' ? 'auto' : s.backgroundMode}`,
    `--page-image-repeat:${s.backgroundMode === 'tile' ? 'repeat' : 'no-repeat'}`,
    `--page-image-position:${s.backgroundPosition}`
  ]
    .filter(Boolean)
    .join(';');
}
export {sectionContentRows, sectionRowCount} from './section-placement.mjs';
export function renderSection(section, s, editing = false, selected = '', headingId = '', newsProject, device = 'desktop') {
  const rowCount = sectionRowCount(section);
  const mobilePadding = device === 'mobile' ? mobileSectionPaddingCSS(section) : '';
  const tag =
    section.kind === 'form' ? 'form' : semanticTags.includes(section.semanticTag) ? section.semanticTag : 'section';
  return `<${tag} ${section.kind === 'form' ? `data-contact data-recipient="${esc(section.recipient)}" ${section.endpoint ? `action="${esc(section.endpoint)}" method="post"` : ''}` : ''} id="${esc(section.resolvedAnchor || section.anchor || `section-${section.id}`)}" ${editing ? `data-section="${esc(section.id)}" tabindex="0" aria-label="${t('Abschnitt {name} auswählen', {name: esc(section.name)})}"` : ''} class="site-section raster-section-${section.id} ${section.responsiveGrid ? 'responsive-grid' : ''} ${editing ? 'editable-section' : ''}"${editing ? hideOnAttribute(section) : ''} style="${section.background ? `background:${color(section.background)};` : ''}padding:${paddingCSS(section)};${marginCSS(section)}${frameCSS(section)}${mobilePadding}">${renderSectionBackground({...section, ...normalizeSectionBackground(section, value => safeUrl(value, true))}, editing)}${editing ? `<button type="button" class="section-badge" data-section-select="${esc(section.id)}" aria-label="${t('Abschnitt {name} auswählen', {name: esc(section.name)})}">${esc(section.name)}</button><button type="button" class="section-insert" data-section-insert="${esc(section.id)}" title="${t('Neuen Abschnitt hier einfügen (unter „{name}“)', {name: esc(section.name)})}">${t('+ Abschnitt')}</button><button type="button" class="section-height-handle" data-resize-section="${esc(section.id)}" role="slider" aria-orientation="vertical" aria-label="${t('Höhe des Abschnitts ändern')}" aria-valuenow="${rowCount}" aria-valuetext="${t('{count} Rasterzeilen', {count: rowCount})}" title="${t('Höhe des Abschnitts ziehen · ↑ ↓')}">↕</button>` : ''}<div class="site-grid" style="${sectionWidthCSS(section)}--gap:${distanceCSS(section, 'gap', 16)};--rows:${rowCount}" ${editing ? `data-grid="${esc(section.id)}"` : ''}>${renderElements(section, s, {editing, selected, headingId, renderContent: (...args) => renderContent(...args, newsProject)})}${editing && !section.elements.length ? `<div class="empty-grid"><span>+</span><strong>${t('Leerer Abschnitt')}</strong><p>${t('Wähle links ein Element oder zieh es hierher.')}</p></div>` : ''}</div>${section.kind === 'form' ? '<p class="form-status" role="status"></p>' : ''}</${tag}>`;
}
export function renderPage(project, page, editing = false, selected = '', device = 'desktop') {
  project = localizedProject(project, page);
  page = {
    ...page,
    sections: page.sections.map(section => ({
      ...responsiveSection(section, device),
      responsiveGrid: hasResponsiveGrid(section, device),
      resolvedAnchor: sectionAnchor(page, section)
    }))
  };
  const mainTag = page.sections.some(
    sec => (sec.semanticTag === 'main' && sec.kind !== 'form') || sec.elements.some(e => e.type === 'html-main')
  )
    ? 'div'
    : 'main';
  const s = project.settings,
    elements = page.sections.flatMap(sec => sec.elements),
    hasTitle = elements.some(e => e.type === 'html-h1' || (e.type === 'heading' && e.headingLevel === 'h1')),
    headingId = hasTitle ? '' : elements.find(e => e.type === 'hero')?.id;
  // Imprint and privacy policy of the automatic menu are linked in the footer (see automaticLegalPages).
  const legalLinks = automaticLegalPages(project).map(target => resolveNavItem(project, page, {type: 'page', pageId: target.id}));
  const content = page.sections.map(sec => renderSection(sec, s, editing, selected, headingId, project, device)).join('');
  const output = `<div class="site-surround" style="${esc(surroundStyle(s))}"><div id="website-root" class="site-root"${editing ? ` data-editor-device="${esc(device)}"` : ''} style="${esc(rootStyle(s) + ';' + responsiveTypographyStyle(s, device))}">${s.siteHeaderEnabled === false ? '' : renderNavigation(project, page, {editing, device})}<${mainTag}>${page.newsPage ? renderNewsPage(project, page, content, editing) : content}</${mainTag}>${
    s.siteFooterEnabled === false
      ? ''
      : s.footerBuilder
        ? renderChromeFooter(project, page, {
            editing,
            device,
            links: navigationItems(project)
              .map(item => resolveNavItem(project, page, item))
              .filter(item => !item.missing),
            legal: legalLinks
          })
        : `<footer class="site-footer"><span>${esc(s.brand)} <span class="footer-dot">✦</span> Mit guten Ideen beginnt alles.</span>${legalLinks.length ? `<nav class="footer-legal" aria-label="Rechtliches">${legalLinks.map(link => `<a href="${esc(link.href)}"${link.active ? ' aria-current="page"' : ''}>${esc(link.label)}</a>`).join('')}</nav>` : ''}<span>© ${new Date().getFullYear()} ${esc(s.brand)}</span></footer>`
  }${editing ? '' : renderCookieNotice(s)}</div></div>`;
  let localized = translatePageLinks(output, project, page);
  let ownSwitcher = false;
  localized = localized.replace(/(<nav[^>]* data-language-links="(\w+)"[^>]*>)(?=<\/nav>)/g, (all, start, display) => {
    ownSwitcher = true;
    return start + renderLanguageLinks(project, page, display);
  });
  for (const kind of ownSwitcher ? [] : ['header', 'footer']) {
    const switcher = renderLanguageSwitcher(project, page, kind);
    if (!switcher) continue;
    if (localized.includes(`</${kind}>`)) localized = localized.replace(`</${kind}>`, switcher + `</${kind}>`);
    else
      localized =
        kind === 'header'
          ? localized.replace(`<${mainTag}>`, switcher + `<${mainTag}>`)
          : localized.replace(/<\/div><\/div>$/, switcher + '</div></div>');
  }
  return localizeMarkup(editing ? localized : gateExternalContent(localized, s), page.seo?.lang || s.lang);
}
export function fontCSS(s, options = {}) {
  return (
    (selectedFontKeys(s).includes('custom') && s.fontData
      ? `@font-face{font-family:RasterCustom;src:url("${s.fontData}");font-display:swap}`
      : '') +
    customFontsCSS(s, selectedFontKeys(s)) +
    googleFontCSS(s, options)
  );
}
export function logoFilename(data) {
  const mime = data.match(/^data:image\/([^;]+)/)?.[1];
  return `assets/logo.${{'svg+xml': 'svg', jpeg: 'jpg', png: 'png', webp: 'webp', gif: 'gif', avif: 'avif'}[mime] || 'png'}`;
}
// The area outside a centred page: colour, then an optional gradient above an optional picture.
export function surroundStyle(s) {
  const gradient = themeGradient(s, 'surround'),
    layers = [
      gradient && {image: gradient, size: '100% 100%', repeat: 'no-repeat'},
      s.surroundImage && {
        image: `url("${s.surroundImage}")`,
        size: s.surroundMode === 'tile' ? 'auto' : s.surroundMode,
        repeat: s.surroundMode === 'tile' ? 'repeat' : 'no-repeat'
      }
    ].filter(Boolean);
  return `background-color:${s.surroundColor};background-image:${layers.map(layer => layer.image).join(',') || 'none'};background-size:${layers.map(layer => layer.size).join(',') || 'auto'};background-repeat:${layers.map(layer => layer.repeat).join(',') || 'no-repeat'}`;
}
export function siteHead(s, page, options = {}) {
  s = normalizeSettings(s);
  const {assets = false} = options;
  const icon = s.faviconUrl || (assets && s.favicon ? 'assets/site-icon.png' : s.favicon);
  const iconHead = icon
    ? `<link rel="icon" ${!s.faviconUrl ? 'type="image/png" ' : ''}href="${esc(icon)}"><link rel="apple-touch-icon" href="${esc(icon)}">`
    : '';
  return iconHead + pageSEOHead(s, page, {...options, logoFilename: s.logo ? logoFilename(s.logo) : ''});
}
function galleryAndImageRuntime(content) {
  const uses = test => content.pages.some(p => p.sections.some(s => s.elements.some(test)));
  const images = uses(e => e.type === 'image' && e.imageLightbox === true);
  const swaps = uses(swapsImage) ? imageSwapRuntime() : '';
  if (uses(e => e.type === 'slider' || e.type === 'content-slider')) return sliderRuntime(images) + swaps;
  return (images ? imageLightboxRuntime() : '') + swaps;
}
// Self-contained document for the editor preview; websiteFiles creates the public file export.
export function makeHTML(project, page, css, runtime, options = {}) {
  project = localizedProject(project, page);
  const content = contentProject(project, page);
  if (project.settings.cookieNoticeEnabled) runtime = consentRuntime() + runtime;
  if (projectHasForms(content)) runtime = formAreaRuntime() + runtime;
  // Previews carry the search index inline; the export loads it from its own file on first use.
  if (siteSearchEnabled(project)) runtime = (options.assets ? '' : searchIndexScript(project)) + siteSearchRuntime() + runtime;
  if (page.sections.some(section => section.elements.some(e => e.animation && e.animation !== 'none')))
    runtime = motionRuntime() + runtime;
  css +=
    projectCustomCSS(content) +
    iconFontCSS(usedIconFonts(content), {exported: options.assets === true, baseURL: options.iconBaseURL});
  const hasPlayers = mediaPlayersNeedRuntime({pages: [page]});
  if (hasPlayers) runtime = mediaPlayerRuntime() + runtime;
  // externalStyles (preview): no inline styles, their rules sit where the export puts them (after the base styles).
  const pageMarkup = options.externalStyles ? moveInlineStyles(renderPage(project, page)) : {html: renderPage(project, page), css: ''};
  const s = project.settings;
  const metadata = pageMetadata(s, page, {description: newsDescription(project, page)});
  const needsRuntime =
    project.settings.cookieNoticeEnabled ||
    siteSearchEnabled(project) ||
    hasPlayers ||
    navigationNeedsRuntime(project) ||
    page.sections.some(
      sec =>
        sec.kind === 'form' ||
        sectionBackgroundNeedsRuntime(sec) ||
        sec.elements.some(
          e =>
            ['slider', 'content-slider', 'form', 'scene', 'html-dialog', 'download', 'hours'].includes(e.type) ||
            (isContainer(e) &&
              (sectionBackgroundNeedsRuntime(e) || e.containerCells?.some(sectionBackgroundNeedsRuntime))) ||
            e.animation !== 'none' ||
            (e.type === 'image' && e.imageLightbox === true) ||
            swapsImage(e)
        )
    );
  return `<!doctype html>\n<html lang="${esc(metadata.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(metadata.title)}</title>${metadata.description ? `<meta name="description" content="${esc(metadata.description)}">` : ''}${metadata.topics ? `<meta name="keywords" content="${esc(metadata.topics)}">` : ''}${s.author ? `<meta name="author" content="${esc(s.author)}">` : ''}<meta name="theme-color" content="${color(s.primary)}">${siteHead(s, page, {...options, description: newsDescription(project, page)})}${translationHead(project, page)}${!options.assets ? googleFontLink(s) : ''}<style>${inlineStyleText(
    `:root{${rootStyle(s)}}${fontCSS(s, options)}\n${css}\n${pageMarkup.css}\n${page.sections
      .flatMap(s => s.elements)
      .map(e => elementFontCSS(e) + elementHeightContentCSS(e, `#website-root .raster-element-${e.id}`))
      .join('\n')}\n${responsiveCSS(content)}\n${navigationCSS(project)}`
  )}</style></head><body>${pageMarkup.html}${needsRuntime ? `<script>${options.runtimePlaceholder ? '' : localizeRuntime((hasImportedModels(content) ? modelRuntime(options.modelViewer || {}) : '') + galleryAndImageRuntime(content) + (hasOpeningHours(content) ? hoursRuntime() : '') + (navigationNeedsRuntime(project) ? navigationRuntime() : '') + (content.pages.some(page => page.sections.some(sec => sectionBackgroundNeedsRuntime(sec) || sec.elements.some(e => isContainer(e) && (sectionBackgroundNeedsRuntime(e) || e.containerCells?.some(sectionBackgroundNeedsRuntime))))) ? backgroundRuntime() : '') + runtime, metadata.lang).replace(/<\/script/gi, '<\\/script')}<\/script>` : ''}</body></html>`;
}
export function dataBytes(data) {
  return Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), c => c.charCodeAt(0));
}
export async function exportWebsiteFiles(
  project,
  css,
  runtime,
  {fetcher = globalThis.fetch, assetResolver, createImageVariants} = {}
) {
  const snapshot = await resolveProjectAssets(project, assetResolver, false);
  const content = contentProject(snapshot);
  snapshot.settings.googleFonts = await Promise.all(
    selectedGoogleFonts(snapshot.settings).map(font =>
      loadGoogleFont(font.id, {fetcher, weights: requestedFontWeights(snapshot.settings, font)})
    )
  );
  // Additional image sizes for srcset are produced in the browser (canvas); without them the HTML stays unchanged.
  const imageVariants = createImageVariants ? await createImageVariants(content) : undefined;
  const files = websiteFiles(snapshot, css, runtime, {imageVariants});
  await Promise.all(
    usedIconFonts(content).map(async font => {
      const response = await fetcher(new URL(font.source, import.meta.url));
      if (!response.ok) throw Error(t('Icon-Schrift konnte nicht geladen werden.'));
      files[font.path] = new Uint8Array(await response.arrayBuffer());
      const license = await fetcher(new URL(font.license, import.meta.url));
      if (!license.ok) throw Error(t('Icon-Lizenz konnte nicht geladen werden.'));
      files[`assets/fonts/icons/${font.library}-LICENSE.txt`] = await license.text();
    })
  );
  if (hasImportedModels(content))
    await Promise.all(
      modelViewerFiles.map(async name => {
        const response = await fetcher(new URL(`./vendor/model-viewer/${name}`, import.meta.url));
        if (!response.ok) throw Error(t('3D-Datei konnte nicht geladen werden: {name}', {name}));
        files[`Medien/3D/${name}`] = new Uint8Array(await response.arrayBuffer());
      })
    );
  return files;
}
// Images in the first section are usually visible straight away. Lazy loading would delay them, so they load
// immediately and the first one with high priority (faster first paint, "Largest Contentful Paint").
export function prioritizeFirstSectionImages(html) {
  const main = html.indexOf('<main'),
    start = main < 0 ? -1 : html.indexOf('<section', main),
    end = start < 0 ? -1 : html.indexOf('</section>', start);
  if (end < 0) return html;
  let first = true;
  const section = html.slice(start, end).replace(/<img\b([^>]*?) loading="lazy"/g, (match, attributes) => {
    const replacement = `<img${attributes}${first ? ' fetchpriority="high"' : ''}`;
    first = false;
    return replacement;
  });
  return html.slice(0, start) + section + html.slice(end);
}
export function websiteFiles(project, css, runtime, {estimate = false, imageVariants} = {}) {
  const content = contentProject(project);
  if (project.settings.cookieNoticeEnabled) runtime = consentRuntime() + runtime;
  if (projectHasForms(project)) runtime = formAreaRuntime() + runtime;
  if (
    content.pages.some(page =>
      page.sections.some(section => section.elements.some(e => e.animation && e.animation !== 'none'))
    )
  )
    runtime = motionRuntime() + runtime;
  css += projectCustomCSS(content) + iconFontCSS(usedIconFonts(content), {exported: true});
  if (mediaPlayersNeedRuntime(content)) runtime = mediaPlayerRuntime() + runtime;
  if (
    !estimate &&
    selectedGoogleFonts(project.settings).some(
      font => !usedGoogleFonts(project.settings).some(saved => saved.id === font.id)
    )
  )
    throw new Error(t('Google Fonts müssen vor dem Export heruntergeladen werden.'));
  const files = {},
    media = new Map(),
    rules = [],
    styles = new Map();
  if (!estimate && projectAssetEntries(project, false).some(({owner, key}) => localAssetPattern.test(owner[key] || '')))
    throw Error(t('Lokale Medien bitte mit dem vollständigen Website-Export laden.'));
  const mediaNames = new Map(
      projectAssetEntries(project, false)
        .map(({owner, key, name}) => [owner[key], name])
        .filter(([src, name]) => src && name)
    ),
    usedNames = new Set();
  for (const font of usedGoogleFonts(project.settings)) {
    for (const file of fontAssets(font)) files[file.path] = dataBytes(file.data);
    files[`assets/fonts/${font.id}-${font.licenseFilename || 'OFL.txt'}`] = font.license;
  }
  if (project.settings.favicon) {
    media.set(project.settings.favicon, 'assets/site-icon.png');
    files['assets/site-icon.png'] = dataBytes(project.settings.favicon);
  }
  if (project.settings.logo) {
    media.set(project.settings.logo, logoFilename(project.settings.logo));
    files[logoFilename(project.settings.logo)] = dataBytes(project.settings.logo);
  }
  const fontCounts = new Map();
  function customFontPath(extension) {
    const count = (fontCounts.get(extension) || 0) + 1;
    fontCounts.set(extension, count);
    return `assets/fonts/custom${count === 1 ? '' : '-' + count}.${extension}`;
  }
  let imageNumber = 0;
  const extractMedia = source =>
    source.replace(
      /data:(image\/(?:svg\+xml|png|jpeg|webp|gif|avif)|font\/(?:woff2?|ttf|otf)|video\/(?:mp4|webm|ogg)|audio\/(?:mpeg|mp3|wav|x-wav|ogg|mp4|aac|webm)|model\/(?:gltf-binary|gltf\+json)|application\/[\w.+-]+|text\/(?:plain|csv));base64,[a-z\d+/=]+/gi,
      (data, mime) => {
        mime = mime.toLowerCase();
        if (!media.has(data)) {
          const extension = {'svg+xml': 'svg', jpeg: 'jpg'}[mime.split('/')[1]] || mime.split('/')[1];
          if (/^(video|audio|model|application|text)\//.test(mime)) {
            const ext =
              {
                'audio/mpeg': 'mp3',
                'audio/mp3': 'mp3',
                'audio/mp4': 'm4a',
                'audio/x-wav': 'wav',
                'model/gltf-binary': 'glb',
                'model/gltf+json': 'gltf',
                'application/pdf': 'pdf',
                'application/zip': 'zip',
                'application/msword': 'doc',
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
                'application/vnd.ms-excel': 'xls',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
                'application/vnd.ms-powerpoint': 'ppt',
                'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
                'text/plain': 'txt',
                'text/csv': 'csv'
              }[mime] || extension;
            const base =
              (mediaNames.get(data) || `${mime.split('/')[0]}-${String(++imageNumber).padStart(3, '0')}`)
                .replace(/\.[^.]+$/, '')
                .normalize('NFKD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/[^a-z\d_-]+/gi, '-')
                .replace(/^-+|-+$/g, '')
                .slice(0, 80) || 'medium';
            const directory = /^(application|text)\//.test(mime) ? 'Downloads' : 'Medien';
            let path = `${directory}/${base}.${ext}`,
              suffix = 1;
            while (usedNames.has(path.toLowerCase())) path = `${directory}/${base}-${++suffix}.${ext}`;
            usedNames.add(path.toLowerCase());
            media.set(data, path);
          } else {
            media.set(
              data,
              mime.startsWith('font/')
                ? customFontPath(extension)
                : `assets/images/image-${String(++imageNumber).padStart(3, '0')}.${extension}`
            );
            for (const variant of imageVariants?.get(data)?.variants || [])
              if (!media.has(variant.data))
                media.set(variant.data, variantPath(media.get(data), variant.width, variant.data));
          }
        }
        return media.get(data);
      }
    );
  let needsScript = false,
    needsEnglishScript = false;
  for (const page of [...project.pages, ...newsPages(project)]) {
    let html = makeHTML(project, page, '', '', {assets: true, runtimePlaceholder: true});
    html = html.replace(/<style>([\s\S]*?)<\/style>/, () => '<link rel="stylesheet" href="styles.css">');
    if (html.includes('<script></script>')) {
      // Same interactions, but with English messages and labels.
      const english = usesEnglishTexts(html.match(/<html lang="([^"]*)"/)?.[1]);
      if (english) needsEnglishScript = true;
      else needsScript = true;
      html = html.replace('<script></script>', `<script src="${english ? 'script-en.js' : 'script.js'}" defer></script>`);
    }
    html = externalizeStyles(
      extractMedia(prioritizeFirstSectionImages(addImageSrcset(html, project, page, imageVariants))),
      rules,
      styles
    );
    files[`${page.slug}.html`] = formatHTML(html);
  }
  const fontStyles = fontCSS(project.settings, {assets: true});
  // Named sections are pruned separately so the exported file keeps readable headings.
  const cssSections = [
    ['Schriften', fontStyles],
    ['Grundstile und Komponenten', css],
    [
      'Seitendesign: Abschnitte und Elemente',
      `${rules.join('\n')}\n${content.pages
        .flatMap(p => p.sections.flatMap(s => s.elements))
        .map(elementFontCSS)
        .join('\n')}`
    ],
    ['Tablet und Mobil', responsiveCSS(content)],
    ['Navigation', navigationCSS(project)]
  ].map(([title, source]) => [title, extractMedia(source)]);
  files['styles.css'] = formatCSS(cssSections.map(([, source]) => source).join('\n'));
  if (needsScript || needsEnglishScript)
    files['script.js'] =
      (hasImportedModels(content) ? modelRuntime() : '') +
      galleryAndImageRuntime(content) +
      (hasOpeningHours(content) ? hoursRuntime() : '') +
      (navigationNeedsRuntime(project) ? navigationRuntime() : '') +
      (siteSearchEnabled(project) ? siteSearchRuntime() : '') +
      (content.pages.some(page =>
        page.sections.some(
          sec =>
            sectionBackgroundNeedsRuntime(sec) ||
            sec.elements.some(
              e =>
                isContainer(e) &&
                (sectionBackgroundNeedsRuntime(e) || e.containerCells?.some(sectionBackgroundNeedsRuntime))
            )
        )
      )
        ? backgroundRuntime()
        : '') +
      runtime.trim() +
      '\n';
  if (needsEnglishScript) files['script-en.js'] = localizeRuntime(files['script.js'], 'en');
  if (!needsScript) delete files['script.js'];
  for (const [data, path] of media) files[path] = dataBytes(data);
  if (siteSearchEnabled(project)) files[searchIndexFile] = searchIndexScript(project);
  Object.assign(files, seoDiscoveryFiles(project.settings, [...project.pages, ...newsPages(project)]));
  // The accompanying note speaks the language of the website, like the form delivery files.
  if (usesEnglishTexts(project.settings.lang)) {
    files['README.txt'] = [
      'Your website, made with webdoodle',
      '',
      'Upload the entire unzipped folder to your web space.',
      'index.html is the home page. All files must stay together:',
      '- *.html: neatly formatted pages',
      '- css/site.css: shared design and individual grid positions',
      '- js/: interactions, only included if needed',
      ...(siteSearchEnabled(project) ? ['- js/search-index.js: index for the site search, loaded when the search is opened'] : []),
      '- assets/: images, logo, icon and locally stored fonts',
      ...(files['sitemap.xml']
        ? [
            '- sitemap.xml and robots.txt: page list for search engines; robots.txt belongs in the root directory of the domain.',
            `  To register with Google: open https://search.google.com/search-console, verify the website and submit ${new URL('sitemap.xml', project.settings.siteUrl).href} under “Sitemaps”.`
          ]
        : []),
      '- Medien/: local videos, sounds and 3D models; 3D display with its license files in Medien/3D',
      '',
      'The Google Fonts used and their licenses are in assets/fonts.',
      'The finished website does not load any fonts from Google.',
      'No build step and no website builder is needed on the server.',
      '',
      ...(newsPages(project).length
        ? [
            'News: only published posts are included. Save changes and new posts in webdoodle, export the website again and replace the files on your web space. If a post was withdrawn or deleted, also remove its old HTML file from the web space.',
            ''
          ]
        : []),
      'To continue editing later, save the project separately as a .json file in the studio.',
      ...(projectHasForms(project) ? ['- FORMULARVERSAND.txt explains how your forms are delivered.', ''] : []),
      'Before publishing, check content, links, the mobile view and the legal pages.',
      ''
    ].join('\n');
  } else {
    files['LIESMICH.txt'] = [
      'Deine Raster-Website',
      '',
      'Den gesamten entpackten Ordner auf deinen Webspace hochladen.',
      'index.html ist die Startseite. Alle Dateien müssen zusammenbleiben:',
      '- *.html: lesbar formatierte Seiten',
      '- css/site.css: gemeinsame Gestaltung und individuelle Rasterpositionen',
      '- js/site.js: Interaktionen, nur bei Bedarf enthalten',
      ...(needsEnglishScript ? ['- js/site-en.js: dieselben Interaktionen mit englischen Meldungen für fremdsprachige Seiten'] : []),
      ...(siteSearchEnabled(project) ? ['- js/search-index.js: Suchindex für die Website-Suche, lädt erst beim Öffnen der Suche'] : []),
      '- assets/: Bilder, Logo, Icon und lokal gespeicherte Schriften',
      ...(files['sitemap.xml']
        ? [
            '- sitemap.xml und robots.txt: Seitenübersicht für Suchmaschinen; robots.txt im Hauptverzeichnis der Domain bereitstellen.',
            `  Bei Google anmelden: https://search.google.com/search-console öffnen, Website bestätigen und unter „Sitemaps“ ${new URL('sitemap.xml', project.settings.siteUrl).href} einreichen.`
          ]
        : []),
      '- Medien/: lokale Videos, Audios und 3D-Modelle; 3D-Anzeige mit Lizenzdateien unter Medien/3D',
      '',
      'Verwendete Google Fonts und ihre Lizenzen liegen in assets/fonts.',
      'Die fertige Website lädt keine Schriften von Google.',
      'Es ist kein Build-Schritt und kein Website-Baukasten auf dem Server nötig.',
      '',
      ...(newsPages(project).length
        ? [
            'News: Nur veröffentlichte Beiträge sind enthalten. Änderungen und neue Beiträge im Baukasten speichern, Website erneut exportieren und die Dateien auf dem Webspace ersetzen. Bei zurückgezogenen oder gelöschten Beiträgen die bisherigen HTML-Dateien dieser Beiträge auf dem Webspace ebenfalls entfernen.',
            ''
          ]
        : []),
      'Zum Weiterbearbeiten das Projekt im Studio separat als .json sichern.',
      ...(projectHasForms(project)
        ? [
            '- FORMULARVERSAND.txt enthält die Hinweise zum Versand deiner Formulare.',
            ''
          ]
        : []),
      'Vor Veröffentlichung Inhalte, Links, Mobilansicht und rechtliche Seiten prüfen.',
      ''
    ].join('\n');
  }
  Object.assign(files, formDeliveryFiles(project));
  const exportedHTML = Object.entries(files)
    .filter(([name]) => name.endsWith('.html'))
    .map(([, html]) => html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] || html)
    .join('\n');
  files['styles.css'] =
    '/* webdoodle · Website-Stile. Erzeugt beim Export – Änderungen bitte im Baukasten vornehmen. */\n\n' +
    cssSections
      .map(([title, source]) => {
        const pruned = formatCSS(pruneExportCSS(source, exportedHTML)).trim();
        return pruned ? `/* ${title} */\n${pruned}` : '';
      })
      .filter(Boolean)
      .join('\n\n');
  const imageRatios = imageRatioCSS(files, exportedHTML);
  if (imageRatios) files['styles.css'] += `\n\n/* Platz für Bilder, die erst beim Scrollen laden */\n${imageRatios}`;
  // After pruning: the pruner recognizes element rules by their raster-element-/raster-section- names.
  readableClassNames(files);
  const scriptsAndMarkup = Object.entries(files)
    .filter(([name, content]) => typeof content === 'string' && /\.(?:html|js)$/.test(name))
    .map(([, content]) => content)
    .join('\n');
  files['styles.css'] = formatCSS(pruneUnusedCustomProperties(files['styles.css'], scriptsAndMarkup));
  putExportAssetsInFolders(files);
  if (
    content.pages.some(page =>
      page.sections.some(section => section.elements.some(e => e.animation && e.animation !== 'none'))
    )
  )
    files['js/MOTION-LICENSE.txt'] = motionLicense;
  return files;
}
export function projectWarningDetails(project) {
  const warnings = [], targets = [], linked = new Set();
  for (const item of navigationItems(project)) {
    if (resolveNavItem(project, project.pages[0], item).missing)
      warnings.push(t('Navigation: „{label}“ hat kein gültiges Linkziel.', {label: item.label || t('Menüpunkt')}));
    else if (item.type === 'page' || item.type === 'section') linked.add(item.pageId);
  }
  for (const p of project.pages)
    if (linked.has(p.id) && !p.sections.some(s => s.elements.length))
      targets.push({pageId: p.id, message: t('Die verlinkte Seite „{page}“ ist leer.', {page: p.name})});
  // Published post layouts are exported too; their warning links open the post in the editor.
  const checked = [
    ...project.pages,
    ...(project.news?.posts || [])
      .filter(post => post.status === 'published' && Array.isArray(post.sections))
      .map(post => ({id: 'post:' + post.id, name: post.title, sections: post.sections}))
  ];
  for (const p of checked)
    for (const s of p.sections)
      if (s.kind === 'form' && !s.endpoint && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.recipient))
        warnings.push(
          t('{page}: Formularbereich „{name}“ braucht einen HTTPS-Endpunkt oder eine Empfänger-E-Mail.', {page: p.name, name: s.name})
        );
  for (const p of checked) {
    let imageNumber = 0;
    for (const s of p.sections)
      for (const e of s.elements) {
        if (e.type === 'button' && !e.href)
          warnings.push(t('{page}: Für Button „{name}“ fehlt noch der Link.', {page: p.name, name: e.label || e.name}));
        if (e.type === 'download' && !e.downloadSrc)
          targets.push({message: t('{page} · Für diesen Download fehlt noch die Datei oder die Adresse.', {page: p.name}), pageId: p.id, elementId: e.id, field: ''});
        if (e.type === 'form' && !formDeliveryFor(e, project.settings, s).action)
          warnings.push(
            t('Auf der Seite „{page}“ fehlt beim Formular „{name}“ die Versandeinrichtung.', {page: p.name, name: e.title || e.name})
          );
        if (e.type === 'image') {
          const location = {page: p.name, number: ++imageNumber, section: s.name};
          const message = !e.src
            ? t('{page} · Bild {number} in „{section}“ ist noch ein Platzhalter.', location)
            : !e.imageDecorative && !e.alt?.trim()
              ? t('{page} · Bei Bild {number} in „{section}“ fehlt der Alternativtext.', location)
              : '';
          if (message) targets.push({message, pageId: p.id, elementId: e.id, field: e.src ? 'alt' : ''});
        }
        if (e.type === 'slider' && !e.slides.length) warnings.push(t('{page}: Ein Slider hat noch keine Bilder.', {page: p.name}));
        for (const other of s.elements)
          if (
            !e.parentId &&
            !other.parentId &&
            other.id !== e.id &&
            e.col < other.col + other.span &&
            e.col + e.span > other.col &&
            e.row < other.row + other.rows &&
            e.row + e.rows > other.row &&
            s.elements.indexOf(other) > s.elements.indexOf(e)
          ) {
            warnings.push(t('{page}: „{first}“ und „{second}“ überlappen sich im Raster.', {page: p.name, first: e.name, second: other.name}));
            break;
          }
      }
  }
  for (const {page, label, href} of deadLinks(project, renderPage))
    targets.push({pageId: page.id, message: t('{page}: Der Link „{label}“ führt ins Leere ({href}).', {page: page.name, label, href})});
  warnings.unshift(...legalWarnings(project, renderPage));
  return [...new Set(warnings)].map(message => ({message})).concat(targets);
}
export function projectWarnings(project) {
  return projectWarningDetails(project).map(item => item.message);
}
// Small dependency-free ZIP writer (stored entries, UTF-8 filenames).
const crcTable = Array.from({length: 256}, (_, i) => {
  let c = i;
  for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
export function zipFiles(files) {
  const enc = new TextEncoder(),
    chunks = [],
    central = [];
  let offset = 0;
  const header = (size, values) => {
    const a = new Uint8Array(size),
      d = new DataView(a.buffer);
    for (const [at, value, width] of values) width === 2 ? d.setUint16(at, value, true) : d.setUint32(at, value, true);
    return a;
  };
  for (const [filename, content] of Object.entries(files)) {
    const name = enc.encode(filename),
      data = typeof content === 'string' ? enc.encode(content) : content;
    let crc = 0xffffffff;
    for (const b of data) crc = crcTable[(crc ^ b) & 255] ^ (crc >>> 8);
    crc = (crc ^ 0xffffffff) >>> 0;
    const now = new Date(),
      dosDate =
        ((Math.min(2107, Math.max(1980, now.getFullYear())) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(),
      dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const local = header(30, [
      [0, 0x04034b50, 4],
      [4, 20, 2],
      [6, 0x800, 2],
      [10, dosTime, 2],
      [12, dosDate, 2],
      [14, crc, 4],
      [18, data.length, 4],
      [22, data.length, 4],
      [26, name.length, 2]
    ]);
    const cd = header(46, [
      [0, 0x02014b50, 4],
      [4, 20, 2],
      [6, 20, 2],
      [8, 0x800, 2],
      [12, dosTime, 2],
      [14, dosDate, 2],
      [16, crc, 4],
      [20, data.length, 4],
      [24, data.length, 4],
      [28, name.length, 2],
      [42, offset, 4]
    ]);
    chunks.push(local, name, data);
    central.push(cd, name);
    offset += local.length + name.length + data.length;
  }
  const centralSize = central.reduce((n, a) => n + a.length, 0),
    end = header(22, [
      [0, 0x06054b50, 4],
      [8, Object.keys(files).length, 2],
      [10, Object.keys(files).length, 2],
      [12, centralSize, 4],
      [16, offset, 4]
    ]);
  return new Blob([...chunks, ...central, end], {type: 'application/zip'});
}
