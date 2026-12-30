'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unique=items=>[...new Set(items)];
const fmt=n=>n.toLocaleString('en-US');
const instant=t=>new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const clock=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const btn=(what,label,id='',kind='btn',ico='')=>'<button class="'+kind+'" data-do="'+what+'" data-id="'+esc(id)+'">'+(ico?icon(ico):'')+label+'</button>';
const field=(label,control)=>'<label class="field"><span>'+label+'</span>'+control+'</label>';
const options=(list,selected)=>list.map(([k,label])=>'<option value="'+esc(k)+'"'+(String(k)===String(selected)?' selected':'')+'>'+esc(label)+'</option>').join('');
const tick=(id,label,on)=>'<label class="tick"><input type="checkbox" id="'+id+'" '+(on?'checked':'')+'>'+label+'</label>';
const sign=(c,what)=>btn(what,'',c.key,'icon','right');
const KEY='openwave_live_v2.';
function read(key,fallback){try{return JSON.parse(localStorage.getItem(KEY+key))??fallback}catch{return fallback}}
let toastId;
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastId);toastId=setTimeout(()=>$('toast').hidden=true,3800)}
function put(key,value){try{localStorage.setItem(KEY+key,JSON.stringify(value));return true}catch{toast('Browser storage is full or unavailable. Changes will last for this session.');return false}}
function modal(title,body){
  $('dialogTitle').textContent=title;$('dialogBody').innerHTML=body;$('dialogBody').scrollTop=0;
  if(!$('dialog').open)$('dialog').showModal();
}
function closeModal(){if($('dialog').open)$('dialog').close()}
function form(title,fields,label,submit){
  modal(title,'<form id="form">'+fields+'<div id="formStatus" role="status"></div><div class="formEnd">'+
    '<button type="button" class="btn" data-do="close">Cancel</button><button type="submit" class="btn primary">'+label+'</button></div></form>');
  const form=$('form'),note=$('formStatus');
  form.onsubmit=async e=>{
    e.preventDefault();if(form.busy)return;
    form.busy=true;note.textContent='';
    try{await submit(note)}catch(err){note.className='bad';note.textContent=err.message||'Could not complete this action.'}finally{form.busy=false}
  };
}
const homeIds=['FINTECHTV.us@HD','BloombergOriginals.us@SD','ReutersTV.us@SD','YahooFinance.us@SD','CNBCArabiya.ae@SD','BBCNews.uk@UKHD','AlJazeera.qa@English','WildEarth.za@SD','RedBullTV.at@EUMENA','FIFAPlus.uk@English','SchwabNetwork.us@SD','DeFianceMedia.pr@SD','CNBCTV18.in@SD','AlArabiyaBusiness.ae@SD','NDTVProfit.in@SD','TalentTV.lk@HD','HiruTV.lk@SD','DW.de@English'];
const guides=[
 ['WildEarth.za@SD','leopard','Wild Encounters','Safari at Dawn','Inside the Pride','The Waterhole'],
 ['RedBullTV.at@EUMENA','surf','Chasing Waves','Beyond the Break','Big Sky','Into the Blue'],
 ['BloombergOriginals.us@SD','stocks','Market Movers','The Global Close','New Money','Future Cities'],
 ['FIFAPlus.uk@English','ball','Matchday Live','Inside the Game','Road to the Cup','The Final Whistle'],
 ['FINTECHTV.us@HD','dubai','Global Markets','The Fintech Brief','New Horizons','The Opening Bell'],
 ['ReutersTV.us@SD','stocks','World Report','The Daily Briefing','Around the World','Business Update'],
 ['BBCNews.uk@UKHD','dubai','Newsroom','The World Today','News Review','Live Bulletin'],
 ['YahooFinance.us@SD','stocks','Market Watch','Company Outlook','Closing Trades','Trading Floor']
];
const genres=[['All',null],['Business & Finance',/Business|Finance/i],['News',/News/i],['Sports',/Sport/i],['Movies',/Movies?|Classic|Comedy/i],['Kids',/Kids|Family|Animation/i],['Discovery',/Outdoor|Documentary|Science|Education|Travel|Culture|Nature/i],['Music',/Music/i],['Entertainment',/Entertainment/i],['Education',/Education/i],['Classic Movies',/Classic/i],['Comedy',/Comedy/i],['Cartoons',/Animation/i],['Kids TV',/Kids/i],['Family',/Family/i],['Wildlife',/Outdoor|Nature/i],['Documentaries',/Documentary/i],['Science',/Science/i],['Travel',/Travel/i],['History & Culture',/Culture|History/i]];
const palette={'FINTECHTV':['#133f61','white','<i class="ft">F</i>'],'BloombergOriginals':['#020306','white','<b class="bb">B</b>'],'BloombergTV':['#020306','white','<b class="bb">B</b>'],'ReutersTV':['#fff','#fc6708','<i class="reuters"></i>'],'YahooFinance':['#6605bd','#fff','<b class="yahoo">y!</b>'],'BBCNews':['#b7182a','white','<b class="bbc">BBC</b>'],'CNBCArabiya':['#f7f9fc','#162035','<i class="nbc"></i>'],'CNBCTV18':['#f7f9fc','#162035','<i class="nbc"></i>'],'WildEarth':['#25422e','#e7d690','WE'],'FIFAPlus':['#084aaf','#fff','F+'],'DW':['white','#1b375c','DW'],'RedBullTV':['#18275d','#fff','RB'],'SchwabNetwork':['#0584ad','white','S']};
const regions=new Intl.DisplayNames(['en'],{type:'region'}),countryCache=new Map();
const country=c=>{if(!c.cc)return 'Worldwide';if(!countryCache.has(c.cc))countryCache.set(c.cc,regions.of(c.cc.toUpperCase()));return countryCache.get(c.cc)};
const shortCountry=c=>({us:'USA',gb:'UK',ae:'UAE'}[c.cc]||country(c));
const language=c=>c.langs.map(code=>languages[code]||code).join(', ');
const group=c=>({Business:'Business & Finance',Undefined:'Live TV'}[c.group.split(';')[0]]||c.group.split(';')[0]);
const label=c=>c.name.replace(/\s+\(\d+p\)/i,'').replace(/\s+\[.*?\]/g,'').trim();
const res=c=>Number(c.name.match(/\((\d+)p\)/i)?.[1]||0);
const art=c=>guides.find(g=>g[0]===c.id)?.[1]||(/Business/.test(c.group)?'stocks':/Sport/.test(c.group)?'ball':/Nature|Outdoor|Documentary/.test(c.group)?'leopard':/Travel|Kids/.test(c.group)?'surf':'dubai');
function logo(c){
  const key=c.id.split('.')[0],style=Object.hasOwn(palette,key)?palette[key]:null;
  if(style)return '<span class="logo" style="background:'+style[0]+';color:'+style[1]+'">'+style[2]+'</span>';
  return '<span class="logo">'+esc(label(c).slice(0,2).toUpperCase())+(c.logo?.startsWith('https://')?'<img loading="lazy" alt="" referrerpolicy="no-referrer" src="'+esc(c.logo)+'">':'')+'</span>';
}
document.addEventListener('error',e=>{if(e.target?.tagName==='IMG'&&e.target.closest('.logo'))e.target.remove()},true);
const newProfile=name=>({name,stars:[],history:[],lists:[],imports:[],services:[],watchlist:[],alternates:{},saveHistory:true});
const config=read('config',null)||{theme:'dark',profiles:[firstProfile()],index:0,auto:oldState.autoNext!==false,quality:'auto',daily:false,kids:false};
let profile=config.profiles[config.index];
let globalKeys=[],edits=read('edits',{}),queue=[],health=read('health',{}),reminders=read('reminders',[]);
let directory=[],languages={},lookup=new Map(),byId=new Map(),selected,tab='all',genre='All',scope='watch',results=[],shown=0;
let filter={cc:'',lang:'',working:false},libraryTab='stars',adminFilter='all',adminSearch='',adminPage=0,guideOffset=0,tvMode=false;
const save=()=>put('config',config);
const linkList=c=>unique([...(profile.alternates[c.key]||[]),...(authorised()&&edits[c.key]?[edits[c.key]]:[]),...c.urls,...c.extra].map(clean).filter(Boolean));
const kidAllowed=c=>!config.kids||(!c.private&&/Kids|Family|Animation/i.test(c.group));
const visibleChannel=c=>c&&kidAllowed(c);
function rebuild(){
  lookup=new Map([...recovered,...[...directory,...profile.imports].map(c=>[c.key,c])]);
  byId=new Map(directory.filter(c=>c.id).map(c=>[c.id,c]));
}
function viewPrefs(){
  document.documentElement.dataset.theme=config.theme;
  $('avatar').textContent=profile.name.slice(0,1).toUpperCase();$('avatar').title=profile.name+' · Profiles';
  document.querySelector('nav [data-go="movies"]').hidden=config.kids;
  document.querySelector('nav [data-go="home"]').hidden=config.kids;
  document.querySelector('nav [data-go="guide"]').hidden=!config.kids;
  document.querySelector('nav [data-go="admin"]').hidden=!authorised();accountButton();publishControls();
  document.querySelector('[data-do="import"]').hidden=config.kids;
}
function healthOf(c){return statusFor(health[c.key])}
const names={working:'Working',unstable:'Unstable',unavailable:'Unavailable',unverified:'Unverified',checking:'Checking'};
let checking=null,batch=null;
function badge(c,mini=false){
  const r=health[c.key],s=checking===c.key?'checking':healthOf(c);
  const title=names[s]+(r?' · '+instant(r.at)+' · '+r.detail:' · No recent check');
  return '<span class="state '+s+'" title="'+esc(title)+'" aria-label="'+esc(title)+'"><span class="dot"></span>'+(mini?'':names[s])+'</span>';
}
function star(c){
  const yes=profile.stars.includes(c.key);
  return '<button class="icon '+(yes?'starred':'')+'" data-do="star" data-id="'+esc(c.key)+'" aria-label="'+(yes?'Remove ':'Favourite ')+esc(label(c))+'" aria-pressed="'+yes+'">'+icon('star')+'</button>';
}
function row(c){
  const r=res(c);
  return '<div class="row '+(c.key===selected?.key?'selected':'')+'" data-key="'+esc(c.key)+'"><button class="rowBtn" data-do="watch" data-id="'+esc(c.key)+'">'+logo(c)+
    '<span class="rowText"><strong>'+esc(label(c))+'</strong><span>'+esc(group(c))+' · '+esc(shortCountry(c))+'</span></span>'+
    '<span class="statusKey">'+(r?'<span class="hd" title="Listed resolution">'+r+'p</span>':'')+badge(c,true)+'</span></button>'+star(c)+'</div>';
}
const noResults=msg=>'<div class="empty">'+msg+'</div>';
const switches=(list,action,value)=>list.map(([k,l])=>'<button data-do="'+action+'" data-id="'+esc(k)+'" aria-pressed="'+(k===value)+'" class="'+(k===value?'on':'')+'">'+l+'</button>').join('');
function tabs(){
  $('tabs').innerHTML=switches([['all','All channels'],['stars','My Favourites'],['global','Global Favourites']],'tab',tab);
  $('genres').innerHTML=genres.slice(0,10).filter(([g])=>!config.kids||['All','Kids'].includes(g)).map(([g])=>btn('genre',esc(g),g,'chip '+(genre===g?'on':''))).join('');
  $('search').placeholder={all:'Search all channels',stars:'Search My Favourites',global:'Search Global Favourites'}[tab];
  $('search').setAttribute('aria-label',$('search').placeholder);
}
function matches(c,q){
  if(!q)return true;
  return (c.name+' '+c.id+' '+c.group+' '+group(c)+' '+shortCountry(c)+' '+country(c)+' '+language(c)).toLowerCase().includes(q);
}
function list(reset=true){
  if(!directory.length)return;
  const q=$('search').value.toLowerCase().trim();
  const base=tab==='stars'?profile.stars.map(k=>lookup.get(k)):tab==='global'?globalKeys.map(k=>lookup.get(k)):directory;
  const test=genres.find(([g])=>g===genre)?.[1];
  results=base.filter(c=>visibleChannel(c)&&(!test||test.test(c.group))&&(!filter.cc||c.cc===filter.cc)&&(!filter.lang||c.langs.includes(filter.lang))&&(!filter.working||healthOf(c)==='working')&&matches(c,q));
  const chips=[filter.cc&&country({cc:filter.cc}),filter.lang&&languages[filter.lang],filter.working&&'Working only',!genres.slice(0,10).some(([g])=>g===genre)&&genre,config.kids&&'Kids mode'].filter(Boolean);
  $('filterInfo').hidden=!chips.length;$('filterButton').classList.toggle('on',!!chips.length);
  $('filterInfo').innerHTML=esc(chips.join(' · '))+' '+btn('clearFilters','Clear','','textBtn');
  $('count').textContent=fmt(results.length);
  const box=$('rows'),panel=$('directory');
  const scroll=reset?0:box.scrollTop,outerScroll=reset?0:panel.scrollTop;
  const active=box.contains(document.activeElement)?document.activeElement:null;
  const focusId=active?.dataset.id, focusAction=active?.dataset.do;
  const keep=reset?60:Math.max(60,shown);
  box.replaceChildren();shown=0;moreRows(keep);
  if(tab==='global'&&globalError)box.insertAdjacentHTML('afterbegin','<p class="note">'+esc(globalError)+' '+btn('refreshGlobal','Retry','','textBtn')+'</p>');
  if(!results.length&&!(tab==='global'&&globalError))box.innerHTML=noResults(tab==='stars'&&!base.length?'Star a channel to save it here.':filter.working?'No recent passes here. Play a channel or run an admin check.':'No matching channels.')+btn('resetSearch','Show all channels','','textBtn');
  box.scrollTop=scroll;panel.scrollTop=outerScroll;
  if(focusId&&!reset){
    const next=Array.from(box.querySelectorAll('button')).find(b=>b.dataset.id===focusId&&b.dataset.do===focusAction);
    next?.focus({preventScroll:true});
  }
}
function moreRows(n=60){
  const end=Math.min(results.length,shown+n);
  if(end>shown)$('rows').insertAdjacentHTML('beforeend',results.slice(shown,end).map(row).join(''));
  shown=end;
}
// On short landscape screens the panel scrolls with its filters. Elsewhere
// only the inner row list scrolls. Load the next batch from the active scroller.
function loadMoreOnScroll(event){
  const box=event.currentTarget;
  if(box.clientHeight>0&&box.scrollHeight>box.clientHeight&&box.scrollTop+box.clientHeight>=box.scrollHeight-250)moreRows();
}
$('rows').onscroll=$('directory').onscroll=loadMoreOnScroll;
$('search').oninput=()=>list();
function resetFilters(){genre='All';filter={cc:'',lang:'',working:false};$('search').value='';tabs();list()}
function filters(){
  const cc=unique(directory.map(c=>c.cc).filter(Boolean)).map(k=>[k,country({cc:k})]).sort((a,b)=>a[1].localeCompare(b[1]));
  const langs=Object.entries(languages).sort((a,b)=>a[1].localeCompare(b[1]));
  form('Channel filters',field('Country', '<select id="fCountry">'+options([['','Worldwide'],...cc],filter.cc)+'</select>')+
    field('Language','<select id="fLang">'+options([['','All languages'],...langs],filter.lang)+'</select>')+
    field('Category','<select id="fGenre">'+options(genres.filter(([g])=>!config.kids||['All','Kids','Cartoons','Kids TV','Family'].includes(g)).map(([g])=>[g,g]),genre)+'</select>')+
    tick('fWorking','Working channels only',filter.working)+'<div class="legend">'+Object.keys(names).slice(0,4).map(s=>'<span class="state '+s+'"><span class="dot"></span>'+names[s]+'</span>').join('')+'</div>'+
    '<p class="note">Checks apply to this browser for 24 hours. One failed check is unstable. Two failed checks mean unavailable here.</p>',
    'Apply filters',()=>{filter={cc:$('fCountry').value,lang:$('fLang').value,working:$('fWorking').checked};genre=$('fGenre').value;closeModal();tabs();list()});
}

