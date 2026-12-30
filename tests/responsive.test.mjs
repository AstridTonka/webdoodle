import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {makeSection,makeElement,newProject,normalizeProject,renderPage,websiteFiles,clone} from '../builder/core.mjs';
import {setResponsive,responsiveSection,responsiveCSS,normalizeResponsive} from '../builder/responsive.mjs';

test('spacers fill their parent width and export independent heights without layout scripts',()=>{
 const p=newProject(),flex=makeElement('flex-container'),nested=makeElement('spacer',{parentId:flex.id,slot:0,spacerHeight:2.5,spacerHeightUnit:'rem'}),root=makeElement('spacer',{row:8});
 Object.assign(p.navigation,{sticky:false,desktopDisplay:'links',tabletDisplay:'links',mobileDisplay:'links'});p.pages[0].sections=[makeSection('Abstände',{elements:[flex,nested,root]})];setResponsive(nested,'tablet','spacerHeight',1.125);setResponsive(nested,'mobile','spacerHeight',10);setResponsive(nested,'mobile','spacerHeightUnit','vh');
 for(const [device,height]of [['desktop','2.5rem'],['tablet','1.125rem'],['mobile','10vh']]){
  const dom=new JSDOM(renderPage(p,p.pages[0],true,'',device)),doc=dom.window.document,node=doc.querySelector(`[data-element="${nested.id}"]`),standalone=doc.querySelector(`[data-element="${root.id}"]`);
  assert.equal(node.style.height,height);assert.equal(node.style.minHeight,height);assert.equal(node.style.width,'100%');assert.equal(node.style.flex,'0 0 auto');assert.equal(node.parentElement.dataset.containerCell,'0');assert.equal(node.querySelector('hr'),null);assert.equal(standalone.style.gridColumn,'1/-1');assert.equal(standalone.querySelector('[data-resize-element]'),null);dom.window.close();
 }
 const files=websiteFiles(p,'','');assert.match(files['css/site.css'],/height:\s*1\.125rem/);assert.match(files['css/site.css'],/height:\s*10vh/);assert.ok(!files['index.html'].includes('data-resize-element'));assert.ok(!files['index.html'].includes('<script'));assert.deepEqual(normalizeProject(p),p);
 const imported=clone(p);imported.pages[0].sections[0].elements[1].spacerHeightUnit='px;position:fixed';imported.pages[0].sections[0].elements[1].spacerHeight=-10;const clean=normalizeProject(imported).pages[0].sections[0].elements[1];assert.equal(clean.spacerHeight,0);assert.equal(clean.spacerHeightUnit,'px');
});

test('tablet and mobile overrides stay independent, inherit desktop and round-trip safely',()=>{
 const p=newProject(),s=p.pages[0].sections[0],e=s.elements[0],before=clone(e);
 setResponsive(e,'tablet','span',4);setResponsive(e,'tablet','fontSize',22);setResponsive(e,'mobile','span',12);setResponsive(s,'tablet','padding',24);
 assert.equal(e.span,before.span);assert.equal(e.fontSize,before.fontSize);
 assert.equal(responsiveSection(s,'tablet').elements[0].span,4);assert.equal(responsiveSection(s,'mobile').elements[0].span,12);assert.equal(responsiveSection(s,'mobile').elements[0].fontSize,before.fontSize);
 assert.equal(responsiveSection(s,'desktop').padding,56);assert.equal(responsiveSection(s,'tablet').padding,24);
 assert.deepEqual(normalizeProject(p),p);delete e.responsive.tablet;assert.equal(responsiveSection(s,'tablet').elements[0].span,e.span);
 assert.deepEqual(normalizeResponsive({tablet:{padding:999,color:'red;display:none',align:'oops',title:'x',span:NaN}},'element'),{tablet:{padding:80}});
 assert.deepEqual(normalizeResponsive(JSON.parse('{"tablet":{"__proto__":{},"constructor":"x","toString":1}}'),'element'),{});
});

test('responsive card widths reflow each device without moving desktop cards',()=>{
 const s=makeSection('Cards',{layout:'flow',elements:[makeElement('card',{span:4,col:1}),makeElement('card',{span:4,col:5}),makeElement('card',{span:4,col:9})]}),before=clone(s);
 setResponsive(s.elements[0],'tablet','span',8);const view=responsiveSection(s,'tablet');
 assert.deepEqual(view.elements.map(e=>[e.col,e.row,e.span]),[[1,1,8],[9,1,4],[1,7,4]]);assert.deepEqual(s.elements.map(e=>[e.col,e.row,e.span]),before.elements.map(e=>[e.col,e.row,e.span]));
});

