// OpenWave TV playback, playlist and VLC helpers.
'use strict';
// Keep a single, validated URL per M3U line. Never treat playlist data as code.
function clean(value) {
  if (typeof value !== 'string') return '';
  const input=value.trim();
  if (!/^https?:\/\//i.test(input) || /[\x00-\x1f\x7f\u0085\u2028\u2029\\]/.test(input)) return '';
  try {
    const url=new URL(input);
    if (!url.hostname || url.username || url.password) return '';
    return input;
  } catch { return ''; }
}

// VLC-only metadata, scoped to a single URL. Discard cookies, commands and unknown directives.
function vlcOption(line) {
  if (typeof line!=='string' || line.length>512 || /[^\x20-\x7e]|%0[ad]/i.test(line)) return '';
  const option=line.match(/^#EXTVLCOPT:(http-user-agent|http-referrer|network-caching)=(.+)$/i);
  if (!option) return '';
  const key=option[1].toLowerCase(), value=option[2].trim();
  if (key==='http-user-agent' && !/^[A-Za-z0-9][A-Za-z0-9 ._()/;,:+\-]{0,255}$/.test(value)) return '';
  if (key==='http-referrer' && (!clean(value) || /[?#\s"<>]/.test(value))) return '';
  if (key==='network-caching' && (!/^\d{3,4}$/.test(value) || +value<100 || +value>5000)) return '';
  return '#EXTVLCOPT:'+key+'='+value;
}

function parseM3U(text, origin='Public playlist', code='') {
  const rows=[];
  let meta=null, options=new Map();
  for (const raw of text.replace(/^\uFEFF/,'').split(/\r?\n/)) {
    const line=raw.trim();
    if (line.startsWith('#EXTINF:')) {
      const fields=Object.fromEntries([...line.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
      const name=line.slice(line.lastIndexOf(',')+1).trim() || fields['tvg-id'] || 'Unnamed channel';
      meta={name,id:fields['tvg-id']||'',logo:fields['tvg-logo']||'',group:fields['group-title']||'General'};
      options.clear();
    } else if (/^#EXTVLCOPT:/i.test(line)) {
      const safe=vlcOption(line);
      if (safe) options.set(safe.split('=')[0],safe);
    } else if (line && !line.startsWith('#')) {
      const url=clean(line);
      if (url) {
        const row={...(meta||{name:'Unnamed channel',id:'',logo:'',group:'General'}),country:code,source:origin,url};
        if (options.size) row.vlc=[...options.values()];
        rows.push(row);
      }
      meta=null;
      options.clear();
    }
  }
  return rows;
}
function channelKey(c){return (c.id?'id:'+c.id:'name:'+c.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-'))+'|'+(c.country||'')}
const adultPattern=/(?:^|[^a-z0-9])(?:adult|xxx|porn|porno|pornography|erotic|erotica|sex|sexy|18\+|18plus|nsfw|playboy|hustler|brazzers|penthouse|redlight|red light|babes|nude|nudity)(?:$|[^a-z0-9])/i;
function safeRows(rows){return rows.filter(c=>!adultPattern.test([c.name,c.id,c.group].join(' ')))}
function groupChannels(rows) {
  const map=new Map();
  for (const row of rows) {
    if (!row.url) continue;
    const key=channelKey(row);
    let item=map.get(key);
    if (!item) {
      item={...row,key,urls:[],optionsByUrl:new Map()};
      map.set(key,item);
    }
    if (!item.urls.includes(row.url)) item.urls.push(row.url);
    if (Array.isArray(row.vlc)) item.optionsByUrl.set(row.url,row.vlc);
    if (!item.logo && row.logo) item.logo=row.logo;
  }
  return [...map.values()];
}
function hlsFailure(data) {
  const detail=String(data.details||'');
  const status=Number(data.response?.code || data.networkDetails?.status || 0);
  if (data.type==='keySystemError' || /decrypt/i.test(detail))
    return {message:'This stream requires protected playback.'};
  if (/^(manifest|level)Parsing/i.test(detail)) return {message:'The server returned an invalid channel playlist.'};
  if (data.type==='mediaError' || /codec|parsing|mux/i.test(detail))
    return {message:'The browser could not decode this stream.'};
  if (data.type!=='networkError') return {message:'The player could not start this stream.'};
  const part=/^frag/.test(detail)?'video segment':/^key/.test(detail)?'playback key':
    /^audio/.test(detail)?'audio track':/^level/.test(detail)?'quality playlist':'channel playlist';
  if (status===401 || status===403) return {message:'The provider refused access to the '+part+' (HTTP '+status+').'};
  if (status===404 || status===410) return {message:'The '+part+' was not found (HTTP '+status+').'};
  if (status===429) return {message:'The provider is limiting requests. Please try again later.'};
  if (/timeout/i.test(detail)) return {message:'The '+part+' timed out.',retry:true};
  if (status>=400) return {message:'Could not load the '+part+' (HTTP '+status+').',retry:status===408 || status>=500};
  return {message:'Could not load the '+part+'. The server may be offline or may restrict browser playback.',retry:true};
}

function androidVlc(input) {
  if (!/Android/i.test(navigator.userAgent || '') || !clean(input)) return '';
  const source=new URL(input);
  source.hash='';
  // Fragments are reserved for the fixed Android intent fields.
  return 'intent://'+source.host+source.pathname+source.search+
    '#Intent;scheme='+source.protocol.slice(0,-1)+';action=android.intent.action.VIEW;type=video%2F*;package=org.videolan.vlc;end';
}

function vlcPlaylist(urls, name, optionsByUrl=new Map()) {
  const title=String(name||'OpenWave TV').replace(/[\x00-\x1f\x7f\u0085\u2028\u2029",]/g,' ').slice(0,120);
  const lines=['#EXTM3U'];
  const list=[...new Set(urls.map(clean).filter(Boolean))];
  list.forEach((url,i)=>{
    lines.push('#EXTINF:-1,'+title+(list.length>1?' — Source '+(i+1):''));
    for (const line of optionsByUrl.get(url)||[]) {
      const safe=vlcOption(line);
      if (safe) lines.push(safe);
    }
    lines.push(url);
  });
  return lines.join('\n')+'\n';
}


// The foreground player and the optional muted tester never share a video element.
let loadingHls;
function loadHls() {
  if(window.Hls) return Promise.resolve(window.Hls);
  if(!loadingHls)loadingHls=new Promise(resolve=>{
    const script=document.createElement('script');
    const finish=()=>{ clearTimeout(timer); resolve(window.Hls); if(!window.Hls)loadingHls=null; };
    const timer=setTimeout(finish,7500);
    script.src='https://cdn.jsdelivr.net/npm/hls.js@1.6.13/dist/hls.min.js';
    script.onload=script.onerror=finish;
    document.head.append(script);
  });
  return loadingHls;
}
class ChannelPlayer {
  constructor(video,event,test=false){
    this.video=video; this.event=event; this.test=test; this.version=0;
    this.links=[]; this.index=0; this.phase='idle'; this.preference='auto';
  }
  detach(){
    this.version++;
    clearTimeout(this.timer);
    const v=this.video;
    v.onplaying=v.onwaiting=v.onended=v.onerror=v.ontimeupdate=v.onloadedmetadata=v.onseeked=null;
    if(this.engine){const h=this.engine;this.engine=null;h.destroy()}
    v.pause(); v.removeAttribute('src'); v.load();
  }
  stop(){ this.detach(); this.phase='idle'; this.links=[]; this.index=0; }
  get url(){return this.links[this.index]||''}
  signal(phase,message=''){ this.phase=phase; this.event(phase,message,this); }
  start(links,auto=true,first=0,quality='auto'){
    this.links=[...new Set(links.map(clean).filter(Boolean))];
    this.auto=auto; this.preference=quality;
    this.attempted=new Set(); this.index=first>=this.links.length?0:first;
    this.attempt(this.index);
  }
  quality(value){
    this.preference=value;
    const h=this.engine;
    if(!h?.levels?.length)return;
    const levels=h.levels.map((q,i)=>({height:q.height,i})).sort((a,b)=>a.height-b.height);
    const choice=levels.filter(q=>q.height<=Number(value)).at(-1)||levels[0];
    h.autoLevelCapping=-1;
    if(value==='auto')h.currentLevel=-1;
    else if(value==='saver'){
      h.autoLevelCapping=(levels.filter(q=>q.height<=480).at(-1)||levels[0]).i;
      h.currentLevel=-1;
    }else h.currentLevel=choice.i;
  }
  async attempt(index,retried=false){
    this.detach();
    const version=this.version,v=this.video,valid=()=>version===this.version;
    this.index=index;this.attempted.add(index);
    const url=this.url;
    const fail=problem=>{
      if(!valid())return;
      const offline=navigator.onLine===false;
      this.detach();
      const ticket=this.version;
      if(problem.unsupported || offline){
        this.signal('unknown',offline?'You appear to be offline.':problem.message);return;
      }
      if(problem.retry&&!retried){
        this.signal('retrying',problem.message+' Retrying once…');
        this.timer=setTimeout(()=>{if(ticket===this.version)this.attempt(index,true)},1200);return;
      }
      const other=this.links.findIndex((_,i)=>!this.attempted.has(i));
      if(other>=0&&this.auto){
        queueMicrotask(()=>{if(ticket===this.version)this.attempt(other)});
      }else this.signal(other>=0?'incomplete':'failed',problem.message+(this.attempted.size>1?' Tried '+this.attempted.size+' links.':''));
    };
    this.signal('loading',(retried?'Retrying':'Connecting to')+' link '+(index+1)+' of '+this.links.length+'…');
    if(!url)return fail({message:'No usable link found.'});
    if(/^http:\/\//i.test(url))return fail({message:'HTTP stream. Try a secure link or open the playlist in VLC.'});
    let baseline=null,started=false,verified=false;
    const timeout=(t,message)=>{clearTimeout(this.timer);this.timer=setTimeout(()=>fail({message,retry:true}),t)};
    timeout(16000,'The stream took too long to start.');
    v.onerror=()=>{
      if(!v.error||v.error.code===1)return;
      fail(v.error.code===2?{message:'Media connection interrupted.',retry:true}:{message:'This browser could not decode the stream.'});
    };
    v.onplaying=()=>{
      if(!valid()||v.paused||v.readyState<2)return;
      started=true;clearTimeout(this.timer);
      if(baseline===null)baseline=v.currentTime;
      if(!verified&&this.test)timeout(15500,'Playback did not advance.');
      this.signal(verified?'verified':'playing');
    };
    v.onseeked=()=>{if(!verified)baseline=v.currentTime};
    v.ontimeupdate=()=>{
      if(!valid()||verified||!started||v.paused||v.seeking||!v.videoWidth||baseline===null)return;
      if(v.currentTime<baseline)baseline=v.currentTime;
      if(v.currentTime-baseline>=4){
        verified=true;clearTimeout(this.timer);this.signal('verified');
      }
    };
    v.onwaiting=()=>{
      if(!valid()||!started||v.paused||v.seeking)return;
      clearTimeout(this.timer);
      this.timer=setTimeout(()=>{if(valid()&&!v.paused&&!v.seeking&&v.readyState<3)fail({message:'Playback stalled.',retry:true})},16000);
    };
    v.onended=()=>{if(valid())this.signal(verified?'ended':'incomplete','This stream ended.')};
    const play=()=>{if(valid())v.play().catch(error=>{
      if(!valid()||error.name==='AbortError')return;
      if(error.name==='NotAllowedError'){
        clearTimeout(this.timer);
        this.signal(this.test?'unknown':'gesture','Press play to start the video.');
      }else fail({message:'Unable to start this stream.'});
    })};
    try{
      const hls=/\.m3u8(?:[?#]|$)|\/manifest(?:[?#]|$)/i.test(url);
      if(hls){
        const H=await loadHls();
        if(!valid())return;
        if(H?.isSupported()){
          const engine=this.engine=new H({enableWorker:true,lowLatencyMode:true,maxBufferLength:this.test?6:20,
            ...(this.preference==='saver'||this.test?{startLevel:0}:{})});
          engine.on(H.Events.MANIFEST_PARSED,()=>{
            if(!valid())return;
            this.quality(this.test?'saver':this.preference);play();
          });
          engine.on(H.Events.ERROR,(_,data)=>{if(valid()&&data.fatal)fail(hlsFailure(data))});
          engine.loadSource(url);
          if(valid())engine.attachMedia(v);
          return;
        }else if(!v.canPlayType('application/vnd.apple.mpegurl')){
          return fail({message:'The HLS player is unavailable on this device. Try VLC.',unsupported:true});
        }
      }
      if(!valid())return;
      v.src=url;play();
    }catch{fail({message:'Unable to initialise the player.',unsupported:true})}
  }
}

function runCheck(links,signal,report=()=>{}){
  if(signal.aborted)return Promise.resolve({phase:'cancelled'});
  return new Promise(resolve=>{
    const v=document.createElement('video');
    v.playsInline=true;v.muted=true;v.setAttribute('aria-hidden','true');
    v.className='probe';document.body.append(v);
    const test=new ChannelPlayer(v,(phase,message)=>{
      report(phase,message);
      if(['failed','incomplete','verified','unknown'].includes(phase))finish(phase,message);
    },true);
    const abort=()=>finish('cancelled');
    const timeout=setTimeout(()=>finish('unknown','Time limit reached before the check finished.'),90000);
    function finish(phase,message){
      const url=test.url;
      clearTimeout(timeout);signal.removeEventListener('abort',abort);test.stop();v.remove();
      resolve({url,phase,message});
    }
    signal.addEventListener('abort',abort,{once:true});
    test.start(links);
  });
}
const DAY=86400000;
function statusFor(record,now=Date.now()){
  if(!record || now-record.at>DAY)return 'unverified';
  if(record.ok)return 'working';
  return record.fails>=2?'unavailable':'unstable';
}
function observation(previous,ok,detail,signature,at=Date.now()){
  const recent=previous&&at-previous.at<=DAY;
  return {at,ok,detail,signature:ok?signature:'',fails:ok?0:recent?previous.fails+1:1};
}
async function urlFingerprint(url){
  if(!window.crypto?.subtle)return '';
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(url));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
