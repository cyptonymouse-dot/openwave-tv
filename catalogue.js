'use strict';
// Match a regional copy only by its complete TVG ID, including feed edition.
// Keep the original channel_key in Supabase, including on source updates.
const publicKey=k=>typeof k==='string'&&/^id:[A-Za-z0-9._+@-]{1,180}\|(?:[a-z]{2})?$/.test(k);
const canonical=k=>publicKey(k)?k.split('|')[0]+'|':k;
const regionCode=k=>/^[a-z]{2}$/.test(k)?k:'';
function savedJSON(key,fallback){
  try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
function fromGroup(c){
  const code=(c.id.match(/\.([a-z]{2})(?:@|$)/i)?.[1]||'').toLowerCase();
  return {key:canonical(c.key),id:c.id,name:c.name,logo:clean(c.logo),group:c.group||'General',
    cc:regionCode(c.country)||(code==='uk'?'gb':code),langs:[],urls:c.urls.map(clean).filter(Boolean),
    extra:[],options:Object.fromEntries(c.optionsByUrl)};
}
const oldState=savedJSON('openwave_v1',{});
const previousLinks=new Map(savedJSON('openwave_good_links_v1',[]).filter(x=>x&&Date.now()-x.time<30*DAY)
  .map(r=>[canonical(r.key),{ok:true,signature:r.hash,at:r.time}]));
function firstProfile(){
  const p=newProfile('Local');
  const oldImports=new Map();
  for(const row of groupChannels(safeRows(oldState.customChannels||[]))){
    const c=fromGroup(row);
    if(!c.urls.length)continue;
    const key='custom:'+crypto.randomUUID();
    oldImports.set(row.key,key);
    p.imports.push({...c,key,id:'',cc:'',private:true});
  }
  const mapKey=k=>oldImports.get(k)||canonical(k);
  p.stars=unique((oldState.favorites||[]).filter(k=>typeof k==='string').map(mapKey));
  for(const [k,v] of Object.entries(oldState.alternates||{})){
    if(!Array.isArray(v))continue;
    const key=mapKey(k);
    p.alternates[key]=unique([...(p.alternates[key]||[]),...v.map(clean).filter(Boolean)]);
  }
  return p;
}
// A cache from the earlier player can restore discontinued entries. Never send
// those URLs to the directory, to a suggestion or to an account backup.
function recoveredChannels(){
  const wanted=new Set((oldState.favorites||[]).map(canonical)),found=new Map();
  if(!wanted.size)return found;
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(!k?.startsWith('openwave_playlist_'))continue;
      const code=regionCode(k.slice('openwave_playlist_'.length));
      const rows=safeRows(parseM3U(localStorage.getItem(k)||'','Saved playlist',code));
      for(const item of groupChannels(rows.filter(x=>wanted.has(canonical(channelKey(x)))))){
        const c=fromGroup(item);
        found.set(c.key,{...c,recovered:true});
      }
    }
  }catch{}
  return found;
}
const recovered=recoveredChannels();
let snapshot=[],world=[],regional=[],globalRows=new Map(),catalogueKeys=new Set();
const completeId=c=>!!c&&!c.private&&!c.recovered&&publicKey(c.key)&&catalogueKeys.has(c.key);
function mergePublic(c,other,prefer=false){
  if(!other)return {...c,urls:[...c.urls],extra:[...c.extra]};
  const urls=unique(prefer?[...other.urls,...c.urls]:c.urls);
  const extra=unique([...c.extra,...other.urls,...other.extra]).filter(u=>!urls.includes(u)&&/^https:\/\//i.test(u));
  return {...c,urls,extra,logo:c.logo||other.logo,langs:c.langs.length?c.langs:other.langs,
    cc:c.cc||other.cc,group:c.group==='General'?other.group:c.group,options:{...other.options,...c.options}};
}
function sharedChannel(row){
  const key=canonical(row.channel_key);
  const id=publicKey(key)?key.slice(3,-1):'';
  const urls=unique([row.stream_url,...(Array.isArray(row.stream_urls)?row.stream_urls:[])].map(clean).filter(Boolean));
  const c={key,id,name:row.name,group:row.category||'Global',cc:regionCode(row.country),langs:[],urls,extra:[],logo:clean(row.logo)};
  return urls.length&&typeof key==='string'&&typeof row.name==='string'&&safeRows([c]).length?c:null;
}
function assemble(){
  const map=new Map(snapshot.map(c=>[c.key,c]));
  for(const c of world){
    const old=map.get(c.key);
    const merged=mergePublic(c,c.id?old:null);
    // Do not promote known restricted locations as automatic backups.
    if(old&&/\[(geo-blocked|offline|expired)\]/i.test(old.name))merged.extra=old.extra.filter(u=>!merged.urls.includes(u));
    map.set(c.key,merged);
  }
  for(const c of regional){
    const base=map.get(c.key);
    if(!base||!base.urls.length)map.set(c.key,mergePublic(c,base));
    else if(c.id&&base.group==='General'&&c.group!=='General'&&!/\[(geo-blocked|offline|expired)\]/i.test(c.name))map.set(c.key,{...mergePublic(base,c),group:c.group});
    else if(c.id&&!/\[(geo-blocked|offline|expired)\]/i.test(c.name))map.set(c.key,mergePublic(base,c));
  }
  for(const [key,c] of map){
    if(!c.urls.length&&!c.extra.length)map.delete(key);
    else if(!c.urls.length)map.set(key,{...c,urls:c.extra.slice(0,1),extra:c.extra.slice(1)});
  }
  catalogueKeys=new Set(map.keys());
  for(const [key,r] of globalRows){
    const c=sharedChannel(r);
    if(c)map.set(key,map.has(key)?mergePublic(map.get(key),c,true):c);
  }
  const rank=new Map(homeIds.map((x,i)=>[x,i]));
  directory=Array.from(map.values()).sort((a,b)=>(rank.get(a.id)??100)-(rank.get(b.id)??100));
  globalKeys=[...globalRows.keys()].filter(key=>map.has(key));
  rebuild();
  if(selected&&lookup.has(selected.key)){
    selected=lookup.get(selected.key);
    if(player.phase==='idle')ordered=linkList(selected);
    else ordered=unique([...ordered,...linkList(selected)]);
    updateTitle();
  }
  viewPrefs();tabs();list(false);
  if(!selected&&directory.length)watch(directory.find(kidAllowed),false);
  programmeCards();drawAdminRows();
  if(scope==='library')drawLibrary();
  if(services.isShelf(scope))services.drawRows();
  if(scope==='home')hub.liveRow();
  if(scope==='guide')drawGuide();
}
async function bundledDirectory(){
  const res=await fetch('./playlists/catalogue.json.gz',{signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Cannot load directory.');
  const bytes=new Uint8Array(await res.arrayBuffer());
  const buf=new Blob([bytes]).stream();
  const data=await new Response(bytes[0]===31&&bytes[1]===139?buf.pipeThrough(new DecompressionStream('gzip')):buf).json();
  languages=data.languages;snapshot=data.channels;
}
async function liveDirectory(refresh){
  const res=await fetch('https://iptv-org.github.io/iptv/index.m3u',{credentials:'omit',cache:refresh?'reload':'default',signal:AbortSignal.timeout(14000)});
  if(!res.ok)throw Error('Cannot load the worldwide playlist.');
  const items=groupChannels(safeRows(parseM3U(await res.text()))).map(fromGroup);
  if(!items.length)throw Error('Empty playlist.');
  world=items;
}
async function bundledLists(){
  const res=await fetch('./playlists/source-index.json',{signal:AbortSignal.timeout(10000)});
  if(!res.ok)return;
  const paths=Object.keys(await res.json()).filter(p=>/^(?:categories\/)?[a-z]+\.m3u$/.test(p));
  const rows=await Promise.allSettled(paths.map(async p=>{
    const list=await fetch('./playlists/'+p,{signal:AbortSignal.timeout(10000)});
    if(!list.ok)throw Error();
    const cc=regionCode(p.split('.')[0]);
    return groupChannels(safeRows(parseM3U(await list.text(),'Bundled',cc))).map(fromGroup);
  }));
  regional=rows.flatMap(r=>r.status==='fulfilled'?r.value:[]);
}
let booting=false;
async function boot(refresh=false){
  if(booting)return;
  booting=true;viewPrefs();
  try{
    const sources=refresh?[liveDirectory(true),reloadGlobal(),bundledLists()]:[bundledDirectory(),reloadGlobal(),liveDirectory(false),bundledLists()];
    let first=false;
    const results=await Promise.allSettled(sources.map(async task=>{
      await task;
      if(!first&&(snapshot.length||world.length)){first=true;assemble()}
    }));
    // An individual source failure leaves other directory sources usable.
    assemble();daily();
    if(!directory.length)throw Error();
    if(refresh)toast(results[0].status==='fulfilled'?'Channel directory refreshed.':'Worldwide feed unavailable. Kept the saved directory.');
  }catch(err){
    if(!directory.length)$('rows').innerHTML=noResults('Channel data could not load. Try Refresh.')+btn('refresh','Refresh');
    else toast('Refresh incomplete. Your channels are still available.');
  }finally{booting=false}
}

