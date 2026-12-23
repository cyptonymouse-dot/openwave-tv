// Run with "node --test tests/playback.test.cjs". No live streams or cloud writes.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'classic.html'),'utf8');
const source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(m=>m[1]).find(js=>js.includes('function selectChannel('));
const first='https://example.invalid/a.m3u8';
const second='https://example.invalid/b.m3u8';
const list='#EXTM3U\n#EXTINF:-1 tvg-id="Test.us@HD",Test\n'+first;
const tick=()=>new Promise(resolve=>setImmediate(resolve));

class Element {
  constructor(){
    this.children=[]; this.dataset={}; this.style={}; this.value=''; this.textContent='';
    this.classList={toggle(){},add(){},remove(){}};
  }
  setAttribute(key,value) { this[key]=value; }
  removeAttribute(key) { delete this[key]; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children=items; }
  addEventListener(){}
  pause(){ this.paused=true; }
  load(){ this.error=null; this.currentTime=0; this.readyState=0; }
  canPlayType(){ return ''; }
  play(){ this.paused=false; return Promise.resolve(); }
}

function fixture({storage={},android=false,load,offline=false}={}) {
  const elements={},requests=[],hls=[],timers=new Map();
  for (const m of html.matchAll(/<\w+\b[^>]*?\bid="([^"]+)"[^>]*>/g)) {
    const el=elements[m[1]]=new Element();
    el.hidden=/\bhidden\b/.test(m[0]);
  }
  const tabs=['all','favorites','global','custom'].map(tab=>Object.assign(new Element(),{dataset:{tab}}));
  const document={
    getElementById:id=>elements[id],querySelectorAll:s=>s==='[data-tab]'?tabs:[],
    createElement:()=>new Element(),createDocumentFragment:()=>new Element(),addEventListener(){}
  };
  class Hls {
    static isSupported(){return true}
    static Events={MANIFEST_PARSED:'manifest',ERROR:'error'};
    events={};
    constructor(){hls.push(this)}
    on(key,fn){this.events[key]=fn}
    loadSource(url){this.url=url}
    attachMedia(el){this.video=el}
    destroy(){this.stopped=true}
    fail(details='manifestLoadError',code=0,fatal=true){
      this.events.error(null,{type:'networkError',fatal,details,response:{code}});
    }
  }
  let timerId=0;
  const env={
    window:{addEventListener(){},crypto:webcrypto,Hls},document,
    navigator:{onLine:!offline,userAgent:android?'Android':'Desktop'},location:{protocol:'https:'},
    URL,AbortController,TextEncoder,Image:Element,Option:class{},
    localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=v,removeItem:k=>delete storage[k]},
    setTimeout(fn,ms){timers.set(++timerId,{fn,ms});return timerId},
    clearTimeout(id){timers.delete(id)},
    async fetch(url,options={}){
      assert.equal(options.method||'GET','GET');
      requests.push(url);
      if (load) return load(url);
      assert.match(url,/^\.\/playlists\//);
      return {ok:true,text:async()=>fs.readFileSync(path.join(root,url),'utf8')};
    }
  };
  // Inject test access into the script in memory. Suppress boot/network side effects.
  const boot=source.indexOf('restoreBrowseState();');
  assert.ok(boot>0);
  vm.runInNewContext(source.slice(0,boot)+
    'window.api={parseM3U,groupChannels,safeRows,vlcPlaylist,androidVlc,hlsFailure,selectChannel,activeUrl,sourcesFor,preferences,get session(){return playback},state};})();',env);
  const api=env.window.api;
  const parse=text=>api.groupChannels(api.safeRows(api.parseM3U(text)))[0];
  function fire(ms){
    const match=[...timers].find(([,t])=>t.ms===ms);
    assert.ok(match,'Expected a '+ms+' ms timer');
    timers.delete(match[0]);
    match[1].fn();
  }
  const video=elements.video;
  function startVideo(){
    video.paused=false; video.readyState=4; video.currentTime=1; video.onplaying();
  }
  return {api,parse,e:elements,hls,video,storage,requests,timers,fire,startVideo,env};
}

