'use strict';

// These are local website bookmarks. They never become channels or enter a
// playlist, public directory, account backup, playback check or suggestion.
const services = (() => {
  const vip = 'flixtor.vip';
  const isShelf = view => view === 'movies' || view === 'series';
  const isOpen = () => isShelf(scope) || scope === 'home' || (scope === 'library' && ['services','watchlist'].includes(libraryTab));
  const displayName = host => host === vip ? 'Flixtor VIP' : host;
  let limit = 24;

  // Accept a public HTTPS homepage only. Recheck stored values when rendering.
  // Reject pasted paths and sign-in links instead of saving any part of them.
  function domain(value) {
    if (typeof value !== 'string') return '';
    const host = value.trim().toLowerCase().replace(/^https:\/\//, '').replace(/\/$/, '');
    if (host.length > 253 || !/^[a-z0-9.-]+$/.test(host)) return '';
    const labels = host.split('.');
    if (labels.length < 2 || !/^[a-z]{2,63}$/.test(labels.at(-1))) return '';
    if (labels.some(part => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part) || part.startsWith('xn--'))) return '';
    if (/(\.|^)(localhost|local|internal|lan|home|invalid|test|onion)$/.test(host)) return '';
    if (host === 'www.' + vip) return vip;
    return host;
  }
  function saved() {
    if (config.kids || !Array.isArray(profile.services)) return [];
    return unique(profile.services.map(domain).filter(Boolean));
  }
  function launch(host,style='btn primary') {
    const name = esc(displayName(host));
    const target = host===vip && !profile.vipNewTab ? '_self' : '_blank';
    return '<a class="'+style+'" href="https://' + esc(host) + '/" data-service="' + esc(host) +
      '" target="'+target+'" rel="noopener noreferrer" referrerpolicy="no-referrer">Open ' + name + icon('external') + '</a>';
  }
  function vipLink(){
    return saved().includes(vip)?launch(vip):'';
  }
  function card(host) {
    const name = esc(displayName(host));
    const mark = host === vip ? 'F' : esc(host[0].toUpperCase());
    return '<article class="serviceCard panel"><div class="serviceInfo">' +
      '<span class="serviceMark" aria-hidden="true">' + mark + '</span><div class="grow">' +
      '<h3>' + name + '</h3><small>' + (host === vip ? vip : 'Website shortcut') + '</small></div>' +
      '<button class="icon" data-do="removeService" data-id="' + esc(host) + '" aria-label="Remove ' + name + ' shortcut" title="Remove shortcut">' + icon('trash') + '</button></div>' +
      launch(host)+'</article>';
  }
  function panel() {
    if (config.kids) return '';
    const hosts = saved();
    if (scope==='home'||isShelf(scope)){
      if(!hosts.length && scope==='home')return '';
      return '<div class="owServices">'+
        (hosts.length?hosts.map(host=>launch(host,'btn owServiceLink')).join('')+
          '<button class="textBtn" data-hub="services">Manage services'+icon('right')+'</button>':
          btn('addService','Add service','','btn','plus')+'<span class="note">Save a private shortcut to your streaming service.</span>')+'</div>';
    }
    return '<section class="serviceShelf" aria-label="My streaming services">' +
      '<div class="bar"><h2>My streaming services</h2>' +
      (hosts.length ? btn('addService','Add service','','btn','plus') : '') + '</div>' +
      (hosts.length ? '<div class="serviceCards">' + hosts.map(card).join('') + '</div>' +
        (hosts.includes(vip)?tick('vipNewTab','Open Flixtor VIP in a new tab',!!profile.vipNewTab):'')+
        '<p class="note">Sign in on the service’s website if asked. Anyone sharing this browser profile may be able to use its sign-in.</p>' :
        '<div class="serviceEmpty panel"><span class="serviceMark">' + icon('external') + '</span>' +
        '<div class="grow"><strong>Add a subscription shortcut</strong><p class="note">Keep a link to a streaming website in this profile on this browser.</p></div>' +
        btn('addService','Add service','','btn primary','plus') + '</div>') + '</section>';
  }
  document.addEventListener('change',event=>{
    if(event.target.id==='vipNewTab'&&scope==='library'&&libraryTab==='services'&&saved().includes(vip)){
      profile.vipNewTab=event.target.checked;save();refreshPanel();$('vipNewTab')?.focus();
    }
  });
  function refreshPanel() {
    const parent = $('servicePanel');
    if (parent && isOpen()) parent.innerHTML = panel();
  }
  function add(preset = false) {
    if (config.kids || !isOpen()) return;
    const owner = profile;
    if (preset && saved().includes(vip)) {
      closeModal();refreshPanel();toast('Flixtor VIP is already saved in this profile.');return;
    }
    const fields = preset ? '<div class="serviceInfo"><span class="serviceMark">F</span><div><strong>Flixtor VIP</strong><p class="note">https://flixtor.vip/</p></div></div>' :
      field('Website domain','<input type="text" id="serviceDomain" placeholder="example.com" maxlength="262" autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="url" required>') +
      '<div class="group"><button type="button" class="btn tiny" data-do="chooseVip">' + icon('plus') + 'Flixtor VIP</button></div>';
    form(preset ? 'Add Flixtor VIP?' : 'Add streaming service', fields +
      '<p class="note">Save the website address in <strong>' + esc(owner.name) + '</strong> on this browser. Anyone using this browser profile may open it. Sign in only on the provider’s website.</p>',
      'Add shortcut', () => {
        if (config.kids || profile !== owner || !isOpen()) return closeModal();
        const host = preset ? vip : domain($('serviceDomain').value);
        if (!host) throw Error('Enter a website domain only. Leave out login details, paths and access links.');
        const existing = saved();
        if (existing.includes(host)) throw Error('This service is already in your profile.');
        profile.services = [host, ...existing];
        const stored = save();
        closeModal();refreshPanel();
        if (stored) toast(displayName(host) + ' added to this profile.');
      });
  }
  function remove(host) {
    if (config.kids || !isOpen() || !saved().includes(host)) return;
    const owner = profile;
    form('Remove shortcut?', '<p>Remove ' + esc(displayName(host)) + ' from ' + esc(owner.name) +
      ' on this browser? Your subscription and provider sign-in will stay unchanged.</p>', 'Remove shortcut', () => {
        if (config.kids || profile !== owner || !isOpen()) return closeModal();
        profile.services = saved().filter(s => s !== host);
        const stored = save();
        closeModal();refreshPanel();if (stored) toast('Shortcut removed.');
      });
  }

  // Never navigate via a fragment. A single fixed setup link opens a confirmation.
  function setup() {
    if (window.location?.hash !== '#add-flixtor-vip') return;
    try{history.replaceState(null, '', location.pathname + location.search)}catch{/* Only an explicit add can save a shortcut. */}
    if (config.kids){go('watch');return toast('Exit Kids mode to add a streaming service.')}
    go('movies');add(true);
  }
  function offerHomepage(value) {
    if (config.kids || domain(value) !== vip) return false;
    go('movies');add(true);return true;
  }
  function canOpen(host, href) {
    return !config.kids && isOpen() && saved().includes(host) && href === 'https://' + host + '/';
  }
  // A normal link keeps sign-in in the provider's origin. Do not probe,
  // fetch, preconnect or transfer tokens. Stop competing audio on launch.
  function onLaunch(event) {
    const link = event.target.closest('a[data-service]');
    if (!link) return;
    if (!canOpen(link.dataset.service,link.getAttribute('href'))) return event.preventDefault();
    if (!event.defaultPrevented && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      if (player.phase !== 'idle') stopPlayer();
    }
  }
  document.addEventListener('click',onLaunch);

  function channelMatches(c,view) {
    if (!isShelf(view) || !c || c.private || config.kids) return false;
    const category = view === 'movies' ? /^(movies?|classic)$/i : /^series$/i;
    return c.group.split(';').some(g => category.test(g.trim()));
  }
  function drawRows(reset = false) {
    if (!isShelf(scope) || config.kids || !$('shelfRows')) return;
    if (reset) limit = 24;
    const q = $('shelfSearch').value.trim().toLowerCase();
    const items = directory.filter(c => channelMatches(c,scope) && matches(c,q));
    $('shelfCount').textContent = fmt(items.length);
    $('shelfRows').innerHTML = items.slice(0,limit).map(c => '<div class="libRow">' + row(c) + '</div>').join('') ||
      noResults(directory.length ? 'No matching live channels.' : 'Waiting for live channels…');
    $('shelfMore').hidden = items.length <= limit;
  }
  function draw() {
    if (config.kids || !isShelf(scope)) return;
    const liveTitle = scope==='movies' ? 'Live movie channels' : 'Live series channels';
    $('page').innerHTML = hub.browse() +
      '<section class="shelfListings"><div class="bar"><h2>' + liveTitle + '</h2><span class="counter" id="shelfCount"></span>' +
      '<label class="search">' + icon('search') + '<input id="shelfSearch" type="search" placeholder="Search live channels" aria-label="Search live channels" autocomplete="off"></label></div>' +
      '<div id="shelfRows" class="libraryRows"></div><div id="shelfMore" hidden>' + btn('moreShelf','Show more') + '</div></section>';
    hub.setupBrowse();
    $('shelfSearch').oninput = () => drawRows(true);
    drawRows(true);
  }
  function more() {limit += 24; drawRows()}
  return {setup,vipLink,isShelf,draw,drawRows,more,panel,add,remove,offerHomepage,domain,canOpen,channelMatches};
})();
