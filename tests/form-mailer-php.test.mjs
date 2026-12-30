// End-to-end test of the exported PHP mailer: real PHP built-in server, real mail() over a local SMTP sink.
// Skipped when no PHP binary is available (set WEBDOODLE_PHP to point to one).
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {newProject,makeElement,websiteFiles} from '../builder/core.mjs';

const candidates=[process.env.WEBDOODLE_PHP,'php','C:\\xampp\\php\\php.exe','/usr/bin/php','/usr/local/bin/php','/opt/homebrew/bin/php'].filter(Boolean);
const php=candidates.find(bin=>(bin==='php'||existsSync(bin))&&spawnSync(bin,['-n','-v'],{encoding:'utf8',windowsHide:true}).status===0);
const freePort=()=>new Promise((resolve,reject)=>{const server=net.createServer();server.once('error',reject);server.listen(0,'127.0.0.1',()=>{const {port}=server.address();server.close(()=>resolve(port));});});
const decodeBase64Parts=raw=>[...raw.matchAll(/Content-Transfer-Encoding: base64\r\n(?:[^\r\n]+\r\n)*\r\n([A-Za-z0-9+/=\r\n]+)/g)].map(match=>Buffer.from(match[1].replace(/\s+/g,''),'base64'));

function smtpSink(){
 const mails=[];
 const server=net.createServer(socket=>{
  let buffer='',data=false,current={rcpt:[]};socket.write('220 sink ESMTP\r\n');
  socket.on('data',chunk=>{
   buffer+=chunk.toString('latin1');
   while(true){
    if(data){const end=buffer.indexOf('\r\n.\r\n');if(end<0)return;current.raw=buffer.slice(0,end).replace(/\r\n\.\./g,'\r\n.');buffer=buffer.slice(end+5);data=false;mails.push(current);current={rcpt:[]};socket.write('250 OK\r\n');continue;}
    const end=buffer.indexOf('\r\n');if(end<0)return;const line=buffer.slice(0,end);buffer=buffer.slice(end+2);const verb=line.slice(0,4).toUpperCase();
    if(verb==='EHLO'||verb==='HELO')socket.write('250 sink\r\n');
    else if(verb==='MAIL'){current.from=line;socket.write('250 OK\r\n');}
    else if(verb==='RCPT'){current.rcpt.push(line);socket.write('250 OK\r\n');}
    else if(verb==='DATA'){data=true;socket.write('354 go\r\n');}
    else if(verb==='QUIT'){socket.end('221 bye\r\n');return;}
    else socket.write('250 OK\r\n');
   }
  });
  socket.on('error',()=>{});
 });
 return {mails,server};
}

// PHP only speaks SMTP on Windows. Elsewhere mail() calls a sendmail program, so this stand-in passes the message on to the sink.
const sendmail=port=>`#!${process.execPath}
const net=require('node:net');let raw='';
process.stdin.setEncoding('latin1').on('data',text=>raw+=text).on('end',()=>{
 raw=raw.replace(/\\r?\\n/g,'\\r\\n');const to=/^To: *(.+)$/mi.exec(raw)[1].trim();
 const steps=['HELO test','MAIL FROM:<'+(process.argv.find(arg=>arg.startsWith('-f'))||'').slice(2)+'>','RCPT TO:<'+to+'>','DATA',raw.replace(/^\\./gm,'..')+'\\r\\n.','QUIT'];
 const socket=net.connect(${port},'127.0.0.1');socket.on('data',()=>steps.length&&socket.write(Buffer.from(steps.shift()+'\\r\\n','latin1')));socket.on('error',()=>process.exit(1));
});
`;

