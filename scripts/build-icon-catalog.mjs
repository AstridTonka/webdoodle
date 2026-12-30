import {readFile,writeFile} from 'node:fs/promises';
const font=await readFile(new URL('../assets/fonts/Material_Symbols_Outlined/static/MaterialSymbolsOutlined-Regular.ttf',import.meta.url));
const u16=o=>font.readUInt16BE(o),u32=o=>font.readUInt32BE(o),i16=o=>font.readInt16BE(o),tables={};
for(let n=0;n<u16(4);n++){const p=12+n*16;tables[font.toString('ascii',p,p+4)]=u32(p+8);}
const cmap=tables.cmap,subtables=Array.from({length:u16(cmap+2)},(_,i)=>cmap+u32(cmap+4+i*8+4)),format4=subtables.find(p=>u16(p)===4),ascii=new Map();
for(let code=32;code<127;code++){
 const count=u16(format4+6)/2,end=format4+14,start=end+count*2+2,delta=start+count*2,range=delta+count*2;
 for(let i=0;i<count;i++)if(code>=u16(start+i*2)&&code<=u16(end+i*2)){const off=u16(range+i*2);let glyph=off?u16(range+i*2+off+(code-u16(start+i*2))*2):code;if(glyph)glyph=(glyph+i16(delta+i*2))&65535;ascii.set(glyph,String.fromCharCode(code));break;}
}
const coverage=p=>{if(u16(p)===1)return Array.from({length:u16(p+2)},(_,i)=>u16(p+4+i*2));const result=[];for(let i=0;i<u16(p+2);i++){const r=p+4+i*6;for(let glyph=u16(r);glyph<=u16(r+2);glyph++)result[u16(r+4)+glyph-u16(r)]=glyph;}return result;};
const names=new Set(),lookups=tables.GSUB+u16(tables.GSUB+8);
for(let i=0;i<u16(lookups);i++){
 const lookup=lookups+u16(lookups+2+i*2),type=u16(lookup);
 for(let j=0;j<u16(lookup+4);j++){
  let sub=lookup+u16(lookup+6+j*2),kind=type;if(kind===7){kind=u16(sub+2);sub+=u32(sub+4);}if(kind!==4)continue;
  const first=coverage(sub+u16(sub+2));
  for(let k=0;k<u16(sub+4);k++){const set=sub+u16(sub+6+k*2);for(let l=0;l<u16(set);l++){const lig=set+u16(set+2+l*2),ids=[first[k],...Array.from({length:u16(lig+2)-1},(_,n)=>u16(lig+4+n*2))];if(ids.every(id=>ascii.has(id))){const name=ids.map(id=>ascii.get(id)).join('');if(/^[a-z0-9_]+$/.test(name))names.add(name);}}}
 }
}
if(names.size<100)throw Error('Material-Symbolnamen konnten nicht gelesen werden.');
const metadata=JSON.parse(await readFile(new URL('../assets/fonts/fontawesome-free-6.4.2-web/metadata/icons.json',import.meta.url),'utf8'));
const awesome=Object.entries(metadata).flatMap(([name,icon])=>(icon.free||[]).map(style=>[name,icon.label,icon.unicode,style,(icon.search?.terms||[]).join(' ')]));
await writeFile(new URL('../builder/icon-catalog.mjs',import.meta.url),`// Generated from the supplied local fonts and Font Awesome metadata.\nexport const materialIcons=${JSON.stringify([...names].sort())};\nexport const awesomeIcons=${JSON.stringify(awesome)};\n`);
console.log(`${names.size} Material-Symbole, ${awesome.length} Font-Awesome-Varianten.`);
