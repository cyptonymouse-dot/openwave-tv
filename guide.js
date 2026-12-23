'use strict';
// Schedules are optional. The default view never guesses what is airing.
const HALF=1800000;
let guideData=null,exampleGuide=false;
function guideNow(c){
  return guideData?.get(c.id)?.find(p=>p.start<=Date.now()&&p.end>Date.now());
}
function programmes(c){
  if(exampleGuide){
    const g=guides.find(g=>g[0]===c.id);
    if(!g)return [];
    const now=Math.floor(Date.now()/HALF)*HALF;
    return g.slice(2).map((title,i)=>({title,start:now+HALF*i,end:now+HALF*(i+1),id:c.id,sample:true}));
  }
  return (guideData?.get(c.id)||[]).filter(p=>p.end>Date.now()).slice(0,4);
}
function channelGuide(){
  const ids=guideData?Array.from(guideData.keys()):guides.map(g=>g[0]);
  return ids.map(id=>byId.get(id)).filter(visibleChannel);
}
function programmeCards(){
  let channels=channelGuide().map(c=>[c,programmes(c).find(p=>p.start<=Date.now())]).filter(([,p])=>!!p).slice(0,4);
  const live=!!channels.length;
  if(!live)channels=guides.map(g=>byId.get(g[0])).filter(visibleChannel).slice(0,4).map(c=>[c,null]);
  document.querySelector('.lineup').hidden=!channels.length;
  $('lineupTitle').textContent=live?(exampleGuide?'Sample guide':'On now'):'Explore live TV';
  $('lineup').innerHTML=channels.map(([c,p])=>{
    const pct=p?Math.round((Date.now()-p.start)*100/(p.end-p.start)):0;
    return '<button data-do="'+(p?'programme':'watch')+'" data-id="'+esc(p?c.id+'|'+p.start:c.key)+'" class="show"><div class="art '+art(c)+'" style="--pct:'+pct+'%"></div><strong>'+esc(p?p.title:label(c))+'</strong><small>'+esc(p?label(c):group(c))+'</small></button>';
  }).join('');
}
function drawGuide(){
  const rows=channelGuide(),withGuide=!!(guideData||exampleGuide);
  const headline=exampleGuide?'Sample programmes only. Live channels may show different content.':guideData?'Imported XMLTV listings in local time. Reminders appear while OpenWave is open.':'Watch a channel or load an XMLTV file for programme times and reminders.';
  const actions=(config.kids?'':btn('loadGuide','Load TV guide','','btn primary','guide')+
    (withGuide?btn('resetGuide','Clear guide'):btn('sampleGuide','See example')))+
    (withGuide?btn('guideNow','Now')+btn('guideLater','Later'):'');
  $('page').innerHTML=pageHeader('Programme guide','TV guide',headline,actions)+
    (withGuide?'<div class="panel guide"><div class="guideGrid"><div class="guideHead"><strong>Channel</strong><b>'+(guideOffset?'Later':'Now or next')+'</b><b>Following</b><b>After that</b></div>':
      '<div class="panel libraryRows">')+
    (rows.map(c=>{
      if(!withGuide)return row(c);
      const slots=programmes(c).slice(guideOffset,guideOffset+3);
      return '<div class="guideRow"><button class="rowBtn" data-do="watch" data-id="'+esc(c.key)+'">'+logo(c)+'<span class="rowText"><strong>'+esc(label(c))+'</strong><span>'+esc(group(c))+'</span></span></button>'+
      (slots.map(p=>'<button class="slot '+(p.start<=Date.now()?'nowSlot':'')+'" data-do="programme" data-id="'+esc(p.id+'|'+p.start)+'"><strong>'+esc(p.title)+'</strong><span>'+instant(p.start)+' – '+clock(p.end)+(reminders.some(r=>r.start===p.start&&r.id===p.id)?' · Saved':'')+'</span></button>').join('')||'<span class="note">No upcoming listings</span>')+'</div>';
    }).join('')||noResults('No listings match the current channel filters.'))+(withGuide?'</div>':'')+'</div>';
}
function findSlot(id){
  const [key,at]=id.split('|'),c=byId.get(key);
  if(visibleChannel(c))return programmes(c).find(p=>p.start===Number(at));
}
function programme(id){
  const p=findSlot(id);if(!p)return toast('Listing has ended.');
  const c=byId.get(p.id),saved=reminders.some(r=>r.start===p.start&&r.id===p.id);
  modal(p.title,'<div class="art feature '+art(c)+'"></div><div class="bar"><b>'+esc(label(c))+'</b><span class="tag">'+(p.sample?'Sample guide':'Imported guide')+'</span></div><p class="note">'+instant(p.start)+' – '+clock(p.end)+'</p>'+
    '<div class="group">'+btn('watch','Watch channel',c.key,'btn primary','play')+(p.start>Date.now()?btn('remind',saved?'Remove reminder':'Remind me',id,'btn','clock'):'')+'</div><p class="note">Reminders appear on this device while OpenWave TV is open.</p>');
}
function remind(id){
  const p=findSlot(id);if(!p||p.start<=Date.now())return;
  const next=reminders.filter(r=>r.id!==p.id||r.start!==p.start);
  if(next.length===reminders.length)next.push(p);
  reminders=next;put('reminders',reminders);closeModal();drawGuide();
}
function xmlTime(value){
  const parts=String(value).match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?(?:\s*(?:Z|UTC|([+-])(\d\d)(\d\d)))?$/);
  if(!parts)return NaN;
  const [,y,m,d,h,min,s,sign,oh,om]=parts;
  return Date.UTC(+y,+m-1,+d,+h,+min,Number(s||0))-(sign==='-'?-1:1)*(Number(oh||0)*60+Number(om||0))*60000;
}
function guideImport(){
  form('Load TV guide',field('Local XMLTV file','<input type="file" accept=".xml,.xmltv,text/xml,application/xml" required id="guideFile">')+
    '<p class="note">Up to 12 MB. Match the full channel ID including feed edition. Listings stay in this tab. Only reminders are saved on this device.</p>','Load guide',async note=>{
      const file=$('guideFile').files[0];
      if(!file||file.size>12000000)throw Error('Choose an XMLTV file up to 12 MB.');
      const raw=await file.text();
      if(!note.isConnected||!$('dialog').open)return;
      if(/<!ENTITY/i.test(raw))throw Error('Choose a guide without XML entity definitions.');
      const xml=new DOMParser().parseFromString(raw.replace(/<!DOCTYPE[^>]*>/i,''),'application/xml');
      if(xml.querySelector('parsererror')||xml.documentElement.localName!=='tv')throw Error('Invalid XMLTV file.');
      const next=new Map();
      for(const el of xml.getElementsByTagName('programme')){
        const id=el.getAttribute('channel');
        if(!byId.has(id)||!publicKey('id:'+id+'|'))continue;
        const start=xmlTime(el.getAttribute('start')),end=xmlTime(el.getAttribute('stop'));
        const title=el.querySelector('title')?.textContent?.trim().slice(0,160);
        if(!title||!(end>start&&end>Date.now()))continue;
        if(!next.has(id))next.set(id,[]);
        next.get(id).push({id,title,start,end});
      }
      if(!next.size)throw Error('No current or future programmes match the full channel IDs in this directory.');
      for(const items of next.values())items.sort((a,b)=>a.start-b.start);
      resetGuide(false,next);
    });
}
function resetGuide(sample=false,data=null){
  exampleGuide=sample;guideData=data;guideOffset=0;
  reminders=reminders.filter(r=>!r.sample);put('reminders',reminders);
  closeModal();drawGuide();programmeCards();updateTitle();
}

