/* Schengly Motion Lab - proof-of-render on the actual iPhone WKWebView.
   Version 0.1: PixiJS 8.23.0 + GSAP 3.15.1, offline-vendored from npm.
   Isolated page: no location redirects, no backend, no storage, no credentials. */
(async function(){
'use strict';
const byId=id=>document.getElementById(id);
const el={viewport:byId('viewport'),fx:byId('fx'),left:byId('after-left'),
 right:byId('after-right'),play:byId('replay'),reset:byId('reset'),
 status:byId('status'),fps:byId('fps'),stutter:byId('stutter'),
 motor:byId('motor'),quality:byId('quality'),glassA:byId('glass-a'),glassB:byId('glass-b'),flare:byId('cross-flare'),before:byId('before')};
const status=(message,error=false)=>{el.status.textContent=message;el.status.dataset.error=String(error)};
if(!window.PIXI||!window.gsap){
 status('Motori non presenti nel pacchetto. Sul Mac: npm install --no-save --package-lock=false pixi.js@8.23.0 gsap@3.15.1, poi npm run motion:sync.',true);
 el.motor.textContent='Non caricati';
 return;
}
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const state={t:0};
let app=null,playing=false,tween=null,sample=null,objectURLs=[],qualityDpr=1;
let qualityMode='cinematic',frameCount=0;
const graphics=[];
try{
 const {Application,Graphics}=PIXI;
 app=new Application();
 qualityDpr=Math.min(window.devicePixelRatio||1,1.5);
 await app.init({
  width:el.viewport.clientWidth,height:el.viewport.clientHeight,
  preference:'webgl',backgroundAlpha:0,
  autoDensity:true,resolution:qualityDpr,antialias:true,
  powerPreference:'high-performance'
 });
 app.canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
 el.fx.appendChild(app.canvas);
 /* 4 passes per edge: transparent bloom, liquid body, neon rim, white core.
    Rasterizing only simple paths is cheaper than full-page blurs and filters. */
 for(let channel=0;channel<2;channel++){
  const pass=[];
  for(let i=0;i<4;i++){
   const g=new Graphics();app.stage.addChild(g);pass.push(g);
  }
  graphics.push(pass);
 }
 el.motor.textContent='PixiJS WebGL + GSAP';
 el.play.disabled=false;el.reset.disabled=false;el.quality.disabled=false;
 status('Prismatic Glass 0.2 pronto. Due fasce di vetro rifrangente seguono i tagli. Tocca Riproduci.');
}catch(error){
 console.error('Schengly Motion Lab WebGL unavailable',error);
 el.motor.textContent='WebGL non disponibile';
 status('Il motore PixiJS non si è avviato in questa WebView. Nessuna modifica all’app; puoi ritentare su iPhone o controllare la console.',true);
 try{app?.destroy(true)}catch(e){}
 return;
}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function viewport(){return{w:el.viewport.clientWidth,h:el.viewport.clientHeight}}

function bounds(t,y,which,w,h){
 const n=y/h,progress=t*t*(3-2*t),energy=Math.sin(Math.PI*t);
 const base=which===0?
  w*(-.43+1.86*progress)+(n-.5)*w*.42:
  w*(1.43-1.86*progress)-(n-.5)*w*.42;
 const wave=energy*w*(
  .030*Math.sin(n*8.7+t*12.5+which*1.6)+
  .014*Math.sin(n*17.5-t*18.6+which*.72)+
  .0045*Math.sin(n*27+t*26.4)
 );
 return base+wave;
}
function mask(t,w,h){
 const a=[],b=[],al=[],ar=[],bl=[],br=[],steps=16;
 const glassWidth=(qualityMode==='cinematic'?Math.min(36,w*.095):0)*Math.sin(Math.PI*t);
 for(let i=0;i<=steps;i++){
  const y=h*i/steps,n=(100*y/h).toFixed(2)+'%';
  const x0=bounds(t,y,0,w,h),x1=bounds(t,y,1,w,h);
  a.push((100*x0/w).toFixed(2)+'% '+n);
  b.push((100*x1/w).toFixed(2)+'% '+n);
  if(glassWidth){
   al.push((100*(x0-glassWidth)/w).toFixed(2)+'% '+n);
   ar.push((100*(x0+glassWidth)/w).toFixed(2)+'% '+n);
   bl.push((100*(x1-glassWidth)/w).toFixed(2)+'% '+n);
   br.push((100*(x1+glassWidth)/w).toFixed(2)+'% '+n);
  }
 }
 el.left.style.clipPath='polygon(0% 0%,'+a.join(',')+',0% 100%)';
 el.right.style.clipPath='polygon(100% 0%,'+b.join(',')+',100% 100%)';
 // Two backdrop lenses use the SAME geometry as the reveal, not unlinked beams.
 if(glassWidth<.1){
  // Never leave stale frosted ribbons floating over the finished screen.
  el.glassA.style.clipPath='inset(0 100% 0 0)';
  el.glassB.style.clipPath='inset(0 100% 0 0)';
 }else if(frameCount%2===0){
  el.glassA.style.clipPath='polygon('+al.concat(ar.reverse()).join(',')+')';
  el.glassB.style.clipPath='polygon('+bl.concat(br.reverse()).join(',')+')';
 }
}
function crossing(t,w,h){
 let distance=1e9,bestX=w*.5,bestY=h*.5;
 for(let i=0;i<=25;i++){
  const y=i*h/25,x0=bounds(t,y,0,w,h),x1=bounds(t,y,1,w,h);
  const d=Math.abs(x0-x1);
  if(d<distance){distance=d;bestX=(x0+x1)/2;bestY=y}
 }
 return{
  x:bestX,y:bestY,
  strength:Math.pow(Math.max(0,1-distance/(w*.36)),1.25)*Math.sin(Math.PI*t)
 };
}
function paint(t,w,h){
 const energy=Math.pow(Math.max(0,Math.sin(Math.PI*t)),.76);
 const colors=[
  [0x8acbff,0x8acbff,0xc1e9ff,0xf7fcff],
  [0xf5d0a0,0xc5dfff,0xf8dfbc,0xffffff]
 ];
 const widths=[42,19,6.6,1.6],alphas=[.08,.18,.51,.94];
 for(let edge=0;edge<2;edge++){
  const count=qualityMode==='cinematic'?28:16;
  for(let pass=0;pass<4;pass++){
   const g=graphics[edge][pass];g.clear();
   if(energy<.015)continue;
   g.moveTo(bounds(t,0,edge,w,h),0);
   for(let i=1;i<=count;i++){
    const y=h*i/count;
    g.lineTo(bounds(t,y,edge,w,h),y);
   }
   g.stroke({width:widths[pass],color:colors[edge][pass],alpha:energy*alphas[pass],cap:'round',join:'round'});
  }
  if(qualityMode!=='cinematic'||energy<.09)continue;
  const glints=graphics[edge][3];
  for(let i=0;i<5;i++){
   const n=(.12+i*.17+t*.21*(edge?-1:1)+1)%1,y=h*n;
   const x=bounds(t,y,edge,w,h),length=2.3+i%3;
   glints.moveTo(x-length,y).lineTo(x+length,y).stroke({
    width:1.1,color:edge?0xffddb4:0xe3f8ff,alpha:energy*.60
   });
  }
 }
}


function draw(){
 const t=Math.max(0,Math.min(state.t,1)),{w,h}=viewport();
 frameCount++;
 mask(t,w,h);
 paint(t,w,h);
 const energy=Math.max(0,Math.sin(Math.PI*t));
 const afterScale=(1.027-.027*(t*t*(3-2*t))).toFixed(4);
 const screens=document.querySelectorAll('.screen-after');
 for(const screen of screens){
  screen.style.transform='translate3d(0,'+(7*(1-t)).toFixed(1)+'px,0) scale('+afterScale+')';
 }
 el.before.style.transform='translate3d(0,0,0) scale('+(1+.012*energy).toFixed(4)+')';
 if(qualityMode==='cinematic'){
  const c=crossing(t,w,h);
  el.flare.style.opacity=(c.strength*.67).toFixed(3);
  el.flare.style.transform='translate3d('+(c.x-w/2).toFixed(1)+'px,'+
   (c.y-h/2).toFixed(1)+'px,0) scale('+(1+c.strength*.4).toFixed(3)+')';
 }else{el.flare.style.opacity='0'}
}
function changeQuality(mode){
 qualityMode=mode;
 const fancy=mode==='cinematic';
 el.glassA.hidden=!fancy;el.glassB.hidden=!fancy;el.flare.hidden=!fancy;
 el.quality.textContent=fancy?'Qualità: Cinematica':'Qualità: Performance';
 draw();
}

function reset(){
 tween?.kill();tween=null;playing=false;state.t=0;draw();
 el.play.disabled=false;el.play.textContent='▶ Riproduci transizione';
 el.fps.textContent='—';el.stutter.textContent='—';
 status('Prismatic Glass 0.2 · 980 ms. Premi Riproduci per un nuovo test.');
}
function runMeter(){
 let first=0,last=0,frames=0,slow=0;sample=null;
 function tick(now){
  if(!playing)return;
  if(!first)first=now;
  if(last&&now-last>25)slow++;
  last=now;frames++;
  const elapsed=Math.max(.001,(now-first)/1000);
  sample={fps:frames/elapsed,slow};
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
}
function start(){
 if(playing)return;
 reset();
 if(reduced.matches){
  state.t=1;draw();el.fps.textContent='n/d';el.stutter.textContent='0';
  status('Riduci movimento è attivo: transizione immediata, senza animazione.');
  return;
 }
 playing=true;el.play.disabled=true;
 status('Prismatic Glass 0.2 in esecuzione. Effetto sul dispositivo reale.');
 runMeter();
 tween=gsap.to(state,{
  t:1,duration:.98,ease:'power2.inOut',overwrite:true,onUpdate:draw,
  onComplete(){
   playing=false;el.play.disabled=false;
   el.play.textContent='▶ Riproduci di nuovo';
   if(sample){
    el.fps.textContent=Math.round(sample.fps).toString();
    el.stutter.textContent=String(sample.slow);
   }
   status('Test concluso. Gli FPS sono misurati sulla WebView, non garantiti. Se scatta, prova Qualità: Performance.');
  }
 });
}
function localImage(input,ids){
 input.addEventListener('change',()=>{
  const file=input.files?.[0];
  if(!file)return;
  if(!file.type.startsWith('image/')){status('Seleziona un’immagine.',true);return}
  if(file.size>12*1024*1024){status('Immagine troppo grande: massimo 12 MB.',true);return}
  reset();
  const obj=URL.createObjectURL(file);objectURLs.push(obj);
  for(const id of ids){byId(id).style.backgroundImage='url("'+obj+'")'}
  status('Screenshot applicato localmente. Nessun invio al cloud; prova Replay.');
 });
}
localImage(byId('upload-a'),['before-image']);
localImage(byId('upload-b'),['after-image-one','after-image-two']);
el.play.addEventListener('click',start);
el.reset.addEventListener('click',reset);
el.quality.addEventListener('click',()=>changeQuality(qualityMode==='cinematic'?'balanced':'cinematic'));
const resize=new ResizeObserver(()=>{
 if(!app)return;
 const {w,h}=viewport();app.renderer.resize(w,h);draw();
});
resize.observe(el.viewport);
window.addEventListener('pagehide',()=>{
 tween?.kill();resize.disconnect();
 for(const url of objectURLs)URL.revokeObjectURL(url);
 try{app?.destroy(true)}catch(e){}
},{once:true});
changeQuality('cinematic');
})();