test('canvas device projection and clean export contain independent responsive layout and typography',()=>{
 const p=newProject(),e=makeElement('heading',{span:8,fontSize:52}),s=makeSection('Test',{elements:[e]});p.pages[0].sections=[s];
 setResponsive(e,'tablet','span',5);setResponsive(e,'tablet','fontSize',28);setResponsive(e,'mobile','fontSize',18);setResponsive(s,'tablet','gap',8);
 const before=clone(p),tablet=new JSDOM(renderPage(p,p.pages[0],true,e.id,'tablet')).window.document,desktop=new JSDOM(renderPage(p,p.pages[0],true,e.id)).window.document;
 assert.equal(tablet.querySelector('[data-element]').style.gridColumn,'1/span 5');assert.equal(tablet.querySelector('h2').style.fontSize,'28px');assert.equal(desktop.querySelector('h2').style.fontSize,'52px');
 const files=websiteFiles(p,'',''),css=files['css/site.css'];assert.match(css,/@media\s*\(min-width:\s*761px\) and \(max-width:\s*1024px\)/);assert.match(css,/@media\s*\(max-width:\s*760px\)/);assert.match(css,/font-size:\s*28px/);assert.match(css,/font-size:\s*18px/);assert.match(css,/grid-column:\s*1\/span 5/);assert.ok(!files['index.html'].includes('style='));assert.deepEqual(p,before);assert.ok(responsiveCSS(p).includes('display:grid'));
});

test('divider styles paint the line, ignore legacy box decoration and export independent mobile spacing',()=>{
 const p=newProject(),e=makeElement('html-hr',{background:'#ff0000',color:'#00ff00',padding:25,radius:30,lineColor:'#123456',lineThickness:5,lineSpaceBefore:10,lineSpaceAfter:20}),s=makeSection('Linie',{elements:[e]});p.pages[0].sections=[s];
 setResponsive(e,'mobile','linePaint','gradient');setResponsive(e,'mobile','lineGradientEnd','#fedcba');setResponsive(e,'mobile','lineGradientAngle',45);setResponsive(e,'mobile','lineSpaceAfter',40);
 const dom=new JSDOM(renderPage(p,p.pages[0],true)),wrapper=dom.window.document.querySelector('[data-element]'),line=wrapper.querySelector('hr');
 assert.equal(wrapper.style.background,'');assert.equal(wrapper.style.padding,'');assert.equal(wrapper.style.borderRadius,'');assert.equal(wrapper.style.textAlign,'');assert.equal(line.style.height,'5px');assert.equal(line.style.backgroundColor,'rgb(18, 52, 86)');assert.equal(line.style.marginBlock,'10px 20px');
 const exported=websiteFiles(p,'','')['css/site.css'];assert.match(exported,/linear-gradient\(45deg,\s*#123456,\s*#fedcba\)/);assert.match(exported,/margin-block:\s*10px 40px/);assert.deepEqual(normalizeProject(p),p);
 const imported=JSON.parse(JSON.stringify(p));imported.pages[0].sections[0].elements[0].responsive.mobile.lineGradientEnd='red;display:none';assert.equal(normalizeProject(imported).pages[0].sections[0].elements[0].responsive.mobile.lineGradientEnd,undefined);dom.window.close();
});

test('device values of containers and their columns win over the inline desktop styles of the live preview',()=>{
 const p=newProject(),flex=makeElement('flex-container',{containerColumns:2,containerCells:[{slot:0,padding:40,responsive:{mobile:{padding:8}}},{slot:1}]});
 for(const [key,value] of Object.entries({containerColumns:1,containerDirection:'column',containerWeights:[1]}))setResponsive(flex,'mobile',key,value);
 p.pages[0].sections=[makeSection('Inhalt',{elements:[flex]})];
 const css=responsiveCSS(normalizeProject(p)),mobile=css.slice(css.indexOf('(max-width:760px)'));
 assert.match(mobile,/>\.layout-container\{[^}]*--container-direction:column!important/,'phones stack the columns although the preview keeps desktop values inline');
 assert.match(mobile,/\.layout-cell-[^{]+\{[^}]*padding:[^;}]*8px[^;}]*!important/,'own column values of a device beat the inline desktop column style');
});
