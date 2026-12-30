import {newProject,makeSection,makeElement,renderPage} from '../../builder/core.mjs';
import {ensureCell} from '../../builder/layout-containers.mjs';
import {bindGridAreas} from '../../builder/grid-area-editor.mjs';
import {applyGridPlan} from '../../builder/layout-editing.mjs';
import {responsiveSection} from '../../builder/responsive.mjs';
const results=[];let project=newProject(),repairs=0;
const grid=makeElement('grid-container',{containerColumns:3,containerRows:2});
project.pages[0].sections=[makeSection('Browser',{elements:[grid]})];
const section=()=>project.pages[0].sections[0],view=()=>responsiveSection(section(),'desktop').elements[0];
const host=document.createElement('div');document.body.append(host);
const mount=()=>{host.innerHTML=renderPage(project,project.pages[0],true);bindGridAreas(document,api);};
const rect=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
const cells=()=>[...document.querySelector('[data-container-layout]').children].filter(node=>node.hasAttribute('data-container-cell')).map(node=>({slot:Number(node.dataset.containerCell),...rect(node),widthStyle:node.style.width,leftStyle:node.style.left}));
const api={recover:(id,plan)=>{repairs++;applyGridPlan(section(),id,'desktop',plan);mount();},view,begin:()=>structuredClone(project),select(){},update:(id,plan)=>applyGridPlan(section(),id,'desktop',plan),finish:mount,cancel:before=>{project=before;mount();}};
function drag(slot,kind,dx,dy){
 document.querySelector('[data-container-cell="'+slot+'"]').classList.add('is-active-cell');
 const handle=document.querySelector(`[data-slot="${slot}"][${kind==='move'?'data-grid-move':`data-grid-resize="${kind}"`}]`),r=handle.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
 handle.scrollIntoView({block:'nearest'});const hit=document.elementFromPoint(x,y);const accessible=hit===handle||handle.contains(hit);handle.setPointerCapture=()=>{};
 const pointer=(node,type,x,y)=>node.dispatchEvent(new PointerEvent(type,{pointerId:5,button:0,buttons:type==='pointerup'?0:1,bubbles:true,cancelable:true,clientX:x,clientY:y}));
 const before=cells();pointer(handle,'pointerdown',x,y);pointer(document,'pointermove',x+dx,y+dy);const preview=cells();pointer(document,'pointerup',x+dx,y+dy);const after=cells();
 results.push({slot,kind,dx,dy,accessible,before,preview,after,model:view().containerCells.map(({slot,cellColumn,cellRow,cellWidth,cellHeight,cellGridWidth,cellGridOffset})=>({slot,cellColumn,cellRow,cellWidth,cellHeight,cellGridWidth,cellGridOffset}))});
}
async function run(){try{mount();await new Promise(queueMicrotask);drag(1,'e',120,0);drag(1,'s',0,116);drag(1,'move',0,348);drag(1,'e',-80,0);drag(1,'move',-400,0);project=newProject();const broken=makeElement('grid-container',{containerColumns:3,containerRows:1,containerFreeGrid:true});for(let slot=0;slot<3;slot++)ensureCell(broken,slot);broken.containerCells[1].cellGridWidth=140;project.pages[0].sections=[makeSection('Existing overlap',{elements:[broken]})];mount();const brokenBefore=cells();await new Promise(queueMicrotask);const repaired=cells();results.push({kind:'recovery',repairs,before:brokenBefore,preview:repaired,after:repaired});drag(1,'e',-40,0);drag(1,'move',0,232);}
catch(error){results.push({error:error.stack});}
const output=document.createElement('pre');output.id='grid-result';output.textContent=JSON.stringify(results);document.body.append(output);document.title='Grid browser test complete';}
run();
