'use strict';
// Use the existing public client configuration. Supabase RLS authorises every write.
const cloud=window.OPENWAVE_CLOUD||{},sessionKey='openwave_admin_session';
const connected=!!(cloud.url?.startsWith('https://')&&cloud.anonKey);
const globalAPI='/rest/v1/openwave_global_channels';
const suggestionsAPI='/rest/v1/openwave_suggestions';
const privateAPI='/rest/v1/openwave_private_favourites';
let session=connected?savedJSON(sessionKey,null):null,isAdmin=false,refreshing=null,globalError='',globalRequest=0;
const adminActions=new Set(['manage','publish','reject','replace','restore','batch','daily','adminTab','test','review','updateGlobal','refreshQueue']);
const authorised=()=>!!(isAdmin&&session?.access_token&&!config.kids);
const signedIn=()=>!!(session?.access_token&&session?.user?.id);
function storeSession(value){
  session=value;
  try{
    if(value)localStorage.setItem(sessionKey,JSON.stringify(value));
    else localStorage.removeItem(sessionKey);
  }catch{}
}
function setAccess(ok){
  isAdmin=ok;
  if(selected&&player.phase==='idle')ordered=linkList(selected);
  if(!ok&&selected&&edits[selected.key]&&ordered.includes(edits[selected.key])){
    stopPlayer();ordered=linkList(selected);updateTitle();
  }
  if(!ok){
    queue=[];
    if(batch&&!batch.addStar)batch.controller.abort();
    if(scope==='admin')go('watch');
  }
  viewPrefs();updateTitle();
}
async function request(path,method='GET',payload,token,prefer){
  if(!connected)throw Error('The account service is unavailable.');
  const headers={apikey:cloud.anonKey};
  if(token)headers.Authorization='Bearer '+token;
  else if(cloud.anonKey.split('.').length===3)headers.Authorization='Bearer '+cloud.anonKey;
  if(payload)headers['Content-Type']='application/json';
  if(prefer)headers.Prefer=prefer;
  let res;
  try{
    res=await fetch(cloud.url.replace(/\/$/,'')+path,{method,headers,body:payload?JSON.stringify(payload):undefined,
      redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(16000)});
  }catch{throw Error('Cannot reach OpenWave. Check your connection and retry.')}
  const data=await res.json().catch(()=>null);
  if(!res.ok){
    const msg=res.status===429?'Too many requests. Try again later.':res.status===409?'Already saved. Refresh the list.':
      res.status===401?'Your session expired. Sign in again.':res.status===403?'This account does not have permission.':
      path.includes('grant_type=password')?'Check your email and OpenWave TV password or use Forgot password.':'Could not complete the request. Please retry.';
    throw Object.assign(Error(msg),{status:res.status});
  }
  return data;
}
function remember(data){
  if(!data?.access_token||!data.user?.id)throw Error('Could not confirm your session.');
  storeSession({...data,expires_at:data.expires_at||Math.floor(Date.now()/1000)+(data.expires_in||3600)});
}
async function tokenFor(user){
  if(!signedIn()||user!==session.user.id)throw Error('Please sign in again.');
  if(session.expires_at&&Date.now()/1000>session.expires_at-90){
    if(!refreshing){
      const original=session;
      const refresh=async()=>{
        if(original!==session)return;
        const latest=savedJSON(sessionKey,null);
        if(latest?.user?.id===user&&latest.expires_at>original.expires_at){storeSession(latest);return}
        try{
          const data=await request('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:original.refresh_token});
          if(original===session&&data?.user?.id===user)remember(data);
        }catch(e){
          if(original===session&&[400,401,403].includes(e.status)){storeSession(null);setAccess(false)}
          throw e;
        }
      };
      refreshing=(navigator.locks?.request?navigator.locks.request('openwave-session',refresh):refresh()).finally(()=>refreshing=null);
    }
    await refreshing;
  }
  if(session?.user?.id!==user||!session?.access_token)throw Error('Please sign in again.');
  return session.access_token;
}
async function memberRequest(path,method='GET',payload,prefer,user=session?.user?.id){
  const token=await tokenFor(user);
  if(config.kids)throw Error('Exit Kids mode first.');
  try{
    const result=await request(path,method,payload,token,prefer);
    if(user!==session?.user?.id||config.kids)throw Error('Your session changed.');
    return result;
  }catch(e){
    if(e.status===401&&session?.access_token===token){storeSession(null);setAccess(false)}
    if(e.status===403)setAccess(false);
    throw e;
  }
}
async function checkAccess(){
  if(!signedIn()||config.kids)return setAccess(false);
  const id=session.user.id;
  try{
    const rows=await memberRequest('/rest/v1/openwave_admins?select=user_id&user_id=eq.'+encodeURIComponent(id));
    if(session?.user?.id!==id)return;
    setAccess(Array.isArray(rows)&&rows.some(r=>r.user_id===id));
    if(authorised()){await refreshQueue();daily()}
  }catch(e){
    if(session?.user?.id===id)setAccess(false);
    toast(e.message);
  }
}
async function reloadGlobal(){
  const ticket=++globalRequest;
  try{
    const rows=await request(globalAPI+'?select=id,channel_key,name,stream_url,stream_urls,logo,category,country,created_at&order=created_at.desc');
    if(ticket!==globalRequest)return;
    if(!Array.isArray(rows))throw Error();
    const next=new Map();
    for(const row of rows){
      const c=sharedChannel(row);
      if(c&&!next.has(c.key))next.set(c.key,row);
    }
    globalRows=next;globalError='';
  }catch{
    if(ticket===globalRequest)globalError='Global Favourites could not refresh. Please retry.';
  }
  if(ticket===globalRequest&&directory.length)assemble();
}
function accountButton(){
  $('account').hidden=config.kids;
  $('account').textContent=signedIn()?'Account':'Sign in';
  $('account').title=signedIn()?'Account and private sync':'Sign in with your OpenWave TV account';
}
function account(after=''){
  if(config.kids)return parental();
  if(!connected)return toast('Account service unavailable. Local channels still work.');
  if(signedIn()){
    return modal('Account','<p class="break">'+esc(session.user.email||'Signed in')+'</p><p class="note">'+
      (isAdmin?'Administrator · Global Favourites are shared with everyone.':'Your account has private favourites.')+
      ' Signing out leaves the local profile on this browser.</p><div class="group">'+btn('sync','Private sync','','btn primary','refresh')+
      btn('signOut','Sign out')+btn('checkRole','Refresh access')+'</div>');
  }
  form('Sign in to OpenWave TV',field('Email','<input type="email" id="adminEmail" autocomplete="username" required>')+
    field('Password','<input type="password" id="adminPassword" autocomplete="current-password" required>')+
    '<a href="./reset-password.html">Forgot password?</a><p class="note">Use your existing OpenWave TV account. Sign-in does not upload local favourites. Only approved administrators can publish.</p>',
    'Sign in',async note=>{
      const email=$('adminEmail').value.trim(),password=$('adminPassword').value;
      $('adminPassword').value='';note.textContent='Signing in…';
      const data=await request('/auth/v1/token?grant_type=password','POST',{email,password});
      if(!note.isConnected||!$('dialog').open)return;
      remember(data);setAccess(false);closeModal();await checkAccess();
      if(!signedIn())return;
      if(after==='sync')syncPanel();
      else if(after==='suggest')suggest(selected);
      else toast(isAdmin?'Signed in as administrator.':'Signed in. Your favourites stay here until you choose to sync.');
    });
}
async function signOut(){
  const token=session?.access_token;
  storeSession(null);setAccess(false);closeModal();
  if(token)await request('/auth/v1/logout?scope=local','POST',undefined,token).catch(()=>{});
  toast('Signed out on this device.');
}
window.addEventListener('storage',e=>{
  // A parent who enables Kids mode in one tab also locks other open tabs.
  if(e.key==='openwave_live_v2.config'&&e.newValue&&JSON.parse(e.newValue).kids!==config.kids){
    location.reload();return;
  }
  if(e.key===sessionKey||e.key===null){
    const previous=session?.user?.id;
    session=savedJSON(sessionKey,null);
    if(previous!==session?.user?.id){closeModal();setAccess(false);checkAccess()}
  }
});
async function readKeys(api,order){
  const keys=[],user=session?.user?.id;
  for(let offset=0;;){
    const rows=await memberRequest(api+'?select=channel_key&order='+order+'&limit=500&offset='+offset,'GET',undefined,undefined,user);
    if(!Array.isArray(rows))throw Error('No response. Try again.');
    keys.push(...rows.map(r=>r.channel_key).filter(publicKey).map(canonical));
    if(rows.length<500)return unique(keys);
    offset+=rows.length;
  }
}
const syncKeys=()=>profile.stars.filter(k=>completeId(lookup.get(k)));
function syncPanel(){
  if(config.kids)return parental();
  const n=syncKeys().length;
  modal('Private sync','<p><strong>'+esc(profile.name)+'</strong> · '+fmt(n)+' public channel ID'+(n===1?'':'s')+' on this browser</p>'+
    '<p class="note">Sync is manual. Save adds IDs to your private account. Merge brings them to this profile. Imported streams, personal URLs, history, PINs and profiles stay on this device.</p>'+
    (signedIn()?'<p class="break">'+esc(session.user.email||'Signed in')+'</p><div class="group">'+btn('saveCloud','Save to account','','btn primary','refresh')+
      btn('loadCloud','Merge from account')+btn('clearCloud','Clear account copy','','textBtn danger')+'</div>':btn('signSync','Sign in to sync','','btn primary'))+
    '<h3>Transfer by file</h3><div class="group">'+btn('export','Export favourites')+btn('importStars','Import favourites')+'</div>');
}
async function mergeStars(keys,note){
  const extras=unique(keys.filter(publicKey).map(canonical)).map(k=>lookup.get(k))
    .filter(c=>completeId(c)&&!profile.stars.includes(c.key)&&healthOf(c)!=='unavailable');
  if(!extras.length)throw Error('No new matching channels to add.');
  const good=extras.filter(c=>healthOf(c)==='working'),checks=extras.filter(c=>healthOf(c)!=='working');
  if(batch)throw Error('Finish the current check first.');
  form('Merge favourites?','<p>'+good.length+' recently verified. '+checks.length+' need a playback check.</p>'+
    '<p class="note">Only working channels will be added. Keep this tab open while muted checks run. Checks use data and can be stopped. Existing favourites stay in place.</p>',
    checks.length?'Check and merge':'Merge',()=>{
      profile.stars=unique([...profile.stars,...good.map(c=>c.key)]);save();closeModal();list(false);updateTitle();
      if(scope==='library')drawLibrary();
      if(checks.length)runBatch(checks,true);
      else toast('Favourites merged.');
    });
}
function syncAction(action){
  if(!signedIn())return account('sync');
  const user=session.user.id,p=profile,keys=syncKeys().filter(k=>healthOf(lookup.get(k))!=='unavailable');
  const clear=action==='clearCloud',saveTo=action==='saveCloud';
  if(saveTo&&!keys.length)return toast('No eligible public favourites to save.');
  form(clear?'Clear account copy?':saveTo?'Save to your account?':'Merge from account?',
    '<p class="break">'+esc(session.user.email||'Signed in')+'</p><p class="note">'+
    (clear?'This removes all synced channel IDs from your account. Local favourites and Global Favourites stay unchanged.':
     saveTo?'Add '+fmt(keys.length)+' public channel ID'+(keys.length===1?'':'s')+' from '+esc(p.name)+' to your private account. Existing IDs are kept.':
     'Look up your private channel IDs and check them against this browser’s directory.')+'</p>',clear?'Clear account copy':saveTo?'Save to account':'Continue',async note=>{
       if(session?.user?.id!==user||p!==profile)throw Error('Account or profile changed.');
       note.textContent='Connecting…';
       if(clear)await memberRequest(privateAPI+'?user_id=eq.'+encodeURIComponent(user),'DELETE',undefined,'return=minimal',user);
       else if(saveTo){
         const existing=new Set(await readKeys(privateAPI,'channel_key.asc'));
         const pending=keys.filter(k=>!existing.has(k));
         if(!note.isConnected||!$('dialog').open)return;
         if(pending.length)await memberRequest(privateAPI,'POST',pending.map(channel_key=>({channel_key})),'return=minimal',user);
       }else{
         const stored=await readKeys(privateAPI,'channel_key.asc');
         if(!note.isConnected||!$('dialog').open||p!==profile)return;
         return mergeStars(stored,note);
       }
       if(note.isConnected){closeModal();toast(clear?'Private account copy cleared.':'Saved to your private account.')}
    });
}

async function refreshQueue(){
  if(!authorised())return;
  try{
    const keys=await readKeys(suggestionsAPI,'created_at.asc,channel_key.asc');
    if(authorised()){queue=keys;drawAdminRows()}
  }catch{toast('Submissions could not refresh. Retry from Admin.')}
}
function suggest(c){
  if(!completeId(c)||globalRows.has(c.key))return toast('Choose a public channel outside Global Favourites.');
  if(!signedIn())return account('suggest');
  form('Suggest for Global Favourites?', '<p>'+esc(label(c))+'</p><p class="note">Send this public channel ID for admin review. No private links or stars will be shared. An admin must verify playback and confirm publication.</p>','Submit suggestion',async()=>{
    try{await memberRequest(suggestionsAPI,'POST',{channel_key:c.key},'return=minimal')}
    catch(e){if(e.status!==409)throw e;closeModal();return toast('You already suggested this channel.')}
    closeModal();toast('Submitted for admin review.');if(authorised())refreshQueue();
  });
}
async function dismiss(key){
  if(!authorised()||!publicKey(key))throw Error('Administrator access required.');
  await memberRequest(suggestionsAPI+'?channel_key=eq.'+encodeURIComponent(key),'DELETE',undefined,'return=minimal');
  queue=queue.filter(k=>k!==key);drawAdminRows();
}
function dismissDialog(key){
  form('Dismiss suggestion?', '<p>'+esc(lookup.has(key)?label(lookup.get(key)):key)+'</p><p class="note">Clear pending requests for this channel. The public list stays unchanged.</p>','Dismiss',async()=>{
    await dismiss(key);closeModal();toast('Suggestion dismissed.');
  });
}
function publishControls(){
  const box=$('globalPublishing'),c=selected;
  box.hidden=!authorised()||!c||!!c.private||!!c.recovered;
  if(box.hidden){box.replaceChildren();return}
  const shared=globalRows.has(c.key);
  box.innerHTML=(shared?btn('publish','Remove from global',c.key,'btn danger','globe'):btn('publish','Publish globally',c.key,'btn primary','globe'))+
    btn('manage','Manage',c.key,'btn')+(shared?'<small>In Global Favourites</small>':'');
}
// Publish only a link whose fingerprint matches playback. Local overrides,
// imported streams and undisclosed alternate URLs are never sent.
function eligibleSource(value){
  const url=clean(value);
  if(!/^https:\/\//i.test(url))return false;
  const {hostname,search,hash}=new URL(url);
  return !search&&!hash&&hostname.includes('.')&&!/^(localhost|127\.|0\.|10\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.local$|^(\[)/i.test(hostname);
}
async function checkedLink(c){
  const r=health[c.key];
  if(!c||c.private||c.recovered||statusFor(r)!=='working'||!r.signature)return '';
  const candidates=edits[c.key]?[edits[c.key]]:unique([...c.urls,...c.extra]);
  for(const url of candidates)if(eligibleSource(url)&&await urlFingerprint(url)===r.signature)return url;
  return '';
}
async function globalToggle(c,update=false){
  if(!authorised()||!c||c.private||c.recovered)return;
  const original=globalRows.get(c.key),remove=!!original&&!update,user=session.user.id;
  if(update&&!original)return toast('Refresh Global Favourites first.');
  if(globalError)return toast('Refresh Global Favourites before changing the list.');
  const url=remove?'':await checkedLink(c);
  if(!remove&&!url){
    return modal('Playback check required','<p>'+esc(label(c))+'</p><p class="note">Verify a public HTTPS link without credentials or query parameters before publishing. Personal alternatives are excluded.</p>'+
      '<div class="group">'+btn('test','Check playback',c.key,'btn primary','pulse')+btn('replace','Test another link',c.key)+'</div>');
  }
  const title=remove?'Remove from Global Favourites?':update?'Update the global stream?':'Publish globally?';
  form(title,'<p><strong>'+esc(label(c))+'</strong></p>'+(url?'<p class="break">'+esc(url)+'</p>':'')+
    '<p class="note">'+(remove?'Remove this channel for everyone? Personal favourites will stay on each device.':
      'Everyone will see this channel and the verified link. Confirm that you can share this public stream.'+(update?' The previous public source will remain as a backup.':''))+'</p>',
      remove?'Remove for everyone':update?'Update for everyone':'Publish globally',async note=>{
      if(!authorised()||user!==session.user.id||globalRows.get(c.key)?.id!==original?.id)throw Error('Refresh and review this channel again.');
      if(!remove&&url!==await checkedLink(lookup.get(c.key)))throw Error('Check playback again before publishing.');
      if(!note.isConnected||!$('dialog').open)return;
      note.textContent='Updating Global Favourites…';
      const route=globalAPI+(original?'?id=eq.'+encodeURIComponent(original.id):'');
      const payload=remove?undefined:update?{stream_url:url,stream_urls:unique([original.stream_url,...(Array.isArray(original.stream_urls)?original.stream_urls:[])]).filter(u=>clean(u)&&u!==url).slice(0,30)}:
        {channel_key:c.key,name:c.name.slice(0,200),stream_url:url,stream_urls:[],logo:clean(c.logo),category:c.group||'General',country:c.cc||'',created_by:user};
      const rows=await memberRequest(route,remove?'DELETE':update?'PATCH':'POST',payload,'return=representation',user);
      if(!Array.isArray(rows)||rows.length!==1)throw Error('No change confirmed. Refresh Global Favourites.');
      closeModal();let message=remove?'Removed from Global Favourites.':update?'Global stream updated.':'Published to Global Favourites.';
      if(!remove&&queue.includes(c.key)){
        try{await dismiss(c.key)}catch{message='Published. Refresh Submissions to dismiss the request.'}
      }
      if(!remove&&edits[c.key]===url){delete edits[c.key];put('edits',edits)}
      await reloadGlobal();toast(globalError||message);
    });
}
function manage(c){
  if(!authorised()||!c)return;
  const r=health[c.key],shared=globalRows.has(c.key),requested=queue.includes(c.key),draft=edits[c.key];
  modal('Manage channel','<div class="entry">'+logo(c)+'<div class="grow"><strong>'+esc(label(c))+'</strong><p class="note">'+esc(country(c))+' · '+esc(group(c))+'</p></div>'+badge(c)+'</div>'+
    '<p class="note">'+(r?esc(instant(r.at)+' · '+r.detail):'Check for four seconds of moving video before publishing.')+'</p>'+
    '<div class="group">'+btn('test','Check playback',c.key,'btn primary','pulse')+btn('watch','Watch',c.key,'btn','play')+'</div>'+
    '<h3>'+(draft?'Local replacement':'Stream source')+'</h3><div class="break">'+esc(draft||c.urls[0])+'</div><p class="note">'+c.extra.length+' matching backups. Test a replacement here before updating the shared list.</p>'+
    '<div class="group">'+btn('replace','Test replacement',c.key,'btn','edit')+(draft?btn('restore','Discard replacement',c.key):'')+'</div>'+
    '<h3>Global Favourites</h3><p class="note">'+(shared?'Shared with everyone.':'Publication requires a verified link and your confirmation.')+'</p>'+
    '<div class="group">'+(shared?btn('updateGlobal','Update global link',c.key)+btn('publish','Remove from global',c.key,'btn danger'):btn('publish',requested?'Review and publish':'Publish globally',c.key,'btn primary'))+
    (requested?btn('reject','Dismiss suggestion',c.key):'')+'</div>');
}

