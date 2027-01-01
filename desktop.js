// Desktop controls operate on the same tabs, settings and reader as the compact UI.
const $=id=>document.getElementById(id);
const svg=body=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+body+'</svg>';
const path=d=>svg('<path d="'+d+'"/>');
const plus=path('M5 12h14M12 5v14');
const cross=path('M6 6l12 12M6 18 18 6');
const search=svg('<circle cx="10" cy="10" r="6.4"/><path d="m15 15 5 5"/>');
const star=path('m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.2-5.6-3-5.6 3 1.1-6.2-4.6-4.5 6.3-.9z');
const user=svg('<circle fill="#aecbfa" stroke="none" cx="12" cy="12" r="12"/><circle fill="#185abc" stroke="none" cx="12" cy="9" r="4"/><path fill="#185abc" stroke="none" d="M4 20a9 7 0 0 1 16 0q-8 7-16 0"/>');
const appsIcon=svg('<g stroke="none" fill="currentColor">'+[5,12,19].map(x=>[5,12,19].map(y=>'<circle cx="'+x+'" cy="'+y+'" r="2"/>').join('')).join('')+'</g>');
const lens=svg('<g stroke-width="2.6"><path stroke="#ea4335" d="M3 9V7q0-3 3-3h3"/><path stroke="#4285f4" d="M15 4h3q3 0 3 3v3M3 15v2q0 3 3 3h4"/><circle stroke="none" fill="#4285f4" cx="12" cy="12" r="4"/><circle fill="#34a853" stroke="none" cx="19" cy="18" r="2.4"/><path stroke="#fbbc04" d="M3 16v1q0 2 1 2.3"/></g>');
const mic=svg('<rect x="9" y="2" width="6" height="13" rx="3" fill="#4285f4" stroke="none"/><path d="M12 18v4" stroke="#34a853"/><path d="M5 11a7 7 0 0 0 2 5" stroke="#fbbc04"/><path d="M7 16a7 7 0 0 0 12-5" stroke="#ea4335"/>');
// Original geometric wordmark. The selected engine is identified in the search field.
const wordmark='<svg role="img" aria-label="Browser" viewBox="0 0 333 80">'+
  '<g stroke-width="10" stroke-linejoin="round" stroke-linecap="butt" fill="none">'+
  '<path stroke="#4285f4" d="M7 7h22c22 0 22 31 0 31H7h23c25 0 25 34 0 34H7Z"/>'+
  '<path stroke="#ea4335" d="M64 77V27m0 18q6-19 22-13"/>'+
  '<circle stroke="#fbbc05" cx="112" cy="52" r="20.5"/>'+
  '<path stroke="#4285f4" d="m139 28 15 44 14-41 14 41 15-44"/>'+
  '<path stroke="#34a853" d="M237 39c-7-14-31-10-30 2 0 12 31 8 31 21 0 13-26 16-34 1"/>'+
  '<path stroke="#ea4335" d="m250 57 37-14c-6-18-39-16-39 9 0 22 27 28 38 11"/>'+
  '<path stroke="#4285f4" d="M302 77V27m0 18q6-19 26-13"/></g></svg>';

