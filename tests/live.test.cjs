// Node's test runner uses a private fake DOM, clock-independent media and fake HTTP.
// No account, stream or backend is contacted.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {webcrypto}=require('node:crypto'),{readFileSync}=require('node:fs'),{join}=require('node:path');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
const first='https://video.example.org/first.webm',second='https://video.example.org/second.webm';
const privateURL='https://private.example.org/local.m3u8';
const fixtureChannel={key:'id:Test.uk@HD|',id:'Test.uk@HD',name:'Test',cc:'gb',group:'Business',urls:[first],extra:[second],langs:['eng']};
const fixtureSession={user:{id:'user1',email:'test@example.invalid'},access_token:'fixture1'};
function fixture({admin=false,guest=false,expired=false}={}){
  const nodes={},requests=[],store=new Map();
  const old={favorites:['id:Test.uk@HD|gb','name:personal|'],autoNext:false,alternates:{'id:Test.uk@HD|gb':[privateURL]},
    customChannels:[{name:'Personal',id:'',group:'Custom',url:privateURL}]};
  store.set('openwave_v1',JSON.stringify(old));
  if(!guest)store.set('openwave_admin_session',JSON.stringify({...fixtureSession,...(expired?{expires_at:1,refresh_token:'fixture'}:{})}));
  class El{
    constructor(){Object.assign(this,{innerHTML:'',textContent:'',value:'',classList:{toggle(){},add(){},remove(){},contains(){return false}},
      dataset:{},hidden:false,isConnected:true,style:{},scrollTop:0,videoWidth:240,paused:true,readyState:4,currentTime:0})}
    setAttribute(k,v){this[k]=v} removeAttribute(k){delete this[k]} showModal(){this.open=true} close(){this.open=false}
    addEventListener(){} querySelectorAll(){return []} replaceChildren(){this.innerHTML=''} insertAdjacentHTML(_,s){this.innerHTML+=s}
    contains(){return false} pause(){this.paused=true} load(){} play(){this.paused=false;return Promise.resolve()}
    append(){} remove(){} scrollIntoView(){}
  }
  const element=k=>nodes[k]??=new El();
  const ctx=vm.createContext({
    URL,Response,Date,TextEncoder,AbortController,AbortSignal,Intl,crypto:webcrypto,queueMicrotask,
    navigator:{onLine:true},addEventListener(){},setInterval(){},setTimeout(){return 1},clearTimeout(){},scrollTo(){},innerWidth:1280,
    OPENWAVE_CLOUD:{url:'https://tests.invalid',anonKey:'fixture'},document:{
      documentElement:new El(),body:new El(),getElementById:element,querySelector:element,createElement:()=>new El(),
      querySelectorAll:()=>[],addEventListener(){}
    },localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k),get length(){return store.size},key:i=>[...store.keys()][i]},
    fetch:async (url,opts={})=>{
      requests.push({url,...opts});let response=[];
      if(url.includes('openwave_admins'))response=admin?[{user_id:fixtureSession.user.id}]:[];
      if(url.includes('grant_type=refresh_token'))response={...fixtureSession,access_token:'renewed'};
      if(url.includes('openwave_global_channels')&&opts.method==='POST')response=[{id:1}];
      return Response.json(response);
    }
  });
  ctx.window=ctx;
  const run=s=>vm.runInContext(s,ctx);
  for(const name of ['icons','media','catalogue','cloud','guide','services','app'])run(read(name+'.js').replace(/boot\(\);checkAccess\(\);\s*$/,''));
  run('snapshot=['+JSON.stringify(fixtureChannel)+'];assemble()');
  const submit=()=>nodes.form.onsubmit({preventDefault(){}});
  return {run,requests,store,nodes,submit};
}
test('loads regional stars, alternate links and private imports without changing legacy storage',()=>{
  const {run,store,requests}=fixture({guest:true});
  assert.equal(run('profile.stars.length'),2);
  assert.equal(run('config.auto'),false);
  assert.equal(run('linkList(selected)[0]'),privateURL);
  assert.equal(run('lookup.get(profile.stars[1]).private'),true);
  assert.equal(run('JSON.stringify(syncKeys())'),JSON.stringify([fixtureChannel.key]));
  assert.equal(JSON.parse(store.get('openwave_v1')).favorites[0],'id:Test.uk@HD|gb');
  assert.equal(requests.length,0);
});
test('regional global source is preserved without mixing editions or duplicating the listing',()=>{
  const {run}=fixture();
  run("globalRows.set(selected.key,{channel_key:'id:Test.uk@HD|gb',name:'Test',country:'gb',stream_url:'https://shared.example.org/one'});assemble()");
  assert.equal(run('globalKeys.length'),1);assert.equal(run('directory.length'),1);
  assert.equal(run('lookup.get(globalKeys[0]).urls[0]'),'https://shared.example.org/one');
  assert.equal(run('canonical("id:Test.uk@SD|gb")===selected.key'),false);
});
test('signed-in member sees no admin actions and can only suggest a channel ID',async()=>{
  const {run,requests,nodes,submit}=fixture();
  await run('checkAccess()');await run('globalToggle(selected)');
  assert.equal(nodes.globalPublishing.hidden,true);assert.equal(requests.length,1);
  run('suggest(selected)');assert.equal(requests.length,1);await submit();
  assert.match(requests.at(-1).url,/openwave_suggestions/);
  assert.deepEqual(JSON.parse(requests.at(-1).body),{channel_key:fixtureChannel.key});
});
test('sync requires confirmation, sends only public IDs, and never runs on sign-in',async()=>{
  const {run,requests,submit}=fixture();
  await run('checkAccess()');run('syncAction("saveCloud")');
  assert.equal(requests.length,1);
  await submit();
  const writes=requests.filter(r=>r.method==='POST');
  assert.equal(writes.length,1);assert.match(writes[0].url,/private_favourites/);
  assert.deepEqual(JSON.parse(writes[0].body),[{channel_key:fixtureChannel.key}]);
});
test('private sync merge checks unverified entries and skips unavailable streams',async()=>{
  const {run}=fixture();
  run("profile.stars=[];health[selected.key]={at:Date.now(),ok:false,fails:2}");
  await assert.rejects(run('mergeStars([selected.key])'),/No new matching/);
  run('health={};runCheck=async()=>({phase:"failed",message:"no video"})');
  await run('runBatch([selected],true)');
  assert.equal(run('profile.stars.length'),0);
  run('runCheck=async()=>({phase:"verified",url:selected.urls[0]})');
  await run('runBatch([selected],true)');
  assert.equal(run('profile.stars.length'),1);
});
test('admin publication needs independent confirmation and a current public link match',async()=>{
  const {run,requests,nodes,submit}=fixture({admin:true});
  await run('checkAccess()');assert.equal(nodes.globalPublishing.hidden,false);
  await run('globalToggle(selected)');assert.match(nodes.dialogTitle.textContent,/check required/);
  await run('record(selected,true,"Local only",profile.alternates[selected.key][0])');
  await run('globalToggle(selected)');assert.match(nodes.dialogTitle.textContent,/check required/);
  await run('record(selected,true,"OK",selected.extra[0])');
  await run('globalToggle(selected)');assert.equal(nodes.dialogTitle.textContent,'Publish globally?');
  assert.equal(requests.filter(r=>r.method==='POST').length,0);
  await submit();const published=JSON.parse(requests.find(r=>r.method==='POST').body);
  assert.equal(published.stream_url,second);assert.deepEqual(published.stream_urls,[]);
  assert.equal(JSON.stringify(published).includes(privateURL),false);
  run('health[selected.key].at-=DAY+1');assert.equal(await run('checkedLink(selected)'),'');
});
test('Kids mode blocks admin access and adults-only content filters remain active',async()=>{
  const {run,requests}=fixture({admin:true});
  await run('checkAccess()');run('config.kids=true');
  assert.equal(run('authorised()'),false);assert.equal(run('kidAllowed(selected)'),false);
  await run('globalToggle(selected)');assert.equal(requests.filter(r=>r.method==='POST').length,0);
  assert.equal(run("safeRows([{name:'Adult',id:'',group:'Kids'}]).length"),0);
});
test('an expired session refreshes once before reading admin membership',async()=>{
  const {run,requests}=fixture({expired:true,admin:true});
  await run('checkAccess()');
  assert.equal(requests.filter(r=>r.url.includes('refresh_token')).length,1);
  assert.equal(requests.find(r=>r.url.includes('openwave_admins')).headers.Authorization,'Bearer renewed');
  assert.equal(run('authorised()'),true);
});
test('a real video frame and four seconds of advancing playback are required',async()=>{
  const {run,nodes}=fixture();
  await run('player.start(selected.urls);video.onplaying()');
  const v=nodes.video;v.videoWidth=0;v.currentTime=4.1;v.ontimeupdate();
  assert.equal(run('player.phase'),'playing');
  v.videoWidth=240;v.currentTime=2;v.ontimeupdate();assert.equal(run('player.phase'),'playing');
  v.currentTime=4.4;v.ontimeupdate();assert.equal(run('player.phase'),'verified');
  assert.equal(run('profile.history[0]'),fixtureChannel.key);
});
test('untrusted sources cannot set executable schemes, user info or arbitrary VLC flags',()=>{
  const {run}=fixture();
  assert.equal(run('clean("javascript:example")'),'');
  assert.equal(run('clean("https://test:pass@example.invalid/test")'),'');
  assert.equal(run('eligibleSource("https://video.example.org/path?token=private")'),false);
  assert.equal(run('vlcOption("#EXTVLCOPT:http-cookie=unsafe")'),'');
  assert.match(run('vlcPlaylist(selected.urls,"Test")'),/#EXTM3U/);
});
test('guide uses local clock with XMLTV offsets and no invented schedule on load',()=>{
  const {run}=fixture();
  assert.equal(run('xmlTime("20261223150000 +0400")'),Date.UTC(2026,11,23,11));
  assert.equal(run('guideNow(selected)'),undefined);assert.equal(run('exampleGuide'),false);
});
test('password recovery and authenticated responses stay outside the offline cache',()=>{
  const html=read('index.html'),worker=read('sw.js');
  assert.ok(html.indexOf('reset-password.html')<html.indexOf('cloud-config.js'));
  assert.doesNotMatch(worker,/reset-password|cloud-config\.js/);assert.match(worker,/url.search\|\|url.hash/);
  assert.match(worker,/!FILES\.includes\(name\)/);
});

test('a new profile has no service links and the setup link waits for confirmation',async()=>{
  const {run,requests,nodes,store,submit}=fixture({guest:true});
  assert.doesNotMatch(run('services.panel()'),/href=|flixtor/i);
  run("window.location={hash:'#add-flixtor-vip',pathname:'/openwave-tv/',search:''}; window.history={replaceState(){location.hash=''}};services.setup()");
  assert.equal(run('location.hash'),'');
  assert.equal(nodes.dialogTitle.textContent,'Add Flixtor VIP?');
  assert.equal(run('profile.services.length'),0);
  assert.equal(store.has('openwave_live_v2.config'),false);
  await submit();
  assert.deepEqual(JSON.parse(store.get('openwave_live_v2.config')).profiles[0].services,['flixtor.vip']);
  assert.match(run('services.panel()'),/href="https:\/\/flixtor\.vip\/".+target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"/);
  assert.equal(run('services.canOpen("flixtor.vip","https://flixtor.vip/")'),true);
  assert.equal(run('services.canOpen("flixtor.vip","https://flixtor.vip.example.org/")'),false);
  assert.equal(requests.length,0);
});
test('the Flixtor preset stays separate from private sync, channels, checks and global publishing',async()=>{
  const {run,requests,submit}=fixture({admin:true});
  const before=run('JSON.stringify([syncKeys(),health,profile.stars,directory,profile.imports,globalKeys,queue])');
  run('go("series");services.add(true)');await submit();
  assert.equal(run('JSON.stringify([syncKeys(),health,profile.stars,directory,profile.imports,globalKeys,queue])'),before);
  run('go("movies")');assert.match(run('services.panel()'),/Open Flixtor VIP/);
  run('libraryTab="services";go("library")');assert.match(run('services.panel()'),/Open Flixtor VIP/);
  run('syncAction("saveCloud")');await submit();
  assert.doesNotMatch(JSON.stringify(requests),/flixtor|services/i);
  assert.deepEqual(JSON.parse(requests.at(-1).body),[{channel_key:fixtureChannel.key}]);
});
test('services are per profile, disabled in Kids mode, removable and never fetched',async()=>{
  const {run,submit,requests}=fixture();
  run('go("movies"); services.add(true)');await submit();
  run('const original=profile; profile=newProfile("Other")');
  assert.doesNotMatch(run('services.panel()'),/flixtor/i);
  run('profile=original;config.kids=true;viewPrefs()');
  assert.equal(run('services.panel()'),'');
  assert.equal(run('services.canOpen("flixtor.vip","https://flixtor.vip/")'),false);
  assert.equal(run('document.querySelector(\'nav [data-go="movies"]\').hidden'),true);
  run('config.kids=false;services.remove("flixtor.vip")');
  assert.equal(run('profile.services.length'),1);
  await submit();
  assert.equal(run('profile.services.length'),0);assert.equal(requests.length,0);
});
test('only plain website home domains are accepted, including after local storage changes',()=>{
  const {run}=fixture();
  assert.equal(run('services.domain("HTTPS://www.Flixtor.VIP/")'),'flixtor.vip');
  for(const bad of ['javascript:alert(1)','http://example.org','https://user:pass@example.org','https://example.org/path','example.org?key=secret',
    'example.org#login','example.org:999','127.0.0.1','example.local','example.org" onload="alert(1)','foo..com','example.org\\path','https://example.org//']){
    assert.equal(run('services.domain('+JSON.stringify(bad)+')'),'',bad);
  }
  run('profile.services=["javascript:bad","https://user:pass@example.org","example.org?token=private"]');
  assert.doesNotMatch(run('services.panel()'),/href=|javascript:|pass@|token=/i);
});
test('movie and series shelves separate real category metadata and exclude private sources',()=>{
  const {run}=fixture();
  run("const item={...selected,group:'Movies;Drama'}");
  assert.equal(run('services.channelMatches(item,"movies")'),true);
  assert.equal(run('services.channelMatches(item,"series")'),false);
  assert.equal(run('services.channelMatches({...item,group:"Entertainment;Series"},"series")'),true);
  assert.equal(run('services.channelMatches({...item,private:true},"movies")'),false);
  run('go("series");selected=undefined;assemble()');
  assert.equal(run('scope'),'series');
});
test('homepage import offers the shortcut without adding a stream or sending a network request',async()=>{
  const {run,submit,requests}=fixture();
  assert.equal(run('services.offerHomepage("https://flixtor.vip/")'),true);
  await submit();
  assert.equal(run('profile.imports.length'),1);
  assert.equal(run('profile.services[0]'),'flixtor.vip');
  assert.equal(run('services.offerHomepage("https://flixtor.vip.example.org/")'),false);
  assert.equal(requests.length,0);
});
