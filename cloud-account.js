/* SCHENGLY_TAILSCALE_HTTPS_V2 — HTTPS Tailnet con hostname esatto, HTTP solo loopback. */
/* SCHENGLY_ACCOUNT_CLOUD_V1 — profilo backend e cancellazione ACCOUNT DI PROVA.
 * Il token vive in localStorage solo in questa demo locale, NON per dati reali.
 */
(()=>{'use strict';
  const panel = document.getElementById('panel-profilo');
  if (!panel) return;
  const VALID_BACKEND = /^(?:http:\/\/(?:127\.0\.0\.1|localhost):8787|https:\/\/(?:www\.)?schengly\.it)$/;
  const exportControl = '<button type="button" id="sca-export" class="sca-secondary" disabled>Esporta dati del Cloud</button>';
  const html = `
  <section class="sca-card" aria-labelledby="sca-title">
    <h3 id="sca-title">Il mio account</h3>
    <p>I dati del tuo account Schengly, salvati sul Cloud.</p>
    <dl class="sca-facts">
      <div><dt>Email universitaria verificata</dt><dd id="sca-email">In attesa del Cloud…</dd></div>
      <div><dt>Corso selezionato</dt><dd id="sca-course">—</dd></div>
      <div><dt>Stato della sessione</dt><dd id="sca-session">Da verificare</dd></div>
    </dl>
    <div class="sca-card-actions">
      <button type="button" id="sca-refresh" class="sca-secondary">Aggiorna i dati dal Cloud</button>
      ${exportControl}
    </div>
    <p id="sca-status" class="sca-status" role="status" aria-live="polite"></p>
  </section>
  <section class="sca-card sca-danger" aria-labelledby="sca-delete-title">
    <h3 id="sca-delete-title">Elimina il tuo account</h3>
    <p>Elimina dal <strong>database attivo</strong> la tua registrazione Cloud, i codici in attesa, i log legati alla tua email e <strong>tutte le tue sessioni</strong>. Cancella anche tutti i dati Schengly salvati su questo dispositivo, compresi quelli di altre persone che lo usano.</p>
    <p>Non elimina copie di backup, database archiviati, file esportati, email ricevute o dati di altri servizi.</p>
    <button type="button" id="sca-delete-open" class="sca-delete" disabled>Elimina account dal Cloud…</button>
  </section>
  <dialog id="sca-dialog" class="sca-dialog" aria-labelledby="sca-dialog-title">
    <form id="sca-form">
      <h3 id="sca-dialog-title">Conferma eliminazione dell'account</h3>
      <p>Questa operazione è irreversibile nel database attivo. Non proseguire se stai usando l'email di un collega senza il suo consenso specifico alla cancellazione.</p>
      <label>Scrivi la tua email universitaria per confermare
        <input id="sca-confirm-email" type="email" autocomplete="off" autocapitalize="none" spellcheck="false" required>
      </label>
      <label>Scrivi esattamente <strong>ELIMINA</strong>
        <input id="sca-confirm-word" type="text" autocomplete="off" required>
      </label>
            <!-- SCHENGLY_DELETE_REVERIFY_V2 -->
      <div class="sca-otp-block">
        <p><strong>Nuova verifica email obbligatoria.</strong> Il codice verrà inviato alla casella universitaria associata a questo account Cloud. Valido 5 minuti, massimo 5 tentativi.</p>
        <button id="sca-send-code" type="button" class="sca-secondary">Invia il codice di eliminazione</button>
        <p id="sca-code-status" role="status" aria-live="polite"></p>
        <label>Codice ricevuto via email
          <input id="sca-delete-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="6 cifre" required>
        </label>
      </div>
      <label class="sca-check"><input id="sca-confirm-understand" type="checkbox" required>
        <span>Comprendo che saranno cancellati anche i dati salvati su questo dispositivo e tutte le sessioni Cloud dell'account.</span>
      </label>
      <p id="sca-dialog-status" role="status" aria-live="polite"></p>
      <div class="sca-actions">
        <button id="sca-cancel" type="button" class="sca-secondary">Annulla</button>
        <button id="sca-confirm-submit" type="submit" class="sca-delete" disabled>Elimina definitivamente l'account</button>
      </div>
    </form>
  </dialog>`;

  // SCHENGLY_ACCOUNT_VISIBLE_V2: HTML statico nella dashboard per la WebView iOS.
  // Compatibilita' con pagine non ancora aggiornate: inserimento dinamico di riserva.
  if (!panel.querySelector('#sca-title')) {
    const wrap=document.createElement('div');wrap.innerHTML=html;
    while(wrap.firstChild) panel.appendChild(wrap.firstChild);
  }
  if (!panel.querySelector('#sca-export')) {
    panel.querySelector('#sca-refresh').insertAdjacentHTML('afterend', exportControl);
  }
  const style=document.createElement('style');style.id='sca-style';
  style.textContent=`
  .sca-card{background:var(--surface,#fff);border:1px solid #e2e6f0;border-radius:16px;padding:20px;margin:18px 0;color:var(--text,#1a1a2e)}
  .sca-card h3{font-size:1rem;color:var(--heading,#1a2456);margin:0 0 10px;font-weight:700}
  .sca-card p,.sca-dialog p{font-size:.81rem;line-height:1.55;margin:9px 0;color:var(--mid,#4a4a6a)}
  .sca-facts{margin:15px 0;display:grid;gap:10px}
  .sca-facts>div{border-bottom:1px solid #e9ebf3;padding-bottom:8px}
  .sca-facts dt{font-size:.74rem;color:var(--mid,#4a4a6a)}
  .sca-facts dd{font-size:.85rem;font-weight:600;overflow-wrap:anywhere;margin:4px 0 0}
  .sca-secondary,.sca-delete{font:600 .8rem 'DM Sans',sans-serif;cursor:pointer;padding:10px 15px;border-radius:10px}
  .sca-secondary{background:#f0f2f8;color:#1a2456;border:1px solid #d6daea}
  .sca-delete{background:#a6192e;color:white;border:1px solid #a6192e}
  .sca-secondary:disabled,.sca-delete:disabled{opacity:.48;cursor:not-allowed}
  .sca-card-actions{display:flex;flex-wrap:wrap;gap:8px}
  .sca-danger{border-color:#f1ced4}
  .sca-status{min-height:16px}
  .sca-dialog{width:min(440px,calc(100vw - 24px));max-height:90vh;overflow:auto;border:0;border-radius:16px;padding:22px;margin:auto;box-shadow:0 20px 70px #0004;background:white;color:#1a1a2e}
  .sca-dialog::backdrop{background:#090e25aa}
  .sca-dialog h3{font-size:1.05rem;color:#1a2456;margin-bottom:12px}
  .sca-dialog label{display:block;font-size:.8rem;font-weight:600;margin:12px 0}
  .sca-dialog input[type=email],.sca-dialog input[type=text]{display:block;width:100%;border:1px solid #ccd1dc;border-radius:9px;padding:10px;font:inherit;margin-top:6px}
  .sca-dialog .sca-check{display:flex;align-items:flex-start;gap:10px;font-weight:400;line-height:1.4}
  .sca-dialog .sca-check input{margin:2px 0}
  .sca-actions{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;margin-top:15px}
  .sca-notice{background:#fff8e8;border:1px solid #ecd49b;border-radius:12px;padding:13px;font-size:.8rem;line-height:1.55;margin-bottom:16px;color:#614c20}`;
  document.head.appendChild(style);
  const $=id=>document.getElementById(id);
  const state={profile:null,busy:false,codeRequested:false,exporting:false};
  function keys(){try{return {token:localStorage.getItem('schengly_cloud_token_v1'),base:localStorage.getItem('schengly_cloud_backend_v1')}}catch{return {}}}
  function message(text,error=false){$('sca-status').textContent=text;$('sca-status').style.color=error?'#a6192e':'#176943'}
  async function call(path,method,body){
    const {token,base}=keys();
    if(!token || !VALID_BACKEND.test(base||''))throw new Error('Sessione Cloud non configurata. Effettua l’accesso dall’app.');
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),10000);
    try{
      const options={method,headers:{'Authorization':'Bearer '+token},signal:controller.signal};
      if(body){options.headers['Content-Type']='application/json';options.body=JSON.stringify(body)}
      if(path==='/me/export')Object.assign(options,{cache:'no-store',credentials:'omit',redirect:'error'});
      const r=await fetch(base+path,options);
      const data=await r.json().catch(()=>({}));
      if(!r.ok){
        const error=new Error(typeof data.detail==='string'?data.detail:'Errore Cloud ('+r.status+')');
        error.status=r.status;
        throw error;
      }
      return data;
    }catch(e){
      if(e.name==='AbortError')throw new Error('Il Cloud non risponde. Riprova tra poco.');
      if(e instanceof TypeError)throw new Error('Il Cloud non è raggiungibile. Controlla la connessione.');
      throw e;
    }
    finally{clearTimeout(timer)}
  }
  async function refresh(){
    if(state.busy||state.exporting)return;
    $('sca-refresh').disabled=true;$('sca-delete-open').disabled=true;$('sca-export').disabled=true;
    message('Verifica in corso…');
    try{
      const profile=await call('/me','GET');
      if(typeof profile.id!=='string'||typeof profile.email!=='string'||typeof profile.course!=='string')throw new Error('Dati Cloud non riconosciuti.');
      state.profile=profile;
      $('sca-email').textContent=profile.email;
      $('sca-course').textContent=profile.course;
      $('sca-session').textContent='Attiva · confermata dal Cloud';
      $('sca-delete-open').disabled=false;
      $('sca-export').disabled=false;
      message('Profilo Cloud verificato.');
    }catch(e){
      state.profile=null;
      $('sca-email').textContent='Non disponibile';$('sca-course').textContent='—';$('sca-session').textContent='Non verificata';
      message(e.message,true);
    }finally{$('sca-refresh').disabled=false;announce()}
  }
  // Il profilo della versione pubblica legge da qui l'account confermato dal Cloud (mai il token).
  function announce(){window.SchenglyAccount=state.profile&&{id:state.profile.id,email:state.profile.email};window.dispatchEvent(new CustomEvent('schengly:account',{detail:window.SchenglyAccount}))}
  $('sca-refresh').addEventListener('click',refresh);

  async function exportCloudData(){
    if(!state.profile||state.busy||state.exporting||$('sca-refresh').disabled)return;
    const session=keys(), profileId=state.profile.id;
    state.exporting=true;
    $('sca-export').disabled=true;
    $('sca-refresh').disabled=true;
    $('sca-delete-open').disabled=true;
    message('Preparazione del file in corso…');
    try{
      const data=await call('/me/export','GET');
      const current=keys();
      if(session.token!==current.token||session.base!==current.base){
        const error=new Error('La sessione Cloud è cambiata. Aggiorna il profilo.');
        error.status=401;
        throw error;
      }
      // Schema 1: profilo ed esami; schema 2 (punto 12): anche bandi, sillabi e bozze OLA.
      const v2=data.schema_version===2&&['calls','syllabi','ola_drafts'].every(k=>Array.isArray(data[k]));
      if(!(data.schema_version===1||v2)||data.profile?.id!==profileId||!Array.isArray(data.exams)){
        throw new Error('Dati Cloud non riconosciuti.');
      }
      const text=JSON.stringify(data,null,2);
      const capacitor=window.Capacitor;
      if(capacitor?.getPlatform?.()==='ios'){
        if(!capacitor.isPluginAvailable('SchenglyDataExport'))throw new Error('Aggiorna Schengly per salvare il file su iPhone.');
        let result;
        try{result=await capacitor.Plugins.SchenglyDataExport.save({data:text})}
        catch{throw new Error('Impossibile salvare il file. Riprova.')}
        message(result.saved?'File salvato.':'Esportazione annullata.');
      }else{
        const url=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}));
        try{
          const link=document.createElement('a');
          link.href=url;
          link.download='schengly-dati.json';
          document.body.appendChild(link);
          try{link.click()}finally{link.remove()}
          message('Download richiesto. Cerca schengly-dati.json nei download.');
        }finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}
      }
    }catch(e){
      if(e.status===401){
        state.profile=null;
        $('sca-email').textContent='Non disponibile';
        $('sca-course').textContent='—';
        $('sca-session').textContent='Non verificata';
        announce();
      }
      message(e.message,true);
    }finally{
      state.exporting=false;
      $('sca-export').disabled=!state.profile;
      $('sca-delete-open').disabled=!state.profile;
      $('sca-refresh').disabled=false;
    }
  }
  $('sca-export').addEventListener('click',exportCloudData);
  const privacy=document.getElementById('panel-privacy');
  if(privacy && !document.documentElement.classList.contains('schengly-rollout')){
    const notice=document.createElement('div');notice.className='sca-notice';
    notice.textContent='Attenzione: “Elimina tutti i dati da questo dispositivo” cancella SOLO i dati del dispositivo. Per eliminare anche il tuo account, vai in Profilo → Elimina il mio account.';
    privacy.prepend(notice);
  }
  function validConfirm(){return Boolean(state.profile && state.codeRequested && /^\d{6}$/.test($('sca-delete-code').value.trim()) &&
    $('sca-confirm-email').value.trim().toLowerCase()===state.profile.email &&
    $('sca-confirm-word').value.trim()==='ELIMINA' &&
    $('sca-confirm-understand').checked)}
  function refreshConfirm(){$('sca-confirm-submit').disabled=state.busy||!validConfirm()}
  for(const id of ['sca-confirm-email','sca-confirm-word','sca-confirm-understand','sca-delete-code']){
    $(id).addEventListener('input',refreshConfirm);$(id).addEventListener('change',refreshConfirm);
  }
  $('sca-delete-open').addEventListener('click',()=>{
    if(!state.profile||state.busy)return;
    $('sca-confirm-email').value='';$('sca-confirm-word').value='';$('sca-confirm-understand').checked=false;
    state.codeRequested=false;$('sca-delete-code').value='';$('sca-code-status').textContent='';
    $('sca-dialog-status').textContent='';refreshConfirm();$('sca-dialog').showModal();
  });
  $('sca-send-code').addEventListener('click',async()=>{
    if(!state.profile || state.busy) return;
    state.busy=true;
    $('sca-send-code').disabled=true;
    refreshConfirm();
    $('sca-code-status').textContent='Richiesta di un nuovo codice in corso…';
    try {
      await call('/me/delete/request-code','POST');
      state.codeRequested=true;
      $('sca-delete-code').value='';
      $('sca-code-status').textContent='Codice richiesto. Controlla l’email associata all’account (anche Spam). Scade dopo 5 minuti.';
    } catch(e) {
      state.codeRequested=false;
      $('sca-code-status').textContent=e.message;
    } finally {
      state.busy=false;
      $('sca-send-code').disabled=false;
      refreshConfirm();
    }
  });
  $('sca-cancel').addEventListener('click',()=>{if(!state.busy)$('sca-dialog').close()});
  $('sca-form').addEventListener('submit',async event=>{
    event.preventDefault();if(!validConfirm()||state.busy)return;
    const email=state.profile.email;
    if(!window.confirm('Hai inserito il codice di verifica. Confermi di eliminare l’account ' + email + ' e tutti i dati Schengly locali su questo dispositivo?'))return;
    state.busy=true;refreshConfirm();$('sca-cancel').disabled=true;
    $('sca-dialog-status').textContent='Eliminazione nel Cloud in corso…';
    try{
      const result=await call('/me/delete','POST',{email,confirmation:'ELIMINA',code:$('sca-delete-code').value.trim()});
      if(!result.deleted)throw new Error('Il Cloud non ha confermato l’eliminazione.');
      // Nella demo i dati locali non sono separati per studente: cancelliamo l'intero scope Schengly.
      try{
        if(window.SchenglyPrivacyData?.eraseDevice){window.SchenglyPrivacyData.eraseDevice(localStorage,sessionStorage)}
        else{
          for(const storage of [localStorage,sessionStorage]){
            const names=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key&&key.startsWith('schengly_'))names.push(key)}
            names.forEach(k=>storage.removeItem(k));storage.setItem('schengly_signed_out','1');
          }
        }
      }catch(err){
        alert('Account eliminato dal Cloud, ma la pulizia dei dati sul dispositivo non è riuscita. Cancella manualmente i dati dell’app prima di riutilizzarla.');
      }
      location.replace('index.html');
    }catch(e){
      $('sca-dialog-status').textContent=e.message;
      state.busy=false;$('sca-cancel').disabled=false;refreshConfirm();
    }
  });
  refresh();
})();
