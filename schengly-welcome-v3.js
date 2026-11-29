/* SCHENGLY_WELCOME_MINIMAL_V3 - Decorative sparkles only; theme.js still owns appearance. */
(()=>{
  'use strict';
  function init(){
    if(!document.body.classList.contains('smw3'))return;
    const container=document.getElementById('stars');
    if(!container||container.querySelector('.smw3-sparkle'))return;
    // A few restrained, deterministic stars. No personal data or external calls.
    const spots=[[7,10,13,0,5.2],[92,19,15,1.1,6.0],[15,33,11,2.8,5.3],[86,36,9,1.6,4.8],[65,9,8,3.2,6.4],
      [5,69,12,2.1,6.5],[92,70,15,.8,5.7],[31,84,9,1.5,5.1],[74,80,11,3.7,5.7],[51,46,7,2.6,7.5],
      [30,17,8,4.3,5.3],[80,57,9,4.1,6.2],[44,64,6,2.2,5.6]];
    const frag=document.createDocumentFragment();
    for(const [x,y,size,delay,duration] of spots){
      const el=document.createElement('span');
      el.className='smw3-sparkle';el.setAttribute('aria-hidden','true');el.textContent='✦';
      el.style.left=x+'%';el.style.top=y+'%';el.style.fontSize=size+'px';
      el.style.setProperty('--delay','-'+delay+'s');el.style.setProperty('--duration',duration+'s');
      frag.appendChild(el);
    }
    container.appendChild(frag);
    // Reuse the existing semantic links and appearance control: no new routing.
    const btn=document.querySelector('.hero-ctas .cta-primary');
    if(btn)btn.setAttribute('aria-label',btn.textContent.trim().replace(/\s*→$/, ''));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
