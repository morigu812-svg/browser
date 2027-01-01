// Raw files are fully static. Only the bundled Node server marks its own HTML.
const localService = document.documentElement.dataset.reader === 'node';
export let staticOnly = false;
const bridge = localService ? null : import('./gas-reader.js').then(async api=>{
  if (await api.connect()) return api;
  throw Error('公開ページの取得に接続できません。');
}).catch(()=>{
  staticOnly=true;
  return null;
});

async function readDirect(value,signal) {
  const url=new URL(value);
  const {readPublicPage}=await import('./browser-page.js?v=12');
  let page;
  try{page=await readPublicPage(url,signal)}catch(error){
    if(!(error instanceof TypeError))throw error;
  }
  if(signal.aborted)throw new DOMException('中止','AbortError');
  if(page)return page;
  throw Error('このページを直接取得できません。「元のサイトを開く」で移動できます。');
}

export async function requestPublic(kind, value, signal) {
  if (!localService) {
    const api=await bridge;
    if(signal.aborted)throw new DOMException('中止','AbortError');
    if(api)return api.read(kind,value,signal);
    return kind==='css'?value.map(()=>null):readDirect(value,signal);
  }
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal.aborted) throw new DOMException('中止', 'AbortError');
  signal.addEventListener('abort',cancel,{once:true});
  const timer = setTimeout(cancel,30000);
  try {
    const response = await fetch('./api/read', {
      method: 'POST', credentials: 'omit', mode: 'same-origin', redirect: 'error',
      referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal,
      headers: {'Content-Type':'application/json'}, body: JSON.stringify({kind,value})
    });
    if (!response.headers.get('content-type')?.includes('application/json'))
      throw Error('取得サーバーがありません。サーバー版で開くか、元のサイトを開いてください。');
    const result = await response.json();
    if (!response.ok || result.error) throw Error(result.error || '取得に失敗しました。');
    return result;
  } catch (error) {
    if (controller.signal.aborted && !signal.aborted) throw Error('取得がタイムアウトしました。');
    if (error instanceof TypeError) throw Error('サイトに接続できませんでした。');
    throw error;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort',cancel);
  }
}
