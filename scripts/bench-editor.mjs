import {performance} from 'node:perf_hooks';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {newProject,makeSection,makeElement,normalizeProject,renderPage,websiteFiles,uid} from '../builder/core.mjs';
import {setResponsive,responsiveSection} from '../builder/responsive.mjs';
import {ensureCell} from '../builder/layout-containers.mjs';

let project=newProject();project.pages=[];
for(let pageIndex=0;pageIndex<3;pageIndex++){
 const sections=[];
 for(let sectionIndex=0;sectionIndex<12;sectionIndex++){
  const flex=makeElement('flex-container',{containerColumns:3,containerWeights:[1,1,1]}),grid=makeElement('grid-container',{parentId:flex.id,slot:1,containerRows:2}),elements=[makeElement('heading',{title:`Bereich ${sectionIndex+1}`}),flex,grid];
  for(let slot=0;slot<4;slot++){ensureCell(grid,slot);elements.push(makeElement('text',{parentId:grid.id,slot,text:'Ein längerer Beispieltext für verschachtelte Layouts. '.repeat(15)}));}
  elements.push(makeElement('image',{parentId:flex.id,slot:0}),makeElement('spacer',{parentId:flex.id,slot:2}),makeElement('text',{parentId:flex.id,slot:2,text:'Weitere Inhalte. '.repeat(30)}));
  setResponsive(flex,'tablet','containerGap',12);setResponsive(grid,'mobile','containerMinRow',60);sections.push(makeSection(`Bereich ${sectionIndex+1}`,{elements}));
 }
 project.pages.push({id:uid(),slug:pageIndex?`seite-${pageIndex}`:'index',name:`Seite ${pageIndex+1}`,sections});
}
project=normalizeProject(project);const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),measure=(run)=>{const start=performance.now(),result=run();return {milliseconds:Math.round((performance.now()-start)*10)/10,result};};
const roundTrip=measure(()=>normalizeProject(JSON.parse(JSON.stringify(project))));assert.deepEqual(roundTrip.result,project);
const projection=measure(()=>{for(const device of ['desktop','tablet','mobile'])for(const page of project.pages)for(const section of page.sections)responsiveSection(section,device);});
const preview=measure(()=>{for(const device of ['desktop','tablet','mobile'])for(const page of project.pages)renderPage(project,page,true,'',device);});
const exported=measure(()=>websiteFiles(project,css,''));assert.equal(Object.keys(exported.result).filter(name=>name.endsWith('.html')).length,3);for(const [name,content]of Object.entries(exported.result))if(name.endsWith('.html'))assert.ok(!/data-grid-resize|data-canvas-action|editor-drag-feedback|selection-trail|responsive-field-meta/.test(content));
process.stdout.write(JSON.stringify({pages:project.pages.length,sections:project.pages.flatMap(page=>page.sections).length,elements:project.pages.flatMap(page=>page.sections.flatMap(section=>section.elements)).length,roundTripMs:roundTrip.milliseconds,allDeviceProjectionsMs:projection.milliseconds,allPagePreviewsMs:preview.milliseconds,exportMs:exported.milliseconds,exportBytes:Object.values(exported.result).reduce((sum,value)=>sum+Buffer.byteLength(value),0),note:'Node-Messung von Datenmodell und HTML/CSS-Erzeugung; keine Browser-FPS-Messung.'},null,2)+'\n');
