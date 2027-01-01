import {resolve4} from 'node:dns/promises';
import {isIPv4, BlockList} from 'node:net';
import https from 'node:https';
import {createBrotliDecompress, createGunzip, createInflate} from 'node:zlib';
import {pipeline} from 'node:stream/promises';
import {Writable} from 'node:stream';

export class ReadError extends Error {
  constructor(message, status=400) {
    super(message);
    this.status=status;
  }
}

const reserved = new BlockList();
for (const range of [
  '0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16',
  '172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.31.196.0/24',
  '192.52.193.0/24','192.88.99.0/24','192.168.0.0/16','192.175.48.0/24',
  '198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3',
  '168.63.129.16/32'
]) {
  const [ip,bits]=range.split('/');
  reserved.addSubnet(ip,Number(bits));
}

export function publicURL(input) {
  const invalid=()=>{throw new ReadError('公開サイトのHTTPS URLを指定してください。')};
  if (typeof input!=='string' || input.length>4096 ||
      !/^https:\/\/[^/?#@]+(?:[/?#]|$)/i.test(input) || /[\s\\\x00-\x1f\x7f]/.test(input)) invalid();
  let url;
  try {url=new URL(input)} catch {invalid()}
  const host=url.hostname;
  if (url.protocol!=='https:' || url.port || url.username || url.password ||
      host.length>253 || !/\.(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(host) ||
      host.split('.').some(label=>!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
      /\.(?:local|localhost|internal|intranet|arpa|invalid|test|onion|lan|home|corp|localdomain)$/.test(host))
    invalid();
  url.hash='';
  return url;
}

export async function publicAddress(host,resolve=resolve4) {
  // An absolute DNS query avoids applying local search suffixes. Use only the
  // checked IPv4 address for the connection, preserving the real TLS name.
  const addresses=await resolve(host+'.');
  if (!addresses.length || addresses.some(ip=>!isIPv4(ip)||reserved.check(ip)))
    throw new ReadError('公開サイトのアドレスを確認できませんでした。');
  return addresses[0];
}

function request(url,address,css,signal) {
  return new Promise((resolve,reject)=>{
    const req=https.get({
      hostname:address, family:4, port:443, servername:url.hostname,
      agent:false, rejectUnauthorized:true, signal, path:url.pathname+url.search,
      headers:{
        Host:url.hostname, Accept:css?'text/css':'text/html,application/xhtml+xml,text/plain;q=0.8',
        'Accept-Language':'ja,en;q=0.6', 'Accept-Encoding':'gzip, deflate, br',
        'User-Agent':'Browser/1.0 (public document reader)'
      }
    },resolve);
    req.on('error',reject);
  });
}

async function readBytes(res,limit,signal) {
  const encoding=(res.headers['content-encoding']||'identity').toLowerCase();
  const inflate=new Map([['gzip',createGunzip],['br',createBrotliDecompress],['deflate',createInflate]]).get(encoding);
  if (!inflate && encoding!=='identity') throw new ReadError('未対応の圧縮形式です。');
  let size=0;
  const chunks=[];
  const writer=new Writable({write(chunk,_,callback){
    size+=chunk.length;
    if (size>limit) return callback(new ReadError('取得するファイルが大きすぎます。',413));
    chunks.push(chunk);
    callback();
  }});
  await pipeline(res,...(inflate?[inflate()]:[]),writer,{signal});
  return Buffer.concat(chunks,size);
}

function decode(data,type) {
  const bom=data[0]===255&&data[1]===254?'utf-16le':data[0]===254&&data[1]===255?'utf-16be':
    data.subarray(0,3).toString('hex')==='efbbbf'?'utf-8':null;
  const header=/charset\s*=\s*["']?([\w.-]+)/i.exec(type)?.[1];
  const meta=/(?:<meta\b[^>]*?charset\s*=|<\?xml\b[^>]*?encoding\s*=|@charset)\s*["']?([\w.-]+)/i
    .exec(data.subarray(0,2048).toString('latin1'))?.[1];
  for(const name of [bom,header,meta]) {
    if(name)try{return new TextDecoder(name).decode(data)}catch{}
  }
  return new TextDecoder().decode(data);
}

const textType=/^(?:text\/[a-z0-9.+_-]+|application\/(?:[a-z0-9._-]+\+(?:json|xml)|json|xml|(?:x-)?(?:javascript|ecmascript|typescript|yaml|toml|ndjson|python|ruby|php|sh|sql|graphql|httpd-php|tex|latex|markdown|jsonlines))|image\/svg\+xml)$/;
export async function readDocument(input,css,signal,{resolve,send=request}={}) {
  const seen=new Set();
  let url=publicURL(input);
  for(let step=0;step<=(css?2:4);step++) {
    if(seen.has(url.href))break;
    seen.add(url.href);
    signal.throwIfAborted();
    const address=await publicAddress(url.hostname,resolve);
    signal.throwIfAborted();
    const res=await send(url,address,css,signal);
    try {
      const status=res.statusCode;
      if ([301,302,303,307,308].includes(status)) {
        const location=res.headers.location;
        if(!location)throw new ReadError('転送先がありません。');
        url=publicURL(new URL(location,url).href);
        continue;
      }
      if(status<200||status>=300)throw new ReadError('取得先が HTTP '+status+' を返しました。',502);
      const type=res.headers['content-type']||'';
      const mime=type.split(';')[0].trim().toLowerCase();
      if(css?mime!=='text/css':!textType.test(mime))
        throw new ReadError('HTML形式またはテキスト形式のページを指定してください。',415);
      const data=await readBytes(res,css?2*1024**2:12*1024**2,signal);
      const html=decode(data,type);
      if(html.includes('\0'))throw new ReadError('バイナリファイルは表示できません。');
      if(!css&&!html.trim())throw new ReadError('HTMLが空です。',502);
      const base=url.origin+url.pathname;
      return css?{base,css:html}:{host:url.hostname,base,html,mime};
    } finally {res.destroy()}
  }
  throw new ReadError('ページの転送が多すぎます。最終ページのURLを指定してください。');
}
