// Only the public read channel is used. No LINK BASE login or browser ID.
const endpoint='https://script.google.com/macros/s/AKfycbyAEr3eYV3r11aZnrnd9rr8xLJ3N5_JmmZ8hHtI2vt9dhlx2vC71ch8a0RwdZSYPr7YIQ/exec';
const pending=new Map();
let peer;
let sequence=0;

function belongsToFrame(event,frame) {
  if(!/^https:\/\/(?:script\.google\.com|(?:[a-z0-9-]+\.)+googleusercontent\.com)$/.test(event.origin))return false;
  try{
    let source=event.source;
    while(source&&source!==window&&source!==frame.contentWindow){
      if(source===source.parent)return false;
      source=source.parent;
    }
    return !!source&&source===frame.contentWindow;
  }catch{return false}
}

export function connect() {
  if(window!==window.top||location.origin!=='https://kazubrowser.onrender.com')return Promise.resolve(false);
  const frame=document.createElement('iframe');
  frame.title='公開ページの取得';
  frame.hidden=true;
  frame.referrerPolicy='no-referrer';
  frame.src=endpoint+'?mode=bridge&browser=public';
  return new Promise(resolve=>{
    const timeout=setTimeout(unavailable,12000);
    function unavailable(){
      if(peer)return;
      clearTimeout(timeout);
      window.removeEventListener('message',receive);
      frame.remove();
      resolve(false);
    }
    function receive(event){
      const data=event.data;
      if(!data||typeof data!=='object')return;
      if(!peer){
        if(!belongsToFrame(event,frame))return;
        if(data.type==='DAILY_CORE_BRIDGE_READY'||data.type==='BROWSER_UNAVAILABLE')return unavailable();
        if(data.type!=='BROWSER_PUBLIC_READY')return;
        clearTimeout(timeout);
        peer={source:event.source,origin:event.origin};
        resolve(true);
        return;
      }
      if(event.source!==peer.source||event.origin!==peer.origin||data.type!=='BROWSER_PUBLIC_REPLY')return;
      const finish=pending.get(data.id);
      if(finish)finish(data.error?Error(String(data.error)):null,data.result);
    }
    window.addEventListener('message',receive);
    frame.addEventListener('error',unavailable,{once:true});
    document.body.append(frame);
  });
}

export function read(kind,value,signal){
  return new Promise((resolve,reject)=>{
    if(signal.aborted)throw new DOMException('中止','AbortError');
    if(!peer||!['html','css'].includes(kind))throw Error('取得先に接続できませんでした。');
    const id=String(++sequence);
    const cancel=()=>finish(new DOMException('中止','AbortError'));
    const timer=setTimeout(()=>finish(Error('取得がタイムアウトしました。')),30000);
    function finish(error,result){
      pending.delete(id);
      clearTimeout(timer);
      signal.removeEventListener('abort',cancel);
      if(error)reject(error);else resolve(result);
    }
    pending.set(id,finish);
    signal.addEventListener('abort',cancel,{once:true});
    try{peer.source.postMessage({type:'BROWSER_PUBLIC_READ',id,kind,value},peer.origin)}
    catch(error){finish(error)}
  });
}
