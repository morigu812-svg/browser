// Compact view. All navigation, page data and settings belong to the shared session.
export function installMobile(api){
  const {compact,node,tool,current,entry,tabs,bookmarks,readingList,hideSheet,showSheet}=api;
  const $=id=>document.getElementById(id);
  const panel=$('browsePanel'),shelf=$('browseShelf'),sheet=$('browseSheet'),guide=$('sourceGuide');
  const dock=panel.querySelector('.lb-address-row'),address=$('browseAddress');
  const home=guide.querySelector('.lb-home-main'),links=home.querySelector('.lb-home-links');
  const paths={
    more:'M5 12h.01M12 12h.01M19 12h.01',
    page:'M4 3h16q1 0 1 1v8q0 1-1 1H4q-1 0-1-1V4q0-1 1-1Zm-1 14h18M3 21h12',
    search:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
    mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5.5 10v1a6.5 6.5 0 0 0 13 0v-1M12 18v4m-4 0h8',
    share:'M12 15V2M8.5 5.5 12 2l3.5 3.5M8 9H5q-1 0-1 1v10q0 2 2 2h12q2 0 2-2V10q0-1-1-1h-3',
    copy:'M9 8h10q2 0 2 2v10q0 2-2 2H9q-2 0-2-2V10q0-2 2-2Zm-6 8V4q0-2 2-2h10',
    bookmark:'M6 4q0-2 2-2h8q2 0 2 2v17l-6-4-6 4Z',
    book:'M2 5Q7 3 11 5v15Q7 18 2 20ZM22 5Q17 3 13 5v15q4-2 9 0Z',
    tabs:'M5 16H4q-2 0-2-2V4q0-2 2-2h10q2 0 2 2v1M9 7h11q2 0 2 2v11q0 2-2 2H9q-2 0-2-2V9q0-2 2-2Z',
    plus:'M12 3v18M3 12h18', done:'M4 12l5 5L20 5',close:'M6 6l12 12M6 18 18 6',
    hand:'M7 12V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-13 4l-4-7q-1-3 2-2l3 4Z',
    settings:'M3 6h4m4 0h10M3 17h10m4 0h4M11 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    history:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
    glasses:'M10 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm12 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm-12 0q2-2 4 0M2 13l3-8m17 8-3-8'
  };
  function icon(name){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',paths[name]);svg.append(path);
    svg.classList.add('phone-'+name);
    return svg;
  }
  function button(label,symbol,fn,id,withText=false){
    const b=tool(withText?label:'',fn,'phone');
    b.setAttribute('aria-label',label);b.title=label;
    if(id)b.id=id;
    b.prepend(icon(symbol));
    return b;
  }
  const menuButton=button('その他','more',quick,'phoneMenu');
  menuButton.setAttribute('aria-haspopup','dialog');
  const cancel=button('キャンセル','close',()=>{
    address.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  },'phoneCancel');
  const search=icon('search');search.classList.add('phone');
  const mic=button('音声で検索','mic',()=>{
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    const speech=new Recognition();speech.lang='ja-JP';
    speech.onresult=e=>{
      if(!compact.matches||!panel.open||current()!==tab)return;
      address.value=e.results[0][0].transcript;
      address.dispatchEvent(new Event('input'));address.focus();
    };
    const tab=current();
    speech.onerror=()=>{panel.querySelector('[role=alert]').textContent='音声を認識できませんでした。';};
    speech.onend=()=>{mic.disabled=false;};
    try{speech.start();mic.disabled=true;}catch{address.focus();}
  },'phoneMic');
  mic.hidden=!(window.SpeechRecognition||window.webkitSpeechRecognition);
  dock.append(search,mic,cancel,menuButton);
  $('browseMore').append(icon('page'));
  $('browseMore').lastChild.classList.add('phone');
  for(const el of [cancel,$('browseSubmit')])el.addEventListener('pointerdown',e=>{
    if(compact.matches&&document.activeElement===address)e.preventDefault();
  });
  address.addEventListener('focus',()=>{if(compact.matches)address.select();});
  // Swipe on the bar, not in embedded pages. Never bridge private and regular tabs.
  let start;
  dock.addEventListener('touchstart',e=>{
    start=compact.matches&&e.touches.length===1&&document.activeElement!==address?e.touches[0]:null;
  },{passive:true});
  dock.addEventListener('touchcancel',()=>{start=null;});
  dock.addEventListener('touchend',e=>{
    if(!start)return;
    const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
    start=null;
    if(-dy>45&&-dy>Math.abs(dx))api.tabList();
    else if(Math.abs(dx)>58&&Math.abs(dx)>Math.abs(dy)){
      const set=tabs.filter(t=>t.privateMode===current().privateMode);
      const target=set[set.indexOf(current())+(dx<0?1:-1)];
      if(target)api.switchTab(target);
    }
  },{passive:true});
  const heading=node('h2','お気に入り','phone');
  const reading=node('section',null,'phone');reading.id='phoneReading';
  const edit=tool('編集',api.pageToolsMenu,'phone');edit.id='phoneEdit';
  const privateNote=node('div',null,'phone');privateNote.id='phonePrivate';
  privateNote.append(icon('hand'),node('h2','プライベートブラウズ'),
    node('p','このタブは履歴に残りません。接続先や通信経路には記録が残る場合があります。'));
  links.before(heading);home.append(reading,privateNote,edit);
  const prefs={favorites:true,reading:true,wallpaper:true};
  let last;
  function refresh(){
    if(!compact.matches||!current())return;
    const youtube=$('browseReader').querySelector('.lb-youtube');
    address.setAttribute('aria-label',(youtube?'YouTube':api.engine())+'で検索またはURLを入力');
    if(guide.hidden)return;
    const privateMode=current().privateMode;
    heading.hidden=links.hidden=privateMode||!prefs.favorites;
    privateNote.hidden=!privateMode;
    guide.classList.toggle('phone-plain',!prefs.wallpaper);
    reading.hidden=privateMode||!prefs.reading||!readingList.length;
    const key=JSON.stringify([bookmarks.map(b=>[b.url,b.title]),readingList.slice(0,3).map(b=>[b.url,b.title])]);
    if(last===key)return;
    last=key;
    links.querySelectorAll('.phone-mark').forEach(el=>el.remove());
    for(const mark of bookmarks){
      const b=tool('',()=>api.navigate(mark.url),'phone phone-mark');
      b.title=mark.title;b.append(node('b',new URL(mark.url).hostname.replace(/^www[.]/,'')[0].toUpperCase()),node('span',mark.title));
      links.append(b);
    }
    const title=tool('リーディングリスト',()=>api.library(readingList,'リーディングリスト'));
    reading.replaceChildren(title);
    for(const item of readingList.slice(0,3)){
      const b=tool(item.title,()=>api.readText(item));
      b.append(node('small',new URL(item.url).hostname));reading.append(b);
    }
  }
  // Borrow the actual form controls so storage, change listeners and the desktop
  // layout all keep referring to one set of elements.
  compact.addEventListener('change',()=>{
    if(!compact.matches)links.hidden=false;
  });
  const borrowed=new Map();
  function restore(){
    sheet.onclick=null;
    for(const [el,marker] of borrowed)marker.replaceWith(el);
    borrowed.clear();
  }
  function borrow(el){
    const marker=document.createComment('mobile control');
    el.before(marker);borrowed.set(el,marker);return el;
  }
  function settings(grid){
    shelf.dataset.view='settings';
    $('browseSheetTitle').textContent='ブラウザ設定';
    const area=node('div',null,'phone-options');
    const mode=node('label','表示方法');
    mode.append(borrow($('browseMode')));
    area.append(borrow(panel.querySelector('.lb-run-option')),mode,borrow($('sourceChoose')));
    if(!guide.hidden&&!current().privateMode){
      for(const [key,label] of [['favorites','お気に入り'],['reading','リーディングリスト'],['wallpaper','背景画像']]){
        const row=node('label',label),toggle=node('input');
        toggle.type='checkbox';toggle.checked=prefs[key];
        toggle.onchange=()=>{prefs[key]=toggle.checked;refresh();};
        row.append(toggle);area.append(row);
      }
    }
    area.append(borrow(panel.querySelector('.lb-home-help')));
    const launch=(label,fn)=>grid.append(tool(label,()=>{hideSheet();fn();}));
    for(const id of ['browseHome','browseOriginal','browseExpand']){
      const el=$(id);
      if(!el.hidden)launch(el.title,()=>el.click());
    }
    launch('タブを残して閉じる',api.closeBrowser);
    sheet.prepend(area);
  }
  $('sourceChoose').addEventListener('click',()=>{if(compact.matches)hideSheet();});
  $('browseMode').addEventListener('change',()=>{if(compact.matches)hideSheet();});
  function quick(){
    showSheet('その他');shelf.dataset.view='quick';
    const url=entry()?.url,title=current().title;
    const add=(label,symbol,fn,id)=>sheet.append(button(label,symbol,fn,id,true));
    if(api.canBookmark(url)){
      const share=!!navigator.share;
      add(share?'共有':'URLをコピー',share?'share':'copy',async()=>{
        hideSheet();
        try{
          if(share)await navigator.share({title,url});
          else{await navigator.clipboard.writeText(url);panel.querySelector('[role=alert]').textContent='URLをコピーしました。';}
        }catch(e){if(e.name!=='AbortError'){address.focus();address.select();}}
      });
      const saved=bookmarks.some(b=>b.url===url);
      add(saved?'ブックマークを解除':'ブックマークに追加','bookmark',()=>{
        hideSheet();$('desktopStar').click();refresh();
      },'phoneBookmark');
    }else{
      add('履歴','history',()=>api.library(api.visits,'履歴'));
      add('リーディングリスト','glasses',()=>api.library(readingList,'リーディングリスト'));
    }
    add('ブラウザ設定','settings',api.pageToolsMenu,'phoneSettings');
    sheet.append(node('hr'));
    add('新規タブ','plus',()=>api.newTab(false),'phoneNew');
    add('新規プライベートタブ','hand',()=>api.newTab(true),'phoneNewPrivate');
    sheet.append(node('hr'));
    const bottom=node('div',null,'phone-pair');
    bottom.append(button('ブックマーク','book',()=>api.library(bookmarks,'ブックマーク'),'phoneBookmarks',true),
      button('すべてのタブ','tabs',api.tabList,'phoneTabs',true));
    sheet.append(bottom);shelf.focus({preventScroll:true});
  }
  function card(item,tab,tile,caption){
    const label=item.querySelector('.lb-tool-name'),url=tab.history[tab.position].url;
    const title=node('span',null,'phone-caption');
    if(!url&&tab.title==='ホーム'){
      tile.className='lb-site-tile start-tile';tile.replaceChildren();
      if(guide.classList.contains('phone-plain'))tile.classList.add('plain');
      if(!tab.privateMode&&prefs.favorites){
        const miniature=links.cloneNode(true);
        miniature.hidden=false;
        miniature.querySelectorAll('.pc').forEach(el=>el.remove());
        miniature.querySelectorAll('button').forEach(b=>b.replaceWith(b.querySelector('b')||''));
        miniature.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
        tile.append(node('strong','お気に入り'),miniature);
      }
    }
    if(tab.favicon&&!tab.privateMode){
      const img=node('img');img.alt='';img.referrerPolicy='no-referrer';img.src=tab.favicon;title.append(img);
    }
    caption=caption.replace(/^◒ /,'');
    if(!url&&tab.title==='ホーム')caption=caption.replace(/ホーム$/,'スタートページ');
    title.append(node('span',caption));
    label.replaceChildren(tile,title);label.title=caption;
    const close=item.querySelector('.lb-tool-x');
    close.replaceChildren(icon('close'));close.setAttribute('aria-label',caption+' を閉じる');
    item.dataset.private=String(tab.privateMode);
  }
  function overview(cards,bar,group,sort){
    const search=sheet.querySelector('input[type=search]');
    search.placeholder='タブを検索';
    const toggle=button('タブの操作','more',()=>{options.hidden=!options.hidden;toggle.setAttribute('aria-expanded',String(!options.hidden));},'phoneTabOptions');
    const options=node('div',null,'phone-tab-options');
    options.hidden=true;toggle.setAttribute('aria-expanded','false');
    options.append(search,bar,group,sort,node('p','プライベートタブは閉じると復元できません。'));
    const footer=node('div',null,'phone-tab-footer');
    const segments=node('div',null,'phone-segments');
    const count=tabs.filter(t=>!t.privateMode).length;
    let privateMode=current().privateMode;
    const regular=tool(count+'個のタブ',()=>select(false));
    const personal=tool('プライベート',()=>select(true));
    segments.append(personal,regular);
    const empty=node('p',null,'phone-empty');
    const plus=button('新規タブ','plus',()=>api.newTab(privateMode),'phoneAddTab');
    const done=button('完了','done',()=>{
      const target=tabs.filter(t=>t.privateMode===privateMode).sort((a,b)=>b.selectedAt-a.selectedAt)[0];
      if(privateMode===current().privateMode)hideSheet();
      else if(target)api.switchTab(target);else api.newTab(privateMode);
    },'phoneDone');
    footer.append(plus,segments,done);
    function filter(){
      const term=search.value.trim().toLowerCase();
      let shown=0;
      for(const item of cards.children){
        item.hidden=item.dataset.private!==String(privateMode)||!(item.textContent+' '+item.dataset.searchUrl).toLowerCase().includes(term);
        if(!item.hidden)shown++;
      }
      empty.hidden=shown>0;
      empty.textContent=term?'一致するタブはありません':privateMode?'プライベートタブはありません':'タブはありません';
    }
    function select(value){
      privateMode=value;
      regular.setAttribute('aria-pressed',String(!value));personal.setAttribute('aria-pressed',String(value));
      plus.setAttribute('aria-label',value?'新規プライベートタブ':'新規タブ');
      shelf.classList.toggle('private-tabs',value);
      filter();
    }
    search.oninput=filter;select(privateMode);
    sheet.replaceChildren(toggle,options,cards,empty,footer);
    sheet.onclick=e=>{
      if(!options.hidden&&!options.contains(e.target)&&!toggle.contains(e.target))toggle.click();
    };
    done.focus({preventScroll:true});
    cards.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
  }
  return {settings,refresh,restore,overview,card};
}
