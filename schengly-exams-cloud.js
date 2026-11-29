/* SCHENGLY_TAILSCALE_HTTPS_V2 — HTTPS Tailnet con hostname esatto, HTTP solo loopback. */
/* SCHENGLY_EXAMS_CLOUD_UI_V1
 * Libretto privato locale: legge/scrive soltanto tramite API /me/exams.
 * Nessun ID studente viene letto dagli input o passato alle API.
 * La gestione del token esistente è dimostrativa, non adatta a dati reali.
 */
(() => {
  'use strict';
  const panel = document.getElementById('panel-libretto');
  if (!panel || !document.getElementById('sce-form')) return;
  const $ = id => document.getElementById(id);
  const BACKEND = /^(?:http:\/\/(?:127\.0\.0\.1|localhost):8787|https:\/\/schengly-dev\.example\.invalid)$/;
  const PAGE = 50;
  const state = {items:[],offset:0,more:false,loading:false,busy:false,editing:null,signature:null,revision:0};

  function credentials() {
    try {
      const token = localStorage.getItem('schengly_cloud_token_v1');
      const base = localStorage.getItem('schengly_cloud_backend_v1');
      if (!token || !base || !BACKEND.test(base)) return null;
      return {token,base};
    } catch (_) { return null; }
  }
  function fingerprint(c) { return c ? c.base + '\u0000' + c.token : null; }
  function status(text, error=false) {
    $('sce-message').textContent=text;
    $('sce-message').dataset.error=error?'true':'false';
  }
  function clearForm() {
    state.editing=null;
    $('sce-form').reset();
    $('sce-form-title').textContent='Aggiungi un esame';
    $('sce-submit').textContent='Salva nel Cloud';
    $('sce-cancel').hidden=true;
  }
  function resetData() {
    state.revision++;
    state.items=[];state.offset=0;state.more=false;state.loading=false;state.busy=false;
    clearForm();
    render();
  }
  function syncIdentity() {
    const c=credentials(), sign=fingerprint(c);
    if(sign!==state.signature) { state.signature=sign;resetData(); }
    return c;
  }
  function setControls() {
    const enabled=Boolean(state.signature);
    $('sce-submit').disabled=!enabled||state.busy||state.loading;
    $('sce-cancel').disabled=state.busy||state.loading;
    $('sce-refresh').disabled=state.busy||state.loading;
    $('sce-more').disabled=state.busy||state.loading;
    for(const el of $('sce-form').querySelectorAll('input,textarea')) el.disabled=!enabled||state.busy||state.loading;
    for(const b of $('sce-items').querySelectorAll('button')) b.disabled=state.busy||state.loading;
  }
  function render() {
    const box=$('sce-items');
    box.replaceChildren();
    $('sce-count').textContent=state.items.length + (state.more?'+':'')+' esam'+(state.items.length===1?'e':'i') + ' caricati';
    $('sce-more').hidden=!state.more;
    if(state.items.length===0) {
      const p=document.createElement('p');p.className='sce-empty';
      p.textContent=state.signature ? (state.loading?'Caricamento…':'Nessun esame salvato. Aggiungi il primo esame dal modulo.') : 'Effettua l’accesso Cloud per visualizzare i tuoi esami.';
      box.appendChild(p);
    }
    for (const exam of state.items) {
      const item=document.createElement('article');item.className='sce-exam';
      const top=document.createElement('div');top.className='sce-exam-top';
      const title=document.createElement('h4');title.textContent=exam.title;
      const credits=document.createElement('span');credits.className='sce-ects';credits.textContent=String(exam.ects)+' ECTS';
      top.append(title,credits);item.appendChild(top);
      if(exam.notes) {
        const note=document.createElement('p');note.textContent=exam.notes;item.appendChild(note);
      }
      const actions=document.createElement('div');actions.className='sce-exam-actions';
      const edit=document.createElement('button');edit.type='button';edit.className='sce-secondary';edit.textContent='Modifica';
      edit.addEventListener('click',()=>editExam(exam.id));
      const del=document.createElement('button');del.type='button';del.className='sce-danger';del.textContent='Elimina';
      del.addEventListener('click',()=>deleteExam(exam.id));
      actions.append(edit,del);item.appendChild(actions);box.appendChild(item);
    }
    setControls();
  }
  async function api(path,method='GET',body) {
    const c=syncIdentity();
    if(!c) throw new Error('Account Cloud non collegato. Accedi dall’app e riprova.');
    const sign=fingerprint(c);
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    try {
      const response=await fetch(c.base+path,{
        method,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
        headers:{'Authorization':'Bearer '+c.token,...(body===undefined?{}:{'Content-Type':'application/json'})},
        body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal
      });
      if(fingerprint(credentials())!==sign) throw new Error('Account Cloud cambiato. Ricarica i dati.');
      const data=await response.json().catch(()=>({}));
      if(!response.ok) {
        if(response.status===401) throw new Error('Sessione scaduta o non valida. Effettua nuovamente l’accesso.');
        if(response.status===422) throw new Error('Dati non validi. Controlla nome, ECTS e lunghezza delle note.');
        throw new Error(typeof data.detail==='string' ? data.detail : 'Cloud non disponibile (HTTP '+response.status+').');
      }
      return data;
    } catch(e) {
      if(e.name==='AbortError') throw new Error('Timeout: il Cloud non risponde. Verifica la connessione.');
      if(e instanceof TypeError) throw new Error('Impossibile raggiungere il Cloud. Controlla che sia avviato.');
      throw e;
    } finally {clearTimeout(timeout);}
  }
  async function load(nextPage=false) {
    if(state.loading||state.busy)return;
    const c=syncIdentity();
    if(!c) {status('Account Cloud non collegato. Effettua l’accesso dall’app.',true);setControls();return;}
    state.loading=true;
    const revision=state.revision;
    status('Caricamento degli esami dal Cloud…');
    if(!nextPage) {state.items=[];state.offset=0;state.more=false;}
    render();
    try {
      const list=await api('/me/exams?limit='+PAGE+'&offset='+state.offset);
      if(revision!==state.revision)return;
      if(!Array.isArray(list))throw new Error('Risposta del Cloud non riconosciuta.');
      state.items.push(...list);
      state.offset+=list.length;
      state.more=list.length===PAGE;
      status('Esami personali caricati dal Cloud.');
    } catch(e) {
      if(revision!==state.revision)return;
      status(e.message,true);
    } finally {
      if(revision===state.revision){state.loading=false;render();}
    }
  }
  function editExam(id) {
    if(!syncIdentity()||state.busy||state.loading)return;
    const item=state.items.find(x=>x.id===id);if(!item)return;
    state.editing=id;
    $('sce-title').value=item.title;
    $('sce-ects').value=String(item.ects);
    $('sce-notes').value=item.notes||'';
    $('sce-form-title').textContent='Modifica esame';
    $('sce-submit').textContent='Salva modifiche';
    $('sce-cancel').hidden=false;
    $('sce-title').focus();
    status('Stai modificando «'+item.title+'».');
    setControls();
  }
  async function deleteExam(id) {
    if(!syncIdentity()||state.busy||state.loading)return;
    const item=state.items.find(x=>x.id===id);if(!item)return;
    if(!window.confirm('Eliminare definitivamente dal Cloud l’esame «'+item.title+'»?'))return;
    state.busy=true;const revision=state.revision;setControls();status('Eliminazione in corso…');
    try {
      const result=await api('/me/exams/'+encodeURIComponent(id),'DELETE');
      if(revision!==state.revision)return;
      if(!result.deleted)throw new Error('Il Cloud non ha confermato l’eliminazione.');
      state.busy=false;clearForm();
      status('Esame eliminato. Aggiorno la lista…');
      void load();
    } catch(e) {
      if(revision!==state.revision)return;
      status(e.message,true);
    } finally {if(revision===state.revision){state.busy=false;setControls();}}
  }
  $('sce-form').addEventListener('submit',async ev=>{
    ev.preventDefault();
    if(!syncIdentity()||state.busy||state.loading)return;
    if(!$('sce-form').reportValidity())return;
    const title=$('sce-title').value.trim();
    const ects=$('sce-ects').valueAsNumber;
    const notes=$('sce-notes').value;
    if(title.length<2||title.length>160||!Number.isFinite(ects)||ects<.5||ects>60||notes.length>2000){
      status('Controlla nome, crediti ECTS e note.',true);return;
    }
    state.busy=true;const revision=state.revision;setControls();status('Salvataggio nel Cloud…');
    const id=state.editing;
    try {
      await api(id?'/me/exams/'+encodeURIComponent(id):'/me/exams',id?'PATCH':'POST',{title,ects,notes});
      if(revision!==state.revision)return;
      state.busy=false;clearForm();
      status(id?'Esame aggiornato.':'Esame salvato nel Cloud.');
      void load();
    } catch(e) {
      if(revision!==state.revision)return;
      status(e.message,true);
    } finally {if(revision===state.revision){state.busy=false;setControls();}}
  });
  $('sce-cancel').addEventListener('click',()=>{if(!state.busy){clearForm();status('Modifica annullata.');}});
  $('sce-refresh').addEventListener('click',()=>{if(!state.busy){clearForm();void load();}});
  $('sce-more').addEventListener('click',()=>void load(true));
  const observer=new MutationObserver(()=>{
    if(panel.classList.contains('active'))void load();
  });
  observer.observe(panel,{attributes:true,attributeFilter:['class']});
  window.addEventListener('storage',()=>{
    if(!panel.classList.contains('active'))return;
    syncIdentity();void load();
  });
  window.addEventListener('focus',()=>{
    if(!panel.classList.contains('active'))return;
    const prior=state.signature;syncIdentity();if(prior!==state.signature)void load();
  });
  syncIdentity();
  if(panel.classList.contains('active'))void load();
})();
