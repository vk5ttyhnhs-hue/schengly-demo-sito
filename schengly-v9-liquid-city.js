/* SCHENGLY_V9_LIQUID_CITY -- UI soltanto, no backend/token/geolocalizzazione. */
(()=>{
'use strict';
const MARK='SCHENGLY_V9_LIQUID_CITY';
const ENTRY='schengly_v9_entering';
const CITY_KEY='schengly_erasmus_city_v9';
const COMMONS='https://commons.wikimedia.org/wiki/File:';
const cities={
  madrid:{name:'Madrid',country:'Spagna',flag:'🇪🇸',symbol:'Gran Vía',landmark:'Gran Vía, cuore della capitale spagnola',explore:'Plaza Mayor · Museo del Prado · Parque del Retiro',photo:'schengly-city-madrid.jpg',source:COMMONS+'Gran_Via,_Madrid.jpg'},
  barcellona:{name:'Barcellona',country:'Spagna',flag:'🇪🇸',symbol:'Sagrada Família',landmark:'La basilica di Gaudí, simbolo di Barcellona',explore:'Parc Güell · La Rambla · Quartiere Gotico',photo:'schengly-city-barcellona.jpg',source:COMMONS+'Sagrada_Fam%C3%ADlia,_Barcelona.jpg'},
  parigi:{name:'Parigi',country:'Francia',flag:'🇫🇷',symbol:'Torre Eiffel',landmark:'La Torre Eiffel, simbolo della capitale francese',explore:'Museo del Louvre · Montmartre · Jardin du Luxembourg',photo:'schengly-city-parigi.jpg',source:COMMONS+'Paris_Eiffel_tower.jpg'},
  lisbona:{name:'Lisbona',country:'Portogallo',flag:'🇵🇹',symbol:'Torre di Belém',landmark:'Torre di Belém sulle rive del Tago',explore:'Alfama · Praça do Comércio · Miradouros',photo:'schengly-city-lisbona.jpg',source:COMMONS+'Torre_de_Bel%C3%A9m_from_NE_2007-07-20-01.jpg'},
  berlino:{name:'Berlino',country:'Germania',flag:'🇩🇪',symbol:'Porta di Brandeburgo',landmark:'Porta di Brandeburgo nel cuore di Berlino',explore:'Isola dei Musei · Reichstag · East Side Gallery',photo:'schengly-city-berlino.jpg',source:COMMONS+'Berlin_Brandenburg_Gate_(28688307531).jpg'},
  vienna:{name:'Vienna',country:'Austria',flag:'🇦🇹',symbol:'Palazzo di Schönbrunn',landmark:'Residenza imperiale di Schönbrunn',explore:'Stephansdom · MuseumsQuartier · Ringstraße',photo:'schengly-city-vienna.jpg',source:COMMONS+'Schonbrunn_Palace.jpg'}
};
function read(key){try{return localStorage.getItem(key)}catch{return null}}
function write(key,v){try{localStorage.setItem(key,v)}catch{}}
function entryState(){try{return JSON.parse(sessionStorage.getItem(ENTRY)||'null')}catch{return null}}
function storeEntry(){try{sessionStorage.setItem(ENTRY,JSON.stringify({time:Date.now()}))}catch{}}
function clearEntry(){try{sessionStorage.removeItem(ENTRY)}catch{}}
function reduced(){return window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches}
function svgBook(){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 6c-2.8-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z"/><path d="M12 6v14"/></svg>'}
/* V18 guard: the old V9 loading scene is retired permanently.
   This module now ONLY renders the Erasmus city section. */
function cityInit(){
 if(!document.body.classList.contains('smv2'))return;
 const home=document.querySelector('#panel-home .smv2-home');if(!home||home.querySelector('.schw9-city'))return;
 let selected=read(CITY_KEY);if(!cities[selected])selected='madrid';
 const section=document.createElement('section');section.className='schw9-city';section.setAttribute('aria-label','La tua città Erasmus');
 section.innerHTML='<div class="schw9-city-head"><div><p class="schw9-city-kicker">ESPLORA · EUROPA</p><h2 class="schw9-city-title">La tua città Erasmus</h2></div><label class="schw9-select-wrap">Città <select class="schw9-select" aria-label="Seleziona la città Erasmus"></select></label></div><button class="schw9-photo" type="button" aria-label="Apri i dettagli della città Erasmus"><img alt="" loading="lazy" referrerpolicy="no-referrer"/><span class="schw9-photo-copy"><span><small class="schw9-photo-country"></small><strong class="schw9-photo-name"></strong></span><span class="schw9-photo-arrow">↗</span></span></button><div class="schw9-footnote"><span>Città dimostrativa, scelta su questo dispositivo</span><a class="schw9-photo-source" target="_blank" rel="noopener noreferrer">Fonte foto: Wikimedia Commons · CC0</a></div>';
 const dialogue=document.createElement('dialog');dialogue.className='schw9-city-dialog';dialogue.setAttribute('aria-label','Dettagli della città Erasmus');
 dialogue.innerHTML='<img class="schw9-dialog-photo" alt="" loading="lazy" referrerpolicy="no-referrer"/><div class="schw9-dialog-body"><div class="schw9-dialog-heading"><div><span class="schw9-city-kicker">LA TUA CITTÀ ERASMUS</span><h2 class="schw9-dialog-title"></h2><p class="schw9-dialog-country"></p></div><button class="schw9-close" type="button" aria-label="Chiudi">×</button></div><div class="schw9-info"><div><strong>Luogo simbolo</strong><span class="schw9-dialog-symbol"></span></div><div><strong>Da scoprire</strong><span class="schw9-dialog-explore"></span></div></div><a class="schw9-map" target="_blank" rel="noopener noreferrer">Esplora la città sulla mappa ↗</a><p class="schw9-city-disclaimer">Le foto raffigurano luoghi simbolo della città, non l’alloggio dello studente. La scelta resta soltanto su questo dispositivo; non modifica il profilo Cloud.</p></div>';
 const select=section.querySelector('select');
 for(const [key,city] of Object.entries(cities)){const option=document.createElement('option');option.value=key;option.textContent=city.flag+' '+city.name;select.append(option)}
 const photo=section.querySelector('.schw9-photo img'),detailImg=dialogue.querySelector('.schw9-dialog-photo');
 function fill(){
   const city=cities[selected];select.value=selected;
   for(const image of [photo,detailImg]){image.alt='Foto di '+city.symbol+' a '+city.name;image.src=city.photo;image.onerror=()=>{image.style.opacity='0';image.parentElement.style.background='linear-gradient(135deg,#234561,#9e8b76)'};image.onload=()=>{image.style.opacity='1'};}
   section.querySelector('.schw9-photo-name').textContent=city.name;
   section.querySelector('.schw9-photo-country').textContent=city.flag+' '+city.country+' · '+city.symbol;
   const credit=section.querySelector('.schw9-photo-source');credit.href=city.source;
   dialogue.querySelector('.schw9-dialog-title').textContent=city.name;
   dialogue.querySelector('.schw9-dialog-country').textContent=city.country+' · '+city.landmark;
   dialogue.querySelector('.schw9-dialog-symbol').textContent=city.symbol;
   dialogue.querySelector('.schw9-dialog-explore').textContent=city.explore;
   dialogue.querySelector('.schw9-map').href='https://www.openstreetmap.org/search?query='+encodeURIComponent(city.name+', '+city.country);
 }
 select.addEventListener('change',()=>{if(cities[select.value]){selected=select.value;write(CITY_KEY,selected);fill()}});
 section.querySelector('.schw9-photo').addEventListener('click',()=>{fill();dialogue.showModal()});
 dialogue.querySelector('.schw9-close').addEventListener('click',()=>dialogue.close());
 dialogue.addEventListener('click',e=>{if(e.target===dialogue)dialogue.close()});
 dialogue.addEventListener('cancel',()=>{});
 const target=home.querySelector('.smv2-actions');if(target)target.insertAdjacentElement('afterend',section);else home.append(section);
 document.body.appendChild(dialogue);fill();
}
function init(){
 clearEntry();
 cityInit();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
