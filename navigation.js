(()=>{
const back=document.getElementById('student-back');if(!back)return;
const originalPanel=window.showPanel,originalLesson=window.showLesson,originalMods=window.backToMods;
let restoring=false,depth=0;
function current(){const panel=document.querySelector('.panel.active')?.id.replace('panel-','')||'home';return {panel,lesson:null,scroll:document.getElementById('mainContent').scrollTop};}
function remember(){if(window.schenglyEraseInProgress)return;const state=history.state;if(state?.schengly){sessionStorage.setItem('schengly_student_view',JSON.stringify({...state,depth:0}));history.replaceState({...state,scroll:document.getElementById('mainContent').scrollTop},'');}}
function push(view){if(restoring)return;remember();const old=history.state;if(old?.panel===view.panel&&old?.lesson===view.lesson)return;depth=(old?.schengly?old.depth:0)+1;history.pushState({schengly:true,depth,...view},'', '#'+view.panel+(view.lesson?'/'+view.lesson:''));}
window.showPanel=function(id,btn){if(!document.getElementById('panel-'+id))return;push({panel:id,lesson:null,scroll:0});originalPanel(id,btn||document.querySelector(`.sb-link[onclick*="'${id}'"]`));};
window.showLesson=function(id){if(!lessons[id])return;push({panel:'guida',lesson:id,scroll:0});const old=restoring;restoring=true;originalLesson(id);restoring=old;};
window.backToMods=function(){push({panel:'guida',lesson:null,scroll:0});originalMods();};
function restore(s){restoring=true;originalPanel(s.panel||'home',document.querySelector(`.sb-link[onclick*="'${s.panel||'home'}'"]`));if(s.lesson)originalLesson(s.lesson);document.getElementById('mainContent').scrollTop=s.scroll||0;restoring=false;depth=s.depth||0;}
back.onclick=()=>{if(history.state?.schengly&&history.state.depth>0)history.back();else{restoring=true;originalPanel('home',document.querySelector('.sb-link'));restoring=false;history.replaceState({schengly:true,depth:0,panel:'home',lesson:null,scroll:0},'','#home');}};
window.addEventListener('popstate',e=>{if(e.state?.schengly)restore(e.state);});
let saved=null;try{saved=JSON.parse(sessionStorage.getItem('schengly_student_view'));}catch(e){}
if(history.state?.schengly)restore(history.state);else if(saved?.schengly&&!location.hash){history.replaceState(saved,'','#'+saved.panel+(saved.lesson?'/'+saved.lesson:''));restore(saved);}else{const panel=location.hash.slice(1).split('/')[0];const initial={schengly:true,depth:0,panel:document.getElementById('panel-'+panel)?panel:'home',lesson:null,scroll:0};history.replaceState(initial,'','#'+initial.panel);restore(initial);}
window.addEventListener('pagehide',remember);
})();
