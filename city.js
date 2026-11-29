(()=>{
const host=document.querySelector('#panel-home .banner');if(!host)return;
host.classList.add('city-hero');host.removeAttribute('style');
host.innerHTML=`<img class="city-photo" alt="" hidden><div class="city-shade"></div><div class="city-copy"><span class="city-eyebrow">IL TUO ERASMUS, QUI E ORA</span><h2 id="city-title">Ogni città è un nuovo inizio.</h2><p id="city-description">Scopri il luogo che ti accoglie e inizia a sentirti a casa.</p><div class="city-actions"><button id="city-locate">◎ Usa la mia posizione</button><button id="city-choose">Scegli città</button><button id="city-stop" hidden>Disattiva posizione</button></div><p class="city-status" id="city-status" role="status" aria-live="polite">La posizione si attiva solo con il tuo permesso.</p></div><div class="city-credit" hidden></div>`;
const $=id=>document.getElementById(id),title=$('city-title'),description=$('city-description'),status=$('city-status'),photo=host.querySelector('img'),credit=host.querySelector('.city-credit');
const cities=[
['Madrid','Spagna','Royal Palace of Madrid','Palazzo Reale'],['Barcelona','Spagna','Sagrada Família','Sagrada Família'],['Valencia','Spagna','City of Arts and Sciences','Città delle Arti e delle Scienze'],['Sevilla','Spagna','Plaza de España, Seville','Plaza de España'],['Granada','Spagna','Alhambra','Alhambra'],['Bilbao','Spagna','Guggenheim Museum Bilbao','Museo Guggenheim'],['Málaga','Spagna','Alcazaba of Málaga','Alcazaba'],['Salamanca','Spagna','Plaza Mayor, Salamanca','Plaza Mayor'],['Zaragoza','Spagna','Cathedral-Basilica of Our Lady of the Pillar','Basilica del Pilar'],['Alicante','Spagna','Santa Bárbara Castle','Castello di Santa Bárbara'],['Córdoba','Spagna','Mosque–Cathedral of Córdoba','Mezquita'],['Santiago de Compostela','Spagna','Santiago de Compostela Cathedral','Cattedrale di Santiago'],['Lisboa','Portogallo','Belém Tower','Torre di Belém'],['Paris','Francia','Eiffel Tower','Torre Eiffel'],['Roma','Italia','Colosseum','Colosseo'],['Milano','Italia','Milan Cathedral','Duomo'],['Berlin','Germania','Brandenburg Gate','Porta di Brandeburgo'],['Amsterdam','Paesi Bassi','Amsterdam','Canali di Amsterdam'],['Prague','Cechia','Charles Bridge','Ponte Carlo']];
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const aliases={barcellona:'Barcelona',siviglia:'Sevilla',cordoba:'Córdoba',lisbona:'Lisboa',parigi:'Paris',rome:'Roma',milan:'Milano',berlino:'Berlin',praga:'Prague',saragozza:'Zaragoza',malaga:'Málaga'};
let watch=null,lastLookup=0,lastPoint=null,busy=false,request=0,epoch=0;
const json=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Servizio non disponibile');return r.json();};
const periodNames={morning:'Mattina',day:'Giorno',sunset:'Tramonto',night:'Notte'};
const periodTerms={morning:['sunrise','morning','dawn','alba','amanecer'],sunset:['sunset','dusk','tramonto','atardecer'],night:['night','nocturnal','notte','noche','nuit','nacht']};
const imageCache=new Map();let currentCity=null,lastPeriod=null;
function cityPeriod(hour=new Date().getHours()){return hour>=7&&hour<12?'morning':hour>=12&&hour<18?'day':hour>=18&&hour<21?'sunset':'night';}
async function baseImage(page){
 const query=new URLSearchParams({action:'query',format:'json',origin:'*',prop:'pageimages',piprop:'thumbnail|name',pithumbsize:'1600',redirects:'1',titles:page});
 const data=await json('https://en.wikipedia.org/w/api.php?'+query);const result=Object.values(data.query?.pages||{}).find(p=>p.thumbnail);if(!result)throw Error('Nessuna foto');
 return {src:result.thumbnail.source,url:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(result.pageimage),specific:false};
}
async function periodImage(city,page,period){
 const key=page+'|'+period;if(imageCache.has(key))return imageCache.get(key);
 let image;
 if(period!=='day')try{
  const terms=periodTerms[period];
  const query=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'search',gsrsearch:'"'+page+'" ('+terms.slice(0,3).join(' OR ')+') filetype:bitmap',gsrnamespace:'6',gsrlimit:'12',prop:'imageinfo',iiprop:'url|size',iiurlwidth:'1600'});
  const data=await json('https://commons.wikimedia.org/w/api.php?'+query);
  const words=normalize(page).split(/[^a-z0-9]+/).filter(w=>w.length>3&&!['cathedral','basilica','saint','city','sciences','museum','royal','palace','arts','mosque','tower','plaza','mayor','castle','bridge'].includes(w));
  const candidates=Object.values(data.query?.pages||{}).sort((a,b)=>(a.index||0)-(b.index||0));
  const match=candidates.find(p=>{const title=normalize(p.title||''),info=p.imageinfo?.[0];return info&&info.width/info.height>=1.15&&info.width>=900&&words.some(w=>title.includes(w))&&terms.some(t=>title.includes(t));});
  if(match){const info=match.imageinfo[0];image={src:info.thumburl||info.url,url:info.descriptionurl,specific:true};}
 }catch{}
 if(!image)image=await baseImage(page);
 imageCache.set(key,image);return image;
}
function loadPhoto(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve();img.onerror=reject;img.src=src;});}
async function refreshPhoto(force=false){
 if(!currentCity||document.hidden)return;const period=cityPeriod();if(!force&&period===lastPeriod)return;lastPeriod=period;
 const token=++request,selected=currentCity;const prefix=selected.mode==='gps'?'Posizione rilevata':'Città scelta manualmente';
 status.textContent=prefix+' · '+periodNames[period]+' · caricamento foto…';
 try{
 let image=await periodImage(selected.city,selected.page,period);
 try{await loadPhoto(image.src);}catch{image=await baseImage(selected.page);await loadPhoto(image.src);}
 if(token!==request)return;
 photo.alt=selected.landmark+', '+selected.city+(image.specific?' · '+periodNames[period].toLowerCase():' · foto della città');photo.src=image.src;photo.hidden=false;host.dataset.cityPeriod=period;
 credit.replaceChildren();const link=document.createElement('a');link.href=image.url;link.target='_blank';link.rel='noopener';link.textContent='Foto: Wikimedia Commons · autore e licenza';credit.append(link);credit.hidden=false;
 status.textContent=prefix+' · '+periodNames[period]+(image.specific||period==='day'?' · foto illustrativa':' · foto di riferimento: variante oraria non disponibile')+' · ora locale del dispositivo';
 }catch{if(token===request){lastPeriod=null;status.textContent='Foto non disponibile. '+(photo.hidden?'Controlla la connessione.':'Mantengo l’ultima immagine caricata.');}}
}
async function showCity(name,country,mode){
 const canonical=aliases[normalize(name)]||name;const entry=cities.find(c=>normalize(c[0])===normalize(canonical));const city=entry?.[0]||name,landmark=entry?.[3]||`Panorama di ${city}`,page=entry?.[2]||city;
 const different=currentCity?.city!==city;
 currentCity={city,landmark,page,mode};title.textContent=`Benvenuto a ${city}.`;description.textContent=`${country||entry?.[1]||''} · ${landmark}`;
 if(different){photo.hidden=true;photo.removeAttribute('src');credit.hidden=true;}
 await refreshPhoto(true);
}
setInterval(()=>refreshPhoto(),60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPhoto();});
window.addEventListener('pageshow',()=>refreshPhoto());

