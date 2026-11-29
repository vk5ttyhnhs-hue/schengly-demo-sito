(()=>{
const PROFILE='schengly_demo_profile';
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))||fallback;}catch(e){return fallback;}}
function paint(){const p=read(PROFILE,{});const name=[p.name,p.surname].filter(Boolean).join(' ')||'Studente';const initial=(p.name||'S').charAt(0).toUpperCase();document.querySelectorAll('.sb-uname,.profile-info h2').forEach(el=>el.textContent=name);document.querySelectorAll('.sb-av,.profile-av-lg').forEach(el=>{[...el.childNodes].filter(n=>n.nodeType===3).forEach(n=>n.remove());el.prepend(document.createTextNode(initial));});
if(typeof U!=='undefined'){U.me.n=name;U.me.a=initial;U.me.verified=false;}
}
// SCHENGLY_LOGOUT_CON_REVOCA_V1 - solo prototipo locale.
let schenglyLogoutInCorso = false;
async function logout(){
 if(schenglyLogoutInCorso) return;
 schenglyLogoutInCorso = true;
 // Impedisce doppi click mentre aspettiamo la risposta dal Cloud.
 document.querySelectorAll('.logout-button,.logout-link').forEach(b=>{b.disabled=true;});
 let revocaNonConfermata = false;
 let token = null, backend = null;
 try {
   token = localStorage.getItem('schengly_cloud_token_v1');
   backend = localStorage.getItem('schengly_cloud_backend_v1');
 } catch (_) {}
 const urlValido = typeof backend === 'string' &&
   /^(?:http:\/\/(127\.0\.0\.1|localhost|[a-zA-Z0-9-]+\.local|(?:\d{1,3}\.){3}\d{1,3}):8787|https:\/\/schengly-dev\.example\.invalid)$/.test(backend);
 if(token){
   if(!urlValido) {
     revocaNonConfermata = true;
   } else {
     const controller = new AbortController();
     const timer = setTimeout(()=>controller.abort(),5000);
     try {
       const response = await fetch(backend + '/auth/logout', {
         method:'POST',
         headers:{Authorization:'Bearer ' + token},
         signal:controller.signal
       });
       if(!response.ok) revocaNonConfermata = true;
     } catch (_) {
       revocaNonConfermata = true;
     } finally {
       clearTimeout(timer);
     }
   }
 }
 // Rimuove la sessione dal dispositivo ANCHE se il Cloud non è raggiungibile.
 // Una revoca offline non è confermata lato server: il token remoto scadrà
 // secondo la durata prevista dal backend, se non è stato revocato.
 [
  'schengly_cloud_token_v1','schengly_cloud_backend_v1',
  'schengly_demo_profile','schengly_profile_photo_v1',
  'schengly_demo_content','schengly_credits_recognition_v1',
  'schengly_matches_v1','schengly_local_profile_id',
  'schengly_demo_access','schengly_role','schengly_verified',
  'schengly_student_view'
 ].forEach(key=>{
   try{localStorage.removeItem(key);}catch(_){}
   try{sessionStorage.removeItem(key);}catch(_){}
 });
 try { localStorage.setItem('schengly_signed_out','1'); } catch (_) {}
 try { sessionStorage.setItem('schengly_signed_out','1'); } catch (_) {}
 if(revocaNonConfermata){
   alert('Uscita effettuata su questo dispositivo. Il Cloud non ha confermato la revoca della sessione: evita di usare questa versione con dati reali.');
 }
 location.replace('index.html');
}
const profile=document.getElementById('panel-profilo');
if(profile){
paint();
const button=document.createElement('button');button.type='button';button.className='logout-button';button.textContent='Esci dall’account';button.onclick=logout;profile.append(button);
const nav=document.querySelector('.sb-nav');if(nav){const exit=document.createElement('button');exit.type='button';exit.className='sb-link logout-link';exit.textContent='↪ Esci dall’account';exit.onclick=logout;nav.append(exit);}
}
if(document.getElementById('fields-studente')){
const oldStep=window.goStep;window.goStep=function(n){if(n===3&&currentRole==='studente'){for(const id of ['fname','lname','email']){const input=document.getElementById(id);if(!input.value.trim()||!input.reportValidity()){input.focus();return;}}}return oldStep(n);};
}
window.addEventListener('pageshow',paint);
})();
