/* SCHENGLY_V10_FLUID_GPS_NIGHT - no backend calls, no persistent GPS coordinates. */
(()=>{'use strict';
const MARK='SCHENGLY_V10_FLUID_GPS_NIGHT';
window.SCHENGLY_V10_ACTIVE=true; // Allows V9 to retain cities but not a duplicate transition.
const TRANSIT='schengly_v10_liquid_entry';
const TARGET_RX=/\/(?:registrazione|dashboard_studente)\.html$/;
const CITY_POINTS={
 madrid:[40.4168,-3.7038],barcellona:[41.3874,2.1686],parigi:[48.8566,2.3522],
 lisbona:[38.7223,-9.1393],berlino:[52.5200,13.4050],vienna:[48.2082,16.3738]
};
/* Offline city names for approximate location recognition. No network reverse geocoding. */
const TOWNS=[
 ['Milano',45.4642,9.1900],['Roma',41.9028,12.4964],['Napoli',40.8518,14.2681],['Torino',45.0703,7.6869],
 ['Firenze',43.7696,11.2558],['Bologna',44.4949,11.3426],['Pescara',42.4618,14.2161],['Chieti',42.3512,14.1672],
 ['Sulmona',42.0480,13.9263],['Pisa',43.7228,10.4017],['Padova',45.4064,11.8768],['Venezia',45.4408,12.3155],
 ['Genova',44.4056,8.9463],['Perugia',43.1107,12.3908],['Bari',41.1171,16.8719],['Palermo',38.1157,13.3615],
 ['Catania',37.5079,15.0830],['Verona',45.4384,10.9916],['Trieste',45.6495,13.7768],['Trento',46.0748,11.1217],
 ['Madrid',40.4168,-3.7038],['Barcellona',41.3874,2.1686],['Valencia',39.4699,-0.3763],
 ['Siviglia',37.3891,-5.9845],['Granada',37.1773,-3.5986],['Malaga',36.7213,-4.4214],
 ['Salamanca',40.9701,-5.6635],['Zaragoza',41.6488,-0.8891],['Bilbao',43.2630,-2.9350],
 ['Parigi',48.8566,2.3522],['Lione',45.7640,4.8357],['Lilla',50.6292,3.0573],['Bordeaux',44.8378,-0.5792],
 ['Toulouse',43.6047,1.4442],['Strasburgo',48.5734,7.7521],['Montpellier',43.6108,3.8767],
 ['Lisbona',38.7223,-9.1393],['Porto',41.1579,-8.6291],['Coimbra',40.2033,-8.4103],['Braga',41.5454,-8.4265],
 ['Berlino',52.5200,13.4050],['Monaco',48.1351,11.5820],['Amburgo',53.5511,9.9937],
 ['Colonia',50.9375,6.9603],['Heidelberg',49.3988,8.6724],['Francoforte',50.1109,8.6821],
 ['Vienna',48.2082,16.3738],['Graz',47.0707,15.4395],['Salisburgo',47.8095,13.0550],['Innsbruck',47.2692,11.4041],
 ['Praga',50.0755,14.4378],['Brno',49.1951,16.6068],['Budapest',47.4979,19.0402],
 ['Amsterdam',52.3676,4.9041],['Rotterdam',51.9244,4.4777],['Utrecht',52.0907,5.1214],
 ['Bruxelles',50.8503,4.3517],['Lovanio',50.8798,4.7005],['Gand',51.0543,3.7174],
 ['Varsavia',52.2297,21.0122],['Cracovia',50.0647,19.9450],['Breslavia',51.1079,17.0385],
 ['Copenaghen',55.6761,12.5683],['Aarhus',56.1629,10.2039],['Stoccolma',59.3293,18.0686],
 ['Göteborg',57.7089,11.9746],['Oslo',59.9139,10.7522],['Bergen',60.3913,5.3221],
 ['Helsinki',60.1699,24.9384],['Tallinn',59.4370,24.7536],['Riga',56.9496,24.1052],
 ['Vilnius',54.6872,25.2797],['Lubiana',46.0569,14.5058],['Zagabria',45.8150,15.9819],
 ['Atene',37.9838,23.7275],['Salonicco',40.6401,22.9444],['Dublino',53.3498,-6.2603],
 ['Cork',51.8985,-8.4756],['Bucarest',44.4268,26.1025],['Sofia',42.6977,23.3219]
];
const RADIANS=Math.PI/180;
function km(a,b,c,d){let f=(c-a)*RADIANS,l=(d-b)*RADIANS;
 const q=Math.sin(f/2)**2+Math.cos(a*RADIANS)*Math.cos(c*RADIANS)*Math.sin(l/2)**2;
 return 12742*Math.atan2(Math.sqrt(q),Math.sqrt(1-q));}
function theme(){return document.documentElement.dataset.theme==='night'?'night':'day'}
function reduced(){return window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches}
function setLogo(){const night=theme()==='night';
 for(const img of document.querySelectorAll('img.hero-brand, .smv2-top-brand img, .nav-logo img, img.footer-brand-img')){
  if(!img.dataset.sv10Original)img.dataset.sv10Original=img.getAttribute('src')||'';
  const src=img.dataset.sv10Original;
  const dest=src.includes('smv2-brand')?'smv2-brand-night-v10.png':'assets/logo-night-v10.png';
  const want=night?dest:src;
  if(img.getAttribute('src')!==want)img.setAttribute('src',want);
 }
}
function logoInit(){setLogo();
 const obs=new MutationObserver(records=>{
  if(records.some(r=>r.attributeName==='data-theme'))setLogo();
 });obs.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 const mo=new MutationObserver(()=>setLogo());
 const head=document.querySelector('.topbar');if(head)mo.observe(head,{childList:true,subtree:false});
}

/* V17 · Incrocio prismatico reale: browser snapshots both pages.
   WebKit supports same-origin cross-document View Transitions (Safari iOS 18.2+).
   Never paint a full-screen veil, fake destination or duplicated iframe.
   The CSS clips the actual incoming page above the captured outgoing page. */
function outgoing(e){
 const a=e.target.closest?.('a');
 if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 if(!a.matches('.hero-ctas .cta-primary, .role-card[href*="role=studente"]'))return;
 const url=new URL(a.href,location.href);
 if(url.origin!==location.origin||!TARGET_RX.test(url.pathname)||!document.body.classList.contains('smw3'))return;
 if(reduced())return; // Normal navigation, no animation.
 /* Keep the REAL link navigation. No preventDefault, no arbitrary 510 ms delay.
    The browser retains the exact outgoing snapshot until the destination is ready. */
 try{
  sessionStorage.setItem(TRANSIT,JSON.stringify({time:Date.now()}));
  sessionStorage.removeItem('schengly_v9_entering');
 }catch(e){}
}
function arrival(){
 let state=null;
 try{state=JSON.parse(sessionStorage.getItem(TRANSIT)||'null');sessionStorage.removeItem(TRANSIT)}catch(e){}
 /* Bootstrap adds the new-document class before CSS loads. If native transitions
    are unavailable, navigation still works normally without a fake white flash. */
 document.documentElement.classList.remove('sv12-arrival-pending');
 if(!state||Date.now()-state.time>8000||reduced()){
  document.documentElement.classList.remove('sv17-arrival');return;
 }
 window.setTimeout(()=>document.documentElement.classList.remove('sv17-arrival'),1600);
}

function setNotice(msg,kind=''){const el=document.querySelector('.sv10-location-msg');if(el){el.textContent=msg;el.dataset.kind=kind}}
function geoInit(){const section=document.querySelector('body.smv2 .schw9-city');if(!section||section.querySelector('.sv10-location-btn'))return;
 const head=section.querySelector('.schw9-city-head');const sel=section.querySelector('.schw9-select');
 if(!head||!sel)return;
 const b=document.createElement('button');b.type='button';b.className='sv10-location-btn';b.textContent='⌖  Usa la mia posizione';
 b.setAttribute('aria-label','Rileva la posizione per mostrare le città Erasmus vicine');
 head.append(b);
 const p=document.createElement('p');p.className='sv10-location-msg';p.setAttribute('role','status');p.textContent='GPS facoltativo: rilevamento solo dopo il tuo consenso; nessuna posizione inviata al Cloud.';
 const foot=section.querySelector('.schw9-footnote');(foot||section).append(p);
 const nearby=document.createElement('div');nearby.className='sv10-nearby';nearby.setAttribute('aria-label','Città ordinate per distanza');
 section.append(nearby);
 function selectCity(k){if(!CITY_POINTS[k])return;sel.value=k;sel.dispatchEvent(new Event('change',{bubbles:true}));
  for(const item of nearby.querySelectorAll('button'))item.setAttribute('aria-pressed',String(item.dataset.city===k))}
 b.addEventListener('click',()=>{
  if(!('geolocation' in navigator)){setNotice('Geolocalizzazione non supportata. Scegli la città dal menu.','error');return}
  b.disabled=true;b.textContent='Rilevamento in corso…';setNotice('Attendo il consenso alla posizione sul dispositivo…');
  navigator.geolocation.getCurrentPosition(position=>{
   b.disabled=false;b.textContent='⌖  Aggiorna posizione';
   const lat=position.coords.latitude,lon=position.coords.longitude;
   if(!Number.isFinite(lat)||!Number.isFinite(lon)){setNotice('Coordinate non valide. Seleziona la città manualmente.','error');return}
   const sorted=Object.entries(CITY_POINTS).map(([id,[y,x]])=>({id,d:km(lat,lon,y,x)})).sort((a,z)=>a.d-z.d);
   const town=TOWNS.map(([name,y,x])=>({name,d:km(lat,lon,y,x)})).sort((a,z)=>a.d-z.d)[0];
   const nearbyName=town&&town.d<45?town.name:null;
   nearby.replaceChildren();
   for(const {id,d} of sorted){const option=[...sel.options].find(o=>o.value===id);
    const chip=document.createElement('button');chip.type='button';chip.dataset.city=id;
    chip.textContent=(option?option.textContent:id)+' · '+Math.round(d)+' km';
    chip.setAttribute('aria-pressed',String(sel.value===id));chip.addEventListener('click',()=>selectCity(id));nearby.append(chip)}
   // Auto-update only when the student is actually near a supported photo city.
   if(sorted[0].d<=35){selectCity(sorted[0].id);
    setNotice('Posizione approssimativa: '+(nearbyName||sel.selectedOptions[0]?.textContent||'città vicina')+'. Foto simbolica aggiornata.','success');
   }else{
    setNotice((nearbyName?'Posizione approssimativa: '+nearbyName+'. ':'')+
      'Nessuna delle 6 città fotografiche è vicina: le ho ordinate per distanza. Puoi scegliere la tua destinazione Erasmus.','success');
   }
  },error=>{
   b.disabled=false;b.textContent='⌖  Riprova la posizione';
   let m='Posizione non disponibile. Puoi scegliere la città manualmente.';
   if(error?.code===1)m='Permesso posizione negato. Puoi abilitarlo nelle impostazioni dell’iPhone.';
   if(error?.code===3)m='GPS non risponde. Riprova con localizzazione attiva.';
   setNotice(m,'error');
  },{enableHighAccuracy:false,timeout:12000,maximumAge:120000});
 });
 sel.addEventListener('change',()=>{for(const chip of nearby.querySelectorAll('button'))chip.setAttribute('aria-pressed',String(chip.dataset.city===sel.value))});
}
// Window capture executes before V9's document capture handler: no double navigation.
window.addEventListener('click',outgoing,true);
function init(){logoInit();arrival();geoInit();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
