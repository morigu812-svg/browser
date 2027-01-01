// No credentials or persisted identity. The local service accepts only public reads.
export async function requestPublic(kind, value, signal) {
  if (location.protocol === 'file:' || location.hostname.endsWith('.github.io'))
    throw Error('取得サーバーがありません。サーバー版で開くか、元のサイトを開いてください。');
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