const video=$('video');
const player=new ChannelPlayer(video,mediaEvent);
let playSerial=0,ordered=[],hideTimer;
const playingPhase=()=>['playing','verified'].includes(player.phase);
const activeUrl=()=>player.url||ordered[0]||'';
function setPlayButton(){
  const paused=video.paused;
  $('play').innerHTML=icon(paused?'play':'pause');$('play').setAttribute('aria-label',paused?'Play':'Pause');
  $('mini').hidden=scope==='watch'||(!playingPhase()&&player.phase!=='loading');
  if(selected)$('miniTitle').textContent=(paused?'Paused · ':'Watching · ')+label(selected);
}
function updateTitle(){
  if(!selected)return;
  const c=selected,saved=profile.stars.includes(c.key),links=ordered.length;
  const actual=video.videoHeight&&$('player').classList.contains('started')?video.videoHeight:0;
  const currentProgramme=guideNow(c);
  $('title').textContent=currentProgramme?currentProgramme.title:label(c);$('videoGenre').textContent=currentProgramme?label(c)+' · TV guide':group(c);$('nowTitle').textContent=label(c);
  $('nowSub').textContent=[group(c),shortCountry(c),language(c)].filter(Boolean).join(' · ');
  $('currentLogo').innerHTML=logo(c);
  const b=$('saveNow');b.classList.toggle('starred',saved);b.setAttribute('aria-pressed',String(saved));b.setAttribute('aria-label',saved?'Remove favourite':'Favourite');b.innerHTML=icon('star')+(saved?'Favourited':'Favourite');
  $('links').innerHTML=icon('link')+'Stream links ('+links+')';
  $('resolution').textContent=actual?actual+'p':res(c)?res(c)+'p listed':'';
  publishControls();setPlayButton();
}
function feedback(msg,failed=false){
  const el=$('playMessage');
  el.hidden=!msg;el.className=failed?'bad':'';
  el.innerHTML=esc(msg)+(failed?'<div class="group">'+btn('retry','Retry')+(ordered.length>1?btn('next','Next link'):'')+btn('vlc','VLC playlist (.m3u)')+'</div>':'');
}
async function record(c,ok,detail,url){
  const signature=ok?await urlFingerprint(url):'';
  health[c.key]=observation(health[c.key],ok,detail,signature);
  // Never persist the stream URL in check history.
  // Keep the full report in this tab and bound the copy in browser storage.
  const recent=Object.entries(health);
  const cache=recent.length<=2000?health:Object.fromEntries(recent.sort((a,b)=>b[1].at-a[1].at).slice(0,2000));
  put('health',cache);list(false);
  if(services.isShelf(scope))services.drawRows();if(scope==='home')hub.liveRow();
  if(scope==='admin')drawAdminRows();
}
function mediaEvent(phase,msg,p){
  if(!selected)return;
  const channel=selected;
  if(phase==='loading'||phase==='retrying'){
    $('player').classList.remove('started');feedback(msg);$('player').classList.add('busy');
  }else{
    $('player').classList.remove('busy');
    if(phase==='playing'||phase==='verified'){
      $('player').classList.add('started');
      feedback(p.index||selected.extra.includes(p.url)?'Playing '+(selected.extra.includes(p.url)?'backup ':'')+'link '+(p.index+1)+' of '+p.links.length:'');
      if(phase==='verified'&&p.lastReported!==p.version){
        p.lastReported=p.version;
        record(channel,true,'Played for at least four seconds.',p.url);
        if(profile.saveHistory){
          profile.history=[channel.key,...profile.history.filter(k=>k!==channel.key)].slice(0,50);save();
          if(scope==='library'&&libraryTab==='history')drawLibrary();
        }
      }
    }else{
      $('player').classList.remove('started');
      if(phase==='failed'||phase==='incomplete')record(channel,false,msg,'');
      feedback(msg,['failed','unknown','incomplete'].includes(phase));
    }
  }
  updateTitle();
}
async function watch(c,play=true){
  if(!visibleChannel(c))return;
  const serial=++playSerial;
  player.stop();selected=c;ordered=linkList(c);
  $('player').className='player art '+art(c);feedback('');updateTitle();
  if(scope!=='watch'&&play)go('watch');
  list(false);
  if(play&&innerWidth<970){
    const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    $('player').scrollIntoView({block:'start',behavior:reduce?'instant':'smooth'});
  }
  const r=health[c.key]||previousLinks.get(c.key);
  if(ordered.length>1&&r?.ok&&r.signature&&Date.now()-r.at<30*DAY){
    const hashes=await Promise.all(ordered.map(urlFingerprint));
    if(serial!==playSerial)return;
    const i=hashes.indexOf(r.signature);
    if(i>0&&(config.auto||!c.extra.includes(ordered[i])))ordered.unshift(...ordered.splice(i,1));
  }
  if(serial===playSerial&&play)startLink(0);
}
function startLink(i){
  if(!visibleChannel(selected))return;
  playSerial++;
  player.start(ordered,config.auto,i,config.quality);
}
function stopPlayer(){
  playSerial++;player.stop();$('player').classList.remove('started','busy');feedback('');updateTitle();
}
function togglePlay(){
  if(!selected)return;
  if(playingPhase()||player.phase==='gesture'){
    if(video.paused)video.play().catch(()=>feedback('Use Retry to reconnect.',true));
    else video.pause();
  }else if(['retrying','loading'].includes(player.phase))stopPlayer();
  else startLink(player.index||0);
}
function showTransport(){
  $('player').classList.remove('idle');clearTimeout(hideTimer);
  hideTimer=setTimeout(()=>{if(!video.paused)$('player').classList.add('idle')},3000);
}
$('player').addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTransport()});
video.onclick=()=>{if($('player').classList.contains('idle'))showTransport();else togglePlay()};
video.onpause=video.onplay=()=>{setPlayButton();showTransport()};
video.onresize=updateTitle;
video.onvolumechange=()=>{const muted=video.muted||!video.volume;$('mute').innerHTML=icon(muted?'mute':'volume');$('mute').setAttribute('aria-label',muted?'Unmute':'Mute');$('volume').value=muted?0:video.volume};
$('volume').oninput=e=>{video.muted=false;video.volume=Number(e.target.value)};
function sources(){
  const current=activeUrl();
  const rows=ordered.map((u,i)=>'<div class="entry"><div class="grow"><strong>'+esc(selected.extra.includes(u)?'Backup':'Stream')+' '+(i+1)+(u===current?' · Selected':'')+'</strong><p class="note">'+esc(new URL(u).host)+'</p></div>'+btn('useLink','Play',i,'btn tiny','play')+'</div>').join('');
  modal('Stream links',rows+'<div class="group">'+btn('copy','Copy current URL')+btn('allVlc','All links for VLC')+'</div>'+
    (config.kids?'':btn('alt','Add alternative link','','textBtn','plus'))+
    '<p class="note">Backups match the full channel ID. Added links stay in this profile. Only use streams you are authorised to watch.</p>');
}
function download(body,name,type){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),45000);
}
function vlc(all=false){
  const u=activeUrl();if(!u)return;
  const urls=all?unique([u,...ordered]):[u];
  download(vlcPlaylist(urls,selected.name,new Map(Object.entries(selected.options||{}))),'OpenWave_'+label(selected).replace(/[^A-Za-z0-9_]+/g,'_').slice(0,45)+'.m3u','audio/x-mpegurl;charset=utf-8');
  closeModal();toast('Open the downloaded playlist in VLC.');
}
function more(){
  const url=activeUrl(),intent=androidVlc(url);
  modal('Playback options',badge(selected)+'<p class="note">'+esc(health[selected.key]?.detail||'A stream becomes verified after four seconds of video playback.')+'</p>'+
    tick('pAuto','Automatically try the next link',config.auto)+
    (config.kids?'':'<div class="group">'+btn('addToList','Add to playlist',selected.key,'btn','folder')+(completeId(selected)&&!globalKeys.includes(selected.key)&&!queue.includes(selected.key)?btn('submit','Suggest for Global','','btn','globe'):'')+'</div>')+
    '<div class="group">'+btn('quality','Video quality','','btn','settings')+btn('pip','Picture-in-picture','','btn','pip')+btn('cast','Cast','','btn','cast')+'</div>'+
    '<div class="group">'+btn('sources','Stream links','','btn','link')+btn('copy','Copy URL')+'<a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Open URL</a></div>'+
    '<div class="group">'+btn('vlc','VLC playlist','','btn','cone')+btn('allVlc','All links for VLC')+
    (intent?'<a class="btn" id="externalVLC" href="'+esc(intent)+'">Open in VLC</a>':'')+'</div>'+
    '<p class="note">The downloaded .m3u preserves supported VLC options. Availability depends on your browser and region.</p>');
  $('pAuto').onchange=e=>{config.auto=e.target.checked;player.auto=config.auto;save()};
  if($('externalVLC'))$('externalVLC').onclick=stopPlayer;
}
function quality(){
  const heights=unique((player.engine?.levels||[]).map(l=>l.height).filter(Boolean)).sort((a,b)=>b-a);
  const choices=[['auto','Auto · adapt to connection'],['saver','Data saver · up to 480p when offered'],...heights.map(n=>[String(n),n+'p'])];
  form('Video quality',field('Quality', '<select id="qualitySelect">'+options(choices,config.quality)+'</select>')+
    '<p class="note">'+(video.videoHeight?'Playing at '+video.videoWidth+' × '+video.videoHeight+'. ':'')+
    (heights.length?'Only resolutions supplied by the broadcaster appear here.':'Play an adaptive stream to see its quality levels. Some devices handle quality automatically.')+'</p>','Apply',()=>{
    config.quality=$('qualitySelect').value;player.quality(config.quality);save();closeModal();toast('Quality preference saved.');
  });
}
async function device(action){
  closeModal();
  try{
    if(action==='fullscreen'){
      if(document.fullscreenElement)return await document.exitFullscreen();
      if($('player').requestFullscreen)return await $('player').requestFullscreen();
      if(video.webkitEnterFullscreen)return video.webkitEnterFullscreen();
    }
    if(!playingPhase()&&action!=='cast')return toast('Start playback first.');
    if(action==='pip'&&document.pictureInPictureEnabled){
      if(document.pictureInPictureElement)return await document.exitPictureInPicture();
      return await video.requestPictureInPicture();
    }
    if(action==='cast'&&playingPhase()&&video.remote?.prompt)return await video.remote.prompt();
    if(action==='cast'&&playingPhase()&&video.webkitShowPlaybackTargetPicker)return video.webkitShowPlaybackTargetPicker();
    if(action==='cast')return modal('Cast to TV','<p>Play a channel to use a supported device picker. If casting is unavailable, use Cast in your browser menu to share this tab with a Chromecast.</p><p class="note">Device support varies by browser and stream.</p>'+btn('tv','Try TV mode','','btn primary','tv'));
    toast('This display mode is unavailable in your browser.');
  }catch(err){if(err.name!=='AbortError')toast(action==='cast'?'No compatible receiver available. Try Cast in your browser menu.':'This device could not switch display modes.')}
}

