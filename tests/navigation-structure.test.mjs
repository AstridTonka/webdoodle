import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {newProject,normalizeProject,renderPage,websiteFiles,makeHTML} from '../builder/core.mjs';
import {normalizeNews,newsPosts} from '../builder/news.mjs';
import {navDescendants,moveNavItem,normalizeNavTree,removeNavItem} from '../builder/navigation-tree.mjs';
import {normalizeNavigation,resolveNavItem,navigationNeedsRuntime} from '../builder/navigation.mjs';
import {insertStructureSource,placeStructureSource,removeStructureSource,reorderStructureSource} from '../builder/structure-editor.mjs';
import {bindNavigation,navigationRuntime} from '../builder/navigation-runtime.mjs';

const fixture=()=>{
 const p=newProject();p.pages.push({id:'team',name:'Team',slug:'team',sections:[]},{id:'info',name:'Information',slug:'information',sections:[]});
 p.news=normalizeNews({posts:[{id:'published',title:'Neues aus dem Team',slug:'team',body:'Neuigkeiten',status:'published'},{id:'draft',title:'Geheim',slug:'geheim',body:'UNVEROEFFENTLICHT',status:'draft'}]});
 p.navigation.mode='custom';p.navigation.items=[];
 const root=insertStructureSource(p,'page',p.pages[0].id),team=insertStructureSource(p,'page','team',root),post=insertStructureSource(p,'post','published',team);insertStructureSource(p,'post','draft',root);
 Object.assign(p.navigation.items[0],{icon:'home',description:'Unsere Website',submenuStyle:'mega'});return {p,root,team,post};
};
test('tree moves reject cycles, retain descendants and promote children on menu removal',()=>{
 const {p,root,team,post}=fixture(),items=p.navigation.items;
 assert.deepEqual([...navDescendants(items,team)],[post]);
 assert.equal(moveNavItem(items,root,post),false);assert.equal(moveNavItem(items,team,team),false);assert.equal(moveNavItem(items,post,'missing'),false);
 assert.equal(moveNavItem(items,team,''),true);assert.equal(items.find(item=>item.id===post).parentId,team);
 p.navigation.items=removeNavItem(items,team);assert.equal(p.navigation.items.find(item=>item.id===post).parentId,undefined);assert.equal(p.pages.length,3);
 const cycle=[{id:'a',parentId:'b'},{id:'b',parentId:'a'},{id:'c',parentId:'missing'}];normalizeNavTree(cycle);for(const item of cycle)assert.ok(!navDescendants(cycle,item.id).has(item.id));assert.equal(cycle[2].parentId,undefined);
});
test('page and post sources insert at drop positions and library order survives round trips',()=>{
 const {p,root,team}=fixture(),id=insertStructureSource(p,'page','info',root,team);
 assert.ok(p.navigation.items.indexOf(p.navigation.items.find(item=>item.id===id))<p.navigation.items.indexOf(p.navigation.items.find(item=>item.id===team)));
 assert.equal(reorderStructureSource(p,'page',p.pages[0].id,'team'),false);assert.equal(reorderStructureSource(p,'page','info','team'),true);assert.equal(p.pages[0].slug,'index');
 assert.equal(reorderStructureSource(p,'post','draft','published'),true);assert.equal(p.news.order,'manual');assert.deepEqual(newsPosts(p,{includeDrafts:true}).map(post=>post.id),['draft','published']);
 assert.deepEqual(normalizeProject(p),p);assert.equal(newsPosts(p)[0].id,'published');
});

