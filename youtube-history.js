// Only video metadata and playback progress are persisted. No media URLs or files.
const root='https://www.youtube.com';
const videoId=id=>typeof id==='string'&&/^[\w-]{11}$/.test(id);
const channelId=id=>typeof id==='string'&&/^UC[\w-]{22}$/.test(id);
const channelLink=id=>channelId(id)?root+'/channel/'+id+'/videos':'';
const clean=v=>typeof v==='string'?v.trim().slice(0,350):'';
export function watchStart(entry){
  const position=Math.floor(entry?.position);
  if(!videoId(entry?.id)||!Number.isFinite(entry.position)||!Number.isSafeInteger(position)||position<1||
    (entry.length>0&&entry.position>=entry.length))return null;
  return {id:entry.id,position};
}
export function videoInfo(v){
  const id=v?.videoId||v?.id;
  if(!videoId(id))return null;
  const path=clean(v.channelUrl);
  return {id,title:clean(v.title)||id,author:clean(v.author?.name||v.author||v.channelName),
    channelUrl:/^https:\/\/www\.youtube\.com\/(?:channel\/UC[\w-]{22}|@[^/?#\\]+)\/videos$/.test(path)?path:channelLink(v.channelId||v.authorId),
    short:!!(v.short||v.type==='short'||v.contentType==='shorts'),duration:clean(v.duration),meta:clean(v.shortCount||v.meta||v.viewCountText||v.views)};
}

const legacyKey='browser.youtube.v1.history';
let connection;
function transaction(db,mode,run){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('plays',mode);
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error);
    run(tx.objectStore('plays'));
  });
}
async function migrate(db){
  let raw;
  try{raw=localStorage.getItem(legacyKey);}catch{return;}
  if(!raw)return;
  let old;
  try{old=JSON.parse(raw);}catch{return;}
  if(!Array.isArray(old))return;
  // Stable keys make retries safe if two windows migrate at the same time.
  await transaction(db,'readwrite',store=>{
    for(const pair of old){
      if(!Array.isArray(pair))continue;
      const [id,v]=pair,info=videoInfo(v);
      if(!info||info.id!==id||!Number.isFinite(v.at))continue;
      store.put({...info,key:'old-'+id,at:v.at,position:+v.position||0,length:+v.length||0,watched:+v.watched||0});
    }
  });
  // Keep the Shorts feed's existing seen list when retiring the legacy history.
  try{
    const key='browser.youtube.v1.shorts';
    const seen=new Set(JSON.parse(localStorage.getItem(key)||'[]').filter(videoId));
    for(const pair of old){
      if(Array.isArray(pair)&&videoId(pair[0])&&pair[1]?.id===pair[0]&&pair[1].position>0)seen.add(pair[0]);
    }
    localStorage.setItem(key,JSON.stringify([...seen]));
  }catch{}
  // Remove the old copy only after the transaction commits.
  try{if(localStorage.getItem(legacyKey)===raw)localStorage.removeItem(legacyKey);}catch{}
}
function database(){
  if(!connection){
    connection=new Promise((resolve,reject)=>{
      const request=indexedDB.open('browser.youtube.watches',1);
      request.onupgradeneeded=()=>{
        const store=request.result.createObjectStore('plays',{keyPath:'key'});
        store.createIndex('date',['at','key']);
        store.createIndex('video',['id','at']);
      };
      request.onblocked=request.onerror=()=>reject(Error('Watch storage unavailable'));
      request.onsuccess=()=>{
        const db=request.result;
        db.onversionchange=()=>{db.close();connection=null;};
        db.onclose=()=>{connection=null;};
        resolve(db);
      };
    }).then(async db=>{
      try{await migrate(db);return db;}
      catch(error){db.close();throw error;}
    }).catch(error=>{connection=null;throw error;});
  }
  return connection;
}
export async function readWatches(term='',before=null,cancelled=()=>false){
  const entries=[];
  let next=null;
  await transaction(await database(),'readonly',store=>{
    const cursor=store.index('date').openCursor(before?IDBKeyRange.upperBound(before,true):null,'prev');
    cursor.onsuccess=()=>{
      const c=cursor.result;
      if(!c||cancelled())return;
      const item=c.value;
      if(!term||(item.title+' '+item.author+' '+item.id).toLowerCase().includes(term)){
        if(entries.length===60){
          const last=entries.at(-1);next=[last.at,last.key];return;
        }
        entries.push(item);
      }
      c.continue();
    };
  });
  return {entries,next};
}
export async function lastWatch(id){
  let entry;
  await transaction(await database(),'readonly',store=>{
    const range=IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
    const request=store.index('video').openCursor(range,'prev');
    request.onsuccess=()=>{entry=request.result?.value;};
  });
  return entry;
}
export async function removeWatch(key){
  await transaction(await database(),'readwrite',store=>store.delete(key));
}
export async function clearWatches(){
  await transaction(await database(),'readwrite',store=>store.clear());
  try{localStorage.removeItem(legacyKey);}catch{}
}
async function write(entry,first){
  await transaction(await database(),'readwrite',store=>{
    if(first){store.add(entry);return;}
    // Do not recreate entries removed while the player was still open.
    const request=store.openCursor(entry.key);
    request.onsuccess=()=>request.result?.update(entry);
  });
}

