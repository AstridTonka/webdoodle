import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeElement, makeSection, newProject, normalizeProject, rootStyle, normalizeSettings, sectionRowCount, renderPage, clone} from '../builder/core.mjs';
import {legalWarnings} from '../builder/legal-check.mjs';
import {newChromeLayout, newChromeBlock} from '../builder/site-chrome.mjs';
import {elementFontSizeCSS, lengthCSS} from '../builder/typography.mjs';
import {stackStyle, normalizeStack} from '../builder/stack-layout.mjs';
import {setResponsive, responsiveCSS} from '../builder/responsive.mjs';
import {mediaStyle} from '../builder/visual-effects.mjs';
import {renderContentBlock} from '../builder/content-blocks.mjs';
import {automaticNavigation} from '../builder/navigation.mjs';
import {mediaHeightControls} from '../builder/visual-effects-ui.mjs';
import {stackPlacementControls} from '../builder/stack-ui.mjs';

const siteCSS = readFileSync(new URL('../builder/site.css', import.meta.url), 'utf8');
const field = (label, path, value) => `<label>${label}<input data-field="${path}" value="${value}"></label>`;

test('sizes in % of the window (vw) stop growing at the width of a boxed page', () => {
  assert.equal(elementFontSizeCSS({fontSize: 15, fontSizeUnit: 'vw'}), 'calc(var(--site-vw-base, 100vw) * 0.15)');
  assert.equal(elementFontSizeCSS({fontSize: 40, fontSizeUnit: 'px'}), '40px');
  assert.equal(lengthCSS({heroSize: 6, heroSizeUnit: 'vw'}, 'heroSize'), 'calc(var(--site-vw-base, 100vw) * 0.06)');
  const boxed = normalizeSettings({...newProject().settings, pageLayout: 'boxed', pageWidth: 1400}),
    full = normalizeSettings({...newProject().settings, pageLayout: 'full'});
  assert.match(rootStyle(boxed), /--site-vw-base:min\(100vw, 1400px\)/, 'a 15vw title is never wider than the 1400 px page');
  assert.match(rootStyle(full), /--site-vw-base:100vw/);
});

test('an anchored layer can keep a distance from the edges it is anchored to', () => {
  const stack = makeElement('stack-container'),
    layer = {...makeElement('text'), parentId: stack.id, stackAnchor: 'top-center', stackInsetY: 6, stackWidth: 80, stackHeight: 0},
    corner = {...layer, stackAnchor: 'bottom-right', stackInsetX: 4, stackInsetY: 10};
  assert.match(stackStyle(layer, [stack, layer]), /top:6%/);
  assert.match(stackStyle(layer, [stack, layer]), /left:50%/, 'centered layers keep their center');
  assert.match(stackStyle(corner, [stack, corner]), /right:4%;top:auto;bottom:10%/);
  assert.deepEqual([normalizeStack({stackInsetY: 80}).stackInsetY, normalizeStack({}).stackInsetX], [50, 0]);
  const controls = stackPlacementControls({...layer}, {field});
  assert.match(controls, /Abstand nach oben \(%\)/);
  assert.doesNotMatch(controls, /Abstand zum Rand seitlich/, 'a centered layer has no side distance');
  assert.match(stackPlacementControls({...corner}, {field}), /Abstand zum Rand seitlich \(%\).*Abstand nach unten \(%\)/);
});

test('large section padding keeps phone content wide, own phone values win also in the live preview', () => {
  const p = newProject(),
    wide = makeSection('Weit', {padding: 96, elements: [makeElement('text')]}),
    own = makeSection('Eigen', {padding: 96, elements: [makeElement('text')]}),
    small = makeSection('Klein', {padding: 20, elements: [makeElement('text')]});
  setResponsive(own, 'mobile', 'padding', 28);
  p.pages[0].sections = [wide, own, small];
  const css = responsiveCSS(normalizeProject(p)),
    mobile = css.slice(css.indexOf('(max-width:760px)'));
  assert.match(mobile, new RegExp(`raster-section-${wide.id}\\{padding-right:min\\(96px,6vw\\)!important;padding-left:min\\(96px,6vw\\)!important\\}`));
  assert.doesNotMatch(mobile, new RegExp(`raster-section-${own.id}\\{padding-right:min`), 'own phone padding is not capped');
  assert.match(mobile, new RegExp(`raster-section-${own.id}\\{padding:28px!important;`), 'own phone padding beats the inline desktop padding');
  assert.doesNotMatch(mobile, new RegExp(`raster-section-${small.id}`));
  const phone = renderPage(p, p.pages[0], true, '', 'mobile');
  assert.match(phone, /padding:96px;padding-right:min\(96px,6vw\)!important;padding-left:min\(96px,6vw\)!important/);
  assert.equal((phone.match(/6vw/g) || []).length, 2);
  for (const device of ['tablet', 'desktop'])
    assert.doesNotMatch(renderPage(p, p.pages[0], true, '', device), /6vw/);
});