test('selected sources move without duplication and deselecting promotes their existing children',()=>{
 const {p,root,team,post}=fixture(),count=p.navigation.items.length;
 assert.equal(placeStructureSource(p,'page',p.pages[0].id,post),'');assert.equal(p.navigation.items.length,count);
 assert.equal(placeStructureSource(p,'page','team',''),team);assert.equal(p.navigation.items.length,count);assert.equal(p.navigation.items.find(item=>item.id===team).parentId,undefined);
 assert.deepEqual(removeStructureSource(p,'page','team'),[team]);assert.equal(p.navigation.items.find(item=>item.id===post).parentId,undefined);assert.equal(p.pages.some(page=>page.id==='team'),true);assert.ok(p.navigation.items.some(item=>item.id===root));assert.deepEqual(normalizeProject(p),p);
});
test('nested menu icons, columns and post links export while unpublished targets stay private',async()=>{
 const {p,root,team}=fixture();p.navigation.megaColumns=4;p.navigation.items.find(item=>item.id===team).columnSpan=2;
 const css=await readFile(new URL('../builder/site.css',import.meta.url),'utf8'),files=websiteFiles(p,css,''),dom=new JSDOM(files['index.html']),doc=dom.window.document;
 assert.deepEqual(normalizeProject(p),p);assert.ok(doc.querySelector('.nav-link svg'));assert.ok(doc.querySelector(`#nav-submenu-${root}`));assert.ok(doc.querySelector('a[href="news-team.html"]'));assert.equal(doc.querySelector('a[href="news-geheim.html"]'),null);
 const output=Object.values(files).filter(value=>typeof value==='string').join('');assert.ok(!output.includes('UNVEROEFFENTLICHT'));assert.match(files['css/site.css'],/--nav-mega-columns:\s*4/);assert.match(files['css/site.css'],/grid-template-columns:\s*repeat\(var\(--nav-mega-columns/);assert.match(files['js/site.js'],/setSubmenu/);
 assert.equal(resolveNavItem(p,{newsPage:{postID:'published'}},p.navigation.items.find(item=>item.type==='post'&&item.postId==='published')).active,true);
 const sanitized=normalizeNavigation({...p.navigation,items:[{id:'bad',icon:'<script>',description:'<script>',columnSpan:999}]},p.pages);assert.equal(sanitized.items[0].icon,undefined);assert.equal(sanitized.items[0].columnSpan,6);dom.window.close();
});
test('flyout and mega submenus work by click and keyboard and collapse on mobile',t=>{
 const {p,root,team}=fixture();const dom=new JSDOM(renderPage(p,p.pages[0]),{pretendToBeVisual:true});t.after(()=>dom.window.close());const doc=dom.window.document;
 Object.defineProperty(dom.window,'innerWidth',{value:1400,writable:true});const controller=bindNavigation(doc),top=doc.querySelector(`[aria-controls="nav-submenu-${root}"]`),group=doc.querySelector(`[aria-controls="nav-submenu-${team}"]`),panel=doc.getElementById('nav-submenu-'+root);
 assert.equal(panel.hidden,true);top.click();assert.equal(panel.hidden,false);assert.equal(group.hidden,false);assert.equal(doc.getElementById('nav-submenu-'+team).hidden,false);
 top.focus();top.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));assert.ok(panel.contains(doc.activeElement));doc.activeElement.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(panel.hidden,true);assert.equal(doc.activeElement,top);
 top.click();doc.querySelector('main').click();assert.equal(panel.hidden,true);
 dom.window.innerWidth=390;dom.window.dispatchEvent(new dom.window.Event('resize'));assert.equal(group.hidden,false);doc.querySelector('[data-nav-toggle]').click();top.click();assert.equal(panel.hidden,false);assert.equal(doc.getElementById('nav-submenu-'+team).hidden,true);group.click();assert.equal(doc.getElementById('nav-submenu-'+team).hidden,false);controller.destroy();
});
test('serialized submenu runtime works even if all three layouts display header links',t=>{
 const {p,root}=fixture();Object.assign(p.navigation,{desktopDisplay:'links',tabletDisplay:'links',mobileDisplay:'links'});assert.equal(navigationNeedsRuntime(p),true);
 const dom=new JSDOM(makeHTML(p,p.pages[0],'',''),{runScripts:'outside-only',pretendToBeVisual:true});t.after(()=>dom.window.close());Object.defineProperty(dom.window,'innerWidth',{value:1300});dom.window.eval(navigationRuntime());dom.window.document.querySelector(`[aria-controls="nav-submenu-${root}"]`).click();assert.equal(dom.window.document.getElementById('nav-submenu-'+root).hidden,false);
});

