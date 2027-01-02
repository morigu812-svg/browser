// Scoped to the outer browser tab. Never serialize a document, form, file,
// sandbox, preview image, or a reference to the persistent visits database.
const key='browser.tabs.v1';
const windowKey='browser.window.v1';
const prefix='browser.openTabs.v1.';
function read(get){
  try{return JSON.parse(get());}catch{return null;}
}

// A live window holds its own lock. Closed windows release it automatically,
// including on process exit. No timeout can mistake a suspended tab for a closed one.
async function claimWindow(start){
  if(!navigator.locks?.query)return start(new Set());
  let release;
  const lifetime=new Promise(resolve=>{release=resolve;});
  const hold=name=>navigator.locks.request(name,()=>lifetime).catch(()=>{});
  try{
    await navigator.locks.request(prefix+'startup',async()=>{
      const {held}=await navigator.locks.query();
      const name=start(new Set(held.map(lock=>lock.name)));
      hold(name);
      window.addEventListener('pagehide',release,{once:true});
    });
  }catch{start(new Set());}
}
const text=(value,limit)=>typeof value==='string'?value.slice(0,limit):'';

export function createTabSession(allowed,siteScripts,notify){
  let last='',warned=false,slot='';
  const merged=[];
  function historyItem(entry,restoring){
    const url=entry?.url;
    if(!url||!allowed(url))return {url:''};
    const item={url};
    if(Number.isFinite(entry.scroll)&&entry.scroll>=0)item.scroll=entry.scroll;
    const {origin,hostname}=new URL(url);
    if(/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(hostname)){
      // Unopened video cards and pre-resume visits need a one-time lookup.
      // An explicit null means start at the beginning, including after completion.
      const saved=entry.youtube;
      if(saved==='latest'||saved==='legacy'||(restoring&&!entry.unvisited&&!Object.hasOwn(entry,'youtube')))item.youtube='latest';
      else if(typeof saved?.id==='string'&&/^[\w-]{11}$/.test(saved.id)&&
        Number.isSafeInteger(saved.position)&&saved.position>0){
        item.youtube={id:saved.id,position:saved.position};
      }else item.youtube=null;
    }
    if(restoring){
      // Each document is loaded afresh. A visited tab must not add another
      // visit just because it was selected after a reload.
      if(!entry.unvisited)item.documentKey={};
      if(entry.script==='off'||entry.script==='on')siteScripts.set(origin,entry.script);
    }else{
      if(!entry.documentKey&&!entry.record)item.unvisited=true;
      item.script=siteScripts.get(origin);
    }
    return item;
  }
  function snapshot(tab,restoring,compact=false){
    const entries=compact?[tab.history[tab.position]]:tab.history;
    const position=compact?0:tab.position;
    const history=entries.map(entry=>historyItem(entry,restoring));
    const url=history[position].url;
    const mode=!url&&tab.mode==='same'?'same':'source';
    return {
      history,position,mode,
      title:url?text(tab.title,350)||new URL(url).hostname:mode==='same'?'同じタブで開く':'ホーム',
      group:text(tab.group,32),pinned:tab.pinned===true,
      zoom:Number.isInteger(tab.zoom)&&tab.zoom>=50&&tab.zoom<=200?tab.zoom:100,
      selectedAt:Number.isFinite(tab.selectedAt)?tab.selectedAt:0
    };
  }
  async function prepare(){
    let saved;
    await claimWindow(held=>{
      // sessionStorage survives leaving the app and returning in the same
      // outer tab. Only a reload/history traversal should prefer that copy.
      let previous;
      try{previous=sessionStorage.getItem(windowKey);}catch{}
      const own=previous&&previous.startsWith(prefix)&&!held.has(previous);
      const local=name=>read(()=>localStorage.getItem(name));
      const session=held.has(previous)?null:read(()=>sessionStorage.getItem(key));
      const navigation=performance.getEntriesByType('navigation')[0]?.type;
      const resume=navigation==='reload'||navigation==='back_forward';
      if(own)slot=previous;
      if(resume&&(own||session)){
        saved=session||local(previous);
      }else{
        let names=[];
        try{names=Object.keys(localStorage).filter(name=>name.startsWith(prefix)&&!held.has(name));}
        catch{saved=session;}
        const closed=names.map(name=>({name,data:local(name)}))
          .filter(({data})=>Array.isArray(data?.tabs)&&data.tabs.length)
          .sort((a,b)=>b.data.updated-a.data.updated);
        if(closed.length){
          // Reuse a saved slot and include each window once, even if this tab
          // also has an older copy of that window in sessionStorage.
          slot=closed[0].name;
          saved={active:closed[0].data.active,tabs:closed.flatMap(({data})=>data.tabs)};
          merged.push(...closed.slice(1).map(entry=>entry.name));
        }
      }
      // Old versions only stored a session copy. For newer versions an
      // absent slot may already have been merged into a live window.
      if(!previous&&!saved)saved=session;
      slot||=prefix+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      try{sessionStorage.setItem(windowKey,slot);}catch{}
      return slot;
    });
    return saved;
  }
  function restore(makeTab,saved){
    if(!Array.isArray(saved?.tabs)||!saved.tabs.length)return;
    let first,selected;
    for(const [index,tab] of saved.tabs.entries()){
      if(tab?.privateMode||!Array.isArray(tab?.history)||tab.history.length>40||
         !Number.isInteger(tab.position)||tab.position<0||tab.position>=tab.history.length)continue;
      const restored=Object.assign(makeTab(),snapshot(tab,true));
      first??=restored;
      if(index===saved.active)selected=restored;
    }
    return selected||first;
  }
  function save(tabs,current,mode){
    const regular=tabs.filter(tab=>!tab.privateMode);
    if(!current.privateMode)current.mode=mode;
    let active=regular.indexOf(current);
    if(active<0){
      active=0;
      for(let i=1;i<regular.length;i++)if(regular[i].selectedAt>regular[active].selectedAt)active=i;
    }
    // Keep a reload copy even when persistent site storage is unavailable.
    // A single unused start page should not accumulate on every fresh launch.
    const empty=!regular.length||(regular.length===1&&!regular[0].history[0].url&&
      regular[0].history.length===1&&!regular[0].group&&!regular[0].pinned&&regular[0].mode!=='same');
    for(const compact of [false,true]){
      const state={active,tabs:regular.map(t=>snapshot(t,false,compact))};
      const data=JSON.stringify(state);
      if(data===last)return;
      try{sessionStorage.setItem(key,data);}catch{
        try{sessionStorage.removeItem(key);}catch{}
      }
      try{
        if(empty)localStorage.removeItem(slot);
        else localStorage.setItem(slot,JSON.stringify({updated:Date.now(),...state}));
        // Retire old copies only after saving the merged set successfully.
        while(merged.length)localStorage.removeItem(merged.pop());
        last=data;warned=false;
        return;
      }catch{}
    }
    // A failed merge must not discard any of the original windows.
    if(!merged.length)try{localStorage.removeItem(slot);}catch{}
    last='';
    if(!warned)notify('タブを保存できませんでした。ブラウザの保存設定と空き容量を確認してください。');
    warned=true;
  }
  return {prepare,save,restore};
}