test('VLC metadata stays on the matching URL and unsafe directives cannot enter downloads',()=>{
  const {api,parse}=fixture();
  const c=parse('#EXTINF:-1 tvg-id="A",News\n#EXTVLCOPT:http-user-agent=Example/1.0\n'+
    '#EXTVLCOPT:http-referrer=https://news.example/live\n#EXTVLCOPT:network-caching=1200\n'+
    '#EXTVLCOPT:sout=file\n#EXTHTTP:{"Cookie":"private"}\n'+first+'\n'+
    '#EXTINF:-1 tvg-id="A",News 2\n#EXTVLCOPT:network-caching=99999\n'+
    '#EXTVLCOPT:http-referrer=https://news.example/?token=secret\n#EXTVLCOPT:http-user-agent=bad%0dvalue\n'+second);
  const file=api.vlcPlaylist([...c.urls,first+'\n#EXTVLCOPT:sout=file'],'News\n#EXTVLCOPT:bad',c.optionsByUrl);
  assert.match(file,/http-user-agent=Example\/1.0\n#EXTVLCOPT:http-referrer=https:\/\/news.example\/live\n#EXTVLCOPT:network-caching=1200\nhttps:/);
  assert.doesNotMatch(file,/^#EXTVLCOPT:(bad|sout)|private|secret|99999|%0d/m);
  assert.equal(file.match(/^#EXTVLCOPT:/gm).length,3);
  assert.equal(file.match(/^#EXTINF:/gm).length,2);
  assert.ok(file.endsWith(second+'\n'));
});

test('Android uses a tap-only VLC intent with fixed package, desktop retains the playlist',()=>{
  const {api,e,parse}=fixture({android:true});
  api.selectChannel(parse(list));
  assert.ok(!e.playerActions.hidden && !e.launchVlc.hidden);
  assert.match(e.launchVlc.href,/^intent:\/\/example.invalid\/a\.m3u8#Intent;scheme=https;.*package=org.videolan.vlc;end$/);
  const link=api.androidVlc(first+'?key=one%2Btwo&v=2#Intent;package=other;end');
  assert.ok(link.includes('?key=one%2Btwo&v=2#Intent;'));
  assert.ok(!link.includes('package=other'));
  for(const invalid of ['file:///etc/hosts','javascript:alert(1)','https://user:pass@example.invalid/',first+'\nnext'])
    assert.equal(api.androidVlc(invalid),'');
  assert.equal(fixture().api.androidVlc(first),'');
});

test('one transient retry then switch, no double advance from stale callbacks',async()=>{
  const {api,hls,parse,fire,e}=fixture();
  const c=parse(list);
  c.urls.push(second);
  api.selectChannel(c);
  hls[0].fail('fragLoadError',502,false);
  assert.equal(api.session.phase,'loading');
  hls[0].fail('fragLoadError',502);
  assert.match(e.playStatus.textContent,/video segment.*502.*Retrying/);
  fire(1200);
  assert.equal(hls[1].url,first);
  hls[1].fail('manifestLoadTimeOut');
  await tick();
  assert.equal(hls[2].url,second);
  hls[0].fail();
  assert.equal(hls.length,3);
  assert.ok(hls[0].stopped && hls[1].stopped);
  assert.equal(api.activeUrl(),second);
});

test('new channel cancels retry and a late lookup cannot hijack playback',async()=>{
  let release;
  const old=new Promise(resolve=>{release=resolve});
  const {api,hls,parse,timers}=fixture({load:()=>old});
  const a=parse(list), b=parse(list.replace(first,second).replace('Test.us','Other.us'));
  api.selectChannel(a);
  hls.at(-1).fail();
  api.selectChannel(b);
  assert.ok(![...timers.values()].some(t=>t.ms===1200));
  api.selectChannel(a);
  hls.at(-1).fail('manifestLoadError',404);
  assert.equal(api.session.phase,'searching');
  api.selectChannel(b);
  release({ok:true,text:async()=>'{}'});
  await tick();
  assert.equal(api.activeUrl(),second);
  assert.equal(api.session.phase,'loading');
});

test('bundled backup discovery matches the full edition, never leaks into publish sources',async()=>{
  const {api,hls,parse,requests,e}=fixture();
  const c=parse(list.replace('Test.us@HD','BloombergTV.us@Plus'));
  api.selectChannel(c);
  assert.equal(requests.length,0);
  hls.at(-1).fail('manifestLoadError',404);
  await tick();
  assert.equal(requests[0],'./playlists/source-index.json');
  assert.ok(requests.includes('./playlists/us.m3u'));
  assert.ok(api.session.backups.size>=1);
  assert.ok(api.activeUrl().startsWith('https://'));
  assert.ok(!api.session.urls.some(u=>u.includes('/us-event.') || u.includes('/streams/us.')));
  assert.equal(api.sourcesFor(c).join(''),first);
  assert.match(e.playStatus.textContent,/backup/);
  assert.equal(e.globalPublishing.hidden,true);
});

test('no auto-switch when disabled, no unrelated or insecure backups, manual next works',async()=>{
  const {api,hls,parse,requests,e}=fixture({load:url=>({ok:true,text:async()=>url.endsWith('.json')?
    '{"us.m3u":["Test.us@HD"],"../other.m3u":["Test.us@HD"]}':
    list.replace('@HD','@SD').replace(first,'https://wrong.invalid/a')+'\n'+
    list.replace(first,'http://insecure.invalid/')+'\n'+list.replace(',Test',',Adult').replace(first,'https://filtered.invalid/')+'\n'+list.replace(first,second)})});
  api.state.autoNext=false;
  api.selectChannel(parse(list));
  hls[0].fail('manifestLoadError',403);
  assert.match(e.playStatus.textContent,/refused.*403/);
  assert.equal(requests.length,0);
  assert.equal(e.recovery.hidden,false);
  await e.tryOther.onclick();
  assert.equal(api.activeUrl(),second);
  assert.equal(api.session.urls.length,2);
  assert.equal(requests.length,2);
  assert.ok(e.recovery.hidden);
});

test('insecure HTTP, unsupported media, offline, timeouts and autoplay give distinct outcomes',async()=>{
  const {api,hls,parse,fire,e,video,env}=fixture();
  const c={...parse(list),imported:true};
  api.selectChannel({...c,urls:['http://example.invalid/plain.m3u8']});
  assert.match(e.playStatus.textContent,/uses HTTP/);
  assert.equal(hls.length,0);
  api.selectChannel(c);
  fire(16000);
  assert.match(e.playStatus.textContent,/too long/);
  fire(1200);
  fire(16000);
  assert.ok(!e.recovery.hidden);
  e.retryLink.onclick();
  video.play=()=>Promise.reject({name:'NotAllowedError'});
  hls.at(-1).events.manifest();
  await tick();
  assert.match(e.playStatus.textContent,/Tap Play/);
  assert.equal(e.recovery.hidden,true);
  env.navigator.onLine=false;
  hls.at(-1).fail();
  assert.match(e.playStatus.textContent,/offline/);
  assert.equal(api.hlsFailure({type:'mediaError'}).retry,undefined);
  assert.match(api.hlsFailure({type:'networkError',details:'levelLoadTimeOut'}).message,/quality playlist timed out/);
  assert.match(api.hlsFailure({type:'keySystemError'}).message,/protected/);
});

test('only advancing playback is remembered across sessions and links remain private',async()=>{
  const storage={};
  const {api,parse,video,startVideo,hls}=fixture({storage});
  const c=parse(list);
  c.urls.push(second+'?secret=local');
  api.selectChannel(c);
  hls[0].fail('manifestLoadError',410);
  await tick();
  startVideo();
  video.currentTime=2; video.ontimeupdate();
  assert.equal(api.preferences().length,0);
  video.currentTime=6; video.ontimeupdate();
  for(let i=0;i<25 && !api.preferences().length;i++)await new Promise(r=>setTimeout(r,3));
  assert.equal(api.preferences().length,1);
  assert.ok(!JSON.stringify(storage).includes('secret'));
  assert.equal(api.activeUrl(),c.urls[1]);
  const next=fixture({storage});
  next.api.selectChannel(c);
  for(let i=0;i<25 && !next.hls.length;i++)await new Promise(r=>setTimeout(r,3));
  assert.equal(next.hls[0].url,c.urls[1]);
  assert.equal(next.api.activeUrl(),c.urls[1]);
  assert.equal(next.api.sourcesFor(c)[0],first);
});

test('a remembered Global Favourite backup is rediscovered and expires after failure',async()=>{
  const storage={};
  const c={globalId:'fixture',id:'',key:'id:Test.us@HD|',name:'Example',country:'',group:'News',urls:[first]};
  const load=url=>({ok:true,text:async()=>url.endsWith('.json')?
    '{"us.m3u":["Test.us@HD"]}':list.replace(first,second)});
  const t=fixture({storage,load});
  t.api.selectChannel(c);
  t.hls[0].fail('manifestLoadError',404);
  await tick();
  assert.equal(t.hls[1].url,second);
  t.startVideo();
  t.video.currentTime=6;
  t.video.ontimeupdate();
  for(let i=0;i<25 && !t.api.preferences().length;i++)await new Promise(r=>setTimeout(r,3));
  assert.equal(t.api.preferences()[0].backup,true);
  const next=fixture({storage,load});
  next.api.selectChannel(c);
  for(let i=0;i<25 && !next.hls.length;i++)await new Promise(r=>setTimeout(r,3));
  assert.equal(next.hls[0].url,second);
  next.hls[0].fail('manifestLoadError',410);
  await tick();
  assert.equal(next.api.preferences().length,0);
  assert.equal(next.hls[1].url,first);
  assert.deepEqual(c.urls,[first]);
});

test('opening VLC cancels all outstanding retries and retains the user-selected URL',()=>{
  const {api,hls,e,parse,timers}=fixture({android:true});
  api.selectChannel(parse(list));
  hls[0].fail();
  assert.equal(api.session.phase,'retrying');
  const before=e.launchVlc.href;
  e.launchVlc.onclick();
  assert.equal(timers.size,0);
  assert.equal(e.launchVlc.href,before);
  assert.ok(!e.recovery.hidden);
  e.retryLink.onclick();
  assert.equal(hls[1].url,first);
});

test('imported playlists stay independent, including when a public ID matches',async()=>{
  const {api,e,requests,parse,hls}=fixture();
  const c={...parse(list),imported:true};
  api.selectChannel(c);
  hls[0].fail('manifestLoadError',404);
  await tick();
  assert.ok(!e.recovery.hidden && e.tryOther.hidden);
  assert.deepEqual(requests,[]);
  e.sourceInput.value=second;
  e.sourceForm.onsubmit({preventDefault(){}});
  assert.equal(api.activeUrl(),second);
  assert.ok(e.recovery.hidden);
  assert.equal(api.session.urls.length,2);
});

test('a missing index can be retried without reloading the page',async()=>{
  let fails=true;
  const {api,hls,parse,e}=fixture({load:url=>({ok:!fails,text:async()=>url.endsWith('.json')?
    '{"us.m3u":["Test.us@HD"]}':list.replace(first,second)})});
  api.selectChannel(parse(list));
  hls.at(-1).fail('manifestLoadError',404);
  await tick();
  assert.match(e.playStatus.textContent,/checking backups/);
  fails=false;
  await e.tryOther.onclick();
  assert.equal(api.activeUrl(),second);
});

test('native HLS, explicit pause and a genuine playback stall are handled separately',()=>{
  const {api,video,parse,env,startVideo,fire,e,timers}=fixture();
  env.window.Hls=undefined;
  video.canPlayType=()=> 'maybe';
  api.selectChannel(parse(list));
  assert.equal(video.src,first);
  startVideo();
  video.pause();
  video.onwaiting();
  assert.equal(timers.size,0);
  startVideo();
  video.readyState=1;
  video.onwaiting();
  fire(16000);
  assert.match(e.playStatus.textContent,/stalled.*Retrying/);
});
