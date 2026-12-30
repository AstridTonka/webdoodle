import test from 'node:test';
import assert from 'node:assert/strict';
import {createAutoBackup,autoBackupID} from '../builder/auto-backup.mjs';

function clock(){
 let time=1_000_000;const timers=new Map();let next=1;
 return {
  now:()=>time,
  setTimer:(fn,delay)=>{const id=next++;timers.set(id,{fn,at:time+delay});return id;},
  clearTimer:id=>timers.delete(id),
  async advance(ms){const target=time+ms;for(;;){const due=[...timers.entries()].filter(([,t])=>t.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;timers.delete(due[0]);time=due[1].at;await due[1].fn();await new Promise(r=>setImmediate(r));}time=target;}
 };
}
const setup=(options={})=>{
 const c=clock(),calls=[],states=[];let content='v1',fail=false;
 const auto=createAutoBackup({now:c.now,setTimer:c.setTimer,clearTimer:c.clearTimer,idleMs:60_000,minIntervalMs:600_000,
  snapshot:async()=>options.empty?null:{content,id:'p-auto',name:'Mein Projekt (automatisch)'},
  backup:async(body,meta)=>{if(fail)throw Error('Server aus');calls.push({body,...meta});},
  onState:state=>states.push(state.kind),...options});
 return {c,auto,calls,states,set:value=>content=value,fail:value=>fail=value};
};

test('backs up after a quiet minute, not on every keystroke',async()=>{
 const s=setup();
 for(let i=0;i<5;i++){s.auto.changed();await s.c.advance(20_000);}
 assert.equal(s.calls.length,0,'still editing');
 await s.c.advance(60_000);
 assert.equal(s.calls.length,1);assert.deepEqual(s.calls[0],{body:'v1',id:'p-auto',name:'Mein Projekt (automatisch)'});
 assert.deepEqual(s.states,['saving','saved']);assert.equal(s.auto.pending,false);
});

test('waits at least ten minutes between backups but keeps the latest change',async()=>{
 const s=setup();
 s.auto.changed();await s.c.advance(60_000);assert.equal(s.calls.length,1);
 s.set('v2');s.auto.changed();await s.c.advance(120_000);assert.equal(s.calls.length,1,'too soon');
 s.set('v3');await s.c.advance(600_000);
 assert.equal(s.calls.length,2);assert.equal(s.calls[1].body,'v3');
});

test('failed backups are retried later and reported',async()=>{
 const s=setup();s.fail(true);
 s.auto.changed();await s.c.advance(60_000);
 assert.equal(s.calls.length,0);assert.ok(s.states.includes('failed'));assert.equal(s.auto.pending,true);
 s.fail(false);await s.c.advance(600_000);
 assert.equal(s.calls.length,1);assert.equal(s.states.at(-1),'saved');
});

test('empty projects are skipped and stop() cancels pending work',async()=>{
 const empty=setup({empty:true});empty.auto.changed();await empty.c.advance(120_000);assert.equal(empty.calls.length,0);
 const s=setup();s.auto.changed();s.auto.stop();await s.c.advance(700_000);assert.equal(s.calls.length,0);
});

test('flush backs up pending changes immediately, even within the interval',async()=>{
 const s=setup();s.auto.changed();await s.c.advance(60_000);
 s.set('v2');s.auto.changed();await s.auto.flush();
 assert.equal(s.calls.length,2);assert.equal(s.calls[1].body,'v2');
 await s.auto.flush();assert.equal(s.calls.length,2,'nothing pending');
});

test('automatic backups use their own project slot on the server',()=>{
 assert.equal(autoBackupID('3b0e7344-8bcd-491e-b582-10b609731c97'),'3b0e7344-8bcd-491e-b582-10b609731c97-auto');
 assert.match(autoBackupID('../x y'),/^[\w-]{1,100}$/);
});
