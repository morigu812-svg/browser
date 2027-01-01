// Scoped to the outer browser tab. Never serialize a document, form, file,
// sandbox, preview image, or a reference to the persistent visits database.
const key='browser.tabs.v1';
const text=(value,limit)=>typeof value==='string'?value.slice(0,limit):'';

export function createTabSession(allowed,siteScripts,notify){
  let last='',warned=false;
  function historyItem(entry,restoring){
    const url=entry?.url;
    if(!url||!allowed(url))return {url:''};
    const item={url};
    if(Number.isFinite(entry.scroll)&&entry.scroll>=0)item.scroll=entry.scroll;
    const origin=new URL(url).origin;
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
  function restore(makeTab){
    let saved;
    try{saved=JSON.parse(sessionStorage.getItem(key));}catch{return;}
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
    // If storage is tight, prioritize open addresses over back/forward history.
    for(const compact of [false,true]){
      const data=JSON.stringify({active,tabs:regular.map(t=>snapshot(t,false,compact))});
      if(data===last)return;
      try{
        sessionStorage.setItem(key,data);
        last=data;warned=false;
        return;
      }catch{}
    }
    // Avoid reopening tabs the user closed if the last save failed.
    try{sessionStorage.removeItem(key);}catch{}
    last='';
    if(!warned)notify('タブを保存できませんでした。ブラウザの保存設定と空き容量を確認してください。');
    warned=true;
  }
  return {save,restore};
}