function pageHeader(kicker,title,subtitle,actions=''){
  return '<div class="pageHead"><div class="grow"><span class="eyebrow">'+kicker+'</span><h1>'+title+'</h1><p>'+subtitle+'</p></div><div class="group">'+actions+'</div></div>';
}
const adminTabs=[['all','All channels'],['issues','Needs review'],['backups','Backup candidates'],['global','Global Favourites'],['requests','Submissions']];
function adminSet(){
  const items=adminFilter==='requests'?queue.map(k=>lookup.get(k)).filter(Boolean):
    adminFilter==='global'?globalKeys.map(k=>lookup.get(k)).filter(Boolean):
    adminFilter==='issues'?directory.filter(c=>['unstable','unavailable'].includes(healthOf(c))):
    adminFilter==='backups'?directory.filter(c=>c.extra.length):directory;
  return items.filter(c=>matches(c,adminSearch.trim().toLowerCase()));
}
function drawAdmin(){
  $('page').innerHTML=pageHeader('Administration','Channel health','Checks use this browser. Publishing changes Global Favourites for everyone.',btn('refreshQueue','Refresh','','btn','refresh')+btn('daily','Daily checks','','btn','clock')+btn('batch','Check channels','','btn primary','pulse'))+
    '<div id="stats" class="stats"></div><div class="panel adminPanel"><div class="bar panelBar"><h2>Channel manager</h2><span class="spacer"></span><label class="search">'+icon('search')+'<input id="adminSearch" type="search" value="'+esc(adminSearch)+'" placeholder="Find a channel" aria-label="Find a channel"></label></div>'+
    '<div id="adminTabs" class="tabs"></div><div id="checkProgress"></div><div id="adminList"></div><div id="pager" class="bar"></div></div>'+
    '<p class="note legal">Checks expire after 24 hours. A failed check never removes a shared channel. Review suggestions and confirm verified links before publishing.</p>';
  $('adminSearch').oninput=e=>{adminSearch=e.target.value;adminPage=0;drawAdminRows()};
  drawAdminRows();
}
function drawAdminRows(){
  if(!$('adminList')||scope!=='admin')return;
  const tally={working:0,unstable:0,unavailable:0,unverified:0};let last=0;
  directory.forEach(c=>{tally[healthOf(c)]++;last=Math.max(last,health[c.key]?.at||0)});
  const metrics=[['Channels',fmt(directory.length),''],...Object.entries(tally).map(([k,v])=>[names[k],fmt(v),k]),['With backups',fmt(directory.filter(c=>c.extra.length).length),''],['Global',fmt(globalKeys.length),'']];
  $('stats').innerHTML=metrics.map(([l,v,s])=>'<div class="metric"><span class="state '+s+'">'+(s?'<span class="dot"></span>':'')+l+'</span><b>'+v+'</b></div>').join('');
  $('adminTabs').innerHTML=switches(adminTabs.map(([k,v])=>[k,v+(k==='requests'?' ('+queue.length+')':'')]),'adminTab',adminFilter);
  const items=adminSet(),size=16;
  adminPage=Math.min(adminPage,Math.max(0,Math.ceil(items.length/size)-1));
  $('adminList').innerHTML='<div class="adminRow labels"><span>Channel</span><span>Playback</span><span>Last check</span><span>Sources</span><span>Actions</span></div>'+
    (items.slice(adminPage*size,(adminPage+1)*size).map(c=>'<div class="adminRow"><button class="rowBtn" data-do="manage" data-id="'+esc(c.key)+'">'+logo(c)+
     '<span class="rowText"><strong>'+esc(label(c))+'</strong><span>'+esc(shortCountry(c))+' · '+esc(group(c))+'</span></span></button>'+
     badge(c)+'<span class="note">'+(health[c.key]?instant(health[c.key].at):'Not checked')+'</span><span class="note">'+c.urls.length+' listed'+(c.extra.length?' + '+c.extra.length+' backup':'')+'</span>'+
     '<div class="group">'+btn('test','Check',c.key,'btn tiny')+btn('manage',adminFilter==='requests'?'Review':'Manage',c.key,'btn tiny')+'</div></div>').join('')||noResults(adminFilter==='requests'?'No pending channels in this view.':'No channels in this view.'));
  if(adminFilter==='requests'){
    for(const k of queue.filter(k=>!lookup.has(k)))$('adminList').insertAdjacentHTML('beforeend','<div class="entry"><span class="grow">'+esc(k)+' · No directory match</span>'+btn('reject','Dismiss',k)+'</div>');
  }
  $('pager').innerHTML='<span class="note">'+(items.length?fmt(adminPage*size+1)+'–'+fmt(Math.min((adminPage+1)*size,items.length))+' of ':'')+fmt(items.length)+' channels</span><span class="spacer"></span>'+
    (adminPage?btn('prev','Previous','','btn tiny'):'')+((adminPage+1)*size<items.length?btn('nextPage','Next','','btn tiny'):'');
  $('checkProgress').innerHTML=batch?'<div class="bar"><span class="grow">'+esc(batch.title)+' · '+batch.done+' / '+batch.total+' · '+batch.passed+' passed</span>'+btn('cancelBatch','Stop','','btn tiny')+'</div>':
    '<span class="note">Last check <strong>'+(last?instant(last):'None yet')+'</strong> &nbsp; · &nbsp; Daily checks '+(config.daily?'on':'off')+' &nbsp; · &nbsp; '+fmt(items.length)+' in view</span>';
}
function replacement(c){
  form('Test a replacement link','<p>'+esc(label(c))+'</p>'+field('New public HTTPS stream','<input id="replacement" required type="url" placeholder="https://…/playlist.m3u8">')+
    '<p class="note">We’ll check the new link alone. The existing link stays in place if the test fails. Do not use credentials or private URLs.</p>','Test and save locally',async note=>{
      const url=clean($('replacement').value);
      if(!eligibleSource(url))throw Error('Use a public HTTPS URL without a query string or fragment.');
      if(batch)throw Error('Stop the current check first.');
      note.textContent='Testing replacement…';
      const ctrl=new AbortController();
      const cancel=()=>ctrl.abort();$('dialog').addEventListener('close',cancel,{once:true});
      const res=await runCheck([url],ctrl.signal);
      if(!authorised()||ctrl.signal.aborted||!note.isConnected||!$('dialog').open)return;
      if(res.phase!=='verified')throw Error(res.message||'Playback was not verified. The original link was kept.');
      edits[c.key]=url;put('edits',edits);await record(c,true,'Replacement played for four seconds.',url);
      if(selected.key===c.key){stopPlayer();ordered=linkList(c);updateTitle()}
      closeModal();toast('Verified locally. Use Manage to confirm a global change.');
    });
}
function batchDialog(){
  if(batch)return showBatch();
  const n=adminSet().length;
  if(!n)return toast('No channels in this view.');
  form('Check channels','<p>Test the current selection in order, one channel at a time.</p>'+
    field('Channels to test','<select id="limit">'+options(unique([1,5,10,25,100,n].filter(v=>v<=n)).map(v=>[v,v===n?'All '+fmt(n)+' in this view':fmt(v)]),Math.min(n,5))+'</select>')+
    '<p class="note">Checks use real data and can take time. Keep this tab open and use Wi-Fi for large groups. You can stop at any time. The player and favourites will stay unchanged.</p>'+
    tick('skipChecked','Skip channels checked in the last 24 hours',true),'Start checks',()=>{
      const channels=adminSet().filter(c=>!$('skipChecked').checked||healthOf(c)==='unverified').slice(0,Number($('limit').value));
      closeModal();runBatch(channels);
    });
}
function showBatch(){
  if(!batch)return;
  modal('Playback checks','<p>'+esc(batch.title)+'</p><p class="note">'+batch.done+' of '+batch.total+' checked. '+batch.passed+' passed.</p>'+btn('cancelBatch','Stop checks'));
}
function cancelBatch(){batch?.controller.abort();closeModal()}
async function runBatch(channels,addStar=false){
  if(!addStar&&!authorised())return;
  if(batch)return showBatch();
  if(!channels.length)return toast('No pending checks in this view.');
  if(config.kids&&channels.some(c=>!kidAllowed(c)))return;
  const job=batch={addStar,controller:new AbortController(),total:channels.length,done:0,passed:0,title:''};
  const signal=job.controller.signal;
  const p=profile;
  try{
    for(const c of channels){
      if(signal.aborted||!kidAllowed(c))break;
      checking=c.key;job.title='Checking '+label(c);
      drawAdminRows();list(false);
      $('checking').hidden=!addStar;$('checkingTitle').textContent=job.title+' · '+(job.done+1)+' / '+job.total;
      if(addStar){$('saveNow').disabled=true;if(channels.length===1)toast('Checking '+label(c)+' before saving…');if(c.key===selected?.key)feedback('Checking playback before saving…')}
      const links=addStar?linkList(c):unique([...(authorised()&&edits[c.key]?[edits[c.key]]:[]),...c.urls,...c.extra]);
      const test=await runCheck(links,signal);
      if(signal.aborted)break;
      const ok=test.phase==='verified';
      if(ok||test.phase==='failed'){
        const detail=ok?(c.extra.includes(test.url)?'Backup verified.':'Video verified.')+' Four seconds of playback.':test.message;
        await record(c,ok,detail,test.url);
        if(ok)job.passed++;
      }
      if(signal.aborted)break;
      job.done++;
      if(addStar){
        if(ok&&profile===p&&!profile.stars.includes(c.key)){profile.stars.push(c.key);save()}
        if(selected?.key===c.key)feedback(ok?'Saved to My Favourites.':'Not saved. '+(test.message||'No verified playback.'));
      }
    }
  }finally{
    checking=null;batch=null;$('saveNow').disabled=false;$('checking').hidden=true;
    drawAdminRows();list(false);updateTitle();
    if(scope==='library')drawLibrary();if(scope==='guide')drawGuide();if(services.isShelf(scope))services.drawRows();if(scope==='home')hub.liveRow();
    toast(signal.aborted?'Checks stopped.':addStar?(job.passed?'Saved to My Favourites.':'Playback unverified. No star added.'):job.passed+' of '+job.done+' passed in this browser.');
  }
}
function dailyDialog(){
  form('Daily checks',tick('dailyOn','Check Global Favourites daily',config.daily)+'<p class="note">Once per day while this tab is visible and you are signed in as an admin. Muted playback checks use data. Closing the app stops them.</p>','Save',()=>{
    config.daily=$('dailyOn').checked;save();closeModal();drawAdminRows();daily();
  });
}
function daily(){
  if(!authorised()||!config.daily||config.kids||batch||document.hidden||!navigator.onLine||!directory.length||!globalKeys.length||Date.now()-(config.lastDaily||0)<DAY)return;
  config.lastDaily=Date.now();save();runBatch(globalKeys.map(k=>lookup.get(k)).filter(Boolean));
}
function toggleStar(c){
  if(!c||!kidAllowed(c))return;
  if(profile.stars.includes(c.key))profile.stars=profile.stars.filter(k=>k!==c.key);
  else if(healthOf(c)==='working')profile.stars.unshift(c.key);
  else return runBatch([c],true);
  save();updateTitle();list(false);if(scope==='library')drawLibrary();if(scope==='guide')drawGuide();if(services.isShelf(scope))services.drawRows();if(scope==='home')hub.liveRow();
}

