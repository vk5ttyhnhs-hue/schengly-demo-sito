(()=>{
 let active=false,timer;
 function intro(){
  if(active)return;active=true;document.documentElement.classList.add('intro-open');
  const overlay=document.createElement('div');overlay.className='splash';overlay.setAttribute('aria-label','Animazione di apertura Schengly');
  const video=document.createElement('video');video.muted=false;video.defaultMuted=false;video.playsInline=true;video.setAttribute('playsinline','');video.setAttribute('webkit-playsinline','');video.preload='auto';video.src='assets/intro-new.mp4';
  const sample=document.createElement('canvas');sample.width=1;sample.height=2;const ctx=sample.getContext('2d',{willReadFrequently:true});
  // Il video è più corto dello schermo: la fascia sopra prende il colore vicino al bordo alto, quella sotto vicino al bordo basso, e le fasce coprono di qualche pixel i bordi del video, dove sull'iPhone compariva una linea, così non si vede lo stacco.
  const matchBackground=()=>{if(!overlay.isConnected)return;try{const w=video.videoWidth,h=video.videoHeight;const r=Math.round(h*.07);ctx.drawImage(video,0,r,w,4,0,0,1,1);ctx.drawImage(video,0,h-r-4,w,4,0,1,1,1);const c=ctx.getImageData(0,0,1,2).data,top=`rgb(${c[0]},${c[1]},${c[2]})`,bottom=`rgb(${c[4]},${c[5]},${c[6]})`;overlay.style.background=`linear-gradient(${top} 50%,${bottom} 50%)`;overlay.style.setProperty('--intro-top',top);overlay.style.setProperty('--intro-bottom',bottom);}catch{}if(!video.paused&&!video.ended)requestAnimationFrame(matchBackground);};
  let done=false,playing=false;
  const close=()=>{if(done)return;done=true;clearTimeout(timer);video.pause();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',close);overlay.classList.add('exit');setTimeout(()=>{overlay.remove();document.documentElement.classList.remove('intro-open');active=false;},300);};
  function fallback(){if(done)return;if(!video.muted){video.muted=true;overlay.tabIndex=0;overlay.setAttribute('role','button');overlay.setAttribute('aria-label','Intro Schengly: tocca per attivare l’audio');play(true);}else{clearTimeout(timer);overlay.focus();}}
  function play(muted=false){if(done)return;video.muted=muted;clearTimeout(timer);timer=setTimeout(close,30000);video.play().catch(fallback);}
  function visibility(){if(document.hidden){playing=!video.paused;video.pause();clearTimeout(timer);}else if(playing){playing=false;play(video.muted);}}
  video.addEventListener('playing',()=>{if(done)return;clearTimeout(timer);timer=setTimeout(close,Math.max(15000,(video.duration-video.currentTime+5)*1000));matchBackground();});
  function activate(event){if(done||(!video.muted&&!video.paused))return;video.currentTime=0;play(false);}
  overlay.addEventListener('click',activate);overlay.addEventListener('keydown',e=>{if(e.target===overlay&&(e.key==='Enter'||e.key===' ')){e.preventDefault();activate(e);}});
  video.onended=close;video.onerror=close;
  overlay.append(video);document.body.append(overlay);document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',close);play();
 }

 // One intro per tab/app session. Backgrounding and internal navigation never reset it.
 if(!sessionStorage.getItem('schengly_intro_seen')){
  sessionStorage.setItem('schengly_intro_seen','1');intro();
 }
 // Keep the demo account on every entry point, including restored Home pages.
 const storeGet=key=>{try{return localStorage.getItem(key)||sessionStorage.getItem(key);}catch(e){return sessionStorage.getItem(key);}};
 const storeSet=(key,value)=>{try{localStorage.setItem(key,value);}catch(e){}sessionStorage.setItem(key,value);};
 const isStudent=location.pathname.endsWith('dashboard_studente.html');
 if(isStudent&&storeGet('schengly_signed_out')==='1'){location.replace('registrazione.html?role=studente');return;}
 window.addEventListener('pageshow',()=>{if(isStudent&&storeGet('schengly_signed_out')==='1')location.replace('registrazione.html?role=studente');});
 window.addEventListener('storage',e=>{if(isStudent&&e.key==='schengly_signed_out'&&e.newValue==='1')location.replace('index.html');});
 if(isStudent){storeSet('schengly_demo_access','studente');storeSet('schengly_role','studente');}
 function activeRole(){if(storeGet('schengly_signed_out')==='1')return null;return storeGet('schengly_demo_access')||storeGet('schengly_role');}
 function refreshAccountLinks(){
  const role=activeRole();if(!['studente','universita'].includes(role))return;
  const target=role==='studente'?'dashboard_studente.html':'dashboard_universita.html';
  document.querySelectorAll('a[href]').forEach(a=>{
   const url=new URL(a.getAttribute('href'),location.href);
   if(url.origin!==location.origin||!url.pathname.endsWith('registrazione.html'))return;
   const requested=url.searchParams.get('role');if(requested&&requested!==role)return;
   a.href=target+(role==='studente'?(document.documentElement.classList.contains('schengly-rollout')?'#bandi':'#home'):'');
   if(a.classList.contains('nav-btn')){
    a.href=target+'#profilo';a.classList.add('profile-entry');a.setAttribute('aria-label','Apri il tuo profilo');a.title='Il tuo profilo';
    a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2"/></svg><span class="profile-online" aria-hidden="true"></span>';
   }else if(!a.classList.contains('role-card'))a.textContent='Apri area studente →';
  });
 }
 refreshAccountLinks();window.addEventListener('pageshow',refreshAccountLinks);
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');if(!a)return;
  const url=new URL(a.href,location.href),role=activeRole();
  if(url.origin===location.origin&&url.pathname.endsWith('registrazione.html')&&role&&(!url.searchParams.get('role')||url.searchParams.get('role')===role)){
   e.preventDefault();location.href=role==='universita'?'dashboard_universita.html':'dashboard_studente.html#home';
  }
 });
 if(location.pathname.endsWith('registrazione.html')){
  const params=new URLSearchParams(location.search),role=activeRole(),requested=params.get('role');
  if(!params.has('new')&&role&&(!requested||requested===role))location.replace(role==='universita'?'dashboard_universita.html':'dashboard_studente.html#home');
 }
 const install=document.createElement('button');install.className='install-btn';install.textContent='＋ Aggiungi al telefono';install.type='button';
 const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 if(!standalone)document.body.append(install);
 let promptEvent;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;});
 install.onclick=async()=>{if(promptEvent){await promptEvent.prompt();promptEvent=null;return;}const d=document.createElement('dialog');d.className='install-help';const h=document.createElement('h3');h.textContent='Schengly sul tuo telefono';const p=document.createElement('p');p.textContent=/iPhone|iPad|iPod/.test(navigator.userAgent)?'Apri questo link in Safari, tocca Condividi e poi “Aggiungi alla schermata Home”. Aprendo Schengly dalla sua icona vedrai l’animazione iniziale.':'Nel menu del browser scegli “Installa app” oppure “Aggiungi a schermata Home”.';const b=document.createElement('button');b.textContent='Ho capito';b.onclick=()=>{d.close();d.remove();};d.append(h,p,b);document.body.append(d);d.showModal();};
 if(document.fullscreenEnabled){
 const full=document.createElement('button');full.className='fullscreen-btn';full.type='button';full.textContent='⛶ Tutto schermo';full.setAttribute('aria-label','Attiva schermo intero');
 full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(e){full.textContent='Usa il comando schermo intero del browser';}};
 document.addEventListener('fullscreenchange',()=>{full.textContent=document.fullscreenElement?'⛶ Esci da tutto schermo':'⛶ Tutto schermo';full.setAttribute('aria-label',document.fullscreenElement?'Esci da schermo intero':'Attiva schermo intero');});document.body.append(full);
 }
 if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
