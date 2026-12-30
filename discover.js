'use strict';

// Catalogue data has no connection to the player, provider session or channel IDs.
const hub = (() => {
  const endpoint = 'https://v3-cinemeta.strem.io/catalog/';
  const types = ['movie','series'];
  const validId = id => typeof id==='string' && /^tt[0-9]{7,10}$/.test(id);
  const text = (v,n) => typeof v==='string' ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,n) : '';
  const image = (t,wide=false) => 'https://images.metahub.space/'+(wide?'background/medium':'poster/small')+'/'+t.id+'/img';
  const kind = t => t.type==='series'?'TV Series':'Movie';
  const currentType = () => scope==='series'?'series':'movie';
  function cleanTitle(m,type){
    if(!m || !validId(m.id) || !types.includes(m.type) || (type && m.type!==type) || m.adult || m.isAdult)return;
    const name=text(m.name,150);
    if(!name)return;
    const genres=Array.isArray(m.genres)?m.genres.map(s=>text(s,26)).filter(Boolean).slice(0,7):[];
    if(genres.some(g=>/^(adult|erotica|xxx|pornography)$/i.test(g)))return;
    const year=String(m.releaseInfo||m.year||'').match(/^(?:18|19|20)\d{2}/)?.[0]||'';
    const rating=Number(m.imdbRating);
    const tr=m.trailer || (Array.isArray(m.trailers)&&m.trailers.find(v=>v?.type==='Trailer')?.source);
    const raw=text(m.description,720);
    const short=raw.match(/^(.+[.!?])\s+[^.!?]*\.{3}$/);
    const d=short?short[1]:raw;
    return {id:m.id,type:m.type,name,year,genres,
      imdbRating:rating>0&&rating<=10?rating.toFixed(1):'',
      runtime:m.type==='movie' && /^\d{1,3} min$/.test(m.runtime)?String(m.runtime):'',
      description:/^(plot unknown|tba|n\/a)[.!]?$/i.test(d)?'':d,
      trailer:typeof tr==='string' && /^[a-zA-Z0-9_-]{11}$/.test(tr)?tr:''};
  }
  function titles(rows,type){
    if(!Array.isArray(rows))return [];
    const good=new Map();
    for(const m of rows){
      const t=cleanTitle(m,type);
      if(t&&!good.has(t.id))good.set(t.id,t);
    }
    return [...good.values()];
  }
  const picks=titles(openwavePicks);
  const features=['tt15239678','tt11280740','tt0816692','tt7660850','tt1745960']
    .map(id=>picks.find(t=>t.id===id)).filter(Boolean);
  const top={movie:[],series:[]},failed=new Set();
  let started=false,loading=false,feature=0,activeSearch=null,genre='',limit=24;
  let search=null;
  let savedSource=null,watchTitles=[],watchIds=new Set(),opened=null;
  function saved(){
    if(config.kids)return [];
    if(profile.watchlist!==savedSource){
      savedSource=profile.watchlist;
      watchTitles=titles(savedSource);
      watchIds=new Set(watchTitles.map(t=>t.id));
    }
    return watchTitles;
  }
  const known=id=>picks.find(t=>t.id===id)||top.movie.find(t=>t.id===id)||top.series.find(t=>t.id===id)||saved().find(t=>t.id===id);
  const find=id=>opened?.id===id?opened:known(id)||search?.items.find(t=>t.id===id);
  document.addEventListener('close',e=>{if(e.target===$('dialog')&&!$('dialog').open)opened=null},true);
  const trending=type=>top[type].length?top[type]:picks.filter(t=>t.type===type);
  const hubBtn=(action,id,content,cls='',label='')=>'<button type="button" class="'+cls+'" data-hub="'+action+'" data-id="'+esc(id)+'"'+(label?' aria-label="'+esc(label)+'"':'')+'>'+content+'</button>';
  const goBtn=(view,label,cls='textBtn',i='')=>'<button class="'+cls+'" data-go="'+view+'">'+(i?icon(i):'')+label+'</button>';
  const metadata=t=>[t.year,kind(t),t.runtime,t.genres.slice(0,2).join(' · ')].filter(Boolean).map(esc).join(' · ');
  const score=t=>t.imdbRating?'<span class="owScore" aria-label="IMDb rating '+t.imdbRating+' out of 10">'+icon('star')+t.imdbRating+'</span>':'';
  const trailer=t=>t.trailer?'<a class="btn trailer" href="https://www.youtube.com/watch?v='+t.trailer+'" rel="noreferrer noopener" target="_blank" data-trailer="'+t.id+'" aria-label="Watch trailer for '+esc(t.name)+' on YouTube in a new tab">'+icon('play')+'Trailer</a>':'';
  function saveButton(t,mini=false){
    saved();const on=watchIds.has(t.id);
    const label=(on?'Remove '+t.name+' from':'Add '+t.name+' to')+' watchlist';
    const wording=on?'Saved':'Watchlist';
    return '<button type="button" data-hub="save" data-id="'+t.id+'" aria-label="'+esc(label)+'" title="'+esc(label)+'" aria-pressed="'+on+'" class="owSave '+(mini?'owMark':'btn')+'">'+
      icon(on?'check':'plus')+(mini?'':wording)+'</button>';
  }
  function poster(t){
    return '<article class="owTile">'+hubBtn('details',t.id,
      '<span class="owPoster"><span aria-hidden="true">'+esc(t.name)+'</span>'+
      '<img loading="lazy" decoding="async" alt="" referrerpolicy="no-referrer" src="'+image(t)+'" width="300" height="450">'+score(t)+'</span>'+
      '<b>'+esc(t.name)+'</b><small>'+esc([t.year,t.genres[0]||kind(t)].filter(Boolean).join(' · '))+'</small>', 'owTitle','Details for '+t.name+(t.year?' ('+t.year+')':''))+
      saveButton(t,true)+'</article>';
  }
  function rail(id,label,items,link){
    return '<section class="owSection" aria-label="'+esc(label)+'"><div class="bar"><h2>'+esc(label)+'</h2><span class="spacer"></span>'+link+
      (items.length>6?hubBtn('back',id,icon('left'),'icon owSlide','Previous '+label.toLowerCase())+
      hubBtn('next',id,icon('right'),'icon owSlide','More '+label.toLowerCase()):'')+'</div>'+
      '<div class="owRail" id="'+id+'">'+items.map(poster).join('')+'</div></section>';
  }
  function featureHtml(){
    const t=features[feature];
    return '<img class="owBackdrop" src="'+image(t,true)+'" fetchpriority="high" referrerpolicy="no-referrer" alt="">'+
      '<div class="owIntro"><div class="owKicker"><i></i> OpenWave spotlight</div>'+
      '<h1>'+esc(t.name)+'</h1><div class="owMeta">'+score(t)+'<span>'+metadata(t)+'</span></div>'+
      '<p>'+esc(t.description)+'</p><div class="group">'+hubBtn('details',t.id,icon('info')+'Details','btn primary')+
      trailer(t)+saveButton(t)+'</div></div>'+
      '<div class="owSlides">'+hubBtn('prevPick','',icon('left'),'icon','Previous featured title')+
      features.map((v,i)=>hubBtn('pick',i,'','owStep'+(i===feature?' current':''),'Feature '+v.name)).join('')+
      hubBtn('nextPick','',icon('right'),'icon','Next featured title')+'</div>';
  }
  function liveRow(){
    if(scope!=='home'||config.kids||!$('homeLive'))return;
    const list=unique([...profile.stars,...globalKeys,...directory.slice(0,48).map(c=>c.key)])
      .map(k=>lookup.get(k)).filter(c=>c&&!c.private&&healthOf(c)!=='unavailable'&&!/\[(offline|expired|geo-blocked)\]/i.test(c.name)).slice(0,12);
    $('homeLive').innerHTML=list.length?list.map(c=>'<button class="owChannel" data-do="watch" data-id="'+esc(c.key)+'">'+logo(c)+
      '<span class="rowText"><strong>'+esc(label(c))+'</strong><span>'+esc(shortCountry(c))+' · '+esc(group(c))+'</span></span>'+icon('play')+'</button>').join(''):
      goBtn('watch','Browse the channel directory','btn','screen');
  }
  function credit(){
    return '<p class="owCredit">Search and title data from <a target="_blank" rel="noopener noreferrer" href="https://www.stremio.com/">Cinemeta</a> · IMDb ratings out of 10. Availability varies by service.</p>';
  }
  function home(){
    $('page').innerHTML='<div class="owHome"><section id="spotlight" class="owHero" aria-label="Featured titles">'+featureHtml()+'</section>'+
      '<div id="servicePanel">'+services.panel()+'</div>'+
      '<section class="owSection owLive"><div class="bar"><h2>Live TV</h2><span class="spacer"></span>'+goBtn('guide','TV guide','textBtn','guide')+goBtn('watch','All channels'+icon('right'))+
      hubBtn('back','homeLive',icon('left'),'icon owSlide','Previous channels')+hubBtn('next','homeLive',icon('right'),'icon owSlide','More channels')+'</div>'+
      '<div id="homeLive" class="owRail"></div></section>'+
      '<div id="owHomeSaved"></div><div id="owMovieRow"></div><div id="owSeriesRow"></div>'+
      credit()+'</div>';
    enableSwipe($('spotlight'));
    liveRow();drawSaved();drawTop();
  }
  function drawTop(){
    if(config.kids)return;
    if(scope==='home'){
      for(const type of types){
        const movie=type==='movie',id=movie?'owMovieRow':'owSeriesRow';
        const title=top[type].length?(movie?'Trending movies':'Popular series'):(movie?'Movie picks':'Series picks');
        const old=$(id).querySelector?.('.owRail')?.scrollLeft||0;
        $(id).innerHTML=rail(id+'Track',title,trending(type).slice(0,16),goBtn(movie?'movies':'series','View all'+icon('right')));
        if(old)$(id+'Track').scrollLeft=old;
      }
    }else if(services.isShelf(scope)&&!search)grid();
  }
  function drawSaved(){
    if(config.kids)return;
    const list=saved();
    if(scope==='home'){
      const box=$('owHomeSaved'),x=$('owSavedRail')?.scrollLeft||0;
      box.innerHTML=list.length?rail('owSavedRail','My watchlist',list.slice(0,16),hubBtn('watchlist','','View all'+icon('right'),'textBtn')):'';
      if(list.length&&x)$('owSavedRail').scrollLeft=x;
    }
    if(scope==='library'&&libraryTab==='watchlist'&&$('owSaved'))$('owSaved').innerHTML=watchlist();
  }
  function watchlist(){
    if(config.kids)return '';
    const list=saved();
    return '<section class="owSection"><div class="bar"><h2>My watchlist</h2><span class="counter">'+list.length+'</span><span class="spacer"></span>'+
      goBtn('movies','Browse titles'+icon('right'))+'</div><p class="note">Saved in this browser profile. Watchlist titles stay separate from channel favourites and account sync.</p>'+
      (list.length?'<div class="owGrid">'+list.map(poster).join('')+'</div>':'<div class="owEmpty panel">'+icon('bookmark')+'<h3>Save your first title</h3><p class="note">Use the plus on a movie or series to find it here later.</p>'+goBtn('movies','Explore movies &amp; series','btn primary')+'</div>')+'</section>';
  }


  function browse(){
    const movie=scope==='movies',label=movie?'movies':'TV series';
    return '<section class="owBrowse" aria-label="Discover titles"><div class="bar owBrowseHead">'+
      '<h1>Movies &amp; Series</h1><span class="spacer"></span>'+
      hubBtn('watchlist','',icon('bookmark')+'Watchlist','btn')+hubBtn('liveShelf','',icon('screen')+'Live channels','btn')+'</div>'+
      '<div id="servicePanel">'+services.panel()+'</div>'+
      '<div class="owBrowseBar"><div class="owSwitch">'+goBtn('movies','Movies',movie?'active':'')+goBtn('series','TV Series',movie?'':'active')+'</div>'+
      '<form id="owQuery" aria-label="Search Cinemeta"><label class="search">'+icon('search')+'<input aria-label="Search '+label+'" id="owInput" type="search" maxlength="80" autocomplete="off" placeholder="Search '+label+'"></label>'+
      '<button class="btn primary" type="submit">Search</button></form></div>'+
      '<div class="owFilter"><h2 id="owResults" aria-live="polite"></h2><span class="spacer"></span>'+
      '<select id="owGenre" aria-label="Filter titles by genre"><option value="">All genres</option></select></div>'+
      '<div id="owGrid" class="owGrid"></div><div id="owExtra"></div>'+credit()+'</section>';
  }
  function setupBrowse(){
    for(const tab of document.querySelectorAll('.owSwitch button'))tab.setAttribute('aria-pressed',String(tab.dataset.go===scope));
    $('owQuery').onsubmit=e=>{e.preventDefault();runSearch($('owInput').value)};
    $('owInput').oninput=()=>{if(!$('owInput').value&&search)resetSearch()};
    $('owGenre').onchange=e=>{genre=e.target.value;limit=24;grid()};
    grid();
  }
  function grid(){
    if(config.kids||!services.isShelf(scope)||!$('owGrid'))return;
    const type=currentType(),movie=type==='movie',all=search?search.items:trending(type);
    const genres=unique(all.flatMap(t=>t.genres)).sort();
    if(!genres.includes(genre))genre='';
    $('owGenre').innerHTML=options([['','All genres'],...genres.map(g=>[g,esc(g)])],genre);
    $('owGenre').disabled=!genres.length;
    const visible=genre?all.filter(t=>t.genres.includes(genre)):all;
    const title=search?(search.loading?'Searching…':(search.failed?'Local matches':'Results')+' for “'+search.q+'”'):
      top[type].length?(movie?'Trending movies':'Popular series'):(movie?'Movie picks':'Series picks');
    $('owResults').innerHTML=esc(title)+(search?' '+hubBtn('reset','','Clear','textBtn'):'');
    $('owGrid').innerHTML=visible.slice(0,limit).map(poster).join('')||
      '<p class="owNone note">'+(search?.loading?'Searching the catalogue…':search?.failed?'No matches in the saved selection.':'No matching titles. Try a different title or genre.')+'</p>';
    const offline=search?search.failed:failed.has(type);
    $('owExtra').innerHTML=(visible.length>limit?hubBtn('more','','Show more','btn'):'')+
      (offline?'<span class="note">Cinemeta is unavailable. Showing titles on this device.</span> '+hubBtn('retry','','Try again','textBtn'):'');
  }
  async function requestTitles(type,q,controller){
    const url=endpoint+type+'/top'+(q?'/search='+encodeURIComponent(q):'')+'.json';
    const timeout=setTimeout(()=>controller.abort(),10500);
    try{
      const r=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:q?'no-store':'default'});
      if(!r.ok)throw Error('Catalogue offline');
      const payload=await r.json();
      if(!Array.isArray(payload?.metas))throw Error('Invalid response');
      const list=titles(payload.metas.slice(0,100),type);
      if(q){
        const exact=t=>Number(t.name.toLowerCase()===q.toLowerCase());
        return list.map(t=>known(t.id)||t).sort((a,b)=>exact(b)-exact(a));
      }
      if(!q&&!list.length)throw Error('No titles');
      return list;
    }finally{clearTimeout(timeout)}
  }
  async function refresh(){
    if(config.kids||loading)return;
    loading=true;
    try{
      await Promise.all(types.map(async type=>{
        try{
          const items=await requestTitles(type,'',new AbortController());
          if(!config.kids){top[type]=items;failed.delete(type)}
        }catch{failed.add(type)}
      }));
      drawTop();
    }finally{loading=false}
  }
  function leave(){
    activeSearch?.abort();activeSearch=null;search=null;genre='';limit=24;opened=null;
  }
  function resetSearch(){
    leave();$('owInput').value='';grid();
  }
  async function runSearch(value){
    if(config.kids||!services.isShelf(scope))return;
    const q=text(value,80).replace(/\s+/g,' ');
    if(!q)return resetSearch();
    if(/https?:|@|[<>]|(?:^|[?&# ])(?:token|access_token|key|password|code|session)=/i.test(q))return toast('Search by title only. Leave out links and account details.');
    leave();
    const type=currentType(),controller=activeSearch=new AbortController();
    const current=search={q,loading:true,items:[]};
    grid();
    try{
      current.items=await requestTitles(type,q,controller);
    }catch{
      current.failed=true;
      current.items=titles([...top[type],...picks,...saved()],type).filter(t=>t.name.toLowerCase().includes(q.toLowerCase()));
    }
    if(activeSearch!==controller)return;
    current.loading=false;activeSearch=null;grid();
  }
  function details(t){
    if(config.kids||!t)return;
    opened=t;
    const vip=services.vipLink();
    const load=!t.description||!t.imdbRating||!t.trailer;
    modal(t.name,'<div class="owDetail"><img src="'+image(t)+'" alt="" referrerpolicy="no-referrer"><div>'+
      '<div id="owFacts" class="owMeta">'+score(t)+'<span>'+metadata(t)+'</span></div><p id="owSummary">'+esc(t.description||'Loading title details…')+'</p></div></div>'+
      '<div class="group owActions">'+saveButton(t)+'<span id="owTrailer">'+trailer(t)+'</span>'+
      '<a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.imdb.com/title/'+t.id+'/">IMDb'+icon('external')+'</a></div>'+
      '<div class="owLookup"><strong>'+(vip?'Find on Flixtor VIP':'Find on a streaming service')+'</strong>'+
      '<p class="note">'+(vip?'Copy the title, open Flixtor VIP and paste it into search. ':'Open a service from My Library and search for this title. ')+'Availability is unverified.</p>'+
      '<div class="owCopy"><input id="owCopyTitle" value="'+esc(t.name)+'" readonly aria-label="Title to copy">'+hubBtn('copy',t.id,icon('copy')+'Copy title','btn')+'</div>'+
      '<div id="owCopyResult" role="status" class="note"></div>'+
      (vip||hubBtn('services','',icon('external')+'My streaming services','btn primary'))+'</div>');
    if(load)return fillDetails(t);
  }
  // Some searches return only a name and ID. Fetch the single selected record.
  // The provider's poster, website and stream URLs are never used as markup.
  async function fillDetails(t){
    const owner=profile,summary=$('owSummary');
    const live=()=>owner===profile&&opened===t&&!config.kids&&$('dialog').open&&summary.isConnected&&summary===$('owSummary');
    try{
      const r=await fetch('https://v3-cinemeta.strem.io/meta/'+t.type+'/'+t.id+'.json',{
        credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(9000)
      });
      if(!r.ok)throw Error();
      const extra=cleanTitle((await r.json()).meta,t.type);
      if(!live()||!extra||extra.id!==t.id)return;
      const update={...t};
      for(const key of ['description','genres','year','runtime','imdbRating','trailer']){
        if(!update[key].length&&extra[key].length)update[key]=extra[key];
      }
      $('owFacts').innerHTML=score(update)+'<span>'+metadata(update)+'</span>';
      summary.textContent=update.description||'No synopsis available.';
      $('owTrailer').innerHTML=trailer(update);
      if(search?.items.includes(t)){
        search.items=search.items.map(m=>m===t?update:m);grid();
      }
      if(saved().some(v=>v.id===t.id)){
        profile.watchlist=saved().map(v=>v.id===t.id?update:v);save();drawSaved();
      }
      opened=update;
    }catch{/* Keep all local actions available if the provider is down. */}
    finally{if(live()&&!t.description)summary.textContent='No synopsis available.'}
  }
  async function copyTitle(t){
    const field=$('owCopyTitle'),message=$('owCopyResult');
    if(!t||!field||t.name!==field.value||config.kids)return;
    try{
      await navigator.clipboard.writeText(t.name);
      message.textContent='Title copied.';
    }catch{
      field.focus();field.select();message.textContent='Title selected. Use Copy on your device.';
    }
  }
  function toggle(t){
    if(config.kids||!t)return;
    const items=saved(),on=items.some(v=>v.id===t.id);
    profile.watchlist=on?items.filter(v=>v.id!==t.id):[t,...items];
    const stored=save();
    saved();
    for(const button of document.querySelectorAll('[data-hub="save"][data-id="'+t.id+'"]')){
      const mini=button.classList.contains('owMark');
      const label=(on?'Add '+t.name+' to':'Remove '+t.name+' from')+' watchlist';
      button.setAttribute('aria-label',label);button.title=label;button.setAttribute('aria-pressed',String(!on));
      button.innerHTML=icon(on?'plus':'check')+(mini?'':on?'Watchlist':'Saved');
    }
    drawSaved();
    if(stored)toast(on?'Removed from your watchlist.':'Saved to your watchlist.');
  }
  function changeFeature(index,focusAction='',id=''){
    if(scope!=='home'||config.kids)return;
    feature=(index+features.length)%features.length;
    const box=$('spotlight');
    box.innerHTML=featureHtml();
    if(focusAction)box.querySelector('[data-hub="'+focusAction+'"][data-id="'+id+'"]')?.focus({preventScroll:true});
  }
  // Leave vertical page scrolling, zoom, links and the browser's edge gestures alone.
  function enableSwipe(box){
    let origin=null;
    box.addEventListener('touchstart',e=>{
      const p=e.touches[0];
      origin=e.touches.length===1&&!e.target.closest('button,a')&&p.clientX>26&&p.clientX<innerWidth-26?
        {x:p.clientX,y:p.clientY,id:p.identifier}:null;
    },{passive:true});
    box.addEventListener('touchcancel',()=>{origin=null},{passive:true});
    box.addEventListener('touchend',e=>{
      const from=origin;origin=null;
      const p=e.changedTouches[0];
      if(!from||e.touches.length||!p||from.id!==p.identifier)return;
      const dx=p.clientX-from.x,dy=p.clientY-from.y;
      if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.6)changeFeature(feature+(dx<0?1:-1));
    },{passive:true});
  }
  function handle(e){
    if(config.kids)return;
    if(e.target.closest('a[data-trailer]')&&!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&player.phase!=='idle')stopPlayer();
    const b=e.target.closest('[data-hub]');
    if(!b)return;
    const {hub:action,id}=b.dataset;
    switch(action){
      case 'details':details(find(id));break;
      case 'save':toggle(find(id));break;
      case 'copy':copyTitle(find(id));break;
      case 'services':case 'watchlist':libraryTab=action;go('library');break;
      case 'reset':resetSearch();break;
      case 'more':limit+=24;grid();break;
      case 'liveShelf':$('shelfSearch')?.scrollIntoView({block:'center'});$('shelfSearch')?.focus({preventScroll:true});break;
      case 'retry':if(search)runSearch(search.q);else refresh();break;
      case 'back':case 'next':{
        const track=$(id);if(track)track.scrollBy({left:track.clientWidth*.86*(action==='next'?1:-1),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});break;
      }
      case 'pick':case 'prevPick':case 'nextPick':{
        changeFeature(action==='pick'?Number(id):feature+(action==='nextPick'?1:-1),action,id);break;
      }
    }
  }
  document.addEventListener('click',handle);
  document.addEventListener('error',e=>{
    if(e.target?.tagName==='IMG'&&e.target.closest('.owPoster,.owDetail,.owHero'))e.target.remove();
  },true);
  const routes={home:'home',live:'watch',movies:'movies',series:'series',guide:'guide',library:'library',watchlist:'library',services:'library'};
  function remember(){
    if(!started||!window.location||!window.history)return;
    const name=scope==='watch'?'live':scope==='library'&&['watchlist','services'].includes(libraryTab)?libraryTab:scope;
    const hash=Object.hasOwn(routes,name)&&name!=='home'?'#'+name:'';
    if(location.hash!==hash){
      try{history.replaceState(null,'',location.pathname+location.search+hash)}catch{/* Browsing still works without URL updates. */}
    }
  }
  function route(){
    const hash=location.hash.slice(1);
    if(hash==='add-flixtor-vip'){services.setup();return}
    const view=Object.hasOwn(routes,hash)?routes[hash]:'home';
    libraryTab=['watchlist','services'].includes(hash)&&!config.kids?hash:'stars';
    go(config.kids&&['home','movies','series'].includes(view)?'watch':view);
  }
  function start(){
    started=true;route();window.addEventListener('hashchange',route);
  }
  function arrived(){
    remember();
    if(started&&!config.kids&&(scope==='home'||services.isShelf(scope))&&!loading) {
      if(!top.movie.length&&!top.series.length&&!failed.size)refresh();
    }
  }
  return {start,arrived,leave,home,liveRow,browse,setupBrowse,watchlist,cleanTitle,titles,details,runSearch,refresh,remember,toggle,saved};
})();