function drawLibrary(){
  if(config.kids&&!['stars','history'].includes(libraryTab))libraryTab='stars';
  const tabs=[['stars','Favourites'],['watchlist','Watchlist'],['services','Services'],['history','Recently watched'],['lists','Playlists'],['imports','My streams']];
  const cta=config.kids?'':btn('sync','Private sync','','btn','refresh')+btn('newList','New playlist','','btn','plus')+btn('import','Add stream','','btn primary','link');
  const rows=['services','watchlist'].includes(libraryTab)?[]:libraryTab==='imports'?profile.imports:(profile[libraryTab]||[]).map(k=>lookup.get(k));
  const lists=profile.lists.map((l,i)=>'<button class="panel collection" data-do="collection" data-id="'+i+'">'+icon('folder')+'<strong>'+esc(l.name)+'</strong><span>'+l.keys.filter(k=>visibleChannel(lookup.get(k))).length+' channels</span></button>').join('');
  $('page').innerHTML=pageHeader('Private profile','My Library','Saved for '+esc(profile.name)+' on this browser.',cta)+
    '<div class="tabs">'+switches(tabs.filter(([k])=>!config.kids||k==='stars'||k==='history'),'libraryTab',libraryTab)+'</div>'+
    (libraryTab==='watchlist'?'<div id="owSaved">'+hub.watchlist()+'</div>':
    libraryTab==='services'?'<div id="servicePanel">'+services.panel()+'</div>':
    libraryTab==='lists'?'<div class="collections">'+(lists||noResults('Create a playlist to organise your channels.'))+'</div>':
    (libraryTab==='history'?'<div class="bar split">'+tick('historyOn','Remember verified playback',profile.saveHistory)+btn('clearHistory','Clear history','','textBtn')+'</div>':'')+
    '<div class="libraryRows">'+(rows.filter(visibleChannel).map(c=>'<div class="libRow">'+row(c)+(config.kids?'':btn(libraryTab==='imports'?'removeImport':'addToList',libraryTab==='imports'?'Remove':'Add to playlist',c.key,'textBtn'))+'</div>').join('')||noResults({history:'Play a channel for four seconds to show it here.',stars:'Star a working channel in Live TV to save it here.',imports:'Add a stream URL or import a playlist to get started.'}[libraryTab]))+'</div>');
  hub.remember();
  const chosen=document.querySelector('#page .tabs button.on');
  if(chosen?.parentElement)chosen.parentElement.scrollLeft=Math.max(0,chosen.offsetLeft-chosen.parentElement.offsetLeft-16);
  if($('historyOn'))$('historyOn').onchange=e=>{profile.saveHistory=e.target.checked;save()};
}
function collection(i){
  const l=profile.lists[i];if(!l)return;
  modal(l.name,'<div class="modalRows">'+(l.keys.map(k=>lookup.get(k)).filter(visibleChannel).map(c=>'<div class="entry"><div class="grow">'+esc(label(c))+'</div>'+btn('watch','Play',c.key,'btn tiny')+btn('unlist','Remove',i+':'+l.keys.indexOf(c.key),'textBtn')+'</div>').join('')||noResults('Add a channel using More playback options or My Favourites.'))+'</div><div class="group">'+btn('addCurrent','Add current channel',i,'btn','plus')+btn('deleteList','Delete playlist',i,'textBtn danger')+'</div>');
}
function makeList(key){
  form('New playlist',field('Playlist name','<input id="playlistName" maxlength="46" required placeholder="Business channels">'),'Create',()=>{
    const name=$('playlistName').value.trim();if(!name)throw Error('Give the playlist a name.');
    profile.lists.push({name,keys:key?[key]:[]});save();closeModal();if(scope==='library'){libraryTab='lists';drawLibrary()}toast('Playlist created.');
  });
}
function addToList(c){
  if(!profile.lists.length)return makeList(c.key);
  form('Add to playlist','<p>'+esc(label(c))+'</p>'+field('Playlist','<select id="whichList">'+options(profile.lists.map((l,i)=>[i,l.name]),0)+'</select>'),'Add',()=>{
    const l=profile.lists[Number($('whichList').value)];l.keys=unique([...l.keys,c.key]);save();closeModal();toast('Added to '+l.name);
  });
}
function loadSource(){
  form('Add playlist or stream',field('Source type','<select id="kind">'+options([['stream','Single stream'],['remote','M3U playlist URL'],['paste','Paste M3U text'],['file','Local M3U file']],'stream')+'</select>')+
    '<div id="singleField">'+field('Channel name','<input id="importName" maxlength="90" placeholder="My channel">')+'</div>'+
    '<div id="sourceData"></div><p class="note">Imported channels are private to this browser profile. Use authorised streams without embedded login details.</p>','Add to Library',async note=>{
      const kind=$('kind').value;
      if((kind==='stream'||kind==='remote')&&services.offerHomepage($('url').value))return;
      let rows=[];
      if(kind==='stream'){
        const url=clean($('url').value);if(!url)throw Error('Enter a valid HTTP or HTTPS stream.');
        rows=[{name:$('importName').value.trim()||'My stream',group:'My Library',id:'',url}];
      }else{
        let raw='';
        if(kind==='paste')raw=$('paste').value;
        if(kind==='file'){
          const file=$('file').files[0];if(!file||file.size>3000000)throw Error('Select a playlist up to 3 MB.');
          raw=await file.text();
        }
        if(kind==='remote'){
          const url=clean($('url').value);if(!/^https:\/\//i.test(url))throw Error('Use an HTTPS playlist URL.');
          note.textContent='Loading playlist…';
          try{const res=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error();raw=await res.text()}
          catch{throw Error('The playlist could not be loaded. Try pasting the M3U text.')}
        }
        if(raw.length>3000000)throw Error('Choose a playlist under 3 MB.');
        rows=parseM3U(raw);
      }
      if(!note.isConnected||!$('dialog').open)return;
      const fresh=groupChannels(safeRows(rows)).filter(c=>!profile.imports.some(p=>p.urls[0]===c.urls[0]&&p.name===c.name));
      if(!fresh.length)throw Error('No new supported channels were found.');
      for(const c of fresh)profile.imports.push({key:'custom:'+crypto.randomUUID(),id:'',name:c.name,group:c.group,private:true,cc:'',langs:[],urls:c.urls,extra:[],options:Object.fromEntries(c.optionsByUrl)});
      const saved=save();rebuild();closeModal();libraryTab='imports';go('library');if(saved)toast('Added '+fresh.length+' to My streams.');
    });
  $('kind').onchange=()=>{
    const v=$('kind').value;$('singleField').hidden=v!=='stream';
    $('sourceData').innerHTML=v==='paste'?field('M3U playlist','<textarea id="paste" placeholder="#EXTM3U" required></textarea>'):v==='file'?field('Playlist','<input type="file" accept=".m3u,.m3u8,.txt" required id="file">'):field('URL','<input id="url" type="url" required placeholder="https://…">');
  };$('kind').onchange();
}

function about(){
  modal('OpenWave TV','<p>Watch public streams and save favourites locally. Sign in for optional private sync or to suggest a channel for review.</p>'+
    '<div class="stack">'+[
      ['watch','Channel checks','Filter by language, category, country or recent playback.'],
      ['watch','Player','Play real feeds, switch quality, open VLC or try picture-in-picture.'],
      ...(config.kids?[]:[['movies','Movies &amp; Series','Search Cinemeta, watch trailers on YouTube and save a local watchlist. Streaming services control availability.']]),
      ['guide','TV guide','Import a TV guide and set reminders on this device.'],
      ...(authorised()?[['admin','Admin','Check sources, review submissions and test replacements.']]:[]),
      ['library','My Library','Save private playlists, switch profiles and see recent channels.']
    ].map(([v,h,s])=>'<button class="choice" data-go="'+v+'"><span><strong>'+h+'</strong><small>'+s+'</small></span>'+icon('right')+'</button>').join('')+
    '<button class="choice" data-do="tv"><span><strong>TV mode</strong><small>Use arrow keys and Enter to browse a larger layout.</small></span>'+icon('tv')+'</button></div>'+
    '<p class="note">Video availability varies by provider and region. The bundled directory is from 21 December 2026. Refresh checks for newer feeds. Only use authorised sources.</p>'+
    '<p class="note">Data from <a href="https://github.com/iptv-org/iptv" target="_blank" rel="noreferrer">iptv-org playlists</a> and the <a href="https://github.com/iptv-org/database" target="_blank" rel="noreferrer">channel database</a>. The player uses <a href="https://github.com/video-dev/hls.js" target="_blank" rel="noreferrer">hls.js</a>.</p>');
}
function profiles(){
  if(config.kids)return parental();
  modal('Profiles','<p class="note">Profiles organise local watchlists, services, playlists, history and stars. Anyone using this browser can switch profiles. Sync is manual.</p><div class="stack">'+
    config.profiles.map((p,i)=>'<button data-do="switchProfile" data-id="'+i+'" class="choice"><span class="avatar">'+esc(p.name[0].toUpperCase())+'</span><span class="grow"><strong>'+esc(p.name)+'</strong><small>'+p.stars.length+' favourites</small></span>'+icon(i===config.index?'check':'right')+'</button>').join('')+
    '</div><div class="group">'+btn('createProfile','New profile','','btn primary','plus')+btn('rename','Rename')+btn('sync','Private sync','','btn','refresh')+btn('account',signedIn()?'Account':'Sign in')+'</div>');
}
function switchProfile(i){
  if(!config.profiles[i]||config.kids)return;
  cancelBatch();stopPlayer();config.index=i;profile=config.profiles[i];save();viewPrefs();rebuild();
  tab='all';resetFilters();libraryTab='stars';go('watch');watch(directory[0],false);toast('Using '+profile.name);
}
async function pinHash(pin,salt){
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits']);
  const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:130000,hash:'SHA-256'},key,256);
  return Array.from(new Uint8Array(b)).join('.');
}
function parental(){
  const lock=config.kids;
  form(lock?'Exit Kids mode':'Turn on Kids mode','<p class="note">Kids mode shows channels labelled Kids, Family or Animation. Broadcasters control what airs. Choose a PIN for this device only.</p>'+
    field(lock?'Enter your PIN':'Choose a four-digit PIN','<input type="password" inputmode="numeric" required pattern="[0-9]{4}" maxlength="4" autocomplete="off" id="pin">')+
    (lock?'':field('Repeat the PIN','<input type="password" inputmode="numeric" required pattern="[0-9]{4}" maxlength="4" autocomplete="off" id="pinAgain">')),lock?'Unlock':'Enable',async note=>{
      const pin=$('pin').value;
      if(!lock&&pin!==$('pinAgain').value)throw Error('The PINs do not match.');
      const salt=lock?config.pinSalt:crypto.randomUUID();
      const hash=await pinHash(pin,salt);
      if(!note.isConnected||!$('dialog').open)return;
      if(lock&&hash!==config.pinHash)throw Error('Incorrect PIN.');
      cancelBatch();stopPlayer();config.kids=!lock;config.pinHash=lock?'':hash;config.pinSalt=lock?'':salt;save();
      viewPrefs();tab='all';libraryTab='stars';resetFilters();go('watch');watch(directory.find(kidAllowed),false);if(lock)checkAccess();else setAccess(false);programmeCards();toast(config.kids?'Kids mode on.':'Kids mode off.');
    });
}
function settings(){
  modal('Settings',field('Appearance','<select id="theme">'+options([['dark','Dark'],['light','Light']],config.theme)+'</select>')+
    tick('auto','Automatically switch to a matching backup',config.auto)+tick('saving','Data saver · prefer 480p or lower',config.quality==='saver')+
    '<p class="note">Data saver works on supported adaptive streams. It never creates extra resolutions.</p>'+
    '<div class="group">'+btn('parental',config.kids?'Exit Kids mode':'Kids mode','','btn','lock')+btn('tv','TV mode','','btn','tv')+(config.kids?'':btn('profile','Profiles','','btn','user'))+'</div>'+
    (config.kids?'':'<div class="group">'+btn('account',signedIn()?'Account':'Sign in')+btn('sync','Private sync')+btn('install','Install app')+'<a class="btn" href="./classic.html">Classic player</a></div>')+
    btn('about','About OpenWave TV','','textBtn'));
  $('theme').onchange=e=>{config.theme=e.target.value;viewPrefs();save()};
  $('saving').onchange=e=>{config.quality=e.target.checked?'saver':'auto';save();player.quality(config.quality)};
  $('auto').onchange=e=>{config.auto=e.target.checked;player.auto=config.auto;save()};
}
// Folding the Live TV menu is a temporary choice for this view.
function setNavigationExpanded(expanded){
  const control=$('navToggle');
  if(!control)return;
  control.hidden=scope!=='watch';
  document.body.classList.toggle('liveView',!control.hidden);
  document.body.classList.toggle('navFolded',!expanded&&!control.hidden);
  control.setAttribute('aria-expanded',String(expanded));
  control.title=expanded?'Hide navigation':'Show navigation';
  control.setAttribute('aria-label',control.title);
  control.innerHTML=icon(expanded?'right':'menu');
}
$('navToggle')?.addEventListener('click',()=>setNavigationExpanded($('navToggle').getAttribute('aria-expanded')!=='true'));
function go(view){
  if(config.kids&&view==='home')view='watch';
  if(config.kids&&services.isShelf(view))return parental();
  if(view==='admin'&&!authorised())return config.kids?parental():account();
  hub.leave();
  closeModal();scope=view;$('watch').hidden=view!=='watch';$('page').hidden=view==='watch';
  setNavigationExpanded(true);
  const navView=view==='series'?'movies':view==='guide'&&!config.kids?'watch':view;
  for(const b of document.querySelectorAll('nav button')){
    if(b.dataset.go===navView)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  }
  if(view==='home')hub.home();
  else if(view==='admin'){drawAdmin();refreshQueue()}
  else if(services.isShelf(view))services.draw();
  else if(view==='guide')drawGuide();
  else if(view==='library')drawLibrary();
  else{$('page').replaceChildren();programmeCards();list(false)}
  hub.arrived();
  setPlayButton();window.scrollTo(0,0);
}
function tv(){
  closeModal();tvMode=!tvMode;document.body.classList.toggle('tvMode',tvMode);$('tvBar').hidden=!tvMode;
  if(tvMode){
    go('watch');document.querySelector('#rows button.rowBtn')?.focus();
    document.documentElement.requestFullscreen?.().catch(()=>{});
  }else if(document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{});
}
document.addEventListener('fullscreenchange',()=>{
  if(tvMode&&!document.fullscreenElement){tvMode=false;document.body.classList.remove('tvMode');$('tvBar').hidden=true}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('dialog').open&&document.body.classList.contains('navFolded')){setNavigationExpanded(true);return}
  if(e.key==='Escape'&&!$('dialog').open&&tvMode){tv();return}
  if(!tvMode||!e.key.startsWith('Arrow')||e.target.matches('input,select,textarea'))return;
  const scopeEl=$('dialog').open?$('dialog'):document;
  const current=document.activeElement,rect=current.getBoundingClientRect();
  const horizontal=/Right|Left/.test(e.key),dir=/Right|Down/.test(e.key)?1:-1;
  let best,score=Infinity;
  for(const b of scopeEl.querySelectorAll('button:not(:disabled),a[href],input,select')){
    const r=b.getBoundingClientRect();if(b===current||!r.width||!r.height)continue;
    const dx=r.x+r.width/2-rect.x-rect.width/2,dy=r.y+r.height/2-rect.y-rect.height/2;
    const along=(horizontal?dx:dy)*dir,cross=Math.abs(horizontal?dy:dx);
    if(along<4)continue;
    const cost=along+cross*2.8;
    if(cost<score){best=b;score=cost}
  }
  if(best){e.preventDefault();best.focus({preventScroll:true});best.scrollIntoView({block:'nearest',inline:'nearest'})}
});

