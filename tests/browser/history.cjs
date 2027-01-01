// Exercise real IndexedDB across two browser processes with one disposable profile.
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {mkdtemp,rm}=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {chromium}=require('playwright');
(async()=>{
  const {createApp}=await import('../../server.mjs');
  const app=createApp(async url=>({
    base:url,host:'example.org',mime:'text/html',
    html:'<title>Fixture '+new URL(url).pathname+'</title><h1>History fixture</h1>'
  }));
  const profile=await mkdtemp(path.join(os.tmpdir(),'visit-test-'));
  let context,page;
  const errors=[];
  try{
    app.listen(0,'127.0.0.1');
    await once(app,'listening');
    const base='http://127.0.0.1:'+app.address().port;
    async function start(width){
      context=await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROME_EXECUTABLE||undefined,viewport:{width,height:820}});
      page=context.pages()[0]||await context.newPage();
      page.setDefaultTimeout(6000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      await page.goto(base);
      await page.waitForSelector('#browseAddress');
    }
    const visit=async endpoint=>{
      await page.fill('#browseAddress','example.org/'+endpoint);
      await page.press('#browseAddress','Enter');
      await page.waitForSelector('#browseReader h1');
    };
    const history=async()=>{
      await page.click(page.viewportSize().width<=700?'#phoneMenu':'#browseTools');
      await page.locator('#browseSheet').getByRole('button',{name:'履歴',exact:true}).click();
      await page.waitForSelector('#browseSheet input[type=search]');
      await page.waitForFunction(()=>!document.querySelector('#browseSheet [role=status]').textContent.includes('読み込み中'));
      return page.locator('#browseSheet .lb-tool-row');
    };
    await start(1180);
    await page.click('#desktopOptions');
    await page.uncheck('#runOnFetch');
    await page.keyboard.press('Escape');
    await visit('oldest');
    await visit('gallery');
    // Two pages plus 98 fragment navigations fill all 100 slots.
    await page.evaluate(()=>{
      const address=document.getElementById('browseAddress');
      for(let i=0;i<98;i++){
        address.value='https://example.org/gallery#picture-'+i;
        address.form.requestSubmit();
      }
    });
    const stored=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
      const request=indexedDB.open('browser.visits');
      request.onsuccess=()=>{
        const db=request.result;
        const rows=db.transaction('visits').objectStore('visits').getAll();
        rows.onsuccess=()=>{resolve(rows.result.map(item=>item.url));db.close();};
        rows.onerror=()=>reject(rows.error);
      };
      request.onerror=()=>reject(request.error);
    }));
    const full=await stored();
    assert.equal(full.length,100);
    assert.equal(full[0],'https://example.org/oldest');
    await visit('latest');
    let rows=await history();
    assert.match(await rows.first().innerText(),/Fixture \/latest/);
    await page.click('#browseDone');
    await visit('excluded?access_token=demo');
    await page.click('#browseTools');await page.click('#desktopPrivate');
    await visit('private-only');
    await context.close();context=null;
    await start(390);
    rows=await history();
    assert.equal(await rows.count(),100);
    assert.match(await rows.first().innerText(),/example.org\/latest/);
    assert.deepEqual(await stored(),[...full.slice(1),'https://example.org/latest']);
    assert.doesNotMatch(await page.innerText('#browseSheet'),/oldest|private-only|excluded/);
    await page.fill('#browseSheet input[type=search]','/latest');
    assert.equal(await page.locator('#browseSheet .lb-tool-row:visible').count(),1);
    const latest=rows.filter({hasText:'example.org/latest'});
    await latest.locator('.lb-tool-x').click();
    await latest.waitFor({state:'detached'});
    await page.reload();
    rows=await history();
    assert.equal(await rows.count(),99);
    assert.deepEqual(await stored(),full.slice(1));
    await page.fill('#browseSheet input[type=search]','/latest');
    await page.getByText('一致する履歴はありません。',{exact:true}).waitFor();
    await page.fill('#browseSheet input[type=search]','#picture-97');
    await page.locator('#browseSheet .lb-tool-name:visible').click();
    await page.waitForSelector('#browseReader h1');
    assert.equal(await page.inputValue('#browseAddress'),'https://example.org/gallery#picture-97');
    await page.click('#phoneMenu');await page.click('#phoneSettings');
    await page.getByRole('button',{name:'履歴と一時キャッシュを消去',exact:true}).click();
    await page.getByText('履歴と一時キャッシュを消去しました。',{exact:true}).waitFor();
    await page.reload();
    await page.waitForSelector('#browseReader h1');
    assert.equal(await page.inputValue('#browseAddress'),'https://example.org/gallery#picture-97');
    await page.click('#phoneMenu');await page.click('#phoneNew');
    assert.equal(await (await history()).count(),0);
    assert.deepEqual(await stored(),[]);
    assert.deepEqual(errors,[]);
    console.log('PASS persistent browsing history, restart, 100-visit eviction, private tabs, individual and bulk deletion');
  }finally{
    if(context)await context.close();
    app.close();
    await rm(profile,{recursive:true,force:true,maxRetries:3});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