function project(){
 const p=newProject('blank');
 const form=makeElement('form');
 form.formFields=[
  {id:'name',name:'name',type:'text',label:'Dein Name',required:true,options:[]},
  {id:'email',name:'email',type:'email',label:'E-Mail-Adresse',required:true,options:[]},
  {id:'topic',name:'topic',type:'select',label:'Thema',required:true,options:['Angebot','Frage']},
  {id:'message',name:'message',type:'textarea',label:'Deine Nachricht',required:true,options:[]},
  {id:'files',name:'files',type:'file',label:'Unterlagen',required:false,options:[],accept:'.pdf,.png',maxFileSize:1,multiple:true,maxFiles:2},
  {id:'consent',name:'consent',type:'checkbox',label:'Ich habe die Datenschutzhinweise gelesen.',required:true,options:[]}
 ];
 p.pages[0].sections[0].elements.push(form);
 Object.assign(p.settings,{brand:'Müller & Söhne',formRecipient:'postfach@example.org',formSubject:'Anfrage über die Website',formDeliveryMode:'php'});
 return {p,form};
}

test('exported PHP mailer validates on the server and delivers mail through mail()',{skip:php?false:'PHP nicht gefunden'},async t=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'wd-php-')),tmp=path.join(root,'tmp'),site=path.join(root,'site');
 t.after(()=>rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:200}));
 await mkdir(tmp,{recursive:true});
 const {p,form}=project(),files=websiteFiles(p,'','');
 for(const [name,content]of Object.entries(files)){const target=path.join(site,name);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,content);}
 const sink=smtpSink();await new Promise(resolve=>sink.server.listen(0,'127.0.0.1',resolve));t.after(()=>sink.server.close());
 const relay=path.join(root,'sendmail'),smtp=sink.server.address().port;await writeFile(relay,sendmail(smtp),{mode:0o755});
 const port=await freePort(),origin=`http://127.0.0.1:${port}`;
 const server=spawn(php,['-n','-d','SMTP=127.0.0.1','-d',`smtp_port=${smtp}`,...(process.platform==='win32'?[]:['-d',`sendmail_path=${relay}`]),'-d','sendmail_from=webseite@example.org','-d','display_errors=0','-S',`127.0.0.1:${port}`,'-t',site],{env:{...process.env,TMP:tmp,TEMP:tmp,TMPDIR:tmp},windowsHide:true,stdio:'ignore'});
 t.after(()=>server.kill());
 for(let i=0;i<50;i++){try{await fetch(origin+'/index.html');break;}catch{await new Promise(r=>setTimeout(r,100));}}
 const resetLimit=()=>rm(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:200}).then(()=>mkdir(tmp,{recursive:true}));
 const valid=()=>{const body=new FormData();for(const [k,v]of Object.entries({form_id:form.id,name:'Erika Mustermann',email:'erika@example.net',topic:'Frage',message:'Hallo!\nZweite Zeile mit Ümlaut.',consent:'yes',company_website:'',_gotcha:'',_elapsed:'12'}))body.set(k,v);return body;};
 const send=(body,{json=true,headers={}}={})=>fetch(origin+'/formular/senden.php',{method:'POST',body,headers:{...(json?{Accept:'application/json'}:{}),Origin:origin,Referer:origin+'/index.html',...headers}});

 // Status page and protected settings
 let response=await fetch(origin+'/formular/senden.php');let text=await response.text();
 assert.equal(response.status,200);assert.match(text,/Formular-Empfang/);assert.ok(!text.includes('postfach@example.org'));
 response=await fetch(origin+'/formular/einstellungen.php');text=await response.text();
 assert.equal(response.status,404);assert.ok(!text.includes('postfach@example.org'));
 assert.ok(!files['index.html'].includes('postfach@example.org'),'recipient must never appear in HTML');

 // Valid submission
 response=await send(valid());let result=await response.json();
 assert.equal(response.status,200,JSON.stringify(result));assert.equal(result.ok,true);
 assert.equal(sink.mails.length,1);
 const mail=sink.mails[0];
 assert.match(mail.rcpt.join(),/postfach@example\.org/);
 assert.match(mail.raw,/Reply-To: erika@example\.net/);
 assert.match(mail.raw,/Subject: =\?UTF-8\?B\?/);
 const body=decodeBase64Parts(mail.raw)[0].toString('utf8');
 assert.match(body,/Erika Mustermann/);assert.match(body,/Zweite Zeile mit Ümlaut/);assert.match(body,/Thema\r\nFrage/);assert.match(body,/Datenschutzhinweise gelesen\.\r\nJa/);assert.match(body,/Müller & Söhne/);

 // Spam traps return a quiet success without sending
 for(const trap of [{company_website:'https://spam.example'},{_gotcha:'x'},{_elapsed:'0'}]){const data=valid();for(const [k,v]of Object.entries(trap))data.set(k,v);response=await send(data);assert.equal((await response.json()).ok,true);}
 assert.equal(sink.mails.length,1);

 // Server-side validation
 await resetLimit();
 const invalid=async(patch,status,pattern)=>{const data=valid();for(const [k,v]of Object.entries(patch))v===null?data.delete(k):data.set(k,v);const r=await send(data);const json=await r.json();assert.equal(r.status,status,JSON.stringify(json));assert.equal(json.ok,false);assert.match(json.message,pattern);};
 await invalid({name:''},400,/Dein Name/);
 await invalid({email:'erika@example.net\r\nBcc: victim@example.com'},400,/E-Mail-Adresse/);
 await invalid({topic:'Etwas anderes'},400,/Thema/);
 await invalid({consent:null},400,/bestätigen/);
 await resetLimit();
 await invalid({message:'http://a.de http://b.de http://c.de http://d.de www.e.de https://f.de'},400,/Links/);
 await invalid({form_id:'unbekannt'},400,/nicht bekannt/);
 assert.equal(sink.mails.length,1);

 // Foreign origins are rejected
 response=await send(valid(),{headers:{Origin:'https://evil.example'}});assert.equal(response.status,403);
 assert.equal(sink.mails.length,1);

 // Attachments: allowed files arrive, executable or oversized files are rejected
 await resetLimit();
 let data=valid();data.append('files[]',new Blob(['%PDF-1.4 test'],{type:'application/pdf'}),'Angebot März.pdf');
 response=await send(data);result=await response.json();assert.equal(result.ok,true,JSON.stringify(result));
 assert.equal(sink.mails.length,2);assert.match(sink.mails[1].raw,/multipart\/mixed/);assert.match(sink.mails[1].raw,/filename\*=UTF-8''Angebot%20M%C3%A4rz\.pdf/);
 assert.ok(decodeBase64Parts(sink.mails[1].raw).some(part=>part.toString().startsWith('%PDF-1.4')));
 data=valid();data.append('files[]',new Blob(['<?php echo 1;'],{type:'application/pdf'}),'shell.php');
 response=await send(data);assert.equal(response.status,400);
 data=valid();data.append('files[]',new Blob([new Uint8Array(1024*1024+10)]),'gross.pdf');
 response=await send(data);assert.equal(response.status,413);
 await resetLimit();
 data=valid();for(const name of ['a.pdf','b.pdf','c.pdf'])data.append('files[]',new Blob(['%PDF-1.4']),name);
 response=await send(data);assert.equal(response.status,400);assert.match((await response.json()).message,/höchstens 2 Dateien/);
 assert.equal(sink.mails.length,2);

 // Without JavaScript the visitor gets a readable page with a way back
 await resetLimit();
 response=await send(valid(),{json:false});text=await response.text();
 assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/text\/html/);assert.match(text,/Danke!/);assert.match(text,/href="http:\/\/127\.0\.0\.1:\d+\/index\.html"/);
 assert.equal(sink.mails.length,3);

 // Rate limit: five messages per sender within ten minutes
 await resetLimit();
 const statuses=[];for(let i=0;i<6;i++)statuses.push((await send(valid())).status);
 assert.deepEqual(statuses,[200,200,200,200,200,429]);
});
