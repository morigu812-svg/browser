import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {ReadError,readDocument,publicURL} from './public-read.mjs';

const files=new Set([
  'index.html','app.js','icon.svg','tab.svg','browser.css','desktop.css','desktop.js','tab-session.js','visit-history.js','mobile.css','mobile.js','client.js','browser-page.js','preview-indexeddb.js',
  'source-documents.js','source-css.js','html-source.js','browser-youtube.js','browser-youtube-tools.js','youtube-history.js',
  'browser-mp4-client.js','assets/formats/LICENSE.txt',
  ...['languages','markdown','worker','syntax0','syntax1','syntax2','syntax3','syntax4'].map(s=>'assets/formats/'+s+'.js')
]);
const types={js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',txt:'text/plain'};

function json(res,status,value) {
  if(res.destroyed)return;
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(value));
}

async function input(req) {
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))
    throw new ReadError('JSON形式で指定してください。',415);
  const chunks=[];
  let size=0;
  for await(const chunk of req) {
    if((size+=chunk.length)>32768)throw new ReadError('リクエストが大きすぎます。',413);
    chunks.push(chunk);
  }
  let body;
  try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{}
  if(!body || !['html','css'].includes(body.kind))throw new ReadError('取得方法が不正です。');
  const css=body.kind==='css';
  const urls=css?body.value:[body.value];
  if(!Array.isArray(urls)||!urls.length||urls.length>3)throw new ReadError('URLの数が不正です。');
  urls.forEach(publicURL);
  return {css,urls};
}

// The application uses a same-origin POST so URLs stay out of access-log paths.
// Never infer client identity from arbitrary forwarded headers.
export function createApp(read=readDocument) {
  let active=0,period=0;
  const counts=new Map();
  function reserve(ip,n,css) {
    const minute=Math.floor(Date.now()/60000);
    if(period!==minute){period=minute;counts.clear()}
    const key=css?'css':'html',client=key+ip;
    const all=(counts.get(key)||0)+n,used=(counts.get(client)||0)+n;
    if(active+n>20||all>(css?360:120)||used>(css?180:60))
      throw new ReadError('取得が集中しています。少し待ってお試しください。',429);
    counts.set(key,all);
    counts.set(client,used);
    active+=n;
  }
  const server=http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    try{
      const path=req.url.split('?')[0];
      if(path==='/api/read'){
        if(req.method!=='POST')throw new ReadError('POSTのみ利用できます。',405);
        const origin=req.headers.origin,site=req.headers['sec-fetch-site'];
        if(!origin||!['https://'+req.headers.host,'http://'+req.headers.host].includes(origin)||
            (site&&site!=='same-origin')||(process.env.PUBLIC_ORIGIN&&origin!==process.env.PUBLIC_ORIGIN))
          throw new ReadError('このサイトからの取得のみ利用できます。',403);
        const {css,urls}=await input(req);
        reserve(req.socket.remoteAddress,urls.length,css);
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),22000);
        res.on('close',()=>controller.abort());
        try{
          const fetchOne=url=>read(url,css,controller.signal);
          const data=css?await Promise.all(urls.map(url=>fetchOne(url).catch(()=>null))):await fetchOne(urls[0]);
          json(res,200,data);
        } finally {
          active-=urls.length;
          clearTimeout(timer);
        }
        return;
      }
      if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return}
      const name=path==='/'?'index.html':path.slice(1);
      if(!files.has(name)){res.writeHead(404).end();return}
      let data=await readFile(new URL(name,import.meta.url));
      // Only this server implements the local POST endpoint. Raw files stay static.
      if(name==='index.html'){
        data=Buffer.from(data.toString('utf8').replace('data-reader="static"','data-reader="node"'));
      }
      res.writeHead(200,{'Content-Type':types[name.split('.').pop()]+'; charset=utf-8',
        'Content-Length':data.length,'Cache-Control':'no-cache'});
      res.end(data);
    }catch(error){
      if(error instanceof ReadError)json(res,error.status,{error:error.message});
      else if(error.name==='AbortError')json(res,504,{error:'取得がタイムアウトしました。'});
      else json(res,502,{error:'サイトに接続できませんでした。'});
    }
  });
  server.requestTimeout=15000;
  server.headersTimeout=10000;
  return server;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.PORT||3000);
  createApp().listen(port,'0.0.0.0',()=>console.log('Browser listening on port '+port));
}