export function installDesktop(api){
  const {compact,node,tool,menu,current,entry,bookmarks,visits,downloads,tabs}=api;
  const panel=$('browsePanel'),dock=panel.querySelector('.lb-address-row'),strip=$('browseStrip');
  const guide=$('sourceGuide'),home=$('browseHomeSearch'),links=guide.querySelector('.lb-home-links');
  const address=$('browseAddress'),box=address.parentElement,submit=$('browseSubmit');
  const query=$('browseHomeQuery'),sheet=$('browseSheet'),shelf=$('browseShelf');
  function button(id,name,icon,fn){
    const b=tool(name,fn,'pc');
    b.setAttribute('aria-label',name);b.id=id;b.innerHTML=icon;return b;
  }
  function label(b,text){b.title=text;b.setAttribute('aria-label',text);}
  const minimize=button('minimizeWindow','最小化（タブを保持）',path('M2 12h20'),api.closeBrowser);
  $('browseExpand').before(minimize);
  const expand=$('browseExpand');
  function syncWindow(){
    const full=!!document.fullscreenElement;
    expand.classList.toggle('restored',full);
    label(expand,full?'元に戻す':'最大化（全画面）');
  }
  document.addEventListener('fullscreenchange',syncWindow);
  const download=button('desktopDownloads','ダウンロード',path('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'),()=>api.library(downloads,'ダウンロード'));
  const profile=button('desktopProfile','プロフィール',user,showProfile);
  function showProfile(){
    api.showSheet('プロフィール');
    const face=node('div',null,'profile-face');face.innerHTML=user;
    sheet.append(face,node('h3',current().privateMode?'履歴を残さないタブ':'このブラウザ'),
      node('p','ログイン不要で利用できます。通常タブの閲覧履歴は最新100件までこのブラウザに保存されます。再読み込みするとタブは閉じます。'),
      tool('履歴を残さないタブを開く',()=>api.newTab(true)),tool('ブラウザをカスタマイズ',customize));
  }
  const bookmark=button('desktopStar','ブックマークに追加',star,()=>{
    const url=entry()?.url;
    if(!url)return api.library(bookmarks,'ブックマーク');
    if(!api.canBookmark(url))return;
    const old=bookmarks.findIndex(b=>b.url===url);
    if(old<0)bookmarks.unshift({title:current().title,url});else bookmarks.splice(old,1);
    $('browsePanel').querySelector('[role=alert]').textContent=old<0?'ブックマークに追加しました':'ブックマークを削除しました';
    refresh();
  });
  const options=button('desktopOptions','ブラウザのツール',path('M4 4h6V3a2.5 2.5 0 1 1 5 0v1h5v6h1a2.5 2.5 0 1 1 0 5h-1v5h-6a3 3 0 1 0-6 0H4v-6a3 3 0 1 0 0-6z'),()=>toggleOptions(popup.hidden));
  const popup=node('section',null,'pc');popup.id='desktopSettings';popup.hidden=true;
  popup.setAttribute('aria-label','ブラウザのツール');
  popup.append(node('strong','ブラウザのツール'));
  options.setAttribute('aria-controls',popup.id);
  options.setAttribute('aria-expanded','false');
  function toggleOptions(open){
    menu(false);popup.hidden=!open;
    options.setAttribute('aria-expanded',String(open));
    if(open)$('browseMode').focus({preventScroll:true});
  }
  panel.append(popup);
  panel.addEventListener('pointerdown',e=>{
    if(!popup.hidden&&!popup.contains(e.target)&&!options.contains(e.target))toggleOptions(false);
  });
  panel.addEventListener('focusin',e=>{
    if(!popup.hidden&&!popup.contains(e.target)&&!options.contains(e.target))toggleOptions(false);
  });
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!popup.hidden){e.preventDefault();toggleOptions(false);options.focus();}
  });
  $('sourceChoose').addEventListener('click',()=>{if(!compact.matches)toggleOptions(false);});
  dock.append(options,download,profile);
  const homeNav=node('nav',null,'pc');homeNav.id='desktopNav';
  function external(name,url,icon){
    const el=node('a',name,'pc');el.href=url;el.target='_blank';el.rel='noopener noreferrer';
    if(icon){el.innerHTML=icon;label(el,name);}
    return el;
  }
  homeNav.append(external('Gmail','https://mail.google.com/'),external('画像','https://images.google.co.jp/'),
    button('desktopApps','Google アプリ',appsIcon,()=>{
      api.showSheet('Google アプリ');const list=node('div',null,'app-links');
      for(const [name,url] of [['検索','www.google.co.jp'],['マップ','maps.google.co.jp'],['YouTube','www.youtube.com'],['Gmail','mail.google.com'],['ドライブ','drive.google.com'],['カレンダー','calendar.google.com'],['翻訳','translate.google.co.jp'],['フォト','photos.google.com'],['ニュース','news.google.com']]){
        const a=external(name,'https://'+url+'/');a.prepend(node('b',name[0]));list.append(a);
      }
      sheet.append(list);
    }),button('desktopAccount','プロフィール',user,showProfile));
  guide.prepend(homeNav);
  const brand=node('div',null,'pc');brand.id='desktopBrand';brand.innerHTML=wordmark;home.before(brand);
  const voice=button('desktopVoice','音声で検索',mic,()=>{
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!Recognition){query.focus();return;}
    const speech=new Recognition();speech.lang='ja-JP';
    speech.onresult=e=>{query.value=e.results[0][0].transcript;query.focus();};
    speech.onerror=()=>{panel.querySelector('[role=alert]').textContent='音声を認識できませんでした。';};
    speech.onend=()=>{voice.disabled=false;query.placeholder=promptText();};
    try{speech.start();voice.disabled=true;query.placeholder='お話しください…';}catch{query.focus();}
  });
  voice.hidden=!(window.SpeechRecognition||window.webkitSpeechRecognition);
  home.append(voice,external('Google レンズで画像検索','https://lens.google.com/',lens));
  const add=button('addShortcut','ショートカットを追加','<b>'+plus+'</b><span>ショートカットを追加</span>',()=>editShortcut());
  links.append(add);
  // Retain the original compact shortcuts (including their preconnect listeners).
  const defaults=Array.from(links.querySelectorAll('[data-site]'));
  function tile(link){
    const holder=node('div',null,'tile-holder');
    const dots=tool('',()=>editShortcut(link),'pc edit-tile');
    label(dots,link.title+' のショートカットを編集');
    dots.innerHTML=svg('<path stroke-width="3" d="M12 5h.01M12 12h.01M12 19h.01"/>');
    link.before(holder);holder.append(link,dots);
    link.oncontextmenu=e=>{if(!compact.matches){e.preventDefault();editShortcut(link);}};
    return holder;
  }
  for(const el of defaults){
    el.title=el.textContent.trim();
    tile(el);
  }
  function countTiles(){
    add.hidden=links.querySelectorAll('.tile-holder:not(.removed)').length>=10;
  }
  function removeTile(link){
    const holder=link.parentElement;
    if(holder.querySelector('[data-site]'))holder.classList.add('removed');
    else holder.remove();
    countTiles();
  }
  function restoreTiles(){
    for(const el of defaults){
      const holder=el.parentElement;
      holder.querySelector('.custom-link')?.remove();
      holder.classList.remove('replaced','removed');
      holder.querySelector('.edit-tile').onclick=()=>editShortcut(el);
      label(holder.querySelector('.edit-tile'),el.title+' のショートカットを編集');
    }
    countTiles();
  }
  // Keep custom links in memory, consistent with bookmarks and browsing history.
  function editShortcut(existing){
    api.showSheet(existing?'ショートカットを編集':'ショートカットを追加');
    const form=node('form',null,'shortcut-form');
    const name=node('input'),url=node('input'),error=node('output');
    name.required=url.required=true;name.maxLength=48;url.maxLength=2048;
    name.value=existing?.title||'';url.value=existing?.dataset.url||existing?.dataset.site||'';
    const nameLabel=node('label','名前'),urlLabel=node('label','URL');
    nameLabel.append(name);urlLabel.append(url);
    form.append(nameLabel,urlLabel,error);
    if(existing)form.append(tool('削除',()=>{removeTile(existing);api.hideSheet();}));
    const save=node('button','保存');save.type='submit';
    form.append(tool('キャンセル',api.hideSheet),save);sheet.append(form);name.focus();
    form.onsubmit=e=>{
      e.preventDefault();
      let target;
      try{
        const raw=url.value.trim();
        target=new URL(/^[a-z]+:/i.test(raw)?raw:'https://'+raw);
        if(!name.value.trim()||!/^https?:$/.test(target.protocol)||target.username||target.password)throw Error();
      }catch{error.textContent='名前と有効なウェブサイトのURLを入力してください。';return;}
      const link=existing?.dataset.url?existing:tool('',null,'pc custom-link');
      link.dataset.url=target.href;link.title=name.value.trim();
      link.replaceChildren(node('b',Array.from(link.title)[0]),node('span',link.title));
      link.oncontextmenu=e=>{e.preventDefault();editShortcut(link);};
      link.onclick=e=>e.shiftKey?editShortcut(link):api.navigate(link.dataset.url);
      if(!existing){add.before(link);tile(link);}
      else{
        const holder=existing.parentElement;
        if(link!==existing){existing.after(link);holder.classList.add('replaced');}
        const dots=holder.querySelector('.edit-tile');
        dots.onclick=()=>editShortcut(link);label(dots,link.title+' のショートカットを編集');
      }
      countTiles();api.hideSheet();
    };
  }
  const customizeButton=button('desktopCustomize','ブラウザをカスタマイズ',path('m4 16 12-12 4 4-12 12H4zm10-10 4 4')+'ブラウザをカスタマイズ',customize);
  guide.append(customizeButton);
  customizeButton.setAttribute('aria-controls','appearance');customizeButton.setAttribute('aria-expanded','false');
  const colors=[
    ['default','標準','#d3e3fd','#0b57d0'],['mist','スカイブルー','#b6d5ff','#1b63b7'],
    ['indigo','インディゴ','#bfc6ff','#404e93'],['lilac','ライラック','#e2ceff','#745294'],
    ['sea','アクア','#adede8','#09685e'],['green','セージ','#b5dabd','#236448'],
    ['lime','ライム','#d5e9ab','#556934'],['olive','オリーブ','#dce2bc','#636938'],
    ['sand','サンド','#f4e0bb','#84562b'],['gold','ゴールド','#ffe393','#775800'],
    ['peach','ピーチ','#ffcfae','#914619'],['coral','コーラル','#ffbfb6','#933829'],
    ['pink','ローズ','#f7c1d5','#8f3860'],['plum','プラム','#eac1ee','#7a357b'],
    ['lavender','ラベンダー','#d7c8ff','#59439b'],['slate','グレー','#ccd2d9','#42474e']
  ];
  const appearance=node('aside',null,'pc');appearance.id='appearance';appearance.hidden=true;
  appearance.setAttribute('aria-label','ブラウザをカスタマイズ');
  panel.append(appearance);
  function save(key,value){try{localStorage.setItem('browser.desktop.'+key,value);}catch{}}
  function pref(key){try{return localStorage.getItem('browser.desktop.'+key);}catch{return null;}}
  const dark=matchMedia('(prefers-color-scheme: dark)');
  let mode=pref('mode')||'device';
  function colorMode(){
    const night=compact.matches||mode==='device'?dark.matches:mode==='dark';
    document.body.classList.toggle('night-mode',night);
    for(const b of appearance.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
  }
  dark.addEventListener('change',colorMode);
  compact.addEventListener('change',colorMode);
  colorMode();
  function setTheme(key){
    const selected=colors.find(c=>c[0]===key)||colors[0];
    const value=key==='mountain'?key:selected[0];
    guide.dataset.background=value;panel.dataset.tint=value;
    panel.style.setProperty('--tint',selected[2]);panel.style.setProperty('--accent',selected[3]);
    for(const b of appearance.querySelectorAll('[data-theme]'))b.setAttribute('aria-pressed',String(value===b.dataset.theme));
    save('theme',value);
  }
  function hideAppearance(){
    appearance.hidden=true;customizeButton.setAttribute('aria-expanded','false');
  }
  function customize(){
    api.hideSheet();
    if(!appearance.hidden){hideAppearance();return;}
    appearance.hidden=false;customizeButton.setAttribute('aria-expanded','true');
    appearance.querySelector('button').focus({preventScroll:true});
  }
  const heading=node('header','ブラウザをカスタマイズ');
  heading.append(button('appearanceClose','閉じる',cross,()=>{hideAppearance();customizeButton.focus();}));
  const design=node('section');
  const previewFrame=node('div',null,'color-sample');
  previewFrame.innerHTML='<div><i></i><i></i><i></i></div><b></b>';
  design.append(node('h3','デザイン'),previewFrame);
  const mountain=tool('山と湖',()=>setTheme('mountain'));mountain.dataset.theme='mountain';
  const modes=node('div',null,'modes');
  for(const [key,name] of [['light','明'],['dark','暗'],['device','デバイス']]){
    const btn=tool(name,()=>{mode=key;save('mode',key);colorMode();});
    btn.dataset.mode=key;modes.append(btn);
  }
  const grid=node('div',null,'theme-choices');
  for(const [key,name,light,accent] of colors){
    const b=tool(name,()=>setTheme(key));b.dataset.theme=key;
    b.setAttribute('aria-label',name);b.replaceChildren(node('i'));
    b.style.setProperty('--light',light);b.style.setProperty('--deep',accent);
    grid.append(b);
  }
  design.append(mountain,modes,grid);
  const shortcuts=node('section'),toggle=node('label','ショートカットを表示');
  const show=node('input');show.type='checkbox';show.role='switch';show.checked=pref('links')!=='off';
  function showLinks(){links.classList.toggle('hide-tiles',!show.checked);}
  show.onchange=()=>{save('links',show.checked?'on':'off');showLinks();};
  showLinks();toggle.append(show);
  shortcuts.append(node('h3','ショートカット'),toggle,tool('ショートカットを編集',()=>{
    api.showSheet('ショートカットを編集');
    for(const holder of links.querySelectorAll('.tile-holder:not(.removed)')){
        const el=holder.querySelector('.custom-link')||holder.firstChild;
        sheet.append(tool(el.title,()=>editShortcut(el)));
      }
    if(!add.hidden)sheet.append(tool('ショートカットを追加',()=>editShortcut()));
  }));
  shortcuts.append(tool('標準に戻す',restoreTiles));
  appearance.append(heading,design,shortcuts);
  setTheme(pref('theme'));colorMode();
  panel.addEventListener('keydown',e=>{
    if(!e.defaultPrevented&&e.key==='Escape'&&!appearance.hidden&&!shelf.open){
      e.preventDefault();hideAppearance();customizeButton.focus();
    }
  });
  compact.addEventListener('change',hideAppearance);
  panel.addEventListener('close',hideAppearance);
  // Move the original inputs rather than maintaining a second set of settings.
  function movable(el,host,before=null){
    const marker=document.createComment(el.id||el.className);
    if(el.parentNode)el.before(marker);else panel.append(marker);
    return ()=>compact.matches?marker.after(el):host.insertBefore(el,before);
  }
  const moves=[
    movable(dock.querySelector('.lb-page-mode'),popup),movable(guide.querySelector('.lb-run-option'),popup),
    movable($('sourceChoose'),popup),movable(guide.querySelector('.lb-home-help'),popup),
    movable($('browseTabs'),strip.parentElement,strip),movable($('browseHome'),dock,box),
    movable($('browseOriginal'),dock,options),movable($('browseTools'),dock),
    movable(submit,box,address),movable(bookmark,box)
  ];
  box.addEventListener('click',e=>{
    if(e.target===box||e.target===$('browseHost'))address.focus();
  });
  const savedBar=node('nav',null,'pc');savedBar.id='savedBar';
  savedBar.setAttribute('aria-label','ブックマーク バー');
  savedBar.hidden=true;guide.prepend(savedBar);
  let barKey;
  function updateBar(){
    savedBar.hidden=!bookmarks.length||current().privateMode;
    const key=JSON.stringify(bookmarks.slice(0,12).map(b=>[b.title,b.url]));
    if(savedBar.hidden||key===barKey)return;
    barKey=key;
    const items=node('div');
    for(const mark of bookmarks.slice(0,12)){
      const b=tool(mark.title,()=>api.navigate(mark.url));
      b.title=mark.title+' — '+mark.url;
      b.prepend(fallbackIcon.cloneNode(true));
      items.append(b);
    }
    const folder=button('allBookmarks','すべてのブックマーク',path('M3 5h7l2 2h9v12H3Z')+'すべてのブックマーク',()=>api.library(bookmarks,'ブックマーク'));
    savedBar.replaceChildren(items,folder);
  }
  const initialPrompt=query.placeholder;
  const promptText=()=>api.engine()+' で検索または URL を入力';
  function layout(){
    toggleOptions(false);
    if(shelf.open)api.hideSheet();
    for(const move of moves)move();
    query.placeholder=compact.matches?initialPrompt:promptText();
    if(current()){strip.removeAttribute('data-stamp');api.updateTools();}
    if(!compact.matches){
      syncWindow();
      address.setAttribute('role','combobox');address.setAttribute('aria-autocomplete','list');
      address.setAttribute('aria-controls','addressChoices');address.setAttribute('aria-expanded','false');
    }else{
      for(const name of ['role','aria-autocomplete','aria-expanded','aria-controls'])address.removeAttribute(name);
      $('browseIcon').classList.remove('new-tab');
      $('browseStrip').querySelector('.lb-current-tab').draggable=false;
    }
  }
  compact.addEventListener('change',layout);
  layout();
  function refresh(){
    if(compact.matches)return;
    if(guide.hidden||!$('browseFailure').hidden)hideAppearance();
    const url=entry()?.url;
    const saved=!!url&&bookmarks.some(b=>b.url===url);
    bookmark.hidden=!!url&&!api.canBookmark(url);
    box.dataset.engine=api.engine();
    updateBar();
    bookmark.setAttribute('aria-pressed',String(saved));
    label(bookmark,!url?'ブックマーク':saved?'ブックマークを削除':'このタブをブックマークに追加 (Ctrl+D)');
    if(!voice.disabled)query.placeholder=promptText();
    if(!$('browseReader').querySelector('.lb-youtube')){
      address.placeholder=promptText();address.setAttribute('aria-label',promptText());
    }
    const blank=!url&&current().title==='ホーム';
    if(blank)$('browseTitle').textContent=(current().privateMode?'◒ ':'')+(current().group?current().group+' / ':'')+'新しいタブ';
    $('browseIcon').classList.toggle('new-tab',blank);
    download.hidden=!downloads.length;
    submit.title=submit.getAttribute('aria-label');
    $('browseTabs').title='タブを検索 (Ctrl+Shift+A)';
    profile.classList.toggle('private',current().privateMode);
  }
  // Reuse the isolated thumbnail captured when a tab was last visible.
  const preview=node('aside',null,'pc');preview.id='tabHover';preview.hidden=true;
  const context=node('section',null,'pc');context.id='tabContext';context.hidden=true;
  panel.append(preview,context);
  let hoverTimer;
  function closeHover(){
    clearTimeout(hoverTimer);preview.hidden=true;preview.replaceChildren();
  }
  function hover(el,tab){
    closeHover();
    hoverTimer=setTimeout(()=>{
      if(!el.isConnected||compact.matches||dragged||!context.hidden||shelf.open||!panel.open)return;
      const visit=tab.history[tab.position];
      preview.append(node('strong',tab.title==='ホーム'?'新しいタブ':tab.title),
        node('small',visit.url?new URL(visit.url).hostname:'Browser'));
      const shot=api.tabPictures.get(tab);
      if(!tab.privateMode&&shot?.entry===visit){
        const canvas=node('canvas');
        canvas.width=shot.picture.width;canvas.height=shot.picture.height;
        canvas.getContext('2d').drawImage(shot.picture,0,0);preview.append(canvas);
      }
      preview.style.left=Math.max(4,Math.min(innerWidth-270,el.getBoundingClientRect().left))+'px';
      preview.hidden=false;
    },420);
  }
  function tabMenu(e,tab){
    if(compact.matches)return;
    e.preventDefault();closeHover();context.replaceChildren();
    function option(name,fn){
      context.append(tool(name,()=>{context.hidden=true;fn();}));
    }
    const url=tab.history[tab.position].url;
    option('新しいタブ',()=>api.newTab(tab.privateMode));
    option('タブを複製',()=>api.newTab(tab.privateMode,url));
    option(tab.pinned?'固定を解除':'固定',()=>{
      tabs.splice(tabs.indexOf(tab),1);tab.pinned=!tab.pinned;
      if(tab.pinned)tabs.unshift(tab);else tabs.push(tab);
      api.updateTools();
    });
    option('タブを閉じる',()=>api.closeTab(tab));
    context.hidden=false;
    context.style.left=Math.max(4,Math.min(e.clientX,innerWidth-context.offsetWidth-5))+'px';
    context.style.top=Math.max(4,Math.min(e.clientY,innerHeight-context.offsetHeight-5))+'px';
    context.firstChild.focus({preventScroll:true});
  }
  panel.addEventListener('pointerdown',e=>{closeHover();if(!context.contains(e.target))context.hidden=true;});
  panel.addEventListener('focusin',e=>{if(!context.contains(e.target))context.hidden=true;});
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!context.hidden){e.preventDefault();context.hidden=true;$('browseTabs').focus();}
  });
  strip.addEventListener('scroll',closeHover);
  compact.addEventListener('change',()=>{closeHover();context.hidden=true;});
  function decorateTab(el,tab,active){
    if(compact.matches)return;
    el.classList.toggle('pinned',!!tab.pinned);
    if(!active){
      const title=el.textContent.replace(/ホーム$/,(v)=>tab.title==='ホーム'?'新しいタブ':v);
      el.removeAttribute('title');
      el.onpointerenter=e=>{if(e.pointerType==='mouse')hover(el,tab);};
      el.onpointerleave=closeHover;
      const icon=node('span',null,'inactive-icon');
      if(tab.favicon){
        const img=node('img');img.alt='';img.referrerPolicy='no-referrer';img.src=tab.favicon;icon.append(img);
      }else if(!tab.history[tab.position].url)icon.classList.add('new-tab');
      else icon.append(fallbackIcon.cloneNode(true));
      const close=node('span',null,'inactive-close');close.innerHTML=cross;close.title='タブを閉じる';
      close.onclick=e=>{e.stopPropagation();api.closeTab(tab);};
      el.replaceChildren(icon,node('span',title,'inactive-title'),close);
    }
    el.oncontextmenu=e=>tabMenu(e,tab);
    el.onauxclick=e=>{if(e.button===1&&!compact.matches){e.preventDefault();api.closeTab(tab);}};
    el.draggable=true;
    el.ondragstart=e=>{
      if(compact.matches){e.preventDefault();return;}
      dragged=tab;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','');
    };
    el.ondragend=()=>{dragged=null;clearDrop();};
    el.ondragover=e=>{
      if(!dragged||dragged===tab||!!tab.pinned!==!!dragged.pinned)return;
      e.preventDefault();clearDrop();el.classList.add(tabs.indexOf(dragged)<tabs.indexOf(tab)?'drop-right':'drop-left');
    };
    el.ondrop=e=>{
      e.preventDefault();clearDrop();
      if(!tabs.includes(dragged)||!!tab.pinned!==!!dragged.pinned)return;
      const to=tabs.indexOf(tab);tabs.splice(tabs.indexOf(dragged),1);tabs.splice(to,0,dragged);
      dragged=null;strip.removeAttribute('data-stamp');api.drawTabs();
    };
  }
  const fallbackIcon=$('browseIcon').querySelector('svg');
  let dragged=null;
  function clearDrop(){strip.querySelectorAll('.drop-left,.drop-right').forEach(el=>el.classList.remove('drop-left','drop-right'));}
  strip.addEventListener('wheel',e=>{
    if(!compact.matches&&strip.scrollWidth>strip.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){
      e.preventDefault();strip.scrollLeft+=e.deltaY;
    }
  },{passive:false});
  function tabDescription(url,time){
    const host=url?new URL(url).hostname:'Browser';
    const age=Math.floor((Date.now()-time)/60000);
    return host+' ・ '+(age<1?'たった今':age<60?age+' 分前':Math.floor(age/60)+' 時間前');
  }
  function styleTabs(cards,recent,bar,group){
    const field=sheet.querySelector('input[type=search]');
    const heading=node('div',null,'tab-filter');
    heading.innerHTML=search;heading.append(field,node('kbd','Ctrl+Shift+A'));
    field.placeholder='タブを検索';field.setAttribute('aria-label','タブを検索');
    const tools=node('details',null,'tab-organization');
    tools.append(node('summary','タブを管理'),bar,group,group.nextElementSibling);
    sheet.replaceChildren(heading,node('h3','開いているタブ'),cards);
    if(recent.children.length){
      const closed=node('details',null,'closed-section');closed.open=true;
      closed.append(node('summary','最近閉じたタブ'),recent);
      sheet.append(closed);
    }
    const empty=node('p','一致するタブがありません');empty.hidden=true;
    sheet.append(empty,tools);
    field.addEventListener('input',()=>{
      if(field.value&&recent.parentElement)recent.parentElement.open=true;
      empty.hidden=!!sheet.querySelector('.lb-tool-row:not([hidden])');
    });
    field.onkeydown=e=>{
      if(e.isComposing)return;
      const matches=Array.from(sheet.querySelectorAll('.lb-tool-row:not([hidden]) .lb-tool-name')).filter(b=>b.offsetHeight);
      if(e.key==='Enter'){e.preventDefault();matches[0]?.click();}
      if(e.key==='ArrowDown'){e.preventDefault();matches[0]?.focus();}
    };
    for(const row of [...cards.children,...recent.children]){
      const close=row.querySelector('.lb-tool-x');
      if(close)close.title='タブを閉じる';
      const label=row.querySelector('.lb-tool-name');
      const title=Array.from(label.childNodes).find(n=>n.nodeType===Node.TEXT_NODE);
      if(title){label.title=title.data;title.replaceWith(node('span',title.data,'tab-caption'));}
    }
    field.focus({preventScroll:true});
  }
  function openWindow(){
    api.hideSheet();
    window.open(location.origin+location.pathname,'_blank','popup,noopener,noreferrer');
  }
  function styleMenu(grid){
    if(compact.matches)return;
    const keys={'＋ 新規タブ':'Ctrl+T','履歴':'Ctrl+H','ダウンロード':'Ctrl+J','☆ ブックマークに追加':'Ctrl+D','ページ内検索':'Ctrl+F','原文を保存':'Ctrl+S'};
    const items=new Map();
    for(const b of Array.from(grid.children)){
      const name=b.title;items.set(name,b);
      b.setAttribute('aria-label',name);
      if(/^[☆★] /.test(name))b.lastChild.textContent=name.slice(2);
      if(keys[name])b.dataset.shortcut=keys[name];
      if(['履歴','ブックマーク','ダウンロード','リーディングリスト','タブ一覧'].includes(name))b.classList.add('submenu');
      if(name==='＋ 新規タブ'){b.lastChild.textContent='新しいタブ';label(b,'新しいタブ');grid.prepend(b);}
    }
    const privateTab=button('desktopPrivate','履歴を残さないタブ',path('M3 12h18M6 12l2-8 4 1 4-1 2 8M5 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0m8 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0m-2 0h2')+'履歴を残さないタブ',()=>api.newTab(true));
    // Keep application-specific reader actions together below the common commands.
    const start=items.get('＋ 新規タブ');
    const nextWindow=button('desktopWindow','新しいウィンドウ',path('M3 4h18v16H3ZM3 9h18')+'新しいウィンドウ',openWindow);
    nextWindow.dataset.shortcut='Ctrl+N';privateTab.dataset.shortcut='Ctrl+Shift+N';
    start.after(nextWindow,privateTab);
    privateTab.after(...['履歴','ダウンロード','ブックマーク','リーディングリスト','タブ一覧'].map(k=>items.get(k)));
    items.get('タブ一覧').classList.add('end-group');
    const zoom=sheet.querySelector('.lb-scale:has(span)');
    if(zoom){
      zoom.querySelector('span').textContent='ズーム';
      if(!expand.hidden)zoom.append(button('menuExpand','全画面',expand.innerHTML,()=>{api.hideSheet();expand.click();}));
      items.get('タブ一覧').after(zoom);
    }
    grid.append(button('desktopMenuSettings','ブラウザのツール',options.innerHTML+'ブラウザのツール',()=>{api.hideSheet();toggleOptions(true);}));
  }
  // Suggestions are drawn solely from this session. No keystrokes are transmitted.
  const list=node('div',null,'pc');list.hidden=true;list.id='addressChoices';
  list.setAttribute('role','listbox');box.after(list);
  let selected=-1,typed='';
  function hide(){
    list.hidden=true;list.replaceChildren();selected=-1;
    address.removeAttribute('aria-activedescendant');if(!compact.matches)address.setAttribute('aria-expanded','false');
    box.classList.remove('suggesting');
  }
  address.addEventListener('input',()=>{
    hide();typed=address.value;
    const term=typed.trim().toLowerCase();
    if(compact.matches||!term||current().privateMode||document.activeElement!==address)return;
    const seen=new Set();
    for(const item of [...bookmarks,...visits.recent]){
      if(!item.url||seen.has(item.url)||!(item.title+' '+item.url).toLowerCase().includes(term))continue;
      seen.add(item.url);
      const option=tool('',()=>{address.value=item.url;hide();api.navigate(item.url);});
      option.dataset.url=item.url;option.id='addressChoice'+seen.size;option.setAttribute('role','option');
      option.innerHTML=bookmarks.includes(item)?star:search;
      option.append(node('span',item.title),node('small',item.url));
      option.onmousedown=e=>e.preventDefault();
      list.append(option);if(seen.size===5)break;
    }
    if(seen.size){
      list.style.left=box.offsetLeft+'px';list.style.width=box.offsetWidth+'px';
      list.hidden=false;box.classList.add('suggesting');address.setAttribute('aria-expanded','true');}
  });
  address.addEventListener('blur',hide);
  address.addEventListener('keydown',e=>{
    if(list.hidden||e.isComposing)return;
    if(e.key==='Enter'){hide();return;}
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    selected=(selected+(e.key==='ArrowDown'?2:list.children.length))%(list.children.length+1)-1;
    for(const [i,b] of Array.from(list.children).entries())b.setAttribute('aria-selected',String(i===selected));
    const chosen=list.children[selected];address.value=chosen?.dataset.url||typed;
    if(chosen)address.setAttribute('aria-activedescendant',chosen.id);
    else address.removeAttribute('aria-activedescendant');
  });
  compact.addEventListener('change',hide);
  window.addEventListener('resize',hide);
  address.addEventListener('focus',()=>{if(!compact.matches)address.select();});
  // Keep focus in the address field while submitting with the mouse.
  submit.addEventListener('mousedown',e=>{if(!compact.matches)e.preventDefault();});
  shelf.addEventListener('keydown',e=>{
    if(!compact.matches&&shelf.dataset.view==='tabs'&&e.target.matches('.lb-tool-name')&&['ArrowUp','ArrowDown'].includes(e.key)){
      const choices=Array.from(sheet.querySelectorAll('.lb-tool-row:not([hidden]) .lb-tool-name')).filter(b=>b.offsetHeight);
      const index=choices.indexOf(e.target)+(e.key==='ArrowDown'?1:-1);
      e.preventDefault();(choices[index]||sheet.querySelector('input[type=search]')).focus();return;
    }
    if(compact.matches||shelf.dataset.view!=='menu'||!['ArrowDown','ArrowUp'].includes(e.key)||e.target.matches('input,select'))return;
    e.preventDefault();
    const rows=Array.from(sheet.querySelectorAll('button:not(:disabled),select'));
    const index=rows.indexOf(document.activeElement);
    rows[(index<0?(e.key==='ArrowDown'?0:rows.length-1):(index+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length)]?.focus();
  });
  return {refresh,decorateTab,styleMenu,tabDescription,styleTabs,openWindow};
}
