/* SCHENGLY_MINIMAL_UI_V2 — Solo interfaccia, non legge token o dati personali. */
(()=>{
  'use strict';
  const ns='http://www.w3.org/2000/svg';
  const paths={
    book:'<path d="M12 6c-2.8-2-6-2-9-1v14c3-1 6.2-1 9 1 2.8-2 6-2 9-1V5c-3-1-6.2-1-9 1Z"/><path d="M12 6v14"/>',
    layers:'<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
    agreement:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    plane:'<path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="M22 2 11 13"/>',
    home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10Z"/><path d="M9 21v-8h6v8"/>',
    more:'<path d="M4 7h16M4 12h16M4 17h16"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>'
  };
  function svg(which){return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[which]||paths.book}</svg>`}
  const sections=[
    {id:'libretto',label:'Il mio libretto',icon:'book',cls:'smv2-primary'},
    {id:'credits',label:'Riconoscimento esami',icon:'layers'},
    {id:'la',label:'Learning Agreement',icon:'agreement'},
    {id:'bandi',label:'Bandi e destinazioni',icon:'plane'}
  ];
  let busy=false;
  function getPanel(id){return document.getElementById('panel-'+id)}
  function menu(){document.querySelector('.mobile-menu')?.click()}
  function panelGo(id){
    if(typeof window.showPanel!=='function'||!getPanel(id))return;
    const btn=[...document.querySelectorAll('.sb-link')].find(b=>(b.getAttribute('onclick')||'').includes("'"+id+"'"))||null;
    window.showPanel(id,btn);
    const main=document.getElementById('mainContent');if(main)main.scrollTop=0;
    sync();
  }
  function go(id,animate=true){
    if(busy)return;
    if(!getPanel(id))return;
    const active=document.querySelector('#mainContent>.panel.active')?.id;
    if(active==='panel-'+id){sync();return}
    if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches){panelGo(id);return}
    busy=true;
    const el=document.createElement('div');el.className='smv2-motion';el.dataset.kind=id;
    const which=id==='credits'?'layers':id==='la'?'agreement':id==='bandi'?'plane':'book';
    const label=id==='credits'?'Riconoscimento':id==='la'?'Learning Agreement':id==='bandi'?'Erasmus':'Il mio libretto';
    el.setAttribute('aria-hidden','true');el.innerHTML=`<div class="smv2-motion-card">${svg(which)}<b>${label}</b></div>`;
    document.body.appendChild(el);
    requestAnimationFrame(()=>el.classList.add('smv2-on'));
    setTimeout(()=>{panelGo(id);el.classList.remove('smv2-on');setTimeout(()=>{el.remove();busy=false},240)},610);
  }
  function sync(){
    const curr=document.querySelector('#mainContent>.panel.active')?.id?.replace('panel-','')||'home';
    for(const btn of document.querySelectorAll('.smv2-bottom button[data-target]')){
      if(btn.dataset.target===curr){btn.setAttribute('aria-current','page')}else btn.removeAttribute('aria-current')
    }
    const back=document.querySelector('.student-back'); if(back){back.style.visibility=curr==='home'?'hidden':''}
  }
  function setup(){
    if(!getPanel('home')||!getPanel('libretto')||!getPanel('credits')||!getPanel('la')||!getPanel('bandi'))return;
    if(document.querySelector('.smv2-home'))return;
    document.body.classList.add('smv2');
    const header=document.querySelector('.topbar');
    if(header){
      const brand=document.createElement('div');brand.className='smv2-top-brand';brand.innerHTML='<img src="smv2-brand.png" alt="Schengly" decoding="async">';header.appendChild(brand);
    }
    const home=getPanel('home');const old=document.createElement('div');old.className='smv2-legacy-home';
    while(home.firstChild)old.appendChild(home.firstChild);
    home.appendChild(old);
    const layout=document.createElement('div');layout.className='smv2-home';
    layout.innerHTML=`
      <section class="smv2-home-intro" aria-label="Il tuo Erasmus">
       <div class="smv2-hero-art" aria-hidden="true"></div>
       <div class="smv2-eyebrow">SCHENGLY · ERASMUS</div>
       <h1>Il tuo<br>Erasmus</h1>
       <p>Organizza, gestisci e vivi la tua esperienza in Europa.</p>
       <div class="smv2-gold-line" aria-hidden="true"></div>
      </section>
      <div class="smv2-actions" aria-label="Funzioni principali"></div>
      <section aria-label="Il tuo percorso"><div class="smv2-section-head"><h2>Il tuo percorso</h2><p>Un passo alla volta</p></div>
      <div class="smv2-strip"><div><h3>Prepara il tuo Erasmus</h3><p>Consulta bandi, esami e documenti. I dati restano gestiti dalle funzioni esistenti dell’app.</p></div><span class="smv2-pill">Inizia qui</span></div></section>
      <p class="smv2-footnote">Schengly segnala possibili problemi nel riconoscimento degli esami; non ne garantisce l’approvazione.</p>`;
    home.insertBefore(layout,old);
    const actionArea=layout.querySelector('.smv2-actions');
    for(const s of sections){
      const b=document.createElement('button');b.className='smv2-action '+(s.cls||'');b.type='button';
      b.innerHTML=`<span class="smv2-icon">${svg(s.icon)}</span><span class="smv2-label">${s.label}</span><span class="smv2-arrow" aria-hidden="true">›</span>`;
      b.setAttribute('aria-label','Apri '+s.label);
      b.addEventListener('click',()=>go(s.id));actionArea.appendChild(b);
    }
    const bar=document.createElement('nav');bar.className='smv2-bottom';bar.setAttribute('aria-label','Navigazione Schengly');
    const tabs=[['home','home','Home'],['bandi','plane','Bandi'],['libretto','book','Libretto'],['la','agreement','Accordo'],['more','more','Altro']];
    for(const [id,ico,label] of tabs){
      const b=document.createElement('button');b.type='button';b.innerHTML=`${svg(ico)}<span>${label}</span>`;
      if(id!=='more')b.dataset.target=id; b.setAttribute('aria-label',id==='more'?'Apri tutte le sezioni':label);
      b.addEventListener('click',()=>id==='more'?menu():go(id,id!=='home'));
      bar.appendChild(b);
    }
    document.body.appendChild(bar);
    const mo=new MutationObserver(()=>sync());
    for(const p of document.querySelectorAll('#mainContent>.panel'))mo.observe(p,{attributes:true,attributeFilter:['class']});
    sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
