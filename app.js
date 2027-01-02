// Standalone browser based on My-Links 49776f9.
import {createVisitHistory} from './visit-history.js';
import {createTabSession} from './tab-session.js';
import {installMobile} from './mobile.js';
import {installDesktop} from './desktop.js';
import {requestPublic, staticOnly} from './client.js';

const $ = id => document.getElementById(id);
const theme = matchMedia('(prefers-color-scheme: dark)');
const applyTheme = () => document.body.classList.toggle('night-mode',theme.matches);
applyTheme();
theme.addEventListener('change',applyTheme);

  function addressKind(value){
    if(!value||/[\\\x00-\x1f]/.test(value))return '';
    if(/^https?:\/\//i.test(value))return 'url';
    if(/^(?:[^.\s\/:?#@]+\.)+[^.\s\/:?#@]+(?::\d+)?(?:[/?#]|$)/.test(value))return 'domain';
    // Never send unsupported schemes or credentials to a search engine.
    if(/^(?:[a-z][a-z\d+.-]*:|\/\/)|^[^\s/]+@[^\s/]+/i.test(value))return '';
    return 'query';
  }
  function navigateWeb(raw,error){
    const value=raw.trim();
    const kind=addressKind(value);
    let target;
    try{
      if(!kind)throw Error();
      if(kind!=='query'){
        const address=kind==='url'?value:'https://'+value;
        if(!/^https?:\/\/[^/?#\s]/i.test(address))throw Error();
        target=new URL(address);
        if(target.username||target.password)throw Error();
      }else{
        const preferred=[yahoo,googleEngine,bingEngine].find(e=>e.name===engineChoice)||yahoo;
        target=searchAddress(value,reader.querySelector('.lb-youtube')?youtubeSearch:preferred);
        if(browseMode.value!=='source'){
          browseMode.value='source';
          browseMode.dispatchEvent(new Event('change'));
        }
      }
    }catch{
      error.textContent=kind==='query'?'検索キーワードを短くしてください。':'有効なURLを入力してください（例 https://example.com）。';
      return;
    }
    if(staticOnly && (kind==='query'||searchEngine(target))) {
      location.assign(target.href);
      return;
    }
    if(browseMode.value==='source'){
      if(activeVisit&&addressField.value!==activeVisit.url&&target.href.includes('#')&&
         target.href.split('#')[0]===activeVisit.url.split('#')[0]&&!reader.hidden){
        addressField.blur();
        return jump(target.hash||'#');
      }
      return readWebsite(target);
    }
    error.textContent='';
    location.assign(target.href);
  }
  const browsePanel=document.createElement('dialog');
  browsePanel.id='browsePanel';
  browsePanel.innerHTML=`
    <header class="lb-tabs">
      <span class="lb-browser-brand"><img src="./icon.svg" alt="" width="26" height="26"> Browser</span>
      <div id="browseStrip"><div class="lb-current-tab">
        <span id="browseIcon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg></span>
        <span id="browseTitle">HTML取得</span>
        <button type="button" id="browseTabClose" aria-label="現在のタブを閉じる" title="現在のタブを閉じる">×</button>
      </div></div>
      <button type="button" id="browseNew" aria-label="新規タブ" title="新規タブ">＋</button>
      <div class="lb-window-actions">
        <button type="button" id="browseTabs" aria-label="タブ一覧" title="タブ一覧">1</button>
        <button type="button" id="browseTools" aria-label="ブラウザメニュー" title="ブラウザメニュー"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
        <button id="browseHome" type="button" aria-label="ホームに戻る" title="ホームに戻る"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m3 10 9-8 9 8v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z"/></svg></button>
        <a id="browseOriginal" hidden rel="noreferrer" title="元のページを開く" aria-label="元のページを開く"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4 9 15M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5"/></svg></a>
        <button id="browseExpand" type="button" title="全画面を切り替え" aria-label="全画面を切り替え"><svg viewBox="0 0 24 24"><path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/></svg></button>
        <button type="button" id="browseClose" title="タブを残して閉じる" aria-label="タブを残してブラウジングを閉じる"><span>×</span><span>完了</span></button>
      </div>
    </header>
    <form autocomplete="off" class="lb-address-row">
      <button type="button" id="browsePrev" aria-label="戻る" title="戻る"><svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/><path d="M15 4 7 12l8 8"/></svg></button>
      <button type="button" id="browseNext" aria-label="進む" title="進む"><svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/><path d="M15 4 7 12l8 8"/></svg></button>
      <button type="button" id="browseRefresh" aria-label="再読み込み" title="再読み込み"><svg viewBox="0 0 24 24"><path d="M20 10a8 8 0 1 0-.5 6M20 4v6h-6"/></svg></button>
      <div class="lb-omnibox">
        <svg viewBox="0 0 24 24"><path d="M4 8h3m5 0h8M4 16h8m5 0h3"/><circle cx="9.5" cy="8" r="2.5"/><circle cx="14.5" cy="16" r="2.5"/></svg>
        <input id="browseAddress" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="none" aria-label="Yahoo! JAPANで検索またはURLを入力" spellcheck="false" placeholder="Yahoo!で検索またはURLを入力" required>
        <span id="browseHost" aria-hidden="true"></span>
      </div>
      <label class="lb-page-mode" title="表示方法">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M3 12h12M3 18h8" stroke-width="2.4"/></svg>
        <select id="browseMode" aria-label="表示方法">
          <option value="source">HTML取得</option>
          <option value="same">同じタブで開く</option>
        </select>
      </label>
      <button id="browseSubmit" type="submit"><span>アクセス</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
      <button id="browseMore" type="button" aria-controls="sourceActions" aria-expanded="false" aria-label="ページ操作"><svg viewBox="0 0 24 24"><path stroke-width="3.2" d="M5 12h.01M12 12h.01M19 12h.01"/></svg></button>
      <button type="button" id="browseCompact" aria-label="アドレスバーを展開"></button>
    </form>
    <span class="lb-browser-info" role="alert" aria-atomic="true"></span>
    <section id="browseLoading" role="status" hidden>
      <span class="lb-load-ring" aria-hidden="true"></span>
      <span>読み込み中…</span>
      <small></small>
      <button id="browseStop" type="button">読み込みを中止</button>
    </section>
    <section class="lb-new-page" hidden>
      <h2>Browser</h2>
      <p>URLを入力するとこの画面から移動します。${staticOnly?'検索結果は検索サイトで開きます。':'キーワード検索はBrowser内で開きます。'}</p>
    </section>
    <section id="sourceGuide" hidden>
      <section id="browseFailure" hidden>
        <svg aria-hidden="true" viewBox="0 0 32 32"><path d="M7 4h12l7 7v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM18 4v8h8M11 17h.01M20 17h.01M12 24q4-5 8 0"/></svg>
        <h2>ページを開けませんでした</h2>
        <p id="browseReason" role="status"></p>
        <div><button type="button" id="browseRetry">再試行</button>
        <button type="button" id="browseDirect">元のサイトを開く</button></div>
      </section>
      <div class="lb-home-main">
        <div class="lb-home-name"><img src="./icon.svg" width="44" height="44" alt="">Browser</div>
        <form id="browseHomeSearch" role="search" autocomplete="off">
          <input id="browseHomeQuery" type="search" enterkeyhint="search" placeholder="Webを検索、またはURLを入力" aria-label="Webを検索、またはURLを入力" maxlength="2048" required>
          <button type="submit" aria-label="検索または移動"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m16 16 5 5"/></svg></button>
        </form>
        <nav class="lb-home-links" aria-label="クイックリンク">
          <button type="button" data-site="https://www.youtube.com/"><b class="lb-tube"><i></i></b>YouTube</button>
          <button type="button" data-site="https://www.yahoo.co.jp/"><b class="lb-yahoo">Y!</b>Yahoo!</button>
          <button type="button" data-site="https://ja.wikipedia.org/"><b class="lb-wiki">W</b>Wikipedia</button>
          <button type="button" data-site="https://github.com/"><b class="lb-git"><svg viewBox="0 0 24 24"><path d="M6 6v12M18 6v3a6 6 0 0 1-6 6H6"/><circle cx="6" cy="4" r="2"/><circle cx="18" cy="4" r="2"/><circle cx="6" cy="20" r="2"/></svg></b>GitHub</button>
        </nav>
      </div>
      <label class="lb-run-option"><input id="runOnFetch" type="checkbox" checked autocomplete="off">取得時にJavaScriptを実行</label>
      <button id="sourceChoose" type="button">ファイルを選択</button>
      <input id="sourceFile" type="file" hidden aria-label="HTML・コード・Webアーカイブ">
      <details class="lb-home-help">
        <summary>検索・ファイルの使い方と注意点</summary>
      <p>URLを入力するとページが開き、キーワードを入力するとYahoo! JAPANで検索します。「HTMLを見る」で元のコードも確認できます。ログイン情報や認証コードを含むURLは入力しないでください。</p>
      <p class="lb-source-note">このブラウザで設定を保持します。外部通信が発生するため、信頼できるサイトでのみ有効にしてください。表示テーマの一部は同じタブ・同じサイト内で一時的に引き継ぎます。ログイン状態は引き継ぎません。サイト内検索には一部対応しています。ログイン、決済、個人情報の入力は元のサイトで行ってください。</p>
      <p class="lb-source-note">公開HTTPSページ、Markdown、JSON、ソースコードなどを取得できます。コードファイルは実行せずに表示します。${staticOnly?'このサイトからの読み込みが許可されたページとCSSをブラウザで取得します。ほかのページは元のサイトで開けます。':'外部CSSはブラウザと取得サービスで読み込みます。接続できないときは読み込みが許可されたページを直接取得します。'}画像はブラウザから読み込みます。</p>
      <p class="lb-source-note">HTML・テキスト・コード・SafariのWebアーカイブは端末内で読み取ります。</p>
      <details>
        <summary>iPadのSafariで保存する</summary>
        <p>対象ページで「共有」→「オプション」→「Webアーカイブ」→「完了」→「“ファイル”に保存」を選びます。この画面に戻り、保存したファイルを選んでください。</p>
      </details>
      <p class="lb-source-note">HTMLに個人情報が含まれる場合があります。ログイン画面や非公開ページのコードは共有しないでください。</p>
      </details>
    </section>
    <div id="browseDismiss" hidden></div>
    <div id="sourceActions" hidden>
      <button type="button" id="sourceScript" aria-pressed="false" hidden>JavaScriptを実行</button>
      <button type="button" id="toggleSource" hidden>HTMLを見る</button>
      <button type="button" id="browseFind" aria-controls="browseFindForm" aria-expanded="false">ページ内検索</button>
      <button type="button" id="copySource">HTMLをコピー</button>
      <button type="button" id="saveSource">テキストで保存</button>
      <button type="button" id="clearSource" title="このタブの内容と履歴を消去">消去</button>
    </div>
    <form id="browseFindForm" role="search" autocomplete="off" hidden>
      <select id="browseFindMode" aria-label="検索範囲"><option value="page">ページ内</option><option value="site">サイト内</option></select>
      <input type="search" id="browseFindText" placeholder="ページ内を検索" aria-label="検索する文字" spellcheck="false">
      <output id="browseMatches" aria-live="polite"></output>
      <button type="button" id="browseFindPrev" aria-label="前の一致"><svg viewBox="0 0 24 24"><path d="m5 16 7-8 7 8"/></svg></button>
      <button type="submit" id="browseFindNext" aria-label="次の一致"><svg viewBox="0 0 24 24"><path d="m5 8 7 8 7-8"/></svg></button>
      <button type="button" id="browseFindClose" aria-label="検索を閉じる"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg></button>
    </form>
    <article id="browseReader" hidden></article>
    <dialog id="browseShelf" aria-labelledby="browseSheetTitle">
      <div class="lb-sheet-shell">
        <div class="lb-sheet-title"><strong id="browseSheetTitle"></strong><button type="button" id="browseDone">完了</button></div>
        <div id="browseSheet"></div>
      </div>
    </dialog>`;
  browsePanel.hidden=true;
  browsePanel.setAttribute('aria-label','Browser ブラウジング');
  document.body.append(browsePanel);
  const browseMode=$('browseMode'),reader=$('browseReader'),original=$('browseOriginal');
  const browseStatus=browsePanel.querySelector('[role=alert]');
  const addressField=$('browseAddress');
  const loadingView=$('browseLoading'),more=$('browseMore'),actions=$('sourceActions');
  const compact=matchMedia('(max-width: 700px)');
  const dock=browsePanel.querySelector('.lb-address-row'),mini=$('browseCompact');
  // Also serialized into the opaque preview. A scroll gesture only reports
  // its direction, never page content, pointer coordinates, or a destination.
  function watchVerticalScroll(root,change){
    const offsets=new WeakMap();
    root.addEventListener('scroll',event=>{
      const el=event.target===document?document.scrollingElement:event.target;
      if(!el||el.nodeType!==1||el.clientHeight<90)return;
      const max=Math.max(0,el.scrollHeight-el.clientHeight);
      const top=Math.max(0,Math.min(max,el.scrollTop));
      const state=offsets.get(el)||{top:0,max,distance:0};
      offsets.set(el,state);
      // A resize can keep the viewport pinned to the bottom, moving
      // scrollTop in either direction without a gesture.
      const anchored=Math.abs(state.top-state.max)<1&&Math.abs(top-max)<1;
      const delta=anchored?0:top-Math.min(max,state.top);
      state.top=top;
      state.max=max;
      if(!delta)return;
      if(top<6){state.distance=0;change(false);return;}
      if(state.distance*delta<0)state.distance=0;
      state.distance+=delta;
      if(state.distance>=22||state.distance<=-9){
        change(state.distance>0);
        state.distance=0;
      }
    },{capture:true,passive:true});
  }
  function shrinkDock(small){
    if(small&&(!compact.matches||!browsePanel.open||!loadingView.hidden||
      document.activeElement===addressField||actions.classList.contains('is-open')))return;
    if(dock.classList.contains('is-small')===small)return;
    dock.classList.toggle('is-small',small);
    mini.textContent=small?$('browseHost').textContent||$('browseTitle').textContent:'';
  }
  mini.onclick=()=>shrinkDock(false);
  addressField.addEventListener('focus',()=>shrinkDock(false));
  watchVerticalScroll(reader,shrinkDock);
  watchVerticalScroll($('sourceGuide'),shrinkDock);
  function menu(open){
    if(open)shrinkDock(false);
    more.setAttribute('aria-expanded',String(open));
    actions.classList.toggle('is-open',open);
    $('browseDismiss').hidden=!open;
  }
  more.onclick=()=>menu(more.getAttribute('aria-expanded')!=='true');
  browsePanel.addEventListener('click',event=>{
    if(!more.contains(event.target))menu(false);
  });
  browsePanel.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&more.getAttribute('aria-expanded')==='true'){
      event.preventDefault();menu(false);more.focus();
    }
  });
  const widePlaceholder=addressField.placeholder,webLabel=addressField.getAttribute('aria-label');
  function compactPrompt(){
    return innerWidth<=360||!$('browseNext').disabled?'検索・URL':'検索またはURLを入力';
  }
  function fitBrowser(){
    if(!browsePanel.open)return;
    addressField.placeholder=reader.querySelector('.lb-youtube')?'YouTubeで検索またはURLを入力':compact.matches?compactPrompt():widePlaceholder;
    const viewport=window.visualViewport;
    if(compact.matches&&viewport&&viewport.scale===1){
      browsePanel.style.setProperty('--lb-view-height',viewport.height+'px');
      browsePanel.style.setProperty('--lb-view-top',viewport.offsetTop+'px');
    }else{
      browsePanel.style.removeProperty('--lb-view-height');
      browsePanel.style.removeProperty('--lb-view-top');
    }
  }
  compact.addEventListener('change',()=>{shrinkDock(false);menu(false);fitBrowser();});
  window.visualViewport?.addEventListener('resize',fitBrowser);
  window.visualViewport?.addEventListener('scroll',fitBrowser);
  // A new status gets its own full two seconds, even during rapid navigation.
  let noticeTimer;
  function showNotice(){
    clearTimeout(noticeTimer);
    const show=!!browseStatus.textContent&&loadingView.hidden;
    browseStatus.classList.toggle('visible',show);
    if(show)noticeTimer=setTimeout(()=>browseStatus.classList.remove('visible'),2000);
  }
  new MutationObserver(showNotice).observe(browseStatus,{childList:true});
  function setLoading(active,label=''){
    loadingView.hidden=!active;
    loadingView.querySelector('small').textContent=label;
    if(!active)showNotice();
    reader.setAttribute('aria-busy',String(active));
    if(active)browseStatus.classList.remove('visible');
    updateTools();
  }

  // Read icon metadata in an inert template. Do not forward page URLs to
  // an icon service, or let a late response replace the next site's icon.
  let iconVersion=0;
  function tabIcon(url,html=''){
    const version=++iconVersion,slot=$('browseIcon');
    slot.querySelector('img')?.remove();
    if(currentTab)delete currentTab.favicon;
    if(!url)return;
    const choices=new Set();
    if(html){
      let head=html;
      if(typeof html==='string'){
        const template=document.createElement('template');
        template.innerHTML=html.slice(0,100000).split(/<\/head\s*>/i,1)[0];
        head=template.content;
      }
      const base=webAddress(head.querySelector('base[href]')?.getAttribute('href'),url.href)||url.href;
      for(const rel of ['icon','apple-touch-icon','apple-touch-icon-precomposed']){
        const node=head.querySelector('link[rel~="'+rel+'" i][href]');
        const href=webAddress(node?.getAttribute('href'),base);
        if(href.startsWith('https://')&&href.length<=2048)choices.add(href);
      }
    }
    choices.add(new URL('/favicon.ico',url).href);
    const candidates=choices.values();
    function next(){
      const src=candidates.next().value;
      if(version!==iconVersion||!src)return;
      const img=new Image(18,18);
      img.alt='';img.referrerPolicy='no-referrer';
      img.onload=()=>{if(version===iconVersion){slot.append(img);currentTab.favicon=src;}};
      img.onerror=next;
      img.src=src;
    }
    next();
  }
  const runOnFetch=$('runOnFetch');
  const scriptPreference='browser.runScripts.v1';
  try{runOnFetch.checked=localStorage.getItem(scriptPreference)!=='off';}catch{}
  function setScriptPreference(enabled){
    runOnFetch.checked=enabled;
    try{localStorage.setItem(scriptPreference,enabled?'on':'off');}catch{}
  }
  runOnFetch.addEventListener('change',()=>setScriptPreference(runOnFetch.checked));
  let reading,currentTab=null,ownFullscreen=false;
  let activeVisit,sendToPage,pageTools,siteSearch,suspendPlayer;
  const findForm=$('browseFindForm'),findTerm=$('browseFindText'),findMode=$('browseFindMode');
  let findTimer,findIndex=0,findId=0;
  function matches({id,index,total}){
    if(id!==findId||findForm.hidden||!Number.isSafeInteger(index)||!Number.isSafeInteger(total))return;
    findIndex=index;
    $('browseMatches').textContent=findTerm.value?index+'/'+total:'';
  }
  async function locate(index=1,clear=false){
    clearTimeout(findTimer);
    const query=clear?'':findTerm.value,id=++findId;
    if(reader.querySelector('.lb-source-runner:not([hidden],[inert])')){
      sendToPage?.({type:'find',query,id,index});
      return;
    }
    const scope=reader.querySelector('.lb-source-code:not([hidden]),.lb-source-page:not([hidden])');
    const root=scope?.querySelector(':scope>div')?.shadowRoot||scope;
    if(!pageTools&&clear)return;
    pageTools??=await import('./browser-page.js?v=12');
    if(id===findId)matches({id,...pageTools.findText(root,query,index,reader)});
  }
  function closeFind(){
    if(findForm.hidden)return;
    findForm.hidden=true;
    $('browseFind').setAttribute('aria-expanded','false');
    findTerm.value='';findIndex=0;
    $('browseMatches').textContent='';
    locate(0,true);
  }
  function openFind(){
    if(actions.hidden)return;
    menu(false);shrinkDock(false);
    if(findForm.hidden){
      findMode.value='page';
      findMode.hidden=!siteSearch;
      findMode.options[1].disabled=!siteSearch;
      findMode.onchange();
    }
    findForm.hidden=false;
    $('browseFind').setAttribute('aria-expanded','true');
    findTerm.focus();findTerm.select();
  }
  $('browseFind').onclick=()=>findForm.hidden?openFind():closeFind();
  $('browseFindClose').onclick=closeFind;
  $('browseFindPrev').onclick=()=>locate(findIndex-1);
  findMode.onchange=()=>{
    const site=findMode.value==='site';
    if(!findForm.hidden)locate(0,true);
    findTerm.value='';findIndex=0;
    $('browseMatches').textContent='';
    $('browseFindPrev').hidden=site;
    $('browseMatches').hidden=site;
    $('browseFindNext').setAttribute('aria-label',site?'サイト内を検索':'次の一致');
    findTerm.placeholder=site?siteSearch.name+' 内を検索':compact.matches&&siteSearch?'検索':'ページ内を検索';
    if(!findForm.hidden)findTerm.focus();
  };
  findForm.onsubmit=event=>{
    event.preventDefault();
    if(findMode.value==='site'&&siteSearch)submitSearch(findTerm.value,siteSearch);
    else locate(findIndex+1);
  };
  findTerm.oninput=event=>{
    if(findMode.value!=='page'||event.isComposing)return;
    clearTimeout(findTimer);findIndex=0;
    findTimer=setTimeout(()=>locate(),120);
  };
  findForm.onkeydown=event=>{
    if(event.isComposing)return;
    if(event.key==='Escape'){
      event.preventDefault();event.stopPropagation();closeFind();
    }else if(event.key==='Enter'&&event.shiftKey&&findMode.value==='page'){
      event.preventDefault();locate(findIndex-1);
    }
  };
  browsePanel.addEventListener('keydown',event=>{
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='f'&&!actions.hidden){
      event.preventDefault();openFind();
    }
  });
  const siteScripts=new Map();
  let videoLibrary={};
  const tabs=[],closedTabs=[],bookmarks=[],readingList=[],downloads=[];
  const bookmarkKey='browser.bookmarks.v1';
  let bookmarksTemporary=false;
  function mergeBookmarks(target,items){
    const urls=new Set(target.map(item=>item.url));
    for(const item of items){
      const url=typeof item?.url==='string'&&webAddress(item.url,'about:blank');
      if(!url||typeof item.title!=='string'||urls.has(url)||accountPage(new URL(url)))continue;
      urls.add(url);
      target.push({url,title:item.title.trim().slice(0,350)||new URL(url).hostname});
    }
  }
  function restoreBookmarks(){
    try{
      const data=JSON.parse(localStorage.getItem(bookmarkKey)||'[]');
      if(!Array.isArray(data))return;
      bookmarks.length=0;
      mergeBookmarks(bookmarks,data);
    }catch{bookmarksTemporary=true;}
  }
  function changeBookmarks(edit){
    // Apply the change to the latest copy, including edits in another window.
    if(!bookmarksTemporary)restoreBookmarks();
    edit();
    try{
      localStorage.setItem(bookmarkKey,JSON.stringify(bookmarks));
      bookmarksTemporary=false;
    }catch{
      bookmarksTemporary=true;
      browseStatus.textContent='ブックマークを保存できません。このページを開いている間のみ有効です。';
    }
    desktop.refresh();mobile.refresh();
    return !bookmarksTemporary;
  }
  function setBookmark(item,save){
    return changeBookmarks(()=>{
      const index=bookmarks.findIndex(b=>b.url===item.url);
      if(index!==-1)bookmarks.splice(index,1);
      if(save)bookmarks.unshift({url:item.url,title:item.title.slice(0,350)});
    });
  }
  restoreBookmarks();
  window.addEventListener('storage',event=>{
    if((event.key!==null&&event.key!==bookmarkKey)||bookmarksTemporary)return;
    restoreBookmarks();desktop.refresh();mobile.refresh();
    if(shelf.open&&sheetTitle.textContent==='ブックマーク')library(bookmarks,'ブックマーク');
  });
  function canStoreURL(url){
    if(typeof url!=='string'||!webAddress(url,'about:blank'))return false;
    const target=new URL(url);
    // Do not retain account pages or URL credentials in persistent history.
    return !accountPage(target)&&!/(?:^|[?&#])(?:access_token|id_token|refresh_token|password|token|code)=/i.test(target.search+target.hash);
  }
  const storageNotice=message=>{browseStatus.textContent=message;};
  const visits=createVisitHistory(canStoreURL,storageNotice);
  const tabSession=createTabSession(canStoreURL,siteScripts,storageNotice);
  let saveQueued=false,scrollTimer;
  function saveTabs(captureScroll=false){
    saveQueued=false;
    if(!currentTab||!tabs.includes(currentTab))return;
    if(captureScroll&&browsePanel.open)rememberScroll();
    tabSession.save(tabs,currentTab,browseMode.value);
  }
  function scheduleSave(){
    // A browser process may exit without a final pagehide. Finish each
    // navigation before the next task, batching synchronous UI updates.
    if(!saveQueued){saveQueued=true;queueMicrotask(saveTabs);}
  }
  function saveScrollSoon(){
    clearTimeout(scrollTimer);
    const entry=activeVisit;
    scrollTimer=setTimeout(()=>{if(entry&&entry===activeVisit)saveTabs(true);},250);
  }
  reader.addEventListener('scroll',saveScrollSoon,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)saveTabs(true);});
  let engineChoice='Yahoo! JAPAN',speech=null;
  const shelf=$('browseShelf'),sheet=$('browseSheet'),sheetTitle=$('browseSheetTitle');
  const strip=$('browseStrip'),tabCount=$('browseTabs');
  function node(tag,text,cls){
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  }
  function tool(text,action,cls){
    const b=node('button',text,cls);
    b.type='button';b.onclick=action;b.title=text;
    return b;
  }
  function paintTab(root,transfer=false){
    const box=root.getBoundingClientRect();
    const full=root===document.body;
    const w=full?innerWidth:box.width,h=full?innerHeight:box.height;
    if(!w||!h)return;
    const canvas=document.createElement('canvas');
    canvas.width=360;canvas.height=Math.max(1,Math.min(540,Math.round(360*h/w)));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,360,canvas.height);
    ctx.scale(360/w,360/w);
    if(!full)ctx.translate(-box.left,-box.top);
    const range=document.createRange();
    let budget=3000;
    function draw(el){
      if(--budget<0||el.matches('script,style,template,input,textarea,select,[contenteditable],iframe'))return;
      const r=el.getBoundingClientRect(),s=getComputedStyle(el);
      if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0')return;
      if(el!==root&&r.height&&r.width&&(r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth))return;
      ctx.save();
      ctx.globalAlpha*=Number(s.opacity);
      ctx.fillStyle=s.backgroundColor;ctx.fillRect(r.x,r.y,r.width,r.height);
      if(s.overflow!=='visible'&&el!==root){
        ctx.beginPath();ctx.rect(r.x,r.y,r.width,r.height);ctx.clip();
      }
      if(el.matches('img,video,canvas')){
        try{
          if(transfer){
            const probe=document.createElement('canvas');
            probe.width=probe.height=1;
            const test=probe.getContext('2d');
            test.drawImage(el,0,0,1,1);test.getImageData(0,0,1,1);
          }
          ctx.drawImage(el,r.x,r.y,r.width,r.height);
        }catch{}
      }else for(const child of (el.shadowRoot||el).childNodes){
        if(budget<=0)break;
        if(child.nodeType===1)draw(child);
        else if(child.nodeType===3&&child.data.trim()){
          range.selectNodeContents(child);
          const lines=range.getClientRects();
          ctx.fillStyle=s.color;ctx.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
          ctx.textBaseline='middle';
          const str=child.data.trim().slice(0,4000);
          let offset=0;
          for(const line of lines){
            if(--budget<0)break;
            if(!line.width)continue;
            const size=lines.length===1?str.length:Math.max(1,Math.round(line.width/parseFloat(s.fontSize)));
            if(line.bottom>=0&&line.top<innerHeight)ctx.fillText(str.slice(offset,offset+size),line.x,line.y+line.height/2,line.width);
            offset+=size;
          }
        }
      }
      ctx.restore();
    }
    draw(root);
    return canvas;
  }
  const tabPictures=new WeakMap();
  function captureTab(){
    const root=reader.hidden?browsePanel.querySelector('.lb-home-main'):reader;
    if(!root||root.querySelector('iframe:not([hidden]):not([inert])'))return;
    try{
      const picture=paintTab(root);
      if(picture)tabPictures.set(currentTab,{entry:currentEntry(),picture});
    }catch{}
  }
  function makeTab(privateMode=false,url=''){
    const tab={history:[{url}],position:0,selectedAt:Date.now(),title:url?new URL(url).hostname:'ホーム',recent:new Map(),privateMode,zoom:100};
    tabs.push(tab);
    return tab;
  }
  function titleOf(tab){
    return (tab.privateMode?'◒ ':'')+(tab.pinned?'★ ':'')+(tab.group?tab.group+' / ':'')+(tab.title||'ホーム');
  }
  function drawTabs(){
    if(!currentTab||!tabs.includes(currentTab))return;
    scheduleSave();
    tabCount.textContent=String(tabs.length);
    tabCount.setAttribute('aria-label','タブ一覧（'+tabs.length+'）');
    browsePanel.classList.toggle('lb-private',currentTab.privateMode);
    const active=browsePanel.querySelector('.lb-current-tab');
    const key=tabs.map(t=>[t===currentTab,t.pinned,t===currentTab?null:[titleOf(t),t.favicon]]);
    const stamp=JSON.stringify(key);
    if(strip.dataset.stamp===stamp)return;
    strip.dataset.stamp=stamp;
    strip.replaceChildren();
    for(const t of tabs){
      const el=t===currentTab?active:tool(titleOf(t),()=>switchTab(t),'lb-other-tab');
      desktop.decorateTab(el,t,t===currentTab);
      strip.append(el);
    }
    active.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function stopReading(){
    if(speech){window.speechSynthesis?.cancel();speech=null;}
  }
  function hideSheet(){
    stopReading();
    mobile.restore();
    if(shelf.open)shelf.close();
    sheet.replaceChildren();
  }
  function showSheet(title){
    menu(false);shrinkDock(false);
    stopReading();
    mobile.restore();
    shelf.dataset.view=title==='タブ一覧'?'tabs':title==='ブラウザメニュー'?'menu':'other';
    sheetTitle.textContent=title;
    sheet.replaceChildren();sheet.scrollTop=0;
    if(!shelf.open)shelf.showModal();
    if(!compact.matches&&shelf.dataset.view==='menu')shelf.focus({preventScroll:true});
    else $('browseDone').focus({preventScroll:true});
  }
  shelf.addEventListener('cancel',e=>{e.preventDefault();hideSheet();});
  shelf.addEventListener('keydown',e=>e.stopPropagation());
  shelf.onclick=e=>{if(e.target===shelf)hideSheet();};
  $('browseDone').onclick=hideSheet;
  function switchTab(next){
    hideSheet();
    if(next===currentTab||!tabs.includes(next))return;
    if(currentTab.privateMode!==next.privateMode)closeSplit();
    captureTab();
    suspendPlayer?.();
    currentTab.mode=browseMode.value;
    currentTab.homeInput=$('browseHomeQuery').value;
    if(!currentEntry()?.url&&!reader.hidden&&!reader.querySelector('iframe')){
      currentTab.fileView=Array.from(reader.childNodes);
    }
    const previousIcon=currentTab.favicon;
    resetReader();
    if(previousIcon)currentTab.favicon=previousIcon;
    currentTab=next;
    currentTab.selectedAt=Date.now();
    browseMode.value=next.mode||'source';
    $('browseHomeQuery').value=next.homeInput||'';
    reader.style.zoom=String(next.zoom/100);
    const url=currentEntry().url;
    addressField.value=url;
    if(url){
      // A link opened in a background tab is first visited when selected.
      const entry=currentEntry();
      if(!next.privateMode&&!entry.documentKey&&!entry.record)entry.record=visits.add(url);
      readWebsite(new URL(url),false);
    }else{
      if(next.fileView){reader.replaceChildren(...next.fileView);reader.hidden=false;delete next.fileView;}
      updateTools();
      if(reader.hidden&&!compact.matches)addressField.focus();
    }
  }
  function newTab(privateMode=currentTab.privateMode,url=''){
    switchTab(makeTab(privateMode,url));
  }
  function closeTab(tab){
    const index=tabs.indexOf(tab);
    if(index<0)return;
    const last=tab.history[tab.position];
    if(tab===currentTab&&tab.privateMode)closeSplit();
    if(!tab.privateMode&&last.url&&!accountPage(new URL(last.url))){
      closedTabs.unshift({title:tab.title,url:last.url,closedAt:Date.now()});
      closedTabs.splice(20);
    }
    tabs.splice(index,1);
    if(tab===currentTab)switchTab(tabs[index]||tabs[index-1]||makeTab());
    else drawTabs();
  }
  function reopenTab(){
    const last=closedTabs.shift();
    if(last)newTab(false,last.url);
  }
  function row(parent,title,desc,open,remove){
    const item=node('div',null,'lb-tool-row');
    const label=tool(title,open,'lb-tool-name');
    if(desc)label.append(node('small',desc));
    item.append(label);
    if(remove){
      const x=tool('×',remove,'lb-tool-x');
      x.setAttribute('aria-label',title+' を削除');
      item.append(x);
    }
    parent.append(item);
    return item;
  }
  function filterList(){
    const input=node('input');
    input.type='search';input.placeholder='タイトル・URLで検索';input.setAttribute('aria-label',input.placeholder);
    input.oninput=()=>{
      for(const el of sheet.querySelectorAll('.lb-tool-row'))el.hidden=!(el.textContent+' '+(el.dataset.searchUrl||'')).toLowerCase().includes(input.value.trim().toLowerCase());
    };
    sheet.append(input);
  }
  function tabList(){
    captureTab();
    showSheet('タブ一覧');
    const bar=node('div',null,'lb-tool-grid');
    bar.append(tool('＋ 新規タブ',()=>newTab(false)),tool('＋ 履歴を残さない',()=>newTab(true)),
      tool('タブを複製',()=>newTab(currentTab.privateMode,currentEntry().url)),
      tool(currentTab.pinned?'固定を解除':'タブを固定',()=>{
        const t=currentTab;
        tabs.splice(tabs.indexOf(t),1);
        t.pinned=!t.pinned;
        if(t.pinned)tabs.unshift(t);else tabs.push(t);
        drawTabs();tabList();
      }));
    if(closedTabs.length&&compact.matches)bar.append(tool('閉じたタブを開く',reopenTab));
    sheet.append(bar);
    const group=node('input');
    group.placeholder='現在のタブのグループ名';group.value=currentTab.group||'';group.maxLength=32;
    group.setAttribute('aria-label',group.placeholder);
    group.onchange=()=>{currentTab.group=group.value.trim();drawTabs();updateTools();};
    const sortGroup=tool('グループで整理',()=>{
      tabs.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||(a.group||'').localeCompare(b.group||''));
      drawTabs();tabList();
    });
    sheet.append(group,sortGroup);
    filterList();
    const cards=node('div',null,'lb-tab-cards');
    sheet.append(cards);
    for(const tab of tabs){
      const entry=tab.history[tab.position];
      const caption=!compact.matches&&tab.title==='ホーム'?titleOf(tab).replace(/ホーム$/,'新しいタブ'):titleOf(tab);
      const details=compact.matches?entry.url||'Browser':desktop.tabDescription(entry.url,tab.selectedAt);
      const item=row(cards,caption,details,()=>switchTab(tab),()=>{
        closeTab(tab);tabList();
      });
      item.dataset.searchUrl=entry.url||'';
      const host=entry.url?new URL(entry.url).hostname:'';
      const tile=node('span',null,'lb-site-tile');tile.dataset.mark=tab.privateMode?'◒':host.replace(/^www[.]/,'').slice(0,1).toUpperCase();
      tile.setAttribute('aria-hidden','true');
      if(!tab.privateMode&&(!host||(!compact.matches&&tab.favicon))){
        const logo=node('img');logo.src=host?tab.favicon:compact.matches?'./icon.svg':'./tab.svg';
        logo.alt='';logo.referrerPolicy='no-referrer';tile.append(logo);
      }
      tile.style.setProperty('--site-hue',String(Array.from(host).reduce((v,c)=>(v*31+c.charCodeAt(0))%360,210)));
      const shot=tabPictures.get(tab);
      if(compact.matches&&shot?.entry===entry){
        tile.replaceChildren(shot.picture);
        tile.classList.add('lb-preview');
      }
      item.querySelector('.lb-tool-name').prepend(tile);
      if(compact.matches)mobile.card(item,tab,tile,caption);
      if(tab===currentTab)item.setAttribute('aria-current','page');
    }
    if(!compact.matches){
      const recent=node('div',null,'recent-tabs');
      for(const last of closedTabs){
        const item=row(recent,last.title,desktop.tabDescription(last.url,last.closedAt),()=>{
          const index=closedTabs.indexOf(last);
          if(index!==-1)closedTabs.splice(index,1);
          newTab(false,last.url);
        });
        item.dataset.searchUrl=last.url;
        item.firstChild.prepend(node('span','↶','recent-icon'));
      }
      desktop.styleTabs(cards,recent,bar,group);
    }
    if(compact.matches)return mobile.overview(cards,bar,group,sortGroup);
    sheet.append(node('p','履歴を残さないタブも、接続先や通信経路にはアクセスが記録される場合があります。閉じると復元できません。'));
  }
  function readable(){
    const shadow=reader.querySelector('.lb-source-page>div')?.shadowRoot;
    const body=shadow?.querySelector('body')||reader.querySelector('.lb-doc,.lb-web-results');
    if(!body)return '';
    const copy=(body.querySelector('article,main,[role=main]')||body).cloneNode(true);
    copy.querySelectorAll('style,script,nav,header,footer,aside,form,button,select,svg,[hidden],[aria-hidden=true]').forEach(n=>n.remove());
    for(const block of copy.querySelectorAll('h1,h2,h3,p,div,li,br,section,tr,blockquote'))block.after('\n');
    return copy.textContent.replace(/[ \t]+/g,' ').replace(/\s*\n\s*/g,'\n\n').trim();
  }
  let splitObserver;
  function closeSplit(){
    splitObserver?.disconnect();
    $('browseReference')?.remove();
    browsePanel.classList.remove('lb-split');
  }
  function splitText(item){
    hideSheet();
    closeSplit();
    const panel=node('aside');panel.id='browseReference';
    panel.append(tool('比較を終了',closeSplit),node('h3',item.title),node('article',item.text,'lb-reading'));
    browsePanel.append(panel);browsePanel.classList.add('lb-split');
    const resize=()=>{
      const height=reader.hidden?browsePanel.clientHeight-dock.offsetHeight-strip.parentElement.offsetHeight:
        reader.getBoundingClientRect().height;
      panel.style.setProperty('--reference-height',height+'px');
    };
    splitObserver=new ResizeObserver(resize);splitObserver.observe(reader);splitObserver.observe(browsePanel);resize();
  }
  compact.addEventListener('change',()=>{if(compact.matches)closeSplit();});
  function readText(item){
    showSheet('リーダー');
    const body=node('article',item.text,'lb-reading');
    let size=18;
    const bar=node('div',null,'lb-tool-grid');
    const resize=d=>{size=Math.min(36,Math.max(12,size+d));body.style.fontSize=size+'px';};
    bar.append(tool('文字を小さく',()=>resize(-2)),tool('文字を大きく',()=>resize(2)));
    if(!compact.matches)bar.append(tool('横に並べる',()=>splitText(item)));
    bar.append(tool('本文を保存',()=>sendFile('article.txt',item.title+'\n'+item.url+'\n\n'+item.text)));
    if(window.speechSynthesis&&window.SpeechSynthesisUtterance){
      const speak=tool('読み上げ',()=>{
        if(speech){stopReading();speak.textContent='読み上げ';return;}
        const parts=item.text.match(/[\s\S]{1,160}[。！？.\n]?/g)||[];
        let i=0;
        function play(){
          if(i>=parts.length){speech=null;speak.textContent='読み上げ';return;}
          const u=speech=new SpeechSynthesisUtterance(parts[i++]);
          u.onend=()=>{if(speech===u)play();};
          u.onerror=()=>{if(speech===u){speech=null;speak.textContent='再試行';}};
          window.speechSynthesis.speak(u);
        }
        speak.textContent='読み上げを停止';play();
      });
      bar.append(speak);
    }
    bar.append(tool('印刷・PDF保存',()=>{
      const frame=node('iframe');
      frame.style.cssText='position:fixed;width:1px;height:1px;opacity:0;pointer-events:none';
      sheet.append(frame);
      const doc=frame.contentDocument;
      doc.title=item.title;
      const text=doc.createElement('div');
      text.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:16px/1.8 system-ui';
      text.textContent=item.title+'\n'+item.url+'\n\n'+item.text;
      doc.body.append(text);frame.contentWindow.print();
    }));
    sheet.append(bar,node('h3',item.title),body);
  }
  function sendFile(name,text){
    const a=node('a');
    a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  async function showVisits(){
    const status=node('p','読み込み中…');
    status.setAttribute('role','status');
    sheet.append(status);
    const items=await visits.read();
    if(!status.isConnected)return;
    status.textContent=visits.unavailable?'履歴の保存に問題があります。ブラウザの保存設定と空き容量を確認してください。':
      '通常タブの最新100件をこのブラウザに保存します。101件目からは古い順に削除します。';
    const input=node('input');
    input.type='search';input.placeholder='履歴を検索';input.setAttribute('aria-label',input.placeholder);
    const rows=node('div'),empty=node('p');
    sheet.append(input,rows,empty);
    const date=new Intl.DateTimeFormat('ja-JP',{dateStyle:'short',timeStyle:'short'});
    function filter(){
      const term=input.value.trim().toLowerCase();
      let shown=0;
      for(const el of rows.children){
        el.hidden=!el.textContent.toLowerCase().includes(term);
        if(!el.hidden)shown++;
      }
      empty.hidden=shown>0;
      empty.textContent=term?'一致する履歴はありません。':'項目はありません。';
    }
    for(const item of items){
      const description=date.format(item.at)+' ・ '+item.url;
      const el=row(rows,item.title,description,()=>{
        hideSheet();browseMode.value='source';readWebsite(new URL(item.url));
      },async()=>{
        const remove=el.querySelector('.lb-tool-x');
        remove.disabled=true;
        if(!await visits.remove(item)){
          remove.disabled=false;status.textContent='履歴を削除できませんでした。';return;
        }
        el.remove();filter();
      });
    }
    input.oninput=filter;
    filter();
  }
  function library(list,title){
    showSheet(title);
    if(list===visits)return showVisits();
    if(list===bookmarks){
      const upload=node('input');upload.type='file';upload.accept='.json';upload.hidden=true;
      upload.onchange=async()=>{
        const sourceTab=currentTab;
        try{
          const data=JSON.parse(await upload.files[0].text());
          if(!upload.isConnected||currentTab!==sourceTab)return;
          if(!Array.isArray(data))throw Error();
          changeBookmarks(()=>mergeBookmarks(bookmarks,data));
          library(list,title);
        }catch{if(upload.isConnected)sheet.append(node('p','ブックマークのJSONを読み込めませんでした。'));}
      };
      sheet.append(upload,tool('JSONを読み込む',()=>upload.click()),tool('JSONに書き出す',()=>sendFile('bookmarks.json',JSON.stringify(bookmarks))));
    }
    if(list.length)filterList();
    for(const item of list){
      const open=()=>{
        if(list===readingList)return readText(item);
        if(list===downloads)return sendFile(item.title,item.text);
        hideSheet();browseMode.value='source';readWebsite(new URL(item.url));
      };
      row(sheet,item.title,item.url,open,()=>{
        if(list===bookmarks)setBookmark(item,false);
        else list.splice(list.indexOf(item),1);
        library(list,title);
      });
    }
    desktop.refresh();mobile.refresh();
    if(!list.length)sheet.append(node('p','項目はありません。'));
    sheet.append(node('p',list===bookmarks
      ?bookmarksTemporary?'保存できません。このページを開いている間のみ有効です。':'ブックマークはこのブラウザに保存されます。'
      :'このページを再読み込みすると消去されます。'));
  }
  function pageToolsMenu(){
    showSheet('ブラウザメニュー');
    const url=currentEntry()?.url;
    const item={url,title:currentTab.title};
    const grid=node('div',null,'lb-tool-grid');
    sheet.append(grid);
    const icons={
      タブ一覧:'M8 8h13v13H8z M4 16H3V3h13v1',
      '＋ 新規タブ':'M12 4v16M4 12h16',
      ブックマーク:'M6 3h12v18l-6-4-6 4z',
      リーディングリスト:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
      履歴:'M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v6l4 2',
      ダウンロード:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
      URLをコピー:'M8 8h12v13H8zM4 16H3V3h12v1',
      共有:'M12 15V2m-4 4 4-4 4 4M7 9H4v12h16V9h-3',
      ページ内検索:'M16 16l5 5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
      リーダーを表示:'M4 5h16M4 10h16M4 15h16M4 20h10',
      あとで読む:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
      原文を保存:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h6'
    };
    const add=(name,fn)=>{
      const button=tool(name,fn);
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
      const path=document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d',icons[name]||'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z');
      svg.append(path);button.prepend(svg);grid.append(button);
    };
    add('タブ一覧',tabList);
    add('＋ 新規タブ',()=>newTab());
    add('ブックマーク',()=>library(bookmarks,'ブックマーク'));
    add('リーディングリスト',()=>library(readingList,'リーディングリスト'));
    add('履歴',()=>library(visits,'履歴'));
    add('ダウンロード',()=>library(downloads,'ダウンロード'));
    if(url&&!accountPage(new URL(url))){
      const saved=bookmarks.findIndex(b=>b.url===url);
      add(saved<0?'☆ ブックマークに追加':'★ ブックマークを解除',()=>{
        setBookmark(item,saved<0);pageToolsMenu();
      });
      const share=async useShare=>{
        try{
          if(useShare)await navigator.share(item);else await navigator.clipboard.writeText(url);
          hideSheet();if(!useShare)browseStatus.textContent='URLをコピーしました。';
        }catch(e){if(e.name!=='AbortError'){hideSheet();addressField.focus();addressField.select();}}
      };
      add('URLをコピー',()=>share(false));
      if(navigator.share)add('共有',()=>share(true));
      if(!actions.hidden)add('ページ内検索',()=>{hideSheet();openFind();});
      if(!reader.hidden&&reader.querySelector('.lb-source-page,.lb-doc')){
        const article=()=>({...item,text:readable()});
        add('リーダーを表示',()=>{
          const entry=article();
          if(entry.text)readText(entry);else sheet.append(node('p','読み取れる本文がありません。'));
        });
        add('あとで読む',()=>{
          const entry=article();
          if(!entry.text){sheet.append(node('p','読み取れる本文がありません。'));return;}
          const old=readingList.findIndex(b=>b.url===url);
          if(old>=0)readingList.splice(old,1);
          readingList.unshift(entry);library(readingList,'リーディングリスト');
        });
      }
      if(!actions.hidden)add('原文を保存',()=>{hideSheet();$('saveSource').click();});
      if(!reader.hidden&&!reader.querySelector('.lb-youtube')){
        const scale=node('div',null,'lb-scale');
        const reset=tool(currentTab.zoom+'%',()=>zoom(100));
        function zoom(value){
          currentTab.zoom=Math.max(50,Math.min(200,value));
          reset.textContent=currentTab.zoom+'%';
          reader.style.zoom=String(currentTab.zoom/100);
          scheduleSave();
        }
        scale.append(node('span','ページの拡大率'),tool('−',()=>zoom(currentTab.zoom-10)),reset,tool('＋',()=>zoom(currentTab.zoom+10)));
        sheet.append(scale);
      }
    }
    if(url&&!currentTab.privateMode&&!accountPage(new URL(url))){
      const origin=new URL(url).origin;
      const setting=node('select');setting.setAttribute('aria-label','このサイトのJavaScript');
      for(const [name,value] of [['共通設定','default'],['有効','on'],['無効','off']]){
        setting.add(new Option(name,value,false,(siteScripts.get(origin)||'default')===value));
      }
      setting.onchange=()=>{
        if(setting.value==='default')siteScripts.delete(origin);else siteScripts.set(origin,setting.value);
        hideSheet();readWebsite(new URL(url),false);
      };
      const js=node('label','このサイトのJavaScript','lb-scale');js.append(setting);sheet.append(js);
    }
    const page=reader.firstElementChild;
    if(page?.dataset.sourceBase&&reader.querySelector('.lb-source-code')){
      const enabled=temporaryDatabases.has(page);
      const action=tool(enabled?'一時DBをオフにして再実行':'一時DBでJavaScriptを再実行',async()=>{
        if(!page.isConnected||page!==reader.firstElementChild||!shelf.open)return;
        action.disabled=true;
        let install;
        if(!enabled){
          try{({installPreviewDatabase:install}=await import('./preview-indexeddb.js?v=1'));}
          catch{
            action.textContent='一時DBを読み込めませんでした。再試行';
            action.disabled=false;return;
          }
        }
        if(!browsePanel.open||!shelf.open||!action.isConnected||page!==reader.firstElementChild)return;
        if(enabled)temporaryDatabases.delete(page);else temporaryDatabases.set(page,install);
        hideSheet();
        stopSourceScript();
        startSourceScript();
      });
      sheet.append(action,node('p','IndexedDBが必要なページ用です。元のサイトのデータにはアクセスしません。移動・再読み込み・実行停止でデータは消えます。'));
    }
    const select=node('select');select.setAttribute('aria-label','検索エンジン');
    for(const engine of [yahoo,googleEngine,bingEngine])select.add(new Option(engine.name,engine.name,false,engineChoice===engine.name));
    select.onchange=()=>{engineChoice=select.value;desktop.refresh();};
    const line=node('label','検索エンジン','lb-scale');line.append(select);
    sheet.append(line,tool('履歴と一時キャッシュを消去',async()=>{
      const cleared=visits.clear();
      closedTabs.length=0;
      // YouTube watch records are managed separately in its history screen.
      if(videoLibrary.searches)videoLibrary.searches.length=0;
      for(const tab of tabs){
        delete tab.previewTheme;
        tab.ytPages?.clear();tab.ytPending=null;tab.recent.clear();tab.styles=null;tab.searchPage=null;
        tab.history=[tab.history[tab.position]];tab.position=0;
      }
      updateTools();hideSheet();
      browseStatus.textContent=await cleared?'履歴と一時キャッシュを消去しました。':'保存済みの閲覧履歴を消去できませんでした。';
    }),node('p','YouTubeの視聴履歴は残ります。削除するにはYouTubeの「履歴」を開いてください。'));
    if(compact.matches)mobile.settings(grid);else desktop.styleMenu(grid);
  }
  $('browseTools').onclick=pageToolsMenu;
  $('browseNew').onclick=()=>newTab();
  $('browseTabClose').onclick=()=>closeTab(currentTab);
  tabCount.onclick=tabList;
  browsePanel.addEventListener('keydown',e=>{
    if(!currentTab||e.isComposing||e.defaultPrevented||shelf.open)return;
    if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();travel(e.key==='ArrowLeft'?-1:1);return;
    }
    if(!(e.ctrlKey||e.metaKey))return;
    if(!compact.matches&&e.shiftKey&&e.key.toLowerCase()==='a'){
      e.preventDefault();tabList();return;
    }
    const commands={n:!compact.matches?()=>e.shiftKey?newTab(true):desktop.openWindow():null,
      s:!compact.matches&&!actions.hidden?()=>$('saveSource').click():null,t:()=>e.shiftKey?reopenTab():newTab(),w:()=>closeTab(currentTab),
      l:()=>{shrinkDock(false);addressField.focus();addressField.select();},
      d:()=>{pageToolsMenu();Array.from(sheet.querySelectorAll('button')).find(b=>b.textContent.includes('ブックマークに追加'))?.click();},
      h:()=>library(visits,'履歴'),j:()=>library(downloads,'ダウンロード')};
    const action=Object.hasOwn(commands,e.key.toLowerCase())&&commands[e.key.toLowerCase()];
    if(action){e.preventDefault();action();}
  });
  function currentEntry(){return currentTab?.history[currentTab.position];}
  function addVisit(url,documentKey={},route=0){
    const entry={url,documentKey,route};
    currentTab.history.splice(currentTab.position+1);
    currentTab.history.push(entry);
    if(currentTab.history.length>40)currentTab.history.shift();
    currentTab.position=currentTab.history.length-1;
    if(url&&!currentTab.privateMode)entry.record=visits.add(url);
    return entry;
  }
  function rememberScroll(top){
    if(!activeVisit||reader.hidden)return;
    const live=reader.querySelector('.lb-source-runner:not([inert])');
    if(Number.isFinite(top))activeVisit.scroll=Math.max(0,top);
    else if(!live&&!reader.querySelector('.lb-source-code:not([hidden])'))activeVisit.scroll=reader.scrollTop;
  }
  function restoreVisit(entry){
    if(!entry||entry!==activeVisit)return;
    const hash=new URL(entry.url).hash;
    if(reader.querySelector('.lb-source-runner:not([inert])')){
      sendToPage?.({type:'restore',hash,top:entry.scroll,route:entry.route});
      return;
    }
    if(entry.scroll!=null||!hash){reader.scrollTop=entry.scroll||0;return;}
    let id=hash.slice(1);
    try{id=decodeURIComponent(id);}catch{}
    const root=reader.querySelector('.lb-source-page>div')?.shadowRoot||reader;
    const match=root.querySelector('#'+CSS.escape(id))||root.querySelector('[name="'+CSS.escape(id)+'"]');
    if(match){
      for(let el=match.parentElement;el;el=el.parentElement)if(el.localName==='details')el.open=true;
      match.scrollIntoView({block:'start'});
    }
    else if(id.toLowerCase()==='top')reader.scrollTop=0;
  }
  function activateVisit(entry){
    activeVisit=entry;
    addressField.value=entry.url;
    $('browseHost').textContent=new URL(entry.url).hostname;
    if(!original.hidden)original.href=entry.url;
    updateTools();
  }
  function jump(hash,top){
    if(!activeVisit||!hash.startsWith('#')||hash.length>2048)return;
    const target=new URL(activeVisit.url);
    target.hash=hash;
    rememberScroll(top);
    if(target.href!==activeVisit.url){
      activateVisit(addVisit(target.href,activeVisit.documentKey,activeVisit.route));
    }
    delete activeVisit.scroll;
    restoreVisit(activeVisit);
  }
  function updateTools(){
    if(!currentTab)return;
    $('browsePrev').disabled=currentTab.position===0;
    $('browseNext').disabled=currentTab.position===currentTab.history.length-1;
    $('browseRefresh').disabled=browseMode.value!=='source'||!addressField.value.trim();
    dock.classList.toggle('has-url',!!$('browseHost').textContent);
    dock.classList.toggle('direct-link',browseMode.value==='same');
    const open=!reader.hidden;
    const youtube=!!reader.querySelector('.lb-youtube');
    addressField.setAttribute('aria-label',youtube?'YouTubeで検索またはURLを入力':webLabel);
    addressField.placeholder=youtube?'YouTubeで検索またはURLを入力':compact.matches?compactPrompt():widePlaceholder;
    const source=browseMode.value==='source';
    $('sourceGuide').hidden=!source||open||!loadingView.hidden;
    $('browseHome').hidden=!source||(!open&&loadingView.hidden&&$('browseFailure').hidden);
    actions.hidden=!source||!open||!reader.querySelector('.lb-source-code');
    more.disabled=actions.hidden;
    if(actions.hidden){menu(false);closeFind();}
    const running=source&&open&&reader.querySelector('.lb-source-runner');
    const preview=running||(source&&open&&reader.querySelector('.lb-source-page'));
    $('browseFind').textContent=siteSearch?'ページ・サイト内検索':'ページ内検索';
    $('sourceScript').hidden=!(source&&open&&reader.firstElementChild?.dataset.sourceBase);
    $('sourceScript').setAttribute('aria-pressed',String(!!running));
    $('sourceScript').textContent=running?'実行を停止':'JavaScriptを実行';
    $('toggleSource').hidden=!preview||!!(running&&running.hasAttribute('inert'));
    const file=reader.firstElementChild?.dataset.file;
    $('toggleSource').textContent=preview&&preview.hidden?'ページを見る':file?'原文を見る':'HTMLを見る';
    $('copySource').textContent=file?'原文をコピー':'HTMLをコピー';
    $('saveSource').textContent=file?'原文を保存':'テキストで保存';
    browsePanel.querySelector('.lb-new-page').hidden=source||open;
    const submit=$('browseSubmit');
    const caption=addressKind(addressField.value.trim())==='query'?'検索':source?'取得して表示':'アクセス';
    submit.querySelector('span').textContent=caption;
    submit.setAttribute('aria-label',caption);
    const label=$('browseTitle');
    label.textContent=titleOf(currentTab);
    visits.title(currentEntry()?.record,currentTab.title);
    drawTabs();
    label.title=currentTab.title;
    desktop.refresh();mobile.refresh();
  }
  // Reopening the dialog in this document can reuse the live reader.
  function hideBrowser(){
    if(ownFullscreen&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    ownFullscreen=false;
    if(browsePanel.open)browsePanel.close();
    browsePanel.hidden=true;
  }
  function closeBrowser(){
    if(!currentTab||!browsePanel.open)return;
    hideSheet();menu(false);shrinkDock(false);
    rememberScroll();
    currentTab.top=reader.scrollTop;
    suspendPlayer?.();
    if(!loadingView.hidden){
      // Never start third-party code for a page closed before it arrived.
      currentTab.pending=currentEntry()?.url;
      resetReader();
    }else if(reader.querySelector('.lb-source-runner[inert]')){
      currentTab.restart=true;
      stopSourceScript();
    }else sendToPage?.({type:'tabHidden',hidden:true});
    hideBrowser();
  }
  $('sideBrowsing').addEventListener('click',()=>{
    if(browsePanel.open)return;
    if(!currentTab){
      currentTab=tabSession.restore(makeTab,initialTabs)||makeTab();
      initialTabs=null;
      browseMode.value=currentTab.mode||'source';
      reader.style.zoom=String(currentTab.zoom/100);
      // Background tabs stay unloaded until switchTab selects them.
      currentTab.pending=currentEntry().url;
    }
    browsePanel.hidden=false;browsePanel.showModal();fitBrowser();updateTools();
    if(!navigator.connection?.saveData)loadYouTube().catch(()=>{});
    const {pending,restart,top}=currentTab;
    currentTab.pending=null;currentTab.restart=false;
    if(pending)readWebsite(new URL(pending),false);
    else{
      if(top!=null)reader.scrollTop=top;
      if(restart)startSourceScript();
      else if(sendToPage){
        sendToPage({type:'tabHidden',hidden:false});
        // Closing the dialog can reset the frame's scroll position in Chromium.
        if(activeVisit?.scroll!=null)restoreVisit(activeVisit);
      }
    }
    if(compact.matches)browsePanel.focus({preventScroll:true});
    else if(!reader.hidden)$('browseClose').focus({preventScroll:true});
    else addressField.focus();
  });
  $('browseHomeSearch').onsubmit=event=>{
    event.preventDefault();
    const field=$('browseHomeQuery');
    field.blur();
    navigateWeb(field.value,browseStatus);
  };
  let streamHint;
  function connectForYouTube(){
    if(navigator.connection?.saveData||streamHint?.isConnected)return;
    const hint=document.createElement('link');
    hint.rel='preconnect';
    hint.crossOrigin='anonymous';
    hint.href='https://siatube.com';
    document.head.append(hint);
    streamHint=hint;
    setTimeout(()=>hint.remove(),10000);
  }
  $('sourceGuide').querySelector('[data-site="https://www.youtube.com/"]')?.addEventListener('pointerdown',event=>{
    if(!staticOnly&&event.isTrusted&&event.button===0&&runOnFetch.checked&&browseMode.value==='source')connectForYouTube();
  });
  for(const link of $('sourceGuide').querySelectorAll('[data-site]')){
    link.onclick=()=>staticOnly?location.assign(link.dataset.site):navigateWeb(link.dataset.site,browseStatus);
  }
  $('browseHome').onclick=()=>{
    rememberScroll();
    if(currentEntry()?.url)addVisit('');
    addressField.value='';
    currentTab.title='ホーム';
    resetReader();
    $('sourceGuide').scrollTop=0;
    if(!compact.matches)$('browseHomeQuery').focus({preventScroll:true});
  };
  $('browseClose').onclick=closeBrowser;
  browsePanel.addEventListener('cancel',event=>{event.preventDefault();closeBrowser();});
  $('browseExpand').hidden=!document.fullscreenEnabled||!browsePanel.requestFullscreen;
  $('browseExpand').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else {await document.documentElement.requestFullscreen();ownFullscreen=true;}
    }catch{browseStatus.textContent='この端末ではブラウザの全画面切り替えが使えません。';}
  };
  function travel(step){
    const next=currentTab.position+step;
    if(next<0||next>=currentTab.history.length)return;
    const entry=currentTab.history[next];
    rememberScroll();
    currentTab.position=next;
    if(activeVisit&&!reader.hidden&&(activeVisit.documentKey===entry.documentKey||
      activeVisit.url.split('#')[0]===entry.url.split('#')[0]&&!activeVisit.route&&!entry.route)){
      if(reader.querySelector('.lb-source-code:not([hidden])'))$('toggleSource').click();
      activateVisit(entry);
      restoreVisit(entry);
      return;
    }
    const value=entry.url;
    addressField.value=value;
    if(value)readWebsite(new URL(value),false);
    else {resetReader();currentTab.title='ホーム';updateTools();}
  }
  function showFailure(reason,stopped=false){
    const failure=$('browseFailure');
    failure.hidden=false;
    $('browseHome').hidden=false;
    failure.querySelector('h2').textContent=stopped?'読み込みを中止しました':'ページを開けませんでした';
    $('browseReason').textContent=reason;
    $('browseDirect').hidden=original.hidden;
    browseStatus.textContent='';
  }
  $('browseRetry').onclick=()=>{
    const url=currentEntry()?.url;
    if(url)readWebsite(new URL(url),false);
  };
  $('browseDirect').onclick=()=>{if(!original.hidden)original.click();};
  $('browseStop').onclick=()=>{
    const url=currentEntry()?.url;
    resetReader();
    if(!url)return;
    $('browseHost').textContent=new URL(url).hostname;
    if(!searchEngine(new URL(url))){original.href=url;original.hidden=false;}
    showFailure(new URL(url).hostname,true);
    updateTools();
  };
  $('browsePrev').onclick=()=>travel(-1);
  $('browseNext').onclick=()=>travel(1);
  $('browseRefresh').onclick=()=>{
    if(browseMode.value==='source'){
      currentTab.styles=null;
      browsePanel.querySelector('form').requestSubmit();
    }
  };
  // A public HTML preview has neither the site's cookie jar nor permission
  // to submit forms. Never forward sign-in fields through the HTML bridge.
  function accountPage(url){
    return url.protocol==='https:'&&!url.username&&!url.password&&
      /(?:^|\/)(?:log[-_]?in|sign[-_]?in|sign[-_]?up|register)(?:\.html?)?\/?$/i.test(url.pathname);
  }
  function openPageLink(target,from,trusted){
    if(trusted&&accountPage(target)&&from&&target.origin===new URL(from).origin&&
       target.origin!==location.origin){
      const direct=document.createElement('a');
      direct.href=target.href;
      direct.target='_self';
      direct.rel='noreferrer noopener';
      direct.click();
      return;
    }
    readWebsite(target);
  }
  function showAccountPage(url){
    showExternal(url,'ログインや登録は、ブラウザでサイトを直接開いて行ってください。');
  }
  function showExternal(url,message){
    const section=document.createElement('section');
    section.className='lb-site-links';
    const heading=document.createElement('h2'),note=document.createElement('p'),link=document.createElement('a');
    heading.textContent=url.hostname;
    note.textContent=message;
    link.href=url.href;link.target='_self';link.rel='noreferrer noopener';
    link.textContent=url.hostname+' を開く';
    link.addEventListener('click',event=>event.stopPropagation());
    section.append(heading,note,link);
    reader.replaceChildren(section);reader.hidden=false;
    browseStatus.textContent='';
    updateTools();
  }
  function openLinkTab(target,event,resume){
    const tab=makeTab(currentTab.privateMode,target.href);
    if(resume&&!tab.privateMode)tab.history[0].youtube=resume;
    if(event.shiftKey)switchTab(tab);else drawTabs();
  }
  reader.addEventListener('click',event=>{
    if(browseMode.value!=='source')return;
    const link=event.composedPath().find(node=>node.tagName==='A');
    if(!link||!webAddress(link.href,'about:blank'))return;
    event.preventDefault();
    const target=new URL(link.href);
    const videoCard=link.closest('.lb-youtube .lb-yt-card')&&youtubeHost(target)&&
      (target.pathname==='/watch'||target.pathname.startsWith('/shorts/'));
    if(event.isTrusted&&(event.ctrlKey||event.metaKey||event.shiftKey)){
      openLinkTab(target,event,videoCard?'latest':undefined);
      return;
    }
    const root=reader.firstElementChild?.dataset.sourceBase;
    if(activeVisit&&target.href.includes('#')&&[activeVisit.url.split('#')[0],root].includes(target.href.split('#')[0])){
      jump(target.hash||'#');
      return;
    }
    const fromResults=!!link.closest('.lb-web-results');
    if(fromResults&&currentTab.searchPage)currentTab.searchPage.top=reader.scrollTop;
    if(videoCard){
      readWebsite(target,true,event.isTrusted&&target.pathname==='/watch','latest');
      return;
    }
    openPageLink(target,root||activeVisit?.url,event.isTrusted);
  });
  const browserChanges=new MutationObserver(updateTools);
  browserChanges.observe(reader,{attributes:true,attributeFilter:['hidden']});
  function resetReader(){
    closeFind();siteSearch=null;suspendPlayer=null;
    rememberScroll();
    activeVisit=null;
    shrinkDock(false);
    disposeRunner?.();
    reading?.abort();reading=null;
    reader.replaceChildren();reader.hidden=true;
    $('browseFailure').hidden=true;
    original.hidden=true;original.removeAttribute('href');
    browseStatus.textContent='';
    tabIcon(null);
    $('browseHost').textContent='';
    menu(false);
    setLoading(false);
  }
  browseMode.addEventListener('change',()=>{
    if(currentTab){
      delete currentTab.previewTheme;
      currentTab.ytPages?.clear();currentTab.ytPending=null;currentTab.recent.clear();currentTab.styles=null;currentTab.searchPage=null;currentTab.history=[{url:''}];currentTab.position=0;
      currentTab.title=browseMode.value==='source'?'ホーム':'同じタブで開く';
    }
    resetReader();
  });
  // Editing the omnibox must not unload the current document.
  addressField.addEventListener('input',()=>{
    $('browseHost').textContent='';
    updateTools();
  });
  addressField.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.isComposing)return;
    event.preventDefault();event.stopPropagation();
    addressField.value=currentEntry()?.url||'';
    $('browseHost').textContent=addressField.value?new URL(addressField.value).hostname:'';
    addressField.blur();
    updateTools();
  });
  // Shared by detached HTML, search result parsers and the isolated live page.
  // Match explicit ad slots and dedicated ad hosts, never article keywords.
  function filterAds(root,base,watch=false){
    const slots=[
      'ins.adsbygoogle','[data-ad-slot]','[data-ad-client]','[data-ad-unit]','[data-advertisement]',
      '[data-ad-format]','[data-text-ad]','[data-ad="true"]','[data-ad=""]','[id^="div-gpt-ad-"]',
      '[id^="google_ads_iframe_"]','[id^="google_ads_frame"]','.ad','.ads','#ad','#ads','.ad-slot','.ad-container','.ad-banner',
      '.ad-unit','.advertisement','.adsbygoogle','.ad-wrapper','.ad-placement','.ad_box','.ad-box',
      '#ad-banner','#ad-container','#tads','#bottomads','.b_ad','.AdTop','.AdBottom','.sw-Card.Ad',
      '[aria-label="広告"]','[aria-label="スポンサー広告"]','[aria-label="Advertisement" i]',
      '[aria-label="Sponsored" i]','iframe[title="Advertisement" i]'
    ].join(',');
    const resources='script[src],iframe[src],img[src],img[data-src],source[src],link[href],a[href]';
    const network=/(^|\.)(?:doubleclick\.net|googlesyndication\.com|googleadservices\.com|googletagservices\.com|adservice\.google\.com|amazon-adsystem\.com|ads\.yahoo\.com|yads\.yahoo\.co\.jp|yads\.c\.yimg\.jp|ad\.yahoo\.co\.jp|adnxs\.com|criteo\.(?:com|net)|taboola\.com|outbrain\.com|ad-stir\.com|adingo\.jp|microad\.jp|i-mobile\.co\.jp)$/i;
    function filter(node){
      if(node.matches(slots)){node.remove();return;}
      const raw=node.getAttribute('src')||node.getAttribute('data-src')||node.getAttribute('href');
      if(!raw||!/^\s*(?:https?:)?\/\//i.test(raw))return;
      try{
        if(network.test(new URL(raw,base).hostname))node.remove();
      }catch{}
    }
    const candidates=slots+','+resources;
    function scan(node){
      if(node.nodeType===1&&node.matches(candidates))filter(node);
      if(node.childElementCount)for(const item of node.querySelectorAll(candidates))filter(item);
    }
    scan(root);
    if(!watch)return;
    new MutationObserver(records=>{
      for(const record of records){
        if(record.type==='attributes'){
          const el=record.target;
          if(el.isConnected&&el.matches(candidates))filter(el);
        }else for(const node of record.addedNodes)if(node.nodeType===1&&node.isConnected)scan(node);
      }
    }).observe(root,{childList:true,subtree:true,attributes:true,
      attributeFilter:['class','id','src','href','data-src','aria-label','data-ad','data-ad-slot','data-ad-client','data-ad-unit','data-advertisement','data-ad-format','data-text-ad']});
  }
  function webAddress(value,base){
    if(!value)return '';
    try{
      const u=new URL(value,base);
      return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:'';
    }catch{return '';}
  }
  // Rebuild declarations from parsed CSS. Never attach a remote sheet or its imports.
  function readerDeclarations(input,base){
    const result=document.createElement('span').style;
    for(const prop of Array.from(input)){
      if(!/^(?:--[\w-]+|(?:background|border|font|text|line|list-style|flex|grid|column|row|align|justify|place|margin|padding|gap|box|object|outline|overflow|white-space|word|vertical-align|display|color|opacity|letter-spacing|order|aspect-ratio|float|clear|position|top|right|bottom|left|inset|transform|(?:min-|max-)?(?:width|height|inline-size|block-size)|table-layout|caption-side|empty-cells|writing-mode|text-orientation|direction|unicode-bidi|tab-size|hyphens)(?:-[a-z-]+)?)$/.test(prop))continue;
      let value=input.getPropertyValue(prop);
      if(/[\\@]|(?:image-set|image|paint|element|attr|expression|src)\s*\(/i.test(value))continue;
      if(/url\s*\(/i.test(value)){
        const match=prop==='background-image'&&/^url\("([^"]+)"\)$/i.exec(value);
        const url=match&&webAddress(match[1],base);
        if(!url)continue;
        value='url("'+url+'")';
      }
      if(prop==='position'&&!/^(relative|absolute|static)$/.test(value))continue;
      result.setProperty(prop,value,input.getPropertyPriority(prop));
    }
    return result.cssText;
  }
  function readerCSS(text,base){
    const sheet=new CSSStyleSheet();
    sheet.replaceSync(text);
    function rules(list,depth){
      let css='';
      if(depth>5)return css;
      for(const rule of list){
        if(rule.type===4){
          css+='@media '+rule.conditionText+'{'+rules(rule.cssRules,depth+1)+'}';
        }else if(rule.type===12){
          css+='@supports '+rule.conditionText+'{'+rules(rule.cssRules,depth+1)+'}';
        }else if(rule.constructor.name==='CSSLayerBlockRule'){
          css+='@layer '+rule.name+'{'+rules(rule.cssRules,depth+1)+'}';
        }else if(rule.type===1&&!/host|::|[\\{}@]/i.test(rule.selectorText)){
          const declarations=readerDeclarations(rule.style,base);
          if(declarations)css+=rule.selectorText.replace(/:root\b/g,'html')+'{'+declarations+'}';
        }
      }
      return css;
    }
    return rules(sheet.cssRules,0);
  }
  // Some server-rendered pages leave their intro fully transparent until
  // hydration starts. Check only the primary text, never unhide arbitrary nodes.
  // This helper also runs inside the isolated preview.
  function transparentIntro(body,repair){
    const main=body.querySelector('main,[role="main"]')||body.querySelector('article')||body;
    // A stalled splash can cover fully laid-out text. Only consider empty,
    // explicitly marked loaders, never a dialog, consent prompt or media.
    if(main!==body&&main.innerText?.trim()){
      const selector='#loader,#preloader,#loading,.loader,.preloader,.loading-overlay,.loading-screen,.splash-screen,[data-loader]';
      for(const mask of Array.from(body.querySelectorAll(selector)).slice(0,16)){
        if(mask.contains(main)||mask.closest('dialog,[role=dialog],[aria-modal=true],[popover]')||
           mask.textContent.trim()||mask.querySelector('a,button,input,form,video,canvas,iframe,[role=button],[tabindex]'))continue;
        const css=getComputedStyle(mask);
        if(!['fixed','absolute'].includes(css.position)||css.visibility!=='visible'||css.opacity==='0')continue;
        const r=mask.getBoundingClientRect();
        if(!innerWidth||!innerHeight||r.left>1||r.top>1||r.right<innerWidth-1||r.bottom<innerHeight-1)continue;
        if(!repair)return true;
        if(css.display!=='none')mask.style.setProperty('display','none','important');
      }
    }
    const skip='nav,aside,footer,form,dialog,details:not([open]),[role="dialog"],[role="menu"],[role="tabpanel"],[popover],[hidden],[inert],[aria-hidden="true"]';
    function firstText(selector){
      const candidates=main.querySelectorAll(selector);
      for(let i=0;i<Math.min(12,candidates.length);i++){
        const el=candidates[i];
        if(el.closest(skip)||!el.textContent.trim())continue;
        const box=el.getBoundingClientRect();
        if(box.width>=8&&box.height>=6&&getComputedStyle(el).visibility==='visible')return el;
      }
    }
    const lead=firstText('h1')||firstText('h2,p');
    if(!lead)return false;
    const faded=[];
    for(let node=lead;node;node=node.parentElement){
      if(getComputedStyle(node).opacity!=='0')continue;
      if(!repair)return true;
      // Leave live transitions and normal entrance animations in control.
      if(node.getAnimations?.().some(a=>a.playState==='running'))return true;
      faded.push(node);
    }
    for(const node of faded)node.style.setProperty('opacity','1','important');
    return false;
  }
  // Build a detached, filtered copy while CSS is in flight. The original
  // document remains intact for the sandbox and the combined styles.
  function prepareReader(doc,page){
    const base=webAddress(doc.querySelector('base[href]')?.getAttribute('href'),page)||page;
    const host=document.createElement('div'),shadow=host.attachShadow({mode:'open'});
    watchVerticalScroll(shadow,shrinkDock);
    const html=document.createElement('html'),body=document.createElement('body');
    html.append(body);
    const defaults=document.createElement('style');
    defaults.textContent='::highlight(lb-match){color:#1b1c1e;background:#ffcf44}html{display:block;background:white;color:#222;font:16px/1.6 system-ui;overflow-wrap:anywhere}body{display:block;margin:12px}img{max-width:100%;height:auto}pre{white-space:pre-wrap}';
    shadow.append(defaults,html);
    // Rebuild explicit disclosures as native controls, without running site code.
    // Use the same filtered copy for their contents and never reveal unrelated nodes.
    const panels=new Map(),triggers=new Map();
    for(const control of doc.querySelectorAll('button[aria-expanded=false],[role=button][aria-expanded=false]')){
      if(control.form||control.closest('[hidden],[inert],:disabled,a[href],[aria-hidden=true],[aria-disabled=true]'))continue;
      const label=(control.getAttribute('aria-label')||control.textContent).trim().slice(0,120);
      if(!label||pageTools.buttonLink(control,page,base))continue;
      // Some mobile headers omit aria-controls. Only accept a neighbouring
      // navigation element with an explicit menu button, never a random div.
      const id=control.getAttribute('aria-controls');
      const next=control.nextElementSibling;
      const panel=id?doc.getElementById(id):
        next?.matches('nav,[role=navigation]')&&/^(?:(?:open|show|toggle|main|site) )?(?:menu|navigation)|^(?:サイト|メイン)?メニュー/i.test(label)?next:null;
      if(!panel?.matches('div,section,nav,ul,ol,aside,p')||panel.contains(control)||control.contains(panel)||
        panels.has(panel)||panel.closest('[inert],[contenteditable],[role=dialog],dialog,[popover]')||
        panel.querySelector('form,input,select,textarea,[contenteditable]'))continue;
      if(!panel.hidden&&panel.getAttribute('aria-hidden')!=='true'&&panel.style.display!=='none')continue;
      const group=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent=label;group.append(summary);
      panels.set(panel,group);triggers.set(control,group);
    }
    let count=0,images=0,limited=false;
    const maxNodes=75000;
    function copy(node,parent,depth){
      if(depth>60||++count>maxNodes){
        limited=true;return;
      }
      if(node.nodeType===3){parent.append(document.createTextNode(node.data));return;}
      if(triggers.has(node)){parent.append(triggers.get(node));return;}
      if(panels.has(node)){
        const content=document.createElement(node.localName);
        if(node.id)content.id=node.id;
        content.style.setProperty('display','block','important');
        panels.get(node).append(content);
        for(const child of node.childNodes){
          if(count>maxNodes)break;
          copy(child,content,depth+1);
        }
        return;
      }
      if(node.nodeType===1&&node.matches('button,input[type=submit i],[role=link],[role=button]')){
        const href=pageTools.buttonLink(node,page,base);
        if(href){
          const link=document.createElement('a');
          link.href=href;link.rel='noreferrer noopener';
          link.textContent=node.textContent.trim()||node.getAttribute('aria-label')||node.value||href;
          parent.append(link);
          return;
        }
      }
      if(node.nodeType!==1||node.matches('select,textarea,button,[contenteditable],input[type=hidden i],script,style,noscript,iframe,object,embed,svg,template,[hidden],dialog:not([open]),[popover],title,head,link,base'))return;
      let dest=parent;
      if(/^(H[1-6]|P|DIV|SECTION|ARTICLE|MAIN|ASIDE|HEADER|FOOTER|NAV|SPAN|FIGURE|FIGCAPTION|UL|OL|LI|DL|DT|DD|BLOCKQUOTE|PRE|CODE|STRONG|EM|B|I|SMALL|SUB|SUP|BR|HR|TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|CAPTION|TIME|MARK|RUBY|RT|RP|BDI|BDO|WBR|S|U|DEL|INS|ABBR|CITE|KBD|SAMP|VAR|DFN|DETAILS|SUMMARY|ADDRESS|Q|HGROUP)$/.test(node.tagName)){
        dest=document.createElement(node.localName);
      }else if(node.tagName==='FORM'){
        dest=document.createElement('div');
      }else if(node.tagName==='CENTER'){
        dest=document.createElement('center');
      }else if(node.tagName==='INPUT'){
        if(!['search','text','submit','button'].includes(node.type))return;
        dest=document.createElement('span');
        const button=['submit','button'].includes(node.type);
        dest.textContent=button?node.getAttribute('value')||'':node.getAttribute('placeholder')||'';
        dest.setAttribute('aria-disabled','true');
        dest.title='入力や送信は元のページで行ってください。';
        dest.style.cssText=button?'display:inline-block;padding:2px 8px;background:#eee;color:#222;border-radius:3px':'display:inline-block;width:min(25em,56vw);max-width:100%;min-height:1.4em;border:1px solid #aaa;vertical-align:middle';
      }else if(node.tagName==='A'){
        const raw=node.getAttribute('href');
        const href=webAddress(raw,raw?.trim().startsWith('#')?page:base);
        if(href){
          dest=document.createElement('a');dest.href=href;dest.rel='noopener noreferrer';
        }
      }else if(node.tagName==='IMG'){
        const photo=pageTools.images.copy(node,base);
        if(!photo)return;
        images++;
        dest=photo.localName==='picture'?photo.querySelector('img'):photo;
        parent.append(photo);
      }
      if(dest!==parent){
        for(const key of ['class','id','dir','lang','width','height','colspan','rowspan','role','aria-hidden','inert']){
          if(node.hasAttribute(key))dest.setAttribute(key,node.getAttribute(key));
        }
        if(node.tagName==='DETAILS')dest.open=node.open;
        if(node.hasAttribute('style'))dest.style.cssText+=readerDeclarations(node.style,base);
        if(/^(left|center|right)$/i.test(node.getAttribute('align')))dest.style.textAlign=node.getAttribute('align');
        if(node.tagName!=='IMG')parent.append(dest);
      }
      for(const child of node.childNodes){
        if(limited&&count>maxNodes)break;
        copy(child,dest,depth+1);
      }
      if(dest!==parent&&dest.tagName==='A'&&node.querySelector('svg')&&!dest.querySelector('img')&&
         (!dest.textContent.trim()||dest.querySelector('.visually-hidden,.sr-only'))){
        const label=node.getAttribute('aria-label')||node.getAttribute('title')||dest.textContent.trim();
        if(label)dest.textContent=label;
      }
    }
    if(doc.body){
      for(const [src,dest] of [[doc.documentElement,html],[doc.body,body]]){
        for(const key of ['class','id','dir','lang'])if(src.hasAttribute(key))dest.setAttribute(key,src.getAttribute(key));
        dest.style.cssText=readerDeclarations(src.style,base);
      }
    }
    for(const child of (doc.body||doc).childNodes)copy(child,body,0);
    if(!body.textContent.trim()&&!images)throw Error();
    if(limited){
      const notice=document.createElement('p');
      notice.textContent='ページの一部を省略しました。「HTMLを見る」で取得したコード全体を確認できます。';
      body.append(notice);
    }
    return {host,shadow,html,body,base};
  }
  async function renderReader(doc,page,controller,output,draft){
    const {host,shadow,html,body,base}=draft||prepareReader(doc,page);
    let partial=false,lastYield=performance.now();
    for(const node of doc.querySelectorAll('style,link[rel~="stylesheet" i]')){
      if(node.localName==='link'){partial=true;continue;} // CSS collection already tried this URL.
      if(performance.now()-lastYield>16){
        // Return control between expensive sheets so a new navigation can cancel.
        await new Promise(resolve=>setTimeout(resolve,0));
        if(controller.signal.aborted)return;
        lastYield=performance.now();
      }
      try{
        const style=document.createElement('style');
        style.media=node.getAttribute('media')||'all';
        style.textContent=readerCSS(node.textContent,base);
        shadow.insertBefore(style,html);
      }catch{partial=true;}
    }
    output.replaceChildren(host);output.hidden=false;
    transparentIntro(body,true);
    return partial;
  }
  function isGoogleHost(url){
    return !url.port&&
      ['google.com','www.google.com','google.co.jp','www.google.co.jp'].includes(url.hostname);
  }
  function isGoogleSearch(url){
    return url.protocol==='https:'&&isGoogleHost(url)&&['/','/webhp','/search'].includes(url.pathname);
  }
  function googleNotice(result){
    const url=new URL(result.base||'https://www.google.com/');
    if(url.hostname.startsWith('consent.google.')||url.pathname.startsWith('/sorry/')||
       /id=["']captcha-form["']|action=["'][^"']*\/sorry\//i.test(result.html))
      return 'Google側で確認が必要です。';
    // A successful HTTP response may only contain a JS bootstrap page.
    // Its noscript block can include styles before the refresh directive.
    if(/\/httpservice\/retry\/enablejs/i.test(result.html)){
      const template=document.createElement('template');
      template.innerHTML=result.html;
      if(!template.content.querySelector('#search h3, #rso h3, a h3, h3 a'))
        return 'Googleから検索結果を取得できませんでした。';
    }
    return '';
  }
  const yahoo={name:'Yahoo! JAPAN',key:'p',url:'https://search.yahoo.co.jp/search'};
  const googleEngine={name:'Google',key:'q',url:'https://www.google.com/search'};
  const bingEngine={name:'Bing',key:'q',url:'https://www.bing.com/search'};
  function searchEngine(url){
    if(['https://bing.com','https://www.bing.com'].includes(url.origin)&&['/','/search','/search/'].includes(url.pathname))return bingEngine;
    if(isGoogleSearch(url))return googleEngine;
    if(['https://www.yahoo.co.jp','https://yahoo.co.jp'].includes(url.origin)&&url.pathname==='/')return yahoo;
    if(url.origin==='https://search.yahoo.co.jp'&&['/','/search','/search/'].includes(url.pathname))return yahoo;
    return null;
  }
  function searchAddress(query,engine=yahoo){
    const url=new URL(engine.url);
    url.searchParams.set(engine.key,query.trim());
    for(const [key,value] of engine.selectedFilters||[])url.searchParams.set(key,value);
    if(url.href.length>2048)throw Error('検索キーワードを短くしてください。');
    return url;
  }
  function submitSearch(query,engine=yahoo){
    if(typeof query!=='string'||!query.trim()||query.length>2048||browseMode.value!=='source')return;
    let url;
    try{url=searchAddress(query,engine);}catch(error){browseStatus.textContent=error.message;return;}
    readWebsite(url);
  }
  function searchForm(target,site){
    const form=document.createElement('form');
    form.className='lb-web-search';
    form.autocomplete='off';
    form.setAttribute('role','search');
    form.innerHTML='<label for="readerWebQuery"></label><div><input id="readerWebQuery" name="q" type="search" enterkeyhint="search" maxlength="2048" placeholder="検索キーワード" required><button type="submit" class="btn primary">検索</button></div>';
    const engine=site||searchEngine(target)||yahoo;
    const field=form.elements.namedItem('q');
    form.querySelector('label').textContent=engine.name+(site?' 内を検索':'で検索');
    field.name=engine.key;
    field.value=target.searchParams.get(engine.key)||'';
    const choices=[];
    for(const filter of site?.filters||[]){
      const control=document.createElement('select');
      control.setAttribute('aria-label',filter.label);
      control.style.cssText='max-width:100%;margin:6px 6px 0 0;font:inherit';
      if(!filter.language)control.add(new Option(filter.label+'を指定しない',''));
      for(const option of filter.options)control.add(new Option(option.label,option.code,false,filter.language&&option.selected));
      choices.push({filter,control});
      form.append(control);
    }
    form.onsubmit=event=>{
      event.preventDefault();
      const selectedFilters=[];
      for(const {filter,control} of choices){
        if(filter.options.some(item=>item.code===control.value))selectedFilters.push([filter.key,control.value]);
      }
      submitSearch(field.value,{...engine,selectedFilters});
    };
    return form;
  }
  function showSearchForm(target,message){
    const saved=currentTab.searchPage;
    if(saved?.url===target.href){
      displaySearchResults(target,saved.items,saved.raw);
      browseStatus.textContent=message+' このタブで前回取得した結果を表示しています。';
      return;
    }
    const form=searchForm(target);
    if(searchEngine(target)===yahoo){
      const box=document.createElement('section');
      box.className='lb-yh';
      box.append(yahooHeader(target,form));
      reader.replaceChildren(box);
    }else reader.replaceChildren(form);
    reader.hidden=false;
    original.hidden=true;
    browseStatus.textContent=message;
    updateTools();
  }
  function googleResultUrl(raw,base){
    const href=webAddress(raw,base);
    if(!href)return '';
    const url=new URL(href);
    if(isGoogleSearch(url))return '';
    if(isGoogleHost(url)&&url.pathname==='/url'){
      const dest=url.searchParams.get('q')||url.searchParams.get('url');
      return dest&&/^https?:\/\//i.test(dest)?webAddress(dest,base):'';
    }
    return url.href;
  }
  // Read only titles, descriptions and HTTP(S) destinations from an inert
  // response. Remote forms, scripts, styles and link targets stay out of this UI.
  function googleResults(result,target){
    const template=document.createElement('template');
    template.innerHTML=result.html;
    const doc=template.content;
    filterAds(doc,target.href);
    const seen=new Set(),items=[];
    const clean=node=>node?.textContent.replace(/\s+/g,' ').trim()||'';
    for(const heading of doc.querySelectorAll('h3,[role="heading"][aria-level="3"],.BNeawe.vvjwJb')){
      if(heading.closest('[hidden],[aria-hidden="true"],[data-text-ad],#tads,#bottomads'))continue;
      const link=heading.closest('a[href]')||heading.querySelector('a[href]');
      if(!link)continue;
      const href=googleResultUrl(link.getAttribute('href'),target.href);
      const title=clean(heading);
      if(!href||!title||seen.has(href))continue;
      const block=heading.closest('div.g,[data-snhf],.MjjYud,.tF2Cxc,.Gx5Zad,.ezO2md')||link.parentElement;
      const snippet=clean(block?.querySelector('[data-sncf],.VwiC3b,.IsZvec,.BNeawe.s3v9rd,.st'));
      items.push({title:title.slice(0,350),href,snippet:snippet.slice(0,650)});
      seen.add(href);
      if(items.length===50)break;
    }
    return items;
  }
  function listResults(result,target,engine=yahoo){
    const template=document.createElement('template');
    template.innerHTML=result.html;
    const doc=template.content;
    filterAds(doc,target.href);
    const seen=new Set(),items=[];
    const clean=node=>node?.textContent.replace(/\s+/g,' ').trim()||'';
    // Yahoo serves an ordered list to a simple HTML client, and richer
    // result cards to other clients. Extract no scripts or tracking attributes.
    const selector=engine===bingEngine?'#b_results .b_algo h2 a[href]':
      '.Algo a.sw-Card__space[href]:has(h3),#web ol>li>a[href],.sw-Card__title a[href],.sw-Card__titleInner[href],#contents h3 a[href],#contents a[href]:has(h3)';
    for(const link of doc.querySelectorAll(selector)){
      if(link.closest('[hidden],[aria-hidden="true"],[data-ad]'))continue;
      const href=webAddress(link.getAttribute('href'),target.href);
      const title=clean(link.querySelector('h3')||link);
      if(!href||!title||seen.has(href)||searchEngine(new URL(href)))continue;
      const block=link.closest('li,.sw-Card,article')||link.parentElement;
      if(engine===yahoo&&block?.matches('li,.sw-Card,article')&&
         (block.matches('.Ad,.Sponsored,[data-sponsored]')||Array.from(block.querySelectorAll('span,small,em,.ad-label')).some(n=>/^(広告|スポンサー|スポンサーリンク|Sponsored|PR)$/i.test(n.textContent.trim())&&!link.contains(n))))continue;
      const snippet=clean(block?.querySelector(engine===bingEngine?'p':'.sw-Card__summary,.sw-Card__description,:scope>div:not(:has(a))'));
      const siteName=engine===yahoo?clean(block?.querySelector('.sw-Cite__textSiteName')).slice(0,100):'';
      const icon=engine===yahoo&&block?.querySelector('.sw-Cite__favicon img')?.getAttribute('src');
      const favicon=icon&&icon.length<32768&&/^data:image\/(?:gif|png|webp|jpeg);base64,[a-z0-9+/]+=*$/i.test(icon)?icon:'';
      items.push({title:title.slice(0,350),href,snippet:snippet.slice(0,650),siteName,favicon});
      seen.add(href);
      if(items.length===50)break;
    }
    return items;
  }
  function yahooHeader(target,form){
    const header=document.createElement('div');
    header.className='lb-yh-head';
    const home=document.createElement('a');
    home.href='https://www.yahoo.co.jp/';
    home.className='lb-yh-logo';
    home.setAttribute('aria-label','Yahoo! JAPAN');
    home.innerHTML='<span>Yahoo!<small>JAPAN</small></span>';
    const logo=new Image();
    logo.alt='Yahoo! JAPAN';logo.referrerPolicy='no-referrer';
    logo.onload=()=>home.replaceChildren(logo);
    logo.src='https://i.yimg.jp/c/logo/f/2.0/yj_r_34.gif';
    const query=target.searchParams.get('p')||'';
    const tabs=document.createElement('div');
    tabs.className='lb-yh-tabs';
    const web=document.createElement('span');
    web.textContent='ウェブ';web.setAttribute('aria-current','page');
    tabs.append(web);
    for(const [label,path] of [['画像','/image/search'],['動画','/video/search'],['知恵袋','https://chiebukuro.yahoo.co.jp/search/'],
        ['地図','https://map.yahoo.co.jp/mapsearch/search'],['リアルタイム','/realtime/search'],['ニュース','https://news.yahoo.co.jp/search/'],['ショッピング','/shopping']]){
      const a=document.createElement('a'),url=new URL(path,yahoo.url);
      url.searchParams.set('p',query);
      a.textContent=label;a.href=url.href;
      tabs.append(a);
    }
    header.append(home,form,tabs);
    return header;
  }
  function yahooExtras(main,doc,target,list){
    const info=doc.querySelector('#inf,.Hits__item,.SearchResult__resultCount,.ResultCount');
    const count=info?.textContent.match(/約?[\d,]+件(?!目)/)?.[0];
    const summary=document.createElement('div');
    summary.className='lb-yh-count';
    const start=Number(target.searchParams.get('b'))||1;
    summary.textContent=(count?count+'　':'')+(1+Math.floor((Math.max(1,start)-1)/10))+'ページ目';
    list.before(summary);
    const related=document.createElement('div'),seen=new Set();
    related.className='lb-yh-related';
    for(const link of doc.querySelectorAll('#rel a[href],.RelatedSearch a[href],.RelatedKeywords a[href],a[href*="&rs="]')){
      const href=webAddress(link.getAttribute('href'),target.href);
      if(!href)continue;
      const url=new URL(href),q=url.searchParams.get('p')?.trim();
      if(searchEngine(url)!==yahoo||!q||q.length>150||seen.has(q)||q===target.searchParams.get('p'))continue;
      const a=document.createElement('a');
      a.textContent=q;a.href=searchAddress(q,yahoo).href;
      related.append(a);seen.add(q);
      if(seen.size===6)break;
    }
    if(related.childElementCount)list.before(related);
  }
  function displaySearchResults(target,items,raw){
    const engine=searchEngine(target);
    const main=document.createElement('section');
    main.className='lb-web-results lb-source-page';
    const form=searchForm(target);
    if(engine===yahoo){
      main.classList.add('lb-yh');
      main.append(yahooHeader(target,form));
    }else main.append(form);
    const list=document.createElement('ol');
    for(const item of items){
      const row=document.createElement('li');
      const site=document.createElement('small'),heading=document.createElement('h3');
      const link=document.createElement('a');
      link.href=item.href;
      link.textContent=item.title;
      const destination=new URL(item.href);
      site.textContent=destination.hostname;
      if(engine===yahoo){
        const name=item.siteName||destination.hostname.replace(/^www\./,'');
        const badge=document.createElement('span'),source=document.createElement('span'),path=document.createElement('span');
        badge.className='lb-yh-badge';badge.setAttribute('aria-hidden','true');
        badge.textContent=Array.from(name)[0]?.toUpperCase()||'';
        if(item.favicon){
          const icon=new Image(18,18);
          icon.alt='';icon.src=item.favicon;
          badge.replaceChildren(icon);
        }
        source.textContent=name;
        path.textContent=destination.origin+destination.pathname.split('/').filter(Boolean).map(part=>{
          try{return ' › '+decodeURIComponent(part);}catch{return ' › '+part;}
        }).join('');
        site.replaceChildren(badge,source,path);
      }
      heading.append(link);
      row.append(site,heading);
      if(item.snippet){
        const description=document.createElement('p');
        description.textContent=item.snippet;
        row.append(description);
      }
      list.append(row);
    }
    main.append(list);
    if(engine===yahoo&&raw){
      const template=document.createElement('template');
      template.innerHTML=raw;
      filterAds(template.content,target.href);
      yahooExtras(main,template.content,target,list);
      const nav=document.createElement('nav');
      nav.setAttribute('aria-label','検索結果のページ');
      for(const direction of ['prev','next']){
        const anchor=template.content.querySelector('a[data-cl-params*="_cl_vmodule:pagination"][data-cl-params*="_cl_link:'+direction+'"],a[rel="'+direction+'"]')||
          template.content.querySelector('a[data-cl-params*="_cl_link:'+direction+'"]');
        const href=webAddress(anchor?.getAttribute('href'),target.href);
        if(!href)continue;
        const url=new URL(href);
        if(searchEngine(url)!==yahoo||url.searchParams.get('p')!==target.searchParams.get('p'))continue;
        const link=document.createElement('a');
        link.href=href;link.textContent=direction==='next'?'次のページ →':'← 前のページ';
        nav.append(link);
      }
      if(nav.childElementCount)main.append(nav);
    }
    const wrap=document.createElement('div');
    if(raw&&browseMode.value==='source'){
      const pre=document.createElement('pre');
      pre.className='lb-source-code';pre.hidden=true;pre.tabIndex=0;pre.textContent=raw;
      wrap.append(pre);
    }
    wrap.append(main);
    reader.replaceChildren(wrap);
    reader.hidden=false;
    reader.scrollTop=0;
    original.hidden=true;
    currentTab.title=target.searchParams.get(engine.key)+' – '+engine.name;
    browseStatus.textContent=engine.name+' 検索結果 ・ '+items.length+'件';
    updateTools();
  }
  function showSource(code,name){
    if(!code.trim())throw Error('HTMLが空です。');
    const pre=document.createElement('pre');
    pre.className='lb-source-code';
    pre.tabIndex=0;
    pre.textContent=code;
    reader.replaceChildren(pre);
    reader.hidden=false;
    reader.scrollTop=0;
    currentTab.title=name;
    browseStatus.textContent=name+' ・ '+code.length.toLocaleString('ja-JP')+'文字';
    updateTools();
  }
  // Only explicit public page previews get a runner. Never execute a saved file,
  // chat attachment, or raw HTML in the admin document.
  const styledPages=new WeakMap();
  // Store the installer only. The data never crosses the preview boundary.
  const temporaryDatabases=new WeakMap();
  // Serialized into the opaque sandbox before the first remote script. No parent
  // storage, cookies, URL, DOM or credentials are copied into the frame.
  function sourceEnvironment(searchKey,primaryKey,searchDescriptor,minimumText,watchVerticalScroll,transparentIntro,installPage,findText,address,imageTools,filterAds,buttonLink,paintTab,installDatabase,searchChoices,initialTheme){
    filterAds(document,address,true);
    imageTools().watch();
    // Only this bootstrap owns the sending end. The sandbox cannot use an
    // ordinary window message to request a URL from the page service.
    const channel=new MessageChannel();
    const send=channel.port1.postMessage.bind(channel.port1);
    parent.postMessage('lb-source-events','*',[channel.port2]);
    let pictureTimer;
    function schedulePicture(){
      clearTimeout(pictureTimer);
      pictureTimer=setTimeout(()=>{
        try{
          const canvas=paintTab(document.body,true);
          if(canvas)createImageBitmap(canvas).then(bitmap=>send({type:'tabPicture',bitmap},[bitmap])).catch(()=>{});
        }catch{}
      },180);
    }
    addEventListener('scroll',schedulePicture,true);
    addEventListener('load',schedulePicture);
    addEventListener('resize',schedulePicture);
    setTimeout(schedulePicture,1200);
    watchVerticalScroll(document,small=>{
      if(innerWidth<=700)send({type:'dock',small});
    });
    const visibleField=installPage(channel.port1,send,address,searchKey,findText,buttonLink,searchChoices);
    // A hidden dialog does not send visibilitychange to its iframe.
    let tabHidden=false;
    channel.port1.addEventListener('message',({data})=>{
      if(data?.type!=='tabHidden')return;
      tabHidden=data.hidden;
      if(tabHidden)document.querySelectorAll('audio,video').forEach(media=>media.pause());
      else schedule();
    });
    document.addEventListener('play',event=>{
      if(tabHidden&&event.target instanceof HTMLMediaElement)event.target.pause();
    },true);

    // Opaque origins expose IDBFactory but open() throws synchronously.
    // Let sites that check for support use their no-cache path.
    if(self.origin==='null'){
      try{
        Object.defineProperty(window,'indexedDB',{configurable:true,value:undefined});
        installDatabase?.();
      }catch{}
    }
    for(const name of ['localStorage','sessionStorage']){
      try{if(window[name])continue;}catch{}
      try{
        const data=new Map();
        const storage={
          get length(){return data.size;},
          key(i){return Array.from(data.keys())[Number(i)]??null;},
          getItem(k){return data.get(String(k))??null;},
          setItem(k,v){data.set(String(k),String(v));},
          removeItem(k){data.delete(String(k));},
          clear(){data.clear();}
        };
        Object.defineProperty(window,name,{configurable:true,value:new Proxy(storage,{
          get(target,k){return k in target?target[k]:data.get(k);},
          set(target,k,v){target.setItem(k,v);return true;},
          deleteProperty(target,k){target.removeItem(k);return true;},
          ownKeys(){return Array.from(data.keys());},
          getOwnPropertyDescriptor(target,k){
            if(data.has(k))return {configurable:true,enumerable:true,value:data.get(k)};
          }
        })});
      }catch{}
    }
    // Only a small enum of theme choices can leave the document. Never copy
    // cookie strings, identifiers or credentials into the parent or bridge.
    if(self.origin==='null'){
      const prefs=new Map(),site=new URL(address);
      const folder=site.pathname.slice(0,site.pathname.lastIndexOf('/'))||'/';
      if(initialTheme) prefs.set('/\ntheme',{pair:'theme='+initialTheme.value,path:'/',until:initialTheme.until});
      function entries(){
        const now=Date.now();
        for(const [key,item] of prefs)if(item.until<=now)prefs.delete(key);
        return [...prefs.values()].filter(({path})=>site.pathname===path||
          site.pathname.startsWith(path.endsWith('/')?path:path+'/'));
      }
      try{Object.defineProperty(document,'cookie',{
        get(){return entries().sort((a,b)=>b.path.length-a.path.length).map(item=>item.pair).join('; ');},
        set(input){
          const raw=String(input);
          if(raw.length>4096||/[\x00-\x1f\x7f]/.test(raw))return;
          const [first,...parts]=raw.split(';'),pair=first.trim(),split=pair.indexOf('=');
          const key=pair.slice(0,split).trim();
          if(split<1||!key||/[\s,]/.test(key)||/^__(?:Host-|Secure-|Http-)/i.test(key))return;
          let path=folder,age,until=Infinity;
          for(const part of parts){
            const [attr,...rest]=part.split('='),value=rest.join('=').trim();
            switch(attr.trim().toLowerCase()){
              case 'httponly': return;
              case 'domain': if(value.toLowerCase().replace(/^\./,'')!==site.hostname)return;break;
              case 'path': if(value.startsWith('/'))path=value;break;
              case 'max-age': if(/^-?\d+$/.test(value))age=Number(value);break;
              case 'expires': if(!Number.isNaN(Date.parse(value)))until=Date.parse(value);break;
            }
          }
          if(age!==undefined)until=Date.now()+age*1000;
          const id=path+'\n'+key;
          const value=pair.slice(split+1).trim();
          if(until<=Date.now())prefs.delete(id);
          else{
            if(prefs.size>=64)entries();
            if(!prefs.has(id)&&prefs.size>=64)return;
            prefs.set(id,{pair:key+'='+value,path,until});
          }
          if(key==='theme'&&path==='/'){
            const theme=['light','dark','auto','system'].includes(value)&&until>Date.now()?value:null;
            send({type:'previewTheme',theme,until:Math.min(until,Date.now()+1800000)});
          }
        }
      });}catch{}
    }

    // load fires even for an empty document. Check actual layout instead, also
    // after delayed hydration or a script replacing the initial page.
    let introSince=0,interacted=false;
    addEventListener('error',event=>{
      if(!reported&&event instanceof ErrorEvent)send({type:'startupError'});
    },true);
    addEventListener('unhandledrejection',()=>{
      if(!reported)send({type:'startupError'});
    });
    for(const type of ['pointerdown','keydown'])addEventListener(type,event=>{
      if(event.isTrusted)interacted=true;
    },true);
    // Layout can finish underneath a blank screen. Do not remove overlays
    // or rewrite a site's colors: keep the reader until the live view paints.
    function dark(color){
      const rgb=/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color);
      return !!rgb&&Math.max(+rgb[1],+rgb[2],+rgb[3])<=32;
    }
    function covered(body){
      // Only an empty, opaque layer above the page qualifies. A dark surface
      // containing controls, a dialog or media is a valid part of the site.
      for(let el=document.elementFromPoint(innerWidth/2,innerHeight/2);el&&el!==body&&el!==document.documentElement;el=el.parentElement){
        const css=getComputedStyle(el);
        if(!['fixed','absolute'].includes(css.position)||css.opacity!=='1'||
           css.backgroundImage!=='none'||!dark(css.backgroundColor))continue;
        const box=el.getBoundingClientRect();
        if(box.left>1||box.top>1||box.right<innerWidth-1||box.bottom<innerHeight-1)continue;
        if(el.closest('dialog,[role=dialog],[aria-modal=true],[popover]')||
           el.matches('canvas,video,img,svg,button,input,[role=button],[tabindex]')||
           el.querySelector('a,button,form,input,textarea,select,canvas,video,svg,img,iframe,[tabindex],[role=button]')||
           el.innerText?.trim())continue;
        return true;
      }
      return false;
    }
    function hiddenInk(el){
      const css=getComputedStyle(el);
      const color=css.webkitTextFillColor||css.color;
      if(css.textShadow!=='none'||parseFloat(css.webkitTextStrokeWidth)>0)return false;
      if(color==='rgba(0, 0, 0, 0)')return css.backgroundClip!=='text';
      if(!dark(color))return false;
      for(let p=el;p;p=p.parentElement){
        const layer=getComputedStyle(p);
        if(layer.backgroundImage!=='none')return false;
        if(layer.backgroundColor!=='rgba(0, 0, 0, 0)')return dark(layer.backgroundColor);
      }
      return false;
    }
    function painted(){
      const body=document.body;
      if(!body||document.readyState==='loading')return false;
      // Keep the static copy on screen while the live page initializes.
      // Recheck even if a missing module leaves the DOM completely still.
      if((!reported||(!interacted&&performance.now()<6000))&&transparentIntro(body,!!introSince&&performance.now()-introSince>=1200)){
        if(!introSince){
          introSince=performance.now();
          setTimeout(schedule,1250);
        }
        return false;
      }
      introSince=0;
      const startup=!interacted&&!scrollY&&!scrollX&&(!reported||performance.now()<6000);
      if(startup&&covered(body))return false;
      // A header can paint before the primary search form. Keep the usable
      // static form until a matching field can actually receive input.
      if(primaryKey&&!interacted){
        const usable=el=>el.name===primaryKey&&visibleField(el);
        if(searchKey)return Array.from(body.querySelectorAll('input[type=search],input[type=text],input:not([type]),textarea')).some(usable);
        if(searchDescriptor(document,address,document.baseURI,usable))return true;
        // A client-side route can replace a search shell with an article.
        if(!body.querySelector('main p,article p,[role=main] p,main video,main canvas'))return false;
      }
      // A menu or loading indicator must not replace an article already available.
      let compact=false;
      if(minimumText&&!interacted&&(!reported||performance.now()<6000)){
        const main=body.querySelector('main,[role=main]')||body.querySelector('article')||body;
        compact=main.innerText.trim().length<minimumText;
      }
      const main=body.querySelector('main,[role="main"]');
      const content=main&&!main.closest('[hidden],[aria-hidden="true"],[inert]')?main:body;
      const walk=document.createTreeWalker(content,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
      const range=document.createRange();
      for(let node=walk.nextNode();node;node=walk.nextNode()){
        const text=node.nodeType===3;
        const el=text?node.parentElement:node;
        if(text){
          if(!node.data.trim()||el.matches('script,style,noscript,template,title'))continue;
          range.selectNodeContents(node);
        }else if(!el.isContentEditable&&!el.matches('input,button,textarea,select,canvas,svg,video,audio,progress,hr')&&
                 !(el.localName==='img'&&(el.naturalWidth||el.alt))&&!el.shadowRoot)continue;
        if(compact&&!el.isContentEditable&&!el.matches('button:enabled,input:enabled,textarea:enabled,select:enabled,canvas,video')&&!el.shadowRoot)continue;
        const rect=(text?range:el).getBoundingClientRect();
        if(!rect.width||!rect.height)continue;
        if(startup&&(rect.right<=0||rect.bottom<=0||rect.left>=innerWidth||rect.top>=innerHeight))continue;
        if(el.checkVisibility){
          if(!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
        }else{
          let p=el;
          while(p&&getComputedStyle(p).visibility==='visible'&&getComputedStyle(p).opacity!=='0')p=p.parentElement;
          if(p)continue;
        }
        if(startup&&text&&hiddenInk(el))continue;
        return true;
      }
      return false;
    }
    let reported=false,scheduled=false,recheck;
    const size=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
    let observed;
    function check(){
      scheduled=false;
      if(tabHidden||!innerWidth||!innerHeight)return;
      if(size&&observed!==document.body){
        size.disconnect();
        observed=document.body;
        if(observed)size.observe(observed);
      }
      const visible=painted();
      clearTimeout(recheck);
      // CSSOM edits need not change attributes or the dimensions of the body.
      if(!visible&&performance.now()<60000)recheck=setTimeout(schedule,1000);
      else if(visible&&!interacted&&performance.now()<6000)recheck=setTimeout(schedule,650);
      if(visible===reported)return;
      reported=visible;
      parent.postMessage(visible?'lb-source-visible':'lb-source-empty','*');
    }
    function schedule(){
      if(tabHidden||scheduled)return;
      scheduled=true;
      // An inert frame behind a scrolled static preview may be outside the
      // viewport, where the browser suspends requestAnimationFrame.
      setTimeout(check,reported?180:40);
    }
    new MutationObserver(schedule).observe(document,{childList:true,subtree:true,characterData:true,
      attributes:true});
    document.addEventListener('readystatechange',schedule);
    for(const event of ['load','DOMContentLoaded','resize','transitionend','animationend'])
      addEventListener(event,schedule,true);
    schedule();
  }
  let disposeRunner;
  function stopSourceScript(){
    closeFind();
    const frame=reader.querySelector('.lb-source-runner');
    if(!frame)return;
    const wrap=frame.parentElement;
    shrinkDock(false);
    disposeRunner?.();
    frame.remove();
    const preview=wrap.querySelector('.lb-source-page');
    const code=wrap.querySelector('.lb-source-code');
    if(preview)preview.hidden=false;
    code.hidden=!!preview;
    reader.scrollTop=Number((preview||code).dataset.scroll)||0;
    browseStatus.textContent='JavaScriptを停止しました。'+(preview?'':'元のHTMLを表示しています。');
    updateTools();
  }
  function startSourceScript(){
    const wrap=reader.firstElementChild;
    if(!wrap?.dataset.sourceBase||reader.querySelector('.lb-source-runner'))return;
    const base=new URL(wrap.dataset.sourceBase);
    const code=wrap.querySelector('.lb-source-code');
    const preview=wrap.querySelector('.lb-source-page');
    const frame=document.createElement('iframe');
    if(base.protocol!=='https:'||base.username||base.password||!('sandbox' in frame)||!('srcdoc' in frame)){
      browseStatus.textContent='このページはJavaScript実行に対応していません。';
      return;
    }
    // Recognized engines retain their own search result adapters.
    const engine=searchEngine(base);
    const searchKey=engine&&wrap.dataset.searchKey===engine.key?engine.key:'';
    frame.className='lb-source-runner';
    frame.title='JavaScriptプレビュー ・ '+base.hostname;
    frame.setAttribute('sandbox','allow-scripts');
    frame.setAttribute('allow',"camera 'none'; microphone 'none'; geolocation 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'; fullscreen 'none'; payment 'none'");
    frame.referrerPolicy='no-referrer';
    frame.setAttribute('credentialless','');
    const resourceBase=new URL(wrap.dataset.resourceBase||base.href);
    // Blob workers inherit the preview CSP. No remote worker entry points.
    const policy=[
      "default-src 'none'", "script-src 'unsafe-inline' https:", "style-src 'unsafe-inline' https:",
      "img-src https: data: blob:", "font-src https: data:", "media-src https: blob:",
      "connect-src "+base.origin, "frame-src 'none'", "worker-src blob:", "object-src 'none'",
      "form-action 'none'", "base-uri "+resourceBase.origin
    ].join('; ');
    const baseTag=document.createElement('base');
    baseTag.href=resourceBase.href;
    // A failed hydration sometimes leaves only a navigation bar or error
    // banner. Keep the usable server-rendered body until content is ready.
    const root=preview?.querySelector(':scope > div')?.shadowRoot;
    const main=root?.querySelector('main,[role=main]')||root?.querySelector('article');
    const length=main?.innerText?.trim().length||0;
    const minimumText=preview?.classList.contains('lb-doc')?Math.min(600,Math.ceil(preview.textContent.trim().length*.65)):
      length>=1000?Math.min(480,Math.ceil(length*.16)):0;
    const source=styledPages.get(wrap);
    const installDatabase=temporaryDatabases.get(wrap);
    const tab=currentTab;
    const savedTheme=tab.previewTheme;
    const theme=savedTheme?.origin===base.origin&&savedTheme.until>Date.now()&&!tab.privateMode
      ?{value:savedTheme.value,until:savedTheme.until}:null;
    frame.srcdoc='<!doctype html>'+(source?.head||'')+'<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+
      '"><meta name="referrer" content="no-referrer">'+baseTag.outerHTML+
      '<style>::highlight(lb-match){color:#1b1c1e;background:#ffcf44}</style><script>('+sourceEnvironment.toString()+')('+JSON.stringify(searchKey)+','+JSON.stringify(wrap.dataset.primaryKey||'')+','+pageTools.searchDescriptor.toString()+','+minimumText+','+watchVerticalScroll.toString()+','+transparentIntro.toString()+','+pageTools.installPage.toString()+','+pageTools.findText.toString()+','+JSON.stringify(base.href).replace(/</g,'\\u003c')+','+pageTools.imageTools.toString()+','+filterAds.toString()+','+pageTools.buttonLink.toString()+','+paintTab.toString()+','+(installDatabase?.toString()||'null')+','+pageTools.searchChoices.toString()+','+JSON.stringify(theme)+')<\/script>'+(source?.html||code.textContent);
    const visible=code.hidden?preview:code;
    if(visible)visible.dataset.scroll=String(reader.scrollTop);
    let deadline,events,startupError=false;
    // With no static body, keep a loader in place until the frame paints.
    const pending=preview?null:loadingView.cloneNode(true);
    if(pending){
      pending.removeAttribute('id');
      pending.querySelector('button')?.remove();
      pending.className='lb-pending-page';
      pending.querySelector('small').textContent=base.hostname;
      wrap.append(pending);
    }
    function waitForPaint(){
      frame.setAttribute('inert','');
      if(preview)preview.hidden=false;
      if(pending)pending.hidden=false;
      code.hidden=true;
      reader.scrollTop=Number((preview||code).dataset.scroll)||0;
      browseStatus.textContent=base.hostname+' ・ JavaScriptの描画を待っています…';
      clearTimeout(deadline);
      deadline=setTimeout(()=>{
        if(!frame.isConnected||reader.querySelector('.lb-source-runner')!==frame)return;
        const shell=preview?.querySelector('.lb-site-links .lb-native-open');
        if(shell){
          browseStatus.textContent='本文を表示できていません。元のサイトを新しいタブで開けます。';
          // Keep late hydration possible even after a non-critical script rejects.
          return;
        }
        if(!startupError){
          browseStatus.textContent=preview?'元の表示を維持しています。JavaScriptの描画が完了すると切り替わります。':'まだ描画中です。「実行を停止」で取得したHTMLを表示できます。';
          return;
        }
        stopSourceScript();
        browseStatus.textContent='JavaScriptで本文を表示できなかったため、'+(preview?'元の表示':'取得したHTML')+'に戻しました。';
      },12000);
      updateTools();
    }
    function onRunnerMessage(event){
      if(!browsePanel.open||!frame.isConnected||event.source!==frame.contentWindow||event.origin!=='null'||frame.hidden)return;
      if(event.data==='lb-source-events'&&!events&&event.ports.length===1){
        events=event.ports[0];
        sendToPage=message=>events.postMessage(message);
        events.onmessage=({data})=>{
          if(!browsePanel.open||!frame.isConnected||frame.hidden)return;
          if(data?.type==='previewTheme'){
            if(currentTab!==tab||tab.privateMode||!Number.isFinite(data.until))return;
            if(data.theme===null)delete tab.previewTheme;
            else if(['light','dark','auto','system'].includes(data.theme)){
              tab.previewTheme={origin:base.origin,value:data.theme,until:Math.min(data.until,Date.now()+1800000)};
            }
            return;
          }
          if(frame.hasAttribute('inert')){
            if(data?.type==='startupError')startupError=true;
            return;
          }
          if(data?.type==='tabPicture'){
            const b=data.bitmap;
            if(b instanceof ImageBitmap&&b.width===360&&b.height<=540){
              const picture=document.createElement('canvas');
              picture.width=b.width;picture.height=b.height;
              picture.getContext('2d').drawImage(b,0,0);b.close();
              tabPictures.set(currentTab,{entry:currentEntry(),picture});
            }
            return;
          }
          if(data?.type==='matches')return matches(data);
          if(data?.type==='dock'&&typeof data.small==='boolean'){
            shrinkDock(data.small);
            return;
          }
          if(data?.type==='scroll'&&Number.isFinite(data.top)){
            rememberScroll(data.top);saveScrollSoon();
            return;
          }
          if(document.activeElement!==frame||navigator.userActivation?.isActive===false)return;
          if(data?.type==='findOpen')return openFind();
          if(data?.type==='travel'&&(data.step===-1||data.step===1)){
            rememberScroll(data.top);
            return travel(data.step);
          }
          if(searchKey&&data?.type==='query')return submitSearch(data.query,engine);
          if(data?.type==='anchor'&&typeof data.hash==='string')return jump(data.hash,data.top);
          if(!['link','search','route','background'].includes(data?.type)||typeof data.href!=='string')return;
          if(data.href.length>2048){browseStatus.textContent='URLが長すぎます。';return;}
          const href=webAddress(data.href,base.href);
          if(!href)return;
          const target=new URL(href);
          if(data.type==='background'){
            if(target.protocol!=='https:')return;
            makeTab(currentTab.privateMode,target.href);
            drawTabs();
            browseStatus.textContent='新しいタブに追加しました。';
            return;
          }
          if(data.type!=='link'&&target.origin!==base.origin)return;
          rememberScroll(data.top);
          if(data.type==='route'){
            if(!activeVisit||!Number.isSafeInteger(data.route))return;
            if(data.replace){
              activeVisit.url=href;activeVisit.route=data.route;
              activateVisit(activeVisit);
            }else activateVisit(addVisit(href,activeVisit.documentKey,data.route));
            return;
          }
          openPageLink(target,base.href,data.type==='link');
        };
        return;
      }
      if(event.data==='lb-source-empty'){
        if(!frame.hasAttribute('inert'))waitForPaint();
        return;
      }
      if(event.data!=='lb-source-visible'||!frame.hasAttribute('inert'))return;
      clearTimeout(deadline);
      if(preview)preview.hidden=true;
      if(pending)pending.hidden=true;
      code.hidden=true;
      startupError=false;
      frame.removeAttribute('inert');
      if(!findForm.hidden&&findMode.value==='page'&&findTerm.value)locate();
      reader.scrollTop=0;
      if(activeVisit&&(activeVisit.scroll!=null||activeVisit.url.includes('#')))restoreVisit(activeVisit);
      browseStatus.textContent=base.hostname+(installDatabase?' ・ 一時DB使用中':'')+' ・ JavaScript実行中。個人情報を入力しないでください。';
      updateTools();
    }
    disposeRunner=()=>{
      clearTimeout(deadline);
      pending?.remove();
      sendToPage=null;
      events?.close();
      window.removeEventListener('message',onRunnerMessage);
      frame.onload=null;
      disposeRunner=null;
    };
    window.addEventListener('message',onRunnerMessage);
    // A second load can be emitted by the browser while rendering srcdoc.
    // Readiness comes from the bootstrap messages, never from a load count.
    frame.onload=()=>{
      if(!frame.isConnected)return;
      if(frame.hasAttribute('inert')&&!deadline)waitForPaint();
    };
    wrap.append(frame);
    waitForPaint();
  }
  $('sourceScript').onclick=()=>{
    const enabled=!reader.querySelector('.lb-source-runner');
    setScriptPreference(enabled);
    if(enabled)startSourceScript();
    else stopSourceScript();
  };
  let resumeAfterHide=false;
  window.addEventListener('pagehide',event=>{
    saveTabs(true);
    suspendPlayer?.();
    resumeAfterHide=event.persisted&&!!reader.querySelector('.lb-source-runner');
    stopSourceScript();
  });
  window.addEventListener('pageshow',event=>{
    if(resumeAfterHide&&event.persisted&&currentTab&&runOnFetch.checked){
      if(browsePanel.open)startSourceScript();
      else currentTab.restart=true;
    }
    resumeAfterHide=false;
  });
  // Each tab owns both views. The raw response is always a text node,
  // never a document in the admin origin.
  $('toggleSource').onclick=()=>{
    closeFind();
    shrinkDock(false);
    const page=reader.querySelector('.lb-source-runner')||reader.querySelector('.lb-source-page'),code=reader.querySelector('.lb-source-code');
    if(!page||!code)return;
    const [leaving,entering]=page.hidden?[code,page]:[page,code];
    leaving.dataset.scroll=String(reader.scrollTop);
    leaving.hidden=true;
    entering.hidden=false;
    reader.scrollTop=Number(entering.dataset.scroll)||0;
    updateTools();
  };
  function showDocument(raw,doc,name,address){
    showSource(raw,doc?.title||name);
    if(!doc)return;
    const wrap=document.createElement('div'),pre=reader.firstElementChild;
    if(address)wrap.dataset.sourceBase=address;
    else wrap.dataset.file='1';
    pre.hidden=true;
    wrap.append(pre,doc.view);
    reader.replaceChildren(wrap);
    updateTools();
  }
  // Start Browser's own modules alongside the server request. Never fetch
  // third-party resources until this response identifies its dependencies.
  function loadPreviewModules(){
    return {
      page:import('./browser-page.js?v=12').catch(()=>null),
      css:import('./source-css.js?v=4').catch(()=>null),
      documents:import('./source-documents.js?v=3').catch(()=>null)
    };
  }
  async function previewSource(result,target,controller,runScript,modules){
    const name=result.host||target.hostname;
    const effective=new URL(webAddress(result.base,target.href)||target.href);
    if(effective.origin===target.origin&&effective.pathname===target.pathname&&!effective.search)effective.search=target.search;
    effective.hash='';
    const address=effective.href;
    const engine=searchEngine(target);
    const search=engine&&engine===searchEngine(new URL(address));
    // Classify the response before parsing tags or requesting external styles.
    // Only HTML documents are eligible for the opaque script sandbox.
    const file=result.mime&&!['text/html','application/xhtml+xml'].includes(result.mime);
    const prepared=file?null:new DOMParser().parseFromString(result.html,'text/html');
    if(prepared)filterAds(prepared,address);
    if(accountPage(effective))return showAccountPage(effective);
    tabIcon(effective,prepared?.head);
    if(!file){
      pageTools=await modules.page;
      if(!pageTools)throw Error('ページ表示機能を読み込めませんでした。再読み込みしてください。');
      if(controller.signal.aborted||reading!==controller)return;
    }
    if(file||/embeddedData|application\/(?:ld\+)?json|__NEXT_DATA__/i.test(result.html)){
      let parsedView;
      try{
        const {documentView}=await modules.documents;
        if(controller.signal.aborted)return;
        parsedView=documentView(result,effective,controller.signal,prepared);
      }catch{/* Unknown page formats keep their original rendering path. */}
      if(controller.signal.aborted||reading!==controller)return;
      if(parsedView||file){
        showDocument(result.html,parsedView,name,file?'':address);
        if(parsedView?.article&&runScript)startSourceScript();
        return;
      }
    }
    let styleJob;
    if(prepared.querySelector('link[rel~="stylesheet" i]')||/@import\b/i.test(result.html)){
      const tools=await modules.css;
      if(controller.signal.aborted||reading!==controller)return;
      browseStatus.textContent=name+' ・ CSSを取得しています…';
      if(tools){
        currentTab.styles??=tools.styleCache();
        styleJob=tools.combineStyles(prepared,address,controller.signal,
          staticOnly?null:urls=>requestPublic('css',urls,controller.signal),currentTab.styles).catch(()=>({count:0,partial:true}));
      }else styleJob={count:0,partial:true};
    }
    const metadata=pageTools.preparePage(prepared,address);
    const nav=pageTools.siteNavigation(prepared,address,metadata.base);
    const site=!search&&pageTools.searchDescriptor(prepared,address,metadata.base);
    siteSearch=search?engine:site;
    let draft;
    if(styleJob&&!nav&&!search){
      try{draft=prepareReader(prepared,address);}catch{/* JS-only pages use the fallback below. */}
    }
    const styles=await styleJob;
    if(controller.signal.aborted||reading!==controller)return;
    showSource(result.html,name);
    const pre=reader.firstElementChild;
    const wrap=document.createElement('div'),preview=document.createElement('div');
    preview.className='lb-source-page';
    if(metadata.title)currentTab.title=metadata.title;
    // The bootstrap creates an implicit head, so the parser ignores the
    // original opening head tag. Preserve initialization metadata before it.
    const head=document.createElement('head');
    for(const {name,value} of prepared.head.attributes){
      if(/^(?:id|class|lang|dir|data-[a-z0-9_.-]+)$/.test(name))head.setAttribute(name,value);
    }
    styledPages.set(wrap,{head:head.outerHTML.slice(0,-7),html:prepared.documentElement.outerHTML});
    wrap.dataset.sourceBase=address;
    wrap.dataset.resourceBase=metadata.base;
    if(search)wrap.dataset.searchKey=engine.key;
    // Site search in a sidebar or header must never block the main article.
    if(!nav&&(search||site)){
      const content=prepared.querySelector('main,[role=main],article')||prepared.body;
      const independent=Array.from(content.querySelectorAll('article,p,li,pre,table,video,canvas,h2')).some(el=>
        !el.closest('nav,header,footer,aside,form,[hidden],[aria-hidden=true]')&&
        (el.matches('video,canvas')||el.textContent.trim()))||
        (content!==prepared.body&&!content.querySelector('form')&&content.textContent.trim());
      if(!independent)wrap.dataset.primaryKey=(site||engine).key;
    }
    wrap.append(pre,preview);
    reader.replaceChildren(wrap);
    const status=browseStatus.textContent+(result.direct?' ・ ブラウザで取得':' ・ サーバーで取得')+(styles?.count?' ・ CSS '+styles.count+'件を適用':'');
    browseStatus.textContent=status;
    try{
      pre.hidden=true;
      updateTools();
      // Use a trusted form outside remote styles instead of a disabled copy.
      if(search){
        for(const field of prepared.querySelectorAll('form input[name="'+engine.key+'"],form textarea[name="'+engine.key+'"]')){
          field.closest('form').querySelectorAll('input[type="submit"]').forEach(button=>button.remove());
          field.remove();
        }
      }
      let partial=false;
      if(nav){
        const panel=document.createElement('section');
        panel.className='lb-site-links';
        const heading=document.createElement('h2'),status=document.createElement('p');
        heading.textContent=metadata.title||name;
        status.textContent='本文がまだ表示されていません。ページから取得できたリンクを表示しています。';
        panel.append(heading,status);
        if(target.protocol==='https:'&&!target.username&&!target.password){
          const direct=document.createElement('button');
          direct.type='button';
          direct.className='lb-native-open';
          direct.textContent=target.hostname+' をブラウザの新しいタブで開く';
          direct.style.cssText='display:block;padding:12px 16px;margin:12px 0 18px;border:0;border-radius:12px;background:#0865cb;color:white;font:inherit;cursor:pointer';
          const destination=target.href;
          direct.addEventListener('click',event=>{
            if(event.isTrusted)window.open(destination,'_blank','noopener,noreferrer');
          });
          panel.append(direct);
        }
        if(site||search)panel.append(searchForm(target,site));
        const list=document.createElement('nav');
        list.setAttribute('aria-label','このページのリンク');
        for(const [href,text] of nav){
          const link=document.createElement('a');
          link.href=href;link.textContent=text;link.rel='noreferrer noopener';
          list.append(link);
        }
        panel.append(list);
        preview.append(panel);
      }else{
        partial=await renderReader(prepared,address,controller,preview,draft);
        if(controller.signal.aborted||reading!==controller)return;
        if((search||site)&&preview.firstElementChild)preview.prepend(searchForm(target,site));
      }
      if(runScript&&preview.firstElementChild)startSourceScript();
      if(reading===controller&&(partial||styles?.partial)&&browseStatus.textContent===status)
        browseStatus.textContent+='（一部の装飾を省略）';
    }catch{
      if(reading!==controller)return;
      if(search||site){
        preview.replaceChildren(searchForm(target,site));
        pre.hidden=true;
        browseStatus.textContent='キーワードを入力すると、ここに検索結果を表示します。';
        updateTools();
        if(runScript)startSourceScript();
        return;
      }
      preview.remove();
      pre.hidden=false;
      browseStatus.textContent='静的な本文が見つかりません。「JavaScriptを実行」で表示できる場合があります。';
      updateTools();
      if(runScript)startSourceScript();
    }
  }
  $('sourceChoose').onclick=()=>$('sourceFile').click();
  $('sourceFile').onchange=async event=>{
    const file=event.target.files[0];
    event.target.value='';
    if(!file||browseMode.value!=='source'||!currentTab)return;
    addressField.value='';
    currentTab.ytPages?.clear();currentTab.ytPending=null;currentTab.recent.clear();currentTab.styles=null;currentTab.searchPage=null;currentTab.history=[{url:''}];currentTab.position=0;currentTab.title='HTML取得';
    resetReader();
    const controller=reading=new AbortController();
    setLoading(true,file.name);
    browseStatus.textContent='ファイルを読み込んでいます…';
    try{
      const {readSourceFile}=await import('./html-source.js?v=3');
      if(controller.signal.aborted)return;
      const code=await readSourceFile(file);
      if(controller.signal.aborted)return;
      if(/\.(?:html?|xhtml|webarchive|txt)$/i.test(file.name))return showSource(code,file.name);
      const {documentView}=await import('./source-documents.js?v=3');
      if(controller.signal.aborted)return;
      const url=new URL('file:///'+encodeURIComponent(file.name));
      showDocument(code,documentView({html:code,mime:'text/plain'},url,controller.signal),file.name);
    }catch(error){
      if(!controller.signal.aborted)browseStatus.textContent=error.message||'ファイルを読み取れませんでした。';
    }finally{if(reading===controller)setLoading(false);}
  };
  $('copySource').onclick=async()=>{
    const pre=reader.querySelector('.lb-source-code');
    if(!pre)return;
    try{
      await navigator.clipboard.writeText(pre.textContent);
      if(pre.isConnected)browseStatus.textContent='コピーしました。';
    }catch{
      if(!pre.isConnected)return;
      if(pre.hidden)$('toggleSource').click();
      window.getSelection().selectAllChildren(pre);
      browseStatus.textContent='コードを選択しました。端末のコピー操作を使ってください。';
    }
  };
  $('saveSource').onclick=()=>{
    const pre=reader.querySelector('.lb-source-code');
    if(!pre)return;
    const name=pre.parentElement.dataset.file?'source.txt':'source.html.txt';
    const text=pre.textContent;
    sendFile(name,text);
    if(!currentTab.privateMode){
      downloads.unshift({title:name,url:currentEntry()?.url||currentTab.title,text});
      downloads.splice(10);desktop.refresh();
    }
  };
  $('clearSource').onclick=()=>{
    addressField.value='';
    browseMode.dispatchEvent(new Event('change'));
  };
  // Keep a short, memory-only back/forward cache while this dialog is open.
  // No query URLs, user files, live DOM, cookies or input values are stored.
  function rememberResponse(url,result){
    if(url.search||result.direct||!result.html||result.html.length>2400000)return;
    const cache=currentTab.recent;
    cache.delete(url.href);
    cache.set(url.href,{time:Date.now(),result});
    let total=0,count=0;
    for(const [key,record] of Array.from(cache).reverse()){
      total+=record.result.html.length;
      if(++count>10||total>4000000)cache.delete(key);
    }
  }
  async function pageRequest(url,historyMove,signal){
    const cached=currentTab.recent.get(url.href);
    if(historyMove&&cached&&Date.now()-cached.time<120000)return cached.result;
    currentTab.recent.delete(url.href);
    try{
      return await requestPublic('html',url.href,signal);
    }catch(error){
      // Do not retry authorization failures, quota responses or HTTP denials.
      if(staticOnly||signal.aborted||!/サイトに接続できませんでした|取得サーバーがありません|取得先が HTTP 50[0234] |HTMLが空です/.test(error.message))throw error;
      const {readPublicPage}=await import('./browser-page.js?v=12');
      const result=await readPublicPage(url,signal).catch(()=>null);
      if(result)return result;
      throw error;
    }
  }
  // Direct MP4s stay in the browser. Never send signed media links to server.
  function showMp4(target,controller){
    const wrap=document.createElement('div'),video=document.createElement('video'),message=document.createElement('p');
    wrap.className='lb-mp4-page';
    video.controls=true;video.playsInline=true;video.preload='metadata';
    video.setAttribute('aria-label','MP4 動画');
    message.setAttribute('role','status');
    message.textContent='MP4';
    video.onerror=()=>{message.textContent='MP4を読み込めませんでした。リンクの有効期限と動画の公開設定を確認してください。';};
    suspendPlayer=()=>video.pause();
    controller.signal.addEventListener('abort',()=>{
      video.onerror=null;video.pause();video.removeAttribute('src');video.load();
    },{once:true});
    wrap.append(video,message);
    reader.replaceChildren(wrap);reader.hidden=false;
    currentTab.title=target.pathname.split('/').pop()||'MP4';
    video.src=target.href;
    updateTools();
  }
  function showImagePage(target,controller){
    const view=document.createElement('div'),image=new Image();
    view.className='lb-image-page';
    image.referrerPolicy='no-referrer';
    image.alt=target.pathname.split('/').pop()||target.hostname;
    image.tabIndex=0;
    image.setAttribute('role','button');
    image.setAttribute('aria-label','画像を実寸で表示');
    image.onclick=()=>{
      const natural=view.classList.toggle('natural');
      image.setAttribute('aria-label',natural?'画面に合わせる':'画像を実寸で表示');
    };
    image.onkeydown=event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();image.click();}
    };
    image.onload=()=>{
      if(controller.signal.aborted)return;
      currentTab.title=image.alt+' ('+image.naturalWidth+' × '+image.naturalHeight+')';
      updateTools();
    };
    image.onerror=()=>{
      if(controller.signal.aborted)return;
      reader.replaceChildren();reader.hidden=true;
      showFailure('この画像を読み込めませんでした。');
      updateTools();
    };
    controller.signal.addEventListener('abort',()=>{
      image.onload=image.onerror=null;image.removeAttribute('src');
    },{once:true});
    image.src=target.href;
    view.append(image);reader.replaceChildren(view);reader.hidden=false;
  }
  const youtubeSearch={name:'YouTube',key:'search_query',url:'https://www.youtube.com/results'};
  const youtubeHost=url=>/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(url.hostname);
  const loadYouTube=()=>import('./browser-youtube.js?v=41');
  function rememberCatalog(tab,result){
    const pages=tab.ytPages??=new Map();
    pages.delete(result.catalog);
    pages.set(result.catalog,{result,time:Date.now()});
    if(pages.size>8)pages.delete(pages.keys().next().value);
    tab.searchPage=result;
  }
  function recentCatalog(tab,key,historyMove){
    if(!key)return;
    if(historyMove&&tab.searchPage?.catalog===key)return tab.searchPage;
    const saved=tab.ytPages?.get(key);
    if(saved&&Date.now()-saved.time<60000)return saved.result;
    tab.ytPages?.delete(key);
  }
  function youtubeRequest(tab,url,signal){
    const jobs=tab.ytPending??=new Map();
    const key=url.href;
    let job=jobs.get(key);
    if(!job){
      job=pageRequest(url,false,signal).finally(()=>jobs.delete(key));
      jobs.set(key,job);
    }
    return job;
  }
  async function showYouTube(url,controller,runScript,historyMove,playOnOpen=false){
    const {youtubeRoute,youtubeView,youtubeItems,youtubeWebItems,youtubeCollection,shortMemory,previousPosition}=await loadYouTube();
    let route=youtubeRoute(url);
    if(!route)return false;
    const stale=()=>controller.signal.aborted||currentTab!==tab;
    const tab=currentTab,visit=currentEntry();
    if(stale())return true;
    // Resolve once per selection. Back/forward and tab restore then keep
    // this visit's own progress, even if another tab plays the same video.
    if(!tab.privateMode&&visit.youtube==='latest'&&route.id){
      const previous=await previousPosition(route);
      if(stale()||visit!==currentEntry())return true;
      visit.youtube=previous;
      scheduleSave();
    }
    // /shorts/ has no ID. Resume the actual reel before requesting a new feed.
    if(route.feed&&historyMove&&visit.youtube?.id){
      url=new URL('https://www.youtube.com/shorts/'+visit.youtube.id);
      route=youtubeRoute(url);
    }
    if(staticOnly&&route.catalog){
      showExternal(url,'YouTubeの一覧と検索結果は元のサイトで開けます。');
      return true;
    }
    const form=searchForm(url,youtubeSearch);
    form.querySelector('label').textContent='YouTubeで検索';
    const hit=recentCatalog(tab,route.catalog,historyMove);
    if(hit)tab.searchPage=hit;
    const cached=tab.searchPage;
    const extra={
      channelFeed:async href=>{
        const target=new URL(href);
        const channel=youtubeRoute(target);
        if(stale()||target.origin!=='https://www.youtube.com'||!channel?.catalog||!/^\/(?:@|channel\/|user\/|c\/)/.test(target.pathname))throw Error();
        return youtubeCollection(channel,u=>youtubeRequest(tab,u,controller.signal),stale);
      },
      library:tab.privateMode?(tab.privateLibrary??={}):videoLibrary,
      notify:message=>{browseStatus.textContent=message;},
      resume:tab.privateMode?null:visit.youtube,
      savePosition:tab.privateMode?null:(id,position)=>{
        if(stale()||currentEntry()!==visit)return;
        visit.youtube=position>0?{id,position}:null;
        scheduleSave();
      },
      playOnOpen,privateMode:tab.privateMode, tab:tab.videoTools??={},
      go:(target,resume,newTabEvent)=>{
        if(stale()||!youtubeRoute(target))return;
        if(newTabEvent)openLinkTab(target,newTabEvent,resume);
        else readWebsite(target,true,false,resume);
      }
    };
    if(route.feed||route.short)extra.seen=shortMemory(extra.library,tab.privateMode);
    const {view,render,searchingWeb,suspend}=youtubeView(url,route,form,runScript,controller.signal,cached?.catalog?cached.items:[],currentTab.mediaFiles??=new Map(),extra);
    suspendPlayer=suspend;
    // Resolve the view's 100% minimum height against the scrollable reader.
    reader.replaceChildren(view);
    reader.hidden=false;
    reader.scrollTop=0;
    const query=url.searchParams.get('search_query')?.trim();
    currentTab.title=query?query+' – YouTube':'YouTube';
    original.href=url.href;original.hidden=false;
    browseStatus.textContent='';
    setLoading(false);
    if(!route.catalog)return true;
    if(route.feed||/^\/(?:@|channel\/|user\/|c\/)/.test(url.pathname)){
      if(route.feed)currentTab.title='ショート – YouTube';
      const remaining=hit&&route.feed?cached.items.filter(item=>!extra.seen.has(item.id)):cached?.items;
      if(hit&&remaining.length){render(remaining)}
      else{
        const {items,issue}=await youtubeCollection(route,target=>youtubeRequest(tab,target,controller.signal),stale,extra.seen);
        if(stale())return true;
        if(items.length)rememberCatalog(tab,{catalog:route.catalog,items});
        render(items,false,issue);
      }
      if(!stale()&&staticOnly)showExternal(url,'YouTubeの一覧と検索結果は元のサイトで開けます。');
      if(activeVisit?.scroll!=null)reader.scrollTop=activeVisit.scroll;
      return true;
    }
    if(hit){
      render(cached.items,cached.fromWeb,'',cached.source);
    }else{
      let items=[],fromWeb=false,issue='',canSearch=true,source='';
      function report(error){
        const message=String(error?.message||'');
        if(/取得が集中|取得処理が集中|タイムアウト/.test(message)){
          issue='検索が混み合っています';canSearch=false;
        }else issue='検索先に接続できませんでした';
      }
      try{
        const catalog=new URL(route.catalog);
        if(query&&catalog.pathname==='/results'){
          catalog.searchParams.set('hl','ja');
          catalog.searchParams.set('gl','JP');
          catalog.searchParams.set('app','desktop');
        }
        const response=await youtubeRequest(tab,catalog,controller.signal);
        if(stale())return true;
        const base=new URL(response.base||route.catalog);
        // Only describe the response shape. Do not expose remote HTML, cookies or redirect URLs.
        if(!youtubeRoute(base)||base.pathname!==catalog.pathname){
          source='YouTube の検索ページから別のページに転送されました。';
        }else if(typeof response.html==='string'){
          const html=response.html;
          items=youtubeItems(html);
          const found=items.filter(item=>item.id).length;
          const kind=found?'動画 '+found+' 件':/captcha|unusual traffic|ロボットではない/.test(html)&&!html.includes('ytInitialData')?'確認ページ':
            !html.includes('ytInitialData')?'初期データなし':/videoRenderer|videoWithContextRenderer|lockupViewModel/.test(html)?'未対応の動画データ':'動画データなし';
          source='YouTube 検索 ・ '+kind+'（'+html.length.toLocaleString('ja-JP')+' 文字）';
        }else source='YouTube 検索 ・ HTML なし';
      }catch(error){
        report(error);
        const status=String(error?.message||'').match(/HTTP (\d{3})\b/);
        source='YouTube 検索 ・ '+(status?status[0]:issue);
      }
      if(stale())return true;
      // A successful HTTP response can contain only the YouTube app shell.
      // Preserve real video results, and never forward account URLs, filters or tokens.
      if(!staticOnly&&query&&url.pathname==='/results'&&canSearch&&!items.some(item=>item.id||item.channelCard)){
        searchingWeb();
        try{
          const search=searchAddress(query+' site:youtube.com/watch');
          const response=await pageRequest(search,false,controller.signal);
          if(stale())return true;
          if(searchEngine(new URL(response.base||search.href))===yahoo&&typeof response.html==='string'){
            const videos=youtubeWebItems(listResults(response,search));
            if(videos.length){items=videos;fromWeb=true;}
            issue='';
          }else issue='検索先で確認が必要です';
        }catch(error){report(error);}
      }
      if(stale())return true;
      render(items,fromWeb,issue,source);
      if(items.length)rememberCatalog(tab,{catalog:route.catalog,items,fromWeb,source});
    }
    if(!stale()&&staticOnly){
      showExternal(url,'YouTubeの一覧と検索結果は元のサイトで開けます。');
      return true;
    }
    if(!stale()&&activeVisit?.scroll!=null)reader.scrollTop=activeVisit.scroll;
    return true;
  }
  async function readWebsite(target,remember=true,playOnOpen=false,resume){
    if(!currentTab)return;
    const js=currentTab.privateMode?null:siteScripts.get(target.origin);
    const runScript=browseMode.value==='source'&&(js?js==='on':runOnFetch.checked);
    if(target.protocol==='http:')target.protocol='https:';
    if(runScript&&youtubeHost(target)&&!staticOnly)connectForYouTube();
    if(currentTab.previewTheme?.origin!==target.origin)delete currentTab.previewTheme;
    const displayUrl=target.href;
    target.hash=''; // Never forward fragment data to the server bridge.
    const engine=searchEngine(target);
    const results=engine&&target.pathname.startsWith('/search')&&!!target.searchParams.get(engine.key)?.trim();
    resetReader();
    if(remember&&currentEntry().url!==displayUrl)addVisit(displayUrl);
    activeVisit=currentEntry();
    // Keep a selected watch's starting point out of the URL. Finishing the
    // video can now clear it without changing user-supplied timestamp links.
    if(resume!==undefined&&!currentTab.privateMode)activeVisit.youtube=resume;
    // A full load gets fresh route state. A previous frame's state is gone.
    activeVisit.documentKey={};
    activeVisit.route=0;
    const visit=activeVisit;
    addressField.blur();
    addressField.value=displayUrl;
    addressField.scrollLeft=0;
    $('browseHost').textContent=target.hostname;
    currentTab.title=target.hostname;
    updateTools();
    if(engine){
      if(staticOnly)return showExternal(new URL(displayUrl),'検索結果は元のサイトで開けます。');
      original.hidden=true;
      original.removeAttribute('href');
      if(!remember&&results&&currentTab.searchPage?.url===target.href){
        const saved=currentTab.searchPage;
        tabIcon(target,saved.raw);
        displaySearchResults(target,saved.items,saved.raw);
        reader.scrollTop=saved.top;
        return;
      }
      if(engine===yahoo&&!results&&target.hostname==='search.yahoo.co.jp')return showSearchForm(target,'キーワードを入力すると、ここに検索結果を表示します。');
    }else{
      original.href=displayUrl;original.hidden=false;original.target='_self';
    }
    if(accountPage(target))return showAccountPage(new URL(displayUrl));
    const controller=reading=new AbortController();
    if(!engine&&!youtubeHost(target)&&/\.mp4$/i.test(target.pathname)&&target.protocol==='https:'&&!target.username&&!target.password){
      return showMp4(new URL(displayUrl),controller);
    }
    setLoading(true,target.hostname);
    browseStatus.textContent=results?engine.name+'で検索しています…':runScript?'HTMLを取得後にJavaScriptを実行します…':'HTMLを取得しています…';
    try{
      if(youtubeHost(target)&&await showYouTube(new URL(displayUrl),controller,runScript,!remember,playOnOpen))return;
      const modules=results?null:loadPreviewModules();
      const result=await pageRequest(target,!remember,controller.signal);
      if(controller.signal.aborted||reading!==controller)return;
      if(typeof result?.html!=='string'||!result.html.trim())throw Error('HTMLが空です。');
      if(!results&&result.base){
        const finalUrl=new URL(result.base,target.href);
        if(youtubeHost(finalUrl)&&await showYouTube(finalUrl,controller,runScript,false))return;
      }
      if(results)tabIcon(new URL(webAddress(result.base,target.href)||target.href),
        !result.mime||/^(?:text\/html|application\/xhtml\+xml)$/.test(result.mime)?result.html:'');
      if(results&&engine!==searchEngine(new URL(result.base||target.href))){
        return showSearchForm(target,engine.name+'側で確認が必要です。');
      }
      const notice=engine===googleEngine&&googleNotice(result);
      if(notice){
        showSearchForm(target,notice);
        return;
      }
      if(results){
        const items=engine===googleEngine?googleResults(result,target):listResults(result,target,engine);
        if(items.length){
          currentTab.searchPage={url:target.href,items,raw:result.html,top:0};
          return displaySearchResults(target,items,result.html);
        }
        return showSearchForm(target,'この応答には表示できる検索結果がありません。');
      }
      rememberResponse(target,result);
      await previewSource(result,target,controller,runScript,modules);
      if(visit===activeVisit&&!controller.signal.aborted&&(visit.scroll!=null||visit.url.includes('#')))restoreVisit(visit);
    }catch(error){
      if(controller.signal.aborted||reading!==controller)return;
      const reason=(error.message||'HTMLを取得できませんでした。').replace(/^(?:Exception|Error):\s*/,'');
      if(engine&&staticOnly)showExternal(new URL(displayUrl),'検索結果は元のサイトで開けます。');
      else if(engine)showSearchForm(target,reason);
      else if(reason.includes('HTML形式またはテキスト形式')&&/\.(png|jpe?g|webp|gif|avif|apng|bmp|ico)$/i.test(target.pathname)){
        browseStatus.textContent='';
        showImagePage(target,controller);
      }else showFailure(reason);
    }finally{
      if(reading===controller)setLoading(false);
    }
  }
  browsePanel.querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();
    navigateWeb(addressField.value,browseStatus);
  });

const desktop=installDesktop({
  compact,node,tool,menu,bookmarks,setBookmark,tabs,visits,downloads,tabPictures,
  current:()=>currentTab,engine:()=>engineChoice,entry:currentEntry,
  canBookmark:url=>url&&!accountPage(new URL(url)),
  closeBrowser,closeTab,newTab,drawTabs,updateTools,library,showSheet,hideSheet,
  navigate:url=>navigateWeb(url,browseStatus)
});
const mobile=installMobile({
  compact,node,tool,tabs,bookmarks,readingList,visits,library,readText,showSheet,hideSheet,
  current:()=>currentTab,entry:currentEntry,engine:()=>engineChoice,
  canBookmark:url=>url&&!accountPage(new URL(url)),
  navigate:url=>navigateWeb(url,browseStatus),newTab,switchTab,tabList,pageToolsMenu,closeBrowser
});
let initialTabs;
$('sideBrowsing').disabled=true;
initialTabs=await tabSession.prepare();
$('sideBrowsing').disabled=false;
$('sideBrowsing').click();
