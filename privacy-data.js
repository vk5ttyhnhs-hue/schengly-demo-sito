/* Browser-local demo data. Never exports unrelated origin storage. */
(function(root){
const prefix='schengly_';
const privateCloudSettings=new Set(['schengly_cloud_token_v1','schengly_cloud_backend_v1','schengly_staff_token_v1']);
function list(storage){const keys=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(prefix))keys.push(key);}return keys;}
function collect(storage){return Object.fromEntries(list(storage).filter(key=>!privateCloudSettings.has(key)).map(key=>{const raw=storage.getItem(key);try{return [key,JSON.parse(raw)];}catch{return [key,raw];}}));}
function exportDevice(local,session){return {app:'Schengly',scope:'Dati demo di questo browser/dispositivo, incluse eventuali copie locali di precedenti profili di prova',formatVersion:1,exportedAt:new Date().toISOString(),local:collect(local),session:collect(session)};}
function eraseDevice(local,session){
 const seen=session.getItem('schengly_intro_seen');
 for(const key of list(local))local.removeItem(key);
 for(const key of list(session))session.removeItem(key);
 // Technical exit marker only: prevents still-open dashboards restoring an active account.
 local.setItem('schengly_signed_out','1');
 if(seen)session.setItem('schengly_intro_seen',seen);
}
const api={list,exportDevice,eraseDevice};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SchenglyPrivacyData=api;
})(typeof window==='undefined'?globalThis:window);
