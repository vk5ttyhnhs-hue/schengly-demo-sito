/* SCHENGLY_LAYOUT_LIQUID_NAV_V4 - purely visual tab-lens; existing clicks preserved. */
(()=>{
  'use strict';
  const MOBILE='(max-width:900px)';
  function setup(){
    const bar=document.querySelector('body.smv2 .smv2-bottom');
    if(!bar || bar.querySelector('.sch-v4-lens'))return !!bar;
    const buttons=Array.from(bar.querySelectorAll('button'));
    if(buttons.length<4)return false;
    const lens=document.createElement('span');
    lens.className='sch-v4-lens';
    lens.setAttribute('aria-hidden','true');
    bar.prepend(lens);
    const mq=window.matchMedia(MOBILE);
    let ignoreClicksUntil=0;
    function selected(){
      const curr=bar.querySelector('button[aria-current="page"]');
      if(curr)return curr;
      const active=document.querySelector('#mainContent>.panel.active');
      if(active){
        const id=active.id.replace(/^panel-/, '');
        return buttons.find(b=>b.dataset.target===id)||buttons[buttons.length-1];
      }
      return buttons[0];
    }
    function slide(button,instant=false){
      if(!mq.matches || !button)return;
      const r=button.getBoundingClientRect(), b=bar.getBoundingClientRect();
      if(!r.width || !b.width)return;
      if(instant)lens.style.transition='none';
      bar.style.setProperty('--sch-v4-lens-x',`${Math.round(r.left-b.left)}px`);
      bar.style.setProperty('--sch-v4-lens-width',`${Math.round(r.width)}px`);
      for(const btn of buttons){
        if(btn===button)btn.setAttribute('data-glass-active','true');
        else btn.removeAttribute('data-glass-active');
      }
      if(instant)requestAnimationFrame(()=>{lens.style.transition='';});
    }
    slide(selected(),true);
    // Animate IMMEDIATELY on touch; do not stop the original click handler.
    for(const btn of buttons){
      btn.addEventListener('click',()=>{
        ignoreClicksUntil=performance.now()+730;
        slide(btn);
      },{passive:true});
    }
    // Existing V2 changes aria-current after each section transition.
    const obs=new MutationObserver(()=>{
      if(performance.now()<ignoreClicksUntil)return;
      slide(selected());
    });
    for(const btn of buttons)obs.observe(btn,{attributes:true,attributeFilter:['aria-current']});
    const panels=document.querySelectorAll('#mainContent>.panel');
    for(const p of panels)obs.observe(p,{attributes:true,attributeFilter:['class']});
    // After an animated navigation completes, sync the real selected section.
    bar.addEventListener('click',()=>setTimeout(()=>slide(selected()),760),{passive:true});
    window.addEventListener('resize',()=>slide(selected(),true),{passive:true});
    window.addEventListener('orientationchange',()=>slide(selected(),true),{passive:true});
    return true;
  }
  function init(){
    if(setup())return;
    const root=document.body;
    if(!root)return;
    const obs=new MutationObserver(()=>{if(setup())obs.disconnect();});
    obs.observe(root,{childList:true,subtree:true});
    window.addEventListener('pagehide',()=>obs.disconnect(),{once:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
