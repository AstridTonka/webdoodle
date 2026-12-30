export function mockLocalServices(){
 const documents=new Map(),backups=[],contents=new Map();let sequence=0;
 const json=value=>({ok:true,json:async()=>value});
 return {documents,backups,addBackup(name,body,createdAt=new Date().toISOString()){const file='backup-00000000-0000-4000-8000-'+(++sequence).toString(16).padStart(12,'0')+'.json';contents.set(file,body);backups.unshift({file,name,projectID:'restored',createdAt,size:body.length});},response(url,options={}){
  const pathname=new URL(String(url),'http://localhost:5500').pathname;
  if(pathname==='/__local/config')return json({previewOrigin:'http://127.0.0.1:5501',token:'a'.repeat(64)});
  if(pathname==='/__local/preview'){
   const address='http://127.0.0.1:5501/p/'+(++sequence).toString(16).padStart(48,'0');documents.set(address,options.body);return json({url:address});
  }
  if(pathname==='/__local/backups'){
   if(options.method==='POST'){
    const file='backup-00000000-0000-4000-8000-'+(++sequence).toString(16).padStart(12,'0'),record={file:file+'.json',name:decodeURIComponent(options.headers['X-Webdoodle-Name']),projectID:options.headers['X-Webdoodle-Project'],createdAt:new Date().toISOString(),size:options.body.length};contents.set(record.file,options.body);backups.unshift(record);return json(record);
   }
   return json(backups);
  }
  if(pathname.startsWith('/__local/backups/'))return {ok:true,blob:async()=>new Blob([contents.get(pathname.split('/').at(-1))],{type:'application/json'})};
 }};
}