test('phone padding respects explicit zero, wide values and separate sides in canvas and export', () => {
  const p = newProject('blank'), section = p.pages[0].sections[0];
  Object.assign(section, {paddingMode:'sides', paddingRight:3, paddingRightUnit:'rem', paddingLeft:12});
  const canvas = () => renderPage(p, p.pages[0], true, '', 'mobile');
  for (const output of [canvas(), responsiveCSS(p)]) {
    assert.ok(output.includes('padding-right:min(3rem,6vw)!important;padding-left:min(12px,6vw)!important'));
  }
  for (const padding of [0, 24, 96]) {
    section.responsive = {mobile:{paddingMode:'all', padding}};
    assert.ok(canvas().includes(`padding:${padding}px;`));
    assert.ok(responsiveCSS(p).includes(`padding:${padding}px!important;`));
    assert.doesNotMatch(canvas() + responsiveCSS(p), /6vw/);
  }
  assert.equal(section.paddingRight, 3);
  assert.equal(section.paddingLeft, 12);
});

test('a picture can be narrower than its column and then sits in the middle', () => {
  const image = makeElement('image', {mediaWidth: 40});
  assert.match(mediaStyle(image), /--media-box-width:40%;--media-box-inline:auto;/);
  assert.match(mediaStyle(makeElement('image')), /--media-box-width:initial;--media-box-inline:initial;/);
  assert.match(mediaStyle({...makeElement('slider'), mediaWidth: 40}), /--media-box-width:initial;/, 'only single pictures');
  assert.match(siteCSS, /\.element-image\{width:var\(--media-box-width, ?auto\);margin-inline:var\(--media-box-inline, ?0px\)\}/);
  assert.match(siteCSS, /\.nested-element:is\(\.element-image[^{]*\{width:var\(--media-box-width, ?100%\)/);
  assert.match(mediaHeightControls(makeElement('image'), {field}), /Bildbreite \(%\)/);
  const p = newProject(),
    picture = makeElement('image', {mediaWidth: 30});
  setResponsive(picture, 'mobile', 'mediaWidth', 60);
  p.pages[0].sections = [makeSection('Bild', {elements: [picture]})];
  assert.match(responsiveCSS(normalizeProject(p)), /--media-box-width:60%!important/, 'phones can show the picture wider');
});

test('an embedded PDF is titled with its file name unless a title is set', () => {
  const pdf = makeElement('pdf', {documentSrc: 'data:application/pdf;base64,JVBERi0=', documentFileName: 'spickzettel.pdf'});
  assert.match(renderContentBlock(pdf), /title="spickzettel\.pdf"/);
  assert.match(renderContentBlock({...pdf, embedTitle: 'Unser Flyer'}), /title="Unser Flyer"/);
});

test('the automatic menu stays short: at most six sections without top and contact, no legal pages', () => {
  const p = newProject();
  p.pages[0].sections = ['Start', 'A', 'B', 'C', 'D', 'E', 'F', 'G'].map(name => makeSection(name, {anchor: name.toLowerCase(), anchorMode: 'manual'}));
  p.pages[0].sections.push(makeSection('Kontakt', {anchor: 'kontakt', anchorMode: 'manual'}));
  p.pages.push({id: 'legal-1', name: 'Impressum', slug: 'impressum', sections: [makeSection('Impressum')]});
  p.pages.push({id: 'legal-2', name: 'Datenschutz', slug: 'datenschutz', sections: [makeSection('Datenschutz')]});
  const items = automaticNavigation(p),
    sections = items.filter(item => item.type === 'section' && item.appearance === 'link').map(item => p.pages[0].sections.find(s => s.id === item.sectionId).anchor);
  assert.deepEqual(sections, ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.equal(items.filter(item => item.type === 'page').length, 0, 'legal pages go to the footer, only the start page is left');
  assert.equal(items.filter(item => item.appearance === 'button').length, 1, 'contact stays as button');
  p.pages.push({id: 'about', name: 'Über uns', slug: 'ueber-uns', sections: [makeSection('Über uns')]});
  assert.deepEqual(automaticNavigation(p).filter(item => item.type === 'page').map(item => item.pageId), [p.pages[0].id, 'about']);
  p.settings.siteFooterEnabled = false;
  assert.deepEqual(automaticNavigation(p).filter(item => item.type === 'page').map(item => item.pageId), [p.pages[0].id, 'legal-1', 'legal-2', 'about'], 'without a footer the legal pages stay in the menu');
});

test('with the automatic menu imprint and privacy policy are linked in the footer of every page', () => {
  const p = newProject();
  p.pages.push({id: 'legal-1', name: 'Impressum', slug: 'impressum', sections: [makeSection('Impressum')]});
  p.pages.push({id: 'legal-2', name: 'Datenschutz', slug: 'datenschutz', sections: [makeSection('Datenschutz')]});
  const project = normalizeProject(p),
    footer = (page, owner = project) => renderPage(owner, page).split('<footer')[1] || '';
  for (const page of project.pages) {
    assert.match(footer(page), /<nav class="footer-legal" aria-label="Rechtliches"><a href="impressum\.html"[^>]*>Impressum<\/a><a href="datenschutz\.html"[^>]*>Datenschutz<\/a><\/nav>/);
    assert.doesNotMatch(renderPage(project, page).split('<footer')[0], /href="impressum\.html"/, 'not in the main menu');
  }
  assert.match(footer(project.pages[1]), /href="impressum\.html" aria-current="page"/);
  assert.ok(!legalWarnings(project, renderPage).some(w => /nicht von jeder Seite|Keine Seite/.test(w)), 'the legal check finds the links on every page');
  const built = normalizeProject({...clone(project), settings: {...project.settings, footerBuilder: newChromeLayout('footer')}});
  assert.match(footer(built.pages[0], built), /<div class="chrome-legal"><nav class="chrome-link-list" aria-label="Rechtliches"><a href="impressum\.html">Impressum<\/a><a href="datenschutz\.html">Datenschutz<\/a><\/nav><\/div>/);
  assert.ok(!legalWarnings(built, renderPage).some(w => /nicht von jeder Seite|Keine Seite/.test(w)));
  const linked = clone(built), links = newChromeBlock('social', 'legal-links');
  links.links = [{text: 'Impressum', href: 'impressum.html', icon: '', visible: true}, {text: 'Datenschutz', href: 'datenschutz.html', icon: '', visible: true}];
  linked.settings.footerBuilder.rows[0].zones.center.push(links);
  const linkedProject = normalizeProject(linked);
  assert.doesNotMatch(footer(linkedProject.pages[0], linkedProject), /chrome-legal/, 'no second line when the footer already links them');
  const custom = clone(project);
  custom.navigation.mode = 'custom';
  custom.navigation.items = [];
  const customProject = normalizeProject(custom);
  assert.doesNotMatch(footer(customProject.pages[0], customProject), /footer-legal/, 'an own menu decides itself');
});

test('a tall element in one row does not leave empty grid rows below it on the website', () => {
  const tall = makeSection('Titel', {padding: 0, elements: [makeElement('stack-container', {row: 1, rows: 1, elementHeight: 860})]}),
    short = makeSection('Kurz', {elements: [makeElement('heading', {row: 1, rows: 2})]});
  assert.equal(sectionRowCount(tall), 1);
  assert.equal(sectionRowCount(short), 4, 'small sections keep room to drop elements');
  assert.equal(sectionRowCount({...tall, minRows: 6}), 6, 'a height pulled with the section grip still counts');
});
