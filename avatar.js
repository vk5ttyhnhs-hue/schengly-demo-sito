(()=>{
const KEY='schengly_profile_photo_v1';
function stored(){try{return localStorage.getItem(KEY)||'';}catch(e){return '';}}
function paint(){const data=stored();document.querySelectorAll('.profile-av-lg,.sb-av,.profile-entry').forEach(el=>{let img=el.querySelector('img.user-photo');if(data){if(!img){img=document.createElement('img');img.className='user-photo';img.alt='La tua foto profilo';el.append(img);}if(img.getAttribute('src')!==data)img.src=data;el.classList.add('has-user-photo');}else{img?.remove();el.classList.remove('has-user-photo');}});const remove=document.getElementById('remove-avatar');if(remove)remove.hidden=!data;}
const profile=document.getElementById('panel-profilo');
if(profile){
const card=document.createElement('section');card.className='photo-settings';card.innerHTML='<h3>La tua foto profilo</h3><p>Scegli una foto JPG, PNG o WebP, fino a 10 MB. La foto rimane in questo browser e non viene inviata a un server.</p><input type="file" accept="image/jpeg,image/png,image/webp" id="avatar-file" hidden><div class="photo-actions"><button type="button" id="choose-avatar">Carica / cambia foto</button><button type="button" id="remove-avatar" hidden>Rimuovi foto</button></div><p id="avatar-status" role="status" aria-live="polite"></p>';
profile.querySelector('.profile-header').after(card);
const input=document.getElementById('avatar-file'),status=document.getElementById('avatar-status');
document.getElementById('choose-avatar').onclick=()=>{input.value='';input.click();};
document.getElementById('remove-avatar').onclick=()=>{try{localStorage.removeItem(KEY);paint();status.textContent='Foto rimossa.';}catch(e){status.textContent='Non riesco a rimuovere la foto. Controlla le impostazioni del browser.';}};
input.onchange=async()=>{
const file=input.files[0];if(!file)return;
if(!['image/jpeg','image/png','image/webp'].includes(file.type)){status.textContent='Formato non supportato. Scegli una foto JPG, PNG o WebP.';return;}
if(file.size>10*1024*1024){status.textContent='La foto supera 10 MB. Scegli un file più piccolo.';return;}
status.textContent='Preparo la foto…';const url=URL.createObjectURL(file);const image=new Image();
try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});if(!image.naturalWidth||!image.naturalHeight)throw Error();
const dialog=document.createElement('dialog');dialog.className='avatar-dialog';dialog.innerHTML='<h3>Anteprima foto profilo</h3><p>La foto verrà ritagliata al centro in formato circolare.</p><img class="avatar-preview" alt="Anteprima della nuova foto"><div class="photo-actions"><button type="button" class="save-avatar">Salva foto</button><button type="button" class="cancel-avatar">Annulla</button></div><p class="avatar-error" role="status"></p>';
dialog.querySelector('img').src=url;document.body.append(dialog);
const cleanup=()=>{dialog.close();dialog.remove();URL.revokeObjectURL(url);};
dialog.querySelector('.cancel-avatar').onclick=()=>{cleanup();status.textContent='Nessuna modifica alla foto.';};dialog.addEventListener('cancel',e=>{e.preventDefault();cleanup();status.textContent='Nessuna modifica alla foto.';});
dialog.querySelector('.save-avatar').onclick=()=>{try{const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d');const size=Math.min(image.naturalWidth,image.naturalHeight);ctx.fillStyle='#f5f0e8';ctx.fillRect(0,0,512,512);ctx.drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,512,512);const photo=canvas.toDataURL('image/jpeg',.85);localStorage.setItem(KEY,photo);paint();cleanup();status.textContent='Foto profilo salvata.';}catch(e){dialog.querySelector('.avatar-error').textContent='Salvataggio non riuscito: spazio nel browser insufficiente o archiviazione disabilitata. La foto precedente resta invariata.';}};
status.textContent='';dialog.showModal();
}catch(e){URL.revokeObjectURL(url);status.textContent='Non riesco ad aprire questa immagine. Prova un’altra foto.';}
};
}
paint();window.addEventListener('pageshow',paint);window.addEventListener('storage',e=>{if(e.key===KEY)paint();});
})();
