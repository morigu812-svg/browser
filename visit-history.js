// Only navigation metadata goes into this origin's database. Tabs, document
// snapshots, form values and the back/forward stack stay in memory.
export function createVisitHistory(allowed,notify){
  const limit=100;
  const recent=[],temporary=[];
  let unavailable=false;
  const database=new Promise((resolve,reject)=>{
    const request=indexedDB.open('browser.visits',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('visits',{keyPath:'id',autoIncrement:true});
    request.onerror=request.onblocked=()=>reject();
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>db.close();
      resolve(db);
    };
  }).catch(()=>null);

  function warn(){
    if(!unavailable)notify('閲覧履歴を保存できません。ブラウザの保存設定と空き容量を確認してください。');
    unavailable=true;
  }
  async function transaction(mode,run){
    const db=await database;
    if(!db)throw Error('IndexedDB unavailable');
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('visits',mode);
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error);
      run(tx.objectStore('visits'));
    });
  }
  // Count only committed normal visits. The insert and eviction share a
  // transaction, so two windows cannot both take the last free slot.
  function trim(store){
    const cursor=store.openKeyCursor(null,'prev');
    let skipped=false;
    cursor.onsuccess=()=>{
      const c=cursor.result;
      if(!c)return;
      if(!skipped){skipped=true;c.advance(limit);}
      else store.delete(IDBKeyRange.upperBound(c.key));
    };
  }
  async function read(){
    let request;
    try{
      await transaction('readonly',store=>{request=store.getAll();});
    }catch{
      warn();
      return recent.slice();
    }
    const saved=request.result.reverse().filter(item=>typeof item.title==='string'&&allowed(item.url));
    return temporary.concat(saved).slice(0,limit);
  }

  // Keep address suggestions synchronous without using them as the source of truth.
  let revision=0;
  async function refresh(){
    const stamp=++revision;
    const items=await read();
    if(stamp===revision)recent.splice(0,recent.length,...items);
  }
  let channel;
  try{
    channel=new BroadcastChannel('browser.visits');
    let timer;
    channel.onmessage=()=>{clearTimeout(timer);timer=setTimeout(refresh,40);};
  }catch{}
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
  refresh();

  function add(url){
    if(!allowed(url))return;
    const record={url,title:new URL(url).hostname,at:Date.now()};
    recent.unshift(record);
    if(recent.length>limit)recent.pop();
    revision++;
    transaction('readwrite',store=>{
      const initial=record.title;
      const request=store.add(record);
      trim(store);
      request.onsuccess=()=>{
        record.id=request.result;
        // A fast response can supply the title while this write is queued.
        if(initial!==record.title)store.put(record);
      };
    }).then(()=>channel?.postMessage('added')).catch(()=>{
      delete record.id;
      if(recent.includes(record))temporary.unshift(record);
      if(temporary.length>limit)temporary.pop();
      warn();
    });
    return record;
  }
  function writeTitle(record){
    transaction('readwrite',store=>{
      // Never recreate a deleted visit on a late page load or back navigation.
      const request=store.openCursor(record.id);
      request.onsuccess=()=>{
        const cursor=request.result;
        if(cursor)cursor.update({...cursor.value,title:record.title});
      };
    }).catch(warn);
  }
  function title(record,value){
    if(!record||!value||record.title===value)return;
    record.title=value;
    if(record.id!=null)writeTitle(record);
  }
  async function remove(item){
    if(item.id!=null){
      try{await transaction('readwrite',store=>store.delete(item.id));}
      catch{return false;}
    }
    revision++;
    for(const list of [recent,temporary]){
      const index=list.findIndex(v=>v===item||(item.id!=null&&v.id===item.id));
      if(index>=0)list.splice(index,1);
    }
    channel?.postMessage('deleted');
    return true;
  }
  async function clear(){
    revision++;
    recent.length=temporary.length=0;
    try{await transaction('readwrite',store=>store.clear());}
    catch{return false;}
    channel?.postMessage('cleared');
    return true;
  }
  return {recent,add,title,read,remove,clear,get unavailable(){return unavailable;}};
}
