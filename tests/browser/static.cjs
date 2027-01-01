// Mount under a project subdirectory, with no Node endpoint or app login.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const origin='https://kazubrowser.onrender.com';
const site=origin+'/browser/';
const service='https://script.google.com';
const sandbox='https://test-script.googleusercontent.com';
const rpc=`<script>
  const google={script:{run:{withSuccessHandler(done){return {
    withFailureHandler(fail){return {browserPublicRead(kind,value){window.testCall(kind,value).then(done,e=>fail({message:e.message}))}}}
  }}}}};
</script>`;
const bridge=process.env.GAS_BRIDGE_FIXTURE?fs.readFileSync(process.env.GAS_BRIDGE_FIXTURE,'utf8'):`<script>
  window.addEventListener('message',event=>{
    if(event.origin!=='${origin}'||event.source!==window.top)return;
    const {type,id,kind,value}=event.data;
    if(type!=='BROWSER_PUBLIC_READ')return;
    const reply=data=>window.top.postMessage({type:'BROWSER_PUBLIC_REPLY',id,...data},event.origin);
    google.script.run.withSuccessHandler(result=>reply({result})).withFailureHandler(error=>reply({error:error.message})).browserPublicRead(kind,value);
  });
  window.top.postMessage({type:'BROWSER_PUBLIC_READY'},'${origin}');
</script>`;
async function run(browser,connected){
  const page=await browser.newPage({viewport:{width:connected?1100:390,height:840}});
  const requests=[],problems=[];
  const host=connected?origin:'https://morigu812-svg.github.io';
  const entry=host+'/browser/';
  page.setDefaultTimeout(6500);
  page.on('pageerror',e=>problems.push(e.message));
  await page.exposeFunction('testCall',(kind,value)=>{
    requests.push({kind,value});
    if(kind==='css')return value.map(base=>({css:'h1{color:rgb(10,20,30)}',base}));
    const u=new URL(value);
    if(u.hostname==='search.yahoo.co.jp')return {host:u.hostname,base:u.origin+u.pathname,html:'<div id="web"><ol><li><a href="https://example.org/page">静的版の検索結果</a><p>テスト</p></li></ol></div>'};
    return {host:u.hostname,base:value,html:'<link rel="stylesheet" href="main.css"><h1>公開ページ</h1>'};
  });
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    const serve=body=>r.fulfill({body,contentType:'text/html; charset=utf-8'});
    if(u.origin===host){
      if(!u.pathname.startsWith('/browser/')||u.pathname.includes('/api/')||r.request().method()!=='GET'){
        problems.push(u.pathname);return r.abort();
      }
      const file=path.join(root,u.pathname.slice('/browser/'.length)||'index.html');
      if(!fs.existsSync(file)){problems.push(u.pathname);return r.abort()}
      return r.fulfill({path:file});
    }
    if(u.origin===service){
      if(!connected)problems.push("GAS attempted outside the registered origin");
      assert.equal(u.searchParams.get('mode'),'bridge');
      assert.equal(u.searchParams.get('browser'),'public');
      return serve('<iframe src="'+sandbox+'/bridge"></iframe>');
    }
    if(u.origin===sandbox)return serve(rpc+bridge);
    if(u.href==='https://example.org/direct')return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/html',body:'<h1>直接取得</h1>'});
    if(u.hostname==='search.yahoo.co.jp'&&r.request().isNavigationRequest())return serve('検索サイト');
    if(u.hostname==='example.org'&&r.request().isNavigationRequest())return serve('元サイト');
    return r.abort();
  });
  await page.goto(entry);
  await page.waitForSelector('#browseAddress');
  if(await page.isVisible('#desktopOptions'))await page.click('#desktopOptions');
  else await page.click('#phoneEdit');
  await page.uncheck('#runOnFetch');
  if(await page.isVisible('#browseDone'))await page.click('#browseDone');
  const visit=async value=>{
    await page.fill('#browseAddress',value);
    await page.press('#browseAddress','Enter');
  };
  if(connected){
    await visit('静的 サイト');
    await page.getByText('静的版の検索結果',{exact:true}).click();
    const heading=page.getByRole('heading',{name:'公開ページ'});
    await heading.waitFor();
    assert.equal(await heading.evaluate(el=>getComputedStyle(el).color),'rgb(10, 20, 30)');
    assert.equal(new URL(requests[0].value).searchParams.get('p'),'静的 サイト');
    assert.deepEqual(requests.map(x=>x.kind),['html','html','css']);
    assert.equal(page.url(),site);
    await page.click('#browseNew');
    assert.equal(await page.innerText('#browseTabs'),'2');
    await page.setInputFiles('#sourceFile',{name:'doc.md',mimeType:'text/markdown',buffer:Buffer.from('# 見出し')});
    await page.locator('#browseReader').getByText('見出し',{exact:true}).waitFor();
    await page.reload();
    await page.waitForSelector('#sourceGuide');
    assert.equal(await page.textContent('#browseTabs'),'2');
    assert.equal(await page.inputValue('#browseAddress'),'');
    assert.doesNotMatch(await page.evaluate(()=>sessionStorage.getItem('browser.tabs.v1')),/doc\.md|見出し/);
    assert.equal(requests.length,3);
    await page.click('.lb-other-tab');
    await heading.waitFor();
    await page.reload();
    await heading.waitFor();
    assert.equal(await page.inputValue('#browseAddress'),'https://example.org/page');
    assert.equal(await page.textContent('#browseTabs'),'2');
    assert.deepEqual(requests.slice(3).map(x=>x.kind),['html','css','html','css']);
  }else{
    await visit('example.org/direct');
    await page.getByRole('heading',{name:'直接取得'}).waitFor();
    await visit('example.org/other');
    await page.waitForSelector('#browseDirect');
    await page.click('#browseDirect');
    await page.waitForURL('https://example.org/other');
    await page.goto(entry);
    await page.waitForSelector('#browseAddress');
    await page.waitForFunction(()=>!document.querySelector('iframe'));
    await visit('テスト');
    await page.waitForURL('https://search.yahoo.co.jp/search?*');
    assert.equal(new URL(page.url()).searchParams.get('p'),'テスト');
    assert.deepEqual(requests,[]);
  }
  assert.deepEqual(problems,[]);
  await page.close();
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined});
 try{
  await run(browser,true);
  await run(browser,false);
  console.log('PASS static subdirectory, GAS iframe, HTML, CSS, search, local Markdown and direct fallback');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
