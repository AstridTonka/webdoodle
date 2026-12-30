import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,makeSection,makeElement,reflowSection,normalizeProject,websiteFiles} from '../builder/core.mjs';
import {responsiveSection,setResponsive} from '../builder/responsive.mjs';
import {setElementHeight} from '../builder/element-resize.mjs';
import {sectionRect,sectionRectsOverlap,availableSectionSpot} from '../builder/section-placement.mjs';
const assertSeparate=section=>{const roots=section.elements.filter(e=>!e.parentId);for(let i=0;i<roots.length;i++)for(let j=i+1;j<roots.length;j++)assert.equal(sectionRectsOverlap(sectionRect(roots[i]),sectionRect(roots[j])),false,`${roots[i].type} / ${roots[j].type}`);};

test('growing a PDF pushes colliding content down while adjacent columns stay in place',()=>{
 const pdf=makeElement('pdf',{span:8,rows:4}),side=makeElement('text',{col:9,span:4,rows:4}),gallery=makeElement('slider',{galleryEnabled:true,galleryLayout:'grid',row:5,span:12}),section=makeSection('Medien',{elements:[pdf,side,gallery]});
 setElementHeight(section,pdf.id,600);assert.equal(side.row,1);assert.equal(gallery.row,pdf.row+pdf.rows);assertSeparate(section);
 const snapshot=structuredClone(section);reflowSection(section);assert.deepEqual(section,snapshot);
});

test('imports and device projections repair collisions without changing layers or Grid cells',()=>{
 const grid=makeElement('grid-container'),stack=makeElement('stack-container',{row:10}),a=makeElement('text',{parentId:stack.id}),b=makeElement('text',{parentId:stack.id}),last=makeElement('pdf',{row:20}),section=makeSection('Sicher',{elements:[grid,stack,a,b,last]}),cells=structuredClone(grid.containerCells);
 setResponsive(last,'tablet','row',1);setResponsive(last,'tablet','span',12);const before=structuredClone(section),view=responsiveSection(section,'tablet');assertSeparate(view);assert.deepEqual(section,before);assert.deepEqual(grid.containerCells,cells);assert.equal(a.row,b.row);
 const p=newProject();p.pages[0].sections=[section];p.pages[0].sections[0].elements.find(e=>e.id===last.id).row=1;const clean=normalizeProject(p);assertSeparate(clean.pages[0].sections[0]);assert.equal(clean.pages[0].sections[0].elements.find(e=>e.id===a.id).row,1);assert.deepEqual(normalizeProject(clean),clean);
 const files=websiteFiles(clean,'','');assert.match(files['css/site.css'],/grid-row:/);assertSeparate(responsiveSection(clean.pages[0].sections[0],'mobile'));
});

test('long pages find free space after row one hundred and round-trip without overlap',()=>{
 const elements=Array.from({length:40},()=>makeElement('text',{span:12,rows:6})),section=makeSection('Lang',{elements});assertSeparate(section);assert.ok(elements.at(-1).row>100);
 const spot=availableSectionSpot(section,makeElement('pdf',{span:12,rows:8}),1,1);assert.equal(spot.row,241);
 const p=newProject();p.pages[0].sections=[section];assert.deepEqual(normalizeProject(p),p);
});
