'use strict';
let installPrompt;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
window.addEventListener('appinstalled',()=>{installPrompt=null;toast('OpenWave TV installed.')});
async function installApp(){
  if(installPrompt){
    const p=installPrompt;installPrompt=null;closeModal();await p.prompt();return;
  }
  modal('Install OpenWave TV','<p>On Android, open the browser menu and select Install app or Add to Home screen. In Safari on iPhone or iPad, use Share and then Add to Home Screen.</p><p class="note">Live streams still need an internet connection.</p>');
}
if('serviceWorker' in navigator&&location.protocol==='https:'){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{}));
}