function stop(){epoch++;if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;$('city-stop').hidden=true;$('city-locate').disabled=false;window.dispatchEvent(new Event('schengly-location-changed'));}
async function position(p){
 if(document.hidden||busy)return;const lat=Number(p.coords.latitude.toFixed(2)),lon=Number(p.coords.longitude.toFixed(2));
 if(lastPoint&&((Date.now()-lastLookup<60000)||(Math.abs(lat-lastPoint[0])+Math.abs(lon-lastPoint[1])<.02)))return;
 const currentEpoch=epoch;busy=true;lastLookup=Date.now();status.textContent='Riconosco la città…';
 try{const d=await json('https://nominatim.openstreetmap.org/reverse?'+new URLSearchParams({format:'jsonv2',lat,lon,zoom:'10','accept-language':'it',addressdetails:'1'}));const a=d.address||{};const name=a.city||a.town||a.village||a.municipality||d.name;if(!name)throw Error();if(currentEpoch!==epoch)return;lastPoint=[lat,lon];await showCity(name,a.country,'gps');}catch(e){if(currentEpoch!==epoch)return;status.textContent='Non riesco a riconoscere la città. Riprova oppure sceglila manualmente.';}finally{busy=false;}
}
function begin(){if(!navigator.geolocation){status.textContent='Geolocalizzazione non supportata. Scegli la città manualmente.';return;}stop();lastPoint=null;lastLookup=0;$('city-locate').disabled=true;$('city-stop').hidden=false;status.textContent='In attesa del permesso di posizione…';watch=navigator.geolocation.watchPosition(position,e=>{stop();status.textContent=e.code===1?'Permesso negato. Puoi scegliere la città manualmente.':'Posizione non disponibile. Riprova o scegli la città.';},{enableHighAccuracy:false,maximumAge:60000,timeout:15000});window.dispatchEvent(new Event('schengly-location-changed'));}
$('city-locate').onclick=()=>{const d=document.createElement('dialog');d.className='city-dialog';d.innerHTML='<h2>La tua città, in tempo reale</h2><p>Con il tuo permesso inviamo coordinate approssimate a OpenStreetMap per riconoscere la città. Wikipedia e Wikimedia forniscono la foto. Le coordinate non vengono salvate.</p><p>La posizione viene aggiornata mentre questa pagina è visibile. Puoi disattivarla in qualsiasi momento.</p><button class="city-confirm">Attiva posizione</button> <button class="city-cancel">Annulla</button>';document.body.append(d);d.querySelector('.city-confirm').onclick=()=>{d.close();d.remove();begin();};d.querySelector('.city-cancel').onclick=()=>{d.close();d.remove();};d.showModal();};
$('city-stop').onclick=()=>{stop();status.textContent='Posizione disattivata. L’immagine resta quella dell’ultima città rilevata.';};
$('city-choose').onclick=()=>{const d=document.createElement('dialog');d.className='city-dialog';d.innerHTML='<h2>Dove inizia il tuo Erasmus?</h2><form><label for="manual-city">Città</label><input id="manual-city" list="city-options" placeholder="Es. Barcelona" required maxlength="100"><datalist id="city-options"></datalist><button type="submit">Mostra città</button> <button type="button" class="city-cancel">Annulla</button></form>';cities.forEach(c=>{const o=document.createElement('option');o.value=c[0];d.querySelector('datalist').append(o);});d.querySelector('form').onsubmit=e=>{e.preventDefault();const name=d.querySelector('input').value.trim();if(!name)return;stop();showCity(name,'','manual');d.close();d.remove();};d.querySelector('.city-cancel').onclick=()=>{d.close();d.remove();};document.body.append(d);d.showModal();};
const attribution=document.createElement('a');attribution.href='https://www.openstreetmap.org/copyright';attribution.target='_blank';attribution.rel='noopener';attribution.textContent='Geolocalizzazione: © OpenStreetMap';attribution.className='city-osm';host.after(attribution);
window.SchenglyLocation={isActive:()=>watch!==null,stop:()=>{stop();status.textContent='Posizione disattivata. Puoi scegliere la città manualmente.';}};
window.addEventListener('storage',e=>{if(e.key==='schengly_location_stop_at'||e.key==='schengly_signed_out')window.SchenglyLocation.stop();});
window.addEventListener('pagehide',stop);
})();
