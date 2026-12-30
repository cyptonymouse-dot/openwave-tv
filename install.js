'use strict';
let installPrompt;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
window.addEventListener('appinstalled',()=>{installPrompt=null;toast('OpenWave TV installed.')});
async function installApp(){
  if(installPrompt){
    const p=installPrompt;installPrompt=null;closeModal();await p.prompt();return;
  }
  modal('Install OpenWave TV','<p><strong>Android</strong> · Open the Chrome menu, choose Add to Home screen and select Install if offered.</p>'+
    '<p><strong>iPhone or iPad</strong> · In Safari, choose Share → Add to Home Screen. Enable Open as Web App if offered, then tap Add.</p>'+
    '<p class="note">Launch OpenWave from the new icon. Fullscreen display depends on your browser and device. Live streams need an internet connection.</p>');
}
if('serviceWorker' in navigator&&location.protocol==='https:'){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{}));
}