const lockActions=new Set(['addService','chooseVip','removeService','moreShelf','signSync','saveCloud','loadCloud','clearCloud','account','loadGuide','resetGuide','updateGlobal','import','adminTab','manage','publish','reject','replace','restore','batch','daily','alt','createProfile','rename','sync','importStars','newList','addToList','submit','collection','export','test']);
document.addEventListener('click',async e=>{
  const button=e.target.closest('button');
  if(!button||button.disabled)return;
  const {go:view,do:action,id}=button.dataset;
  if(!action&&!view)return;
  if(view&&!directory.length&&!services.isShelf(view)&&!['home','watch','library'].includes(view))return toast('Loading channels…');
  if(view)return go(view);
  if(config.kids&&lockActions.has(action))return parental();
  if(adminActions.has(action)&&!authorised())return toast('Administrator access required.');
  if(!selected&&!['libraryTab','addService','chooseVip','removeService','moreShelf','close','settings','about','refresh','account','signOut','checkRole','install'].includes(action))return toast('Loading the channel list…');
  const c=lookup.get(id);
  try{
    switch(action){
      case 'scrollGenres':{
        const el=$('genres');
        el.scrollTo({left:el.scrollLeft+el.clientWidth>=el.scrollWidth-10?0:el.scrollLeft+el.clientWidth-55,behavior:'smooth'});
        break;
      }
      case 'close':closeModal();break;
      case 'about':about();break;
      case 'install':installApp();break;
      case 'addService':services.add();break;
      case 'chooseVip':services.add(true);break;
      case 'removeService':services.remove(id);break;
      case 'moreShelf':services.more();break;
      case 'loadGuide':guideImport();break;
      case 'resetGuide':resetGuide();break;
      case 'sampleGuide':resetGuide(true);break;
      case 'account':account();break;
      case 'signSync':account('sync');break;
      case 'signOut':await signOut();break;
      case 'checkRole':closeModal();await checkAccess();if(signedIn())account();break;
      case 'refreshQueue':await Promise.all([refreshQueue(),reloadGlobal()]);break;
      case 'refreshGlobal':await reloadGlobal();break;
      case 'saveCloud':case 'loadCloud':case 'clearCloud':syncAction(action);break;
      case 'settings':settings();break;
      case 'profile':profiles();break;
      case 'tv':tv();break;
      case 'refresh':await boot(true);break;
      case 'tab':tab=id;resetFilters();if(tab==='global')await reloadGlobal();break;
      case 'genre':genre=id;tabs();$('genres').querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'});list();break;
      case 'filters':filters();break;
      case 'clearFilters':resetFilters();break;
      case 'resetSearch':tab='all';resetFilters();break;
      case 'watch':closeModal();watch(c);break;
      case 'play':togglePlay();break;
      case 'stop':stopPlayer();break;
      case 'next':if(ordered.length>1)startLink((player.index+1)%ordered.length);else sources();break;
      case 'retry':startLink(player.index);break;
      case 'mute':if(!video.volume){video.volume=.6;video.muted=false}else video.muted=!video.muted;break;
      case 'star':toggleStar(c);break;
      case 'favourite':toggleStar(selected);break;
      case 'vlc':vlc();break;
      case 'allVlc':vlc(true);break;
      case 'sources':sources();break;
      case 'useLink':closeModal();startLink(Number(id));break;
      case 'copy':await navigator.clipboard.writeText(activeUrl());closeModal();toast('Stream URL copied.');break;
      case 'more':more();break;
      case 'pip':case 'fullscreen':case 'cast':device(action);break;
      case 'quality':quality();break;
      case 'alt':form('Add alternative link',field('Stream URL','<input type="url" required id="url" placeholder="https://…">')+'<p class="note">Only added to your local profile.</p>','Add and play',()=>{
        const u=clean($('url').value);if(!u)throw Error('Use a valid HTTP or HTTPS link.');
        const key=selected.key;delete health[key];put('health',health);profile.alternates[key]=unique([u,...(profile.alternates[key]||[])]);save();closeModal();
        ordered=linkList(selected);startLink(0);
      });break;
      case 'programme':programme(id);break;
      case 'remind':remind(id);break;
      case 'guideNow':guideOffset=0;drawGuide();break;
      case 'guideLater':guideOffset=1;drawGuide();break;
      case 'libraryTab':libraryTab=id;drawLibrary();break;
      case 'newList':makeList();break;
      case 'collection':collection(+id);break;
      case 'addToList':addToList(c||selected);break;
      case 'addCurrent':profile.lists[id].keys=unique([...profile.lists[id].keys,selected.key]);save();drawLibrary();collection(+id);break;
      case 'unlist':{const [i,j]=id.split(':');profile.lists[i].keys.splice(+j,1);save();drawLibrary();collection(+i);break}
      case 'deleteList':form('Delete playlist?','<p>Only this playlist will be removed. Your saved channels stay in My Favourites.</p>','Delete',()=>{
        profile.lists.splice(+id,1);save();closeModal();drawLibrary()
      });break;
      case 'clearHistory':form('Clear recently watched?','<p>Clear this profile’s viewing history on this device.</p>','Clear',()=>{profile.history=[];save();closeModal();drawLibrary()});break;
      case 'import':loadSource();break;
      case 'removeImport':form('Remove stream?','<p>Remove '+esc(label(c))+' from this profile and its lists?</p>','Remove',()=>{
        profile.imports=profile.imports.filter(x=>x.key!==id);profile.stars=profile.stars.filter(k=>k!==id);
        profile.history=profile.history.filter(k=>k!==id);profile.lists.forEach(l=>l.keys=l.keys.filter(k=>k!==id));delete profile.alternates[id];
        if(selected.key===id)watch(directory[0],false)
        save();rebuild();closeModal();drawLibrary();list(false);
      });break;
      case 'adminTab':adminFilter=id;adminPage=0;drawAdminRows();break;
      case 'prev':adminPage--;drawAdminRows();break;
      case 'nextPage':adminPage++;drawAdminRows();break;
      case 'test':closeModal();runBatch([c]);break;
      case 'batch':batchDialog();break;
      case 'cancelBatch':cancelBatch();break;
      case 'daily':dailyDialog();break;
      case 'manage':manage(c);break;
      case 'publish':await globalToggle(c);break;
      case 'updateGlobal':await globalToggle(c,true);break;
      case 'replace':replacement(c);break;
      case 'restore':delete edits[id];delete health[id];put('edits',edits);put('health',health);if(selected.key===id){stopPlayer();ordered=linkList(c);updateTitle()}drawAdminRows();closeModal();toast('Original source restored.');break;
      case 'submit':suggest(selected);break;
      case 'reject':dismissDialog(id);break;
      case 'switchProfile':switchProfile(+id);break;
      case 'createProfile':case 'rename':form(action==='rename'?'Rename profile':'New profile',field('Display name','<input id="newName" maxlength="32" required value="'+(action==='rename'?esc(profile.name):'')+'">'),'Save',()=>{
        const name=$('newName').value.trim();if(!name)throw Error('Please enter a display name.');
        if(action==='rename'){profile.name=name;save();viewPrefs();closeModal();if(scope==='library')drawLibrary()}
        else{config.profiles.push(newProfile(name));switchProfile(config.profiles.length-1)}
      });break;
      case 'sync':syncPanel();break;
      case 'export':download(JSON.stringify({openwave:1,stars:syncKeys()}),'openwave-favourites.json','application/json');closeModal();break;
      case 'importStars':form('Import favourites',field('OpenWave favourites file','<input type="file" accept=".json" id="starFile" required>')+'<p class="note">Only matching public channel IDs will be added. Existing favourites are kept.</p>','Merge',async()=>{
        const file=$('starFile').files[0];if(file.size>1500000)throw Error('File too large.');
        const data=JSON.parse(await file.text());if(data.openwave!==1||!Array.isArray(data.stars))throw Error('Select an OpenWave TV favourites export.');
        if($('dialog').open&&$('starFile'))await mergeStars(data.stars);
      });break;
      case 'parental':parental();break;
    }
  }catch(err){toast(err?.message||'That action could not be completed.')}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)daily()});
setInterval(()=>{
  if(document.hidden)return;
  programmeCards();daily();
  if(scope==='guide'&&!$('dialog').open)drawGuide();if(guideData)updateTitle();
  if(scope==='watch'&&!batch&&!$('dialog').open&&Object.keys(health).length)list(false);
  const now=Date.now();
  const ready=reminders.filter(r=>now>=r.start&&now<r.end&&visibleChannel(byId.get(r.id)));
  if(ready.length)toast((ready.every(r=>r.sample)?'Sample reminder · ':'Reminder · ')+ready.map(r=>r.title).join(', '));
  if(reminders.some(r=>r.start<=now)){reminders=reminders.filter(r=>r.start>now);put('reminders',reminders)}
},60000);
hub.start();
boot();checkAccess();
