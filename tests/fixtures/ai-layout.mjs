export const layoutFixture=()=>({name:'Fotostudio',description:'Ein klarer Einstieg, drei Leistungen und ein Kontaktbereich.',sections:[
 {name:'Willkommen',anchor:'start',tone:'background',padding:64,elements:[{type:'flex-container',gap:24,cells:[
  {name:'Einleitung',weight:3,elements:[{type:'heading',text:'Bilder, die bleiben.',level:'h1',align:'left'},{type:'text',title:'',text:'Fotografie mit Raum für deine Geschichte.',align:'left'},{type:'button',label:'Kontakt aufnehmen',href:'#kontakt',align:'left'}]},
  {name:'Titelbild',weight:2,elements:[{type:'image',alt:'Porträt im hellen Fotostudio'}]}
 ]}]},
 {name:'Leistungen',anchor:'leistungen',tone:'surface',padding:56,elements:[{type:'heading',text:'Unsere Leistungen',level:'h2',align:'center'},{type:'grid-container',gap:24,cells:['Porträts','Produkte','Räume'].map(name=>({name,weight:1,elements:[{type:'card',title:name,text:'[Leistungsbeschreibung ergänzen]',align:'left'}]}))}]},
 {name:'Kontakt',anchor:'kontakt',tone:'background',padding:56,elements:[{type:'heading',text:'Lernen wir uns kennen.',level:'h2',align:'left'},{type:'form',title:'Deine Anfrage'}]}
]});
