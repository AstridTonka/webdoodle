import test from 'node:test';
import assert from 'node:assert/strict';
import {gridGeometry} from '../builder/grid-geometry.mjs';

test('an external drag handle reaches row one at the grid edge with or without section padding',()=>{
 const grid={ownerDocument:{defaultView:{getComputedStyle:()=>({rowGap:'16px',columnGap:'16px',gridTemplateRows:'26px 26px 26px 26px',gridTemplateColumns:Array(12).fill('80px').join(' ')})}},getBoundingClientRect:()=>({left:0,top:0,width:1136})},geometry=gridGeometry(grid,{gap:16}),entry={span:6,rows:3};
 for(const y of [-45,0,10,20])assert.equal(geometry.cell(0,y,entry,{x:0,y:-45}).row,1);
 for(const [y,row]of [[0,1],[42,2],[84,3],[126,4]])assert.equal(geometry.cell(0,y,entry,{x:0,y:-45}).row,row);
 assert.equal(geometry.cell(0,50,entry,{x:0,y:8}).row,2);
 assert.equal(geometry.box(1,1,entry).top,0);
 grid.closest=()=>({getBoundingClientRect:()=>({top:0})});grid.getBoundingClientRect=()=>({left:0,top:56,width:1136});const padded=gridGeometry(grid,{gap:16});
 assert.equal(padded.cell(0,11,entry,{x:0,y:-45}).row,1);assert.equal(padded.cell(0,137,entry,{x:0,y:-45}).row,4);
});