// One record per playback, including repeat visits to the same video. Pausing,
// seeking and switching quality update that playback instead of adding rows.
export function recordPlayback(extra,signal){
  const {holder,item,route,main,actions}=extra.player;
  if(extra.privateMode||!videoId(route.id))return;
  const info=videoInfo({...item,id:route.id,short:route.short||item?.short});
  let entry,dirty=false,lastTime=0,lastPosition=0,lastWrite=0,first=true;
  function flush(){
    if(!dirty)return;
    const snapshot={...entry},creating=first;
    write(snapshot,creating).catch(()=>{
      if(entry?.key===snapshot.key){dirty=true;if(creating)first=true;}
      extra.notify?.('YouTubeの視聴履歴を保存できませんでした。端末の空き容量と保存設定を確認してください。');
    });
    first=false;dirty=false;lastWrite=performance.now();
  }
  function record(position,length,playing,ended,metadata,paused=false){
    if(signal.aborted)return;
    if(metadata){
      info.title=clean(metadata.title)||info.title;
      info.author=clean(metadata.author)||info.author;
      if(entry){entry.title=info.title;entry.author=info.author;dirty=true;}
    }
    if(!Number.isFinite(position)||position<0)return;
    const now=performance.now();
    if(!playing||ended){
      if(entry&&(ended||paused)){
        if(Number.isFinite(length)&&length>0)entry.length=length;
        entry.position=ended?(entry.length||0):position;
        dirty=true;
      }
      lastTime=0;flush();
      if(ended)entry=null;
      return;
    }
    if(!entry){
      const key=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      const duration=/^\d+(:\d+){1,2}$/.test(info.duration)?info.duration.split(':').reduce((t,n)=>60*t+Number(n),0):0;
      entry={...info,key,watched:0,length:duration};
      first=true;
    }
    if(lastTime&&position===lastPosition)return;
    const dt=(now-lastTime)/1000,delta=position-lastPosition;
    if(lastTime&&dt>0&&dt<8&&delta>0&&delta<=dt*4+0.4)entry.watched+=Math.min(dt,delta*4);
    lastTime=now;lastPosition=position;
    if(Number.isFinite(length)&&length>0)entry.length=length;
    if(!entry.channelUrl){
      const link=actions.querySelector('a[href]:not([target])');
      if(link){
        entry.channelUrl=videoInfo({id:route.id,channelUrl:link.href}).channelUrl;
        if(!entry.author)entry.author=clean(link.textContent);
      }
    }
    if(entry.title===route.id||entry.title==='YouTube'){
      const title=clean(extra.player.videoTitle)||clean(main.querySelector('h2')?.textContent);
      if(title&&title!=='YouTube')entry.title=title;
    }
    entry.position=position;entry.at=Date.now();dirty=true;
    if(first||now-lastWrite>=4000)flush();
  }
  extra.recordTime=record;
  for(const type of ['playing','timeupdate','pause','ended','seeking','seeked']){
    holder.addEventListener(type,event=>{
      const v=event.target;
      if(v!==holder.querySelector('video'))return;
      if(type==='seeking'){lastTime=0;return;}
      record(v.currentTime,v.duration,!v.paused&&!v.seeking,v.ended,null,
        v.paused&&!v.seeking&&(type==='pause'||type==='seeked'));
    },{capture:true,signal});
  }
  signal.addEventListener('abort',flush,{once:true});
  window.addEventListener('pagehide',flush,{signal});
  document.addEventListener('visibilitychange',flush,{signal});
}
