import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {gzipSync} from 'node:zlib';
import {once} from 'node:events';
import {readDocument,publicAddress,publicURL} from '../public-read.mjs';
import {createApp} from '../server.mjs';

test('HTTPS only, no credentials, local suffixes or numeric hosts',()=>{
  for(const url of ['http://example.org','https://user:pw@example.org/','https://127.0.0.1',
    'https://0x7f000001','https://[::1]/','https://localhost','https://example.internal',
    'https://a.test','file:///etc/hosts','https://example.org:8443/','https://example.org\\@host.net/'])
    assert.throws(()=>publicURL(url),url);
  assert.equal(publicURL('https://example.org:443/a?q=2#private').href,'https://example.org/a?q=2');
});

test('private, reserved, metadata and mixed DNS results are rejected',async()=>{
  for(const ip of ['0.0.0.0','127.0.0.1','169.254.169.254','10.1.1.1','172.31.0.1',
    '192.168.0.8','100.64.0.1','198.18.0.1','168.63.129.16','::1','224.0.0.1','255.255.255.255'])
    await assert.rejects(publicAddress('example.org',async()=>['93.184.216.34',ip]));
});

function reply(statusCode,headers,content=''){
  return Object.assign(Readable.from([Buffer.from(content)]),{statusCode,headers});
}
const signal=new AbortController().signal;
test('a redirect must also pass DNS validation before connecting',async()=>{
  let calls=0;
  await assert.rejects(readDocument('https://example.org/',false,signal,{
    resolve:async host=>[host==='example.org.'?'93.184.216.34':'127.0.0.1'],
    send:async(url,ip)=>{
      assert.equal(ip,'93.184.216.34');calls++;
      return reply(302,{location:'https://redirect.example.org/path'});
    }
  }),/公開サイト/);
  assert.equal(calls,1);
});
test('relative redirects, gzip, Japanese characters, query isolation and CSS',async()=>{
  const resolve=async()=>['93.184.216.34'];
  const send=async url=>url.pathname==='/a/b'?reply(301,{location:'../jp?q=1'}):
    reply(200,{'content-type':'text/html; charset=Shift_JIS','content-encoding':'gzip'},
      gzipSync(Buffer.from([0x83,0x65,0x83,0x58,0x83,0x67])));
  const page=await readDocument('https://example.org/a/b',false,signal,{resolve,send});
  assert.deepEqual(page,{base:'https://example.org/jp',host:'example.org',mime:'text/html',html:'テスト'});
  await assert.rejects(readDocument('https://example.org/',true,signal,{resolve,send}),/HTML形式/);
  const sheet=await readDocument('https://example.org/1.css',true,signal,{resolve,
    send:async()=>reply(200,{'content-type':'text/css'},'a{color:red}')});
  assert.equal(sheet.css,'a{color:red}');
});
test('binary and oversized responses rejected after decompression',async()=>{
  for(const bytes of [Buffer.from([97,0,97]),Buffer.alloc(2097153,65)]){
    await assert.rejects(readDocument('https://example.org/',true,signal,{
      resolve:async()=>['93.184.216.34'],
      send:async()=>reply(200,{'content-type':'text/css','content-encoding':'gzip'},gzipSync(bytes))
    }),/バイナリ|大きすぎ/);
  }
});
test('standalone HTTP, public assets, POST boundary, incomplete CSS and throttling',async t=>{
  let reads=0;
  const app=createApp(async (url,css)=>{
    reads++;
    if(url.endsWith('fail'))throw Error();
    return css?{base:url,css:'.a{}'}:{base:url,html:'<h1>OK</h1>'};
  });
  app.listen(0,'127.0.0.1');
  await once(app,'listening');
  t.after(()=>app.close());
  const origin='http://127.0.0.1:'+app.address().port;
  const request=(value,from=origin,kind='html')=>fetch(origin+'/api/read',{
    method:'POST',headers:{origin:from,'content-type':'application/json'},body:JSON.stringify({kind,value})});
  const sample='https://example.org/';
  assert.match(await (await fetch(origin)).text(),/data-reader="node"/);
  assert.equal((await fetch(origin+'/server.mjs')).status,404);
  assert.equal((await fetch(origin+'/api/read')).status,405);
  assert.equal((await request(sample,'null')).status,403);
  assert.equal((await request(sample,'https://elsewhere.example.org')).status,403);
  assert.equal((await request('https://127.0.0.1/')).status,400);
  assert.equal((await request(Array(4).fill(sample),origin,'css')).status,400);
  assert.equal(reads,0);
  const res=await request(sample);
  assert.equal((await res.json()).html,'<h1>OK</h1>');
  assert.equal(res.headers.get('cache-control'),'no-store');
  assert.equal(res.headers.get('access-control-allow-origin'),null);
  const css=await request([sample,sample+'fail'],origin,'css');
  assert.deepEqual(await css.json(),[{base:sample,css:'.a{}'},null]);
  for(let i=0;i<61;i++)await (await request(sample)).text();
  assert.equal((await request(sample)).status,429);
});