test('submenu titles open without arrow buttons and retain page links and keyboard access',t=>{
 const {p,root}=fixture(),dom=new JSDOM(renderPage(p,p.pages[0]),{pretendToBeVisual:true});t.after(()=>dom.window.close());
 Object.defineProperty(dom.window,'innerWidth',{value:390});const doc=dom.window.document,controller=bindNavigation(doc),link=doc.querySelector(`[aria-controls="nav-submenu-${root}"]`),panel=doc.getElementById('nav-submenu-'+root),navigations=[];
 assert.equal(link.tagName,'A');assert.equal(link.getAttribute('href'),'index.html');assert.equal(doc.querySelector('.nav-submenu-toggle'),null);assert.equal(link.textContent.includes('⌄'),false);
 doc.addEventListener('click',event=>{if(event.target===link){navigations.push(event.defaultPrevented);event.preventDefault();}});
 doc.querySelector('[data-nav-toggle]').click();link.click();assert.equal(panel.hidden,false);assert.equal(controller.controllers[0].expanded,true);assert.deepEqual(navigations,[]);
 link.click();assert.deepEqual(navigations,[false]);assert.equal(controller.controllers[0].expanded,false);
 doc.querySelector('[data-nav-toggle]').click();link.focus();link.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true}));assert.equal(panel.hidden,false);
 link.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));assert.ok(panel.contains(doc.activeElement));doc.activeElement.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(panel.hidden,true);assert.equal(doc.activeElement,link);controller.destroy();
});

test('multilevel flyouts close siblings, return focus with Escape and flip at the screen edge',t=>{
 const {p,root,team}=fixture();p.navigation.items[0].submenuStyle='flyout';
 const other=insertStructureSource(p,'page','info'),child=insertStructureSource(p,'post','published',other);
 const dom=new JSDOM(renderPage(p,p.pages[0]),{pretendToBeVisual:true});t.after(()=>dom.window.close());Object.defineProperty(dom.window,'innerWidth',{value:1300});const doc=dom.window.document,controller=bindNavigation(doc);
 const toggle=id=>doc.querySelector(`[aria-controls="nav-submenu-${id}"]`),panel=id=>doc.getElementById('nav-submenu-'+id);
 panel(root).getBoundingClientRect=()=>({right:1500});toggle(root).click();assert.equal(panel(root).hidden,false);assert.ok(toggle(root).parentElement.classList.contains('nav-opens-left'));
 toggle(team).focus();toggle(team).dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(panel(team).hidden,false);assert.ok(panel(team).contains(doc.activeElement));
 doc.activeElement.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(panel(team).hidden,true);assert.equal(doc.activeElement,toggle(team));assert.equal(panel(root).hidden,false);
 toggle(other).click();assert.equal(panel(root).hidden,true);assert.equal(panel(other).hidden,false);assert.ok(panel(other).querySelector('a'));assert.ok(child);controller.destroy();
});

test('manual post ordering is reflected in the published feed and survives post edits',()=>{
 const p=newProject();p.news=normalizeNews({posts:[{id:'old',title:'Alt',date:'2026-01-01',status:'published'},{id:'new',title:'Neu',date:'2026-10-01',status:'published'}]});
 assert.deepEqual(newsPosts(p).map(post=>post.id),['new','old']);reorderStructureSource(p,'post','old','new');assert.deepEqual(newsPosts(p).map(post=>post.id),['old','new']);
 p.news=normalizeNews({...p.news,posts:p.news.posts.map(post=>({...post,body:'Inhalt'}))});assert.deepEqual(newsPosts(p).map(post=>post.id),['old','new']);delete p.news.order;assert.deepEqual(newsPosts(p).map(post=>post.id),['new','old']);
});
