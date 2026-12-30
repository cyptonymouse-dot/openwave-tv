'use strict';
// Cache only the static player. Keep recovery, credentials, API responses and media out.
const CACHE='openwave-shell-v9';
const FILES=['index.html','app.js','services.js','discover.js','picks.js','discover.css','mobile.css','catalogue.js','guide.js','cloud.js','media.js','icons.js','install.js','style.css','manifest.webmanifest','icon.svg','images/openwave-180.png','images/openwave-192.png','images/openwave-512.png','images/dubai.webp','images/shows.webp','playlists/catalogue.json.gz','playlists/source-index.json','playlists/lk.m3u','playlists/in.m3u','playlists/ae.m3u','playlists/us.m3u','playlists/pk.m3u','playlists/au.m3u'];
self.addEventListener('install',event=>event.waitUntil(
  caches.open(CACHE).then(cache=>cache.addAll(FILES.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())
));
self.addEventListener('activate',event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('openwave-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope)||req.headers.has('authorization'))return;
  const url=new URL(req.url);
  if(url.search||url.hash)return;
  const name=req.url.slice(self.registration.scope.length)||'index.html';
  if(!FILES.includes(name))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(name);
    if(cached&&/\.(?:webp|gz|svg|m3u)$/.test(name))return cached;
    try{
      const live=await fetch(req);
      if(live.ok&&!live.redirected)await cache.put(name,live.clone()).catch(()=>{});
      return live.ok||!cached?live:cached;
    }catch{return cached||Response.error()}
  })());
});
