// Exercise the outer page's reload, not the simulated browser's refresh button.
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {chromium}=require('playwright');
(async()=>{
  const {createApp}=await import('../../server.mjs');
  const requests=[],errors=[];
  const app=createApp(async url=>{
    const path=new URL(url).pathname;
    requests.push(path);
    return {base:url,host:'example.org',mime:'text/html',
      html:'<title>Tab '+path+'</title><h1>'+path+'</h1><p style="height:2400px">Example</p>'};
  });
  const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined});
  try{
    app.listen(0,'127.0.0.1');await once(app,'listening');
    const base='http://127.0.0.1:'+app.address().port;
    const context=await browser.newContext({viewport:{width:1180,height:820}});
    await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    let p=await context.newPage();
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base);
    await p.click('#desktopOptions');await p.uncheck('#runOnFetch');await p.keyboard.press('Escape');
    const heading=path=>p.getByRole('heading',{name:path,exact:true}).waitFor();
    const visit=async path=>{
      await p.fill('#browseAddress','example.org'+path);
      await p.press('#browseAddress','Enter');
      await heading(path.split('?')[0]);
    };
    const snapshot=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('browser.tabs.v1')));
    const reload=async(path,count)=>{
      requests.length=0;
      await p.reload();await heading(path);
      assert.equal(await p.inputValue('#browseAddress'),'https://example.org'+path);
      assert.equal(await p.textContent('#browseTabs'),String(count));
      assert.deepEqual(requests,[path]);
    };
    await visit('/one');await visit('/next');
    await p.click('#browsePrev');await heading('/one');
    await p.click('#browseNew');await visit('/two');
    await p.click('.lb-current-tab',{button:'right'});
    await p.getByRole('button',{name:'固定',exact:true}).click();
    await p.click('#browseNew');await visit('/closed');await p.click('#browseTabClose');
    await p.click('.lb-other-tab.pinned');await heading('/two');
    await p.click('#browseTools');await p.click('#desktopPrivate');await visit('/secret');
    await reload('/two',2);
    const state=await snapshot();
    assert.deepEqual(state.tabs.map(t=>t.title),['Tab /two','Tab /one']);
    assert.doesNotMatch(JSON.stringify(state),/secret|closed/);
    assert.ok(await p.locator('#browseStrip > .lb-current-tab.pinned:first-child').count());
    await p.click('.lb-other-tab');await heading('/one');
    assert.ok(await p.isEnabled('#browseNext'));
    await p.locator('#browseReader').evaluate(el=>{el.scrollTop=280});
    await reload('/one',2);
    await p.waitForFunction(()=>document.getElementById('browseReader').scrollTop===280);
    await p.click('#browseNext');await heading('/next');
    // Normal history should not get new visits from selecting restored tabs.
    await p.click('#browseTools');await p.getByRole('button',{name:'履歴',exact:true}).click();
    await p.waitForFunction(()=>document.querySelectorAll('#browseSheet .lb-tool-row').length===4);
    await p.click('#browseDone');
    const other=await context.newPage();
    await other.goto(base);await other.waitForSelector('#browsePanel[open]');
    assert.equal(await other.textContent('#browseTabs'),'1');
    assert.equal(await other.inputValue('#browseAddress'),'');
    await other.close();
    await p.setViewportSize({width:390,height:840});
    await p.click('#phoneMenu');await p.click('#phoneNew');
    await visit('/sensitive?access_token=redacted');
    await visit('/mobile');
    await reload('/mobile',3);
    assert.doesNotMatch(JSON.stringify(await snapshot()),/sensitive|redacted/);
    await p.click('#phoneMenu');await p.click('#phoneTabs');
    const cards=p.locator('.lb-tab-cards .lb-tool-row:visible');
    assert.equal(await cards.count(),3);
    await cards.filter({hasText:'Tab /two'}).locator('.lb-tool-name').click();
    await heading('/two');
    await reload('/two',3);
    const reopen=async()=>{
      await p.close();
      p=await context.newPage();
      p.setDefaultTimeout(6000);
      p.on('pageerror',e=>errors.push(e.message));
      requests.length=0;
      await p.goto(base);
      await p.waitForSelector('#browsePanel[open]');
    };
    await reopen();
    await heading('/two');
    assert.equal(await p.textContent('#browseTabs'),'3');
    assert.deepEqual(requests,['/two']);
    assert.doesNotMatch(JSON.stringify(await snapshot()),/sensitive|redacted|closed|secret/);
    // A second window owns its tabs until closed. On the next cold start
    // both closed windows should come back exactly once.
    const second=await context.newPage();
    await second.goto(base);await second.waitForSelector('#browsePanel[open]');
    assert.equal(await second.inputValue('#browseAddress'),'');
    await second.fill('#browseAddress','example.org/separate');
    await second.press('#browseAddress','Enter');
    await second.waitForSelector('#browseReader h1');
    await second.close();
    await reopen();
    await p.waitForSelector('#browseReader h1');
    assert.equal(await p.textContent('#browseTabs'),'4');
    assert.equal(requests.length,1);
    assert.deepEqual((await snapshot()).tabs.map(t=>t.title).sort(),['Tab /mobile','Tab /next','Tab /separate','Tab /two']);
    await reopen();
    await p.waitForSelector('#browseReader h1');
    assert.equal(await p.textContent('#browseTabs'),'4');
    await p.setViewportSize({width:1180,height:820});
    for(let n=0;n<4;n++){
      await p.click('.lb-current-tab',{button:'right'});
      await p.getByRole('button',{name:'タブを閉じる',exact:true}).click();
    }
    await reopen();
    assert.equal(await p.textContent('#browseTabs'),'1');
    assert.equal(await p.inputValue('#browseAddress'),'');
    assert.deepEqual(requests,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS restart, merged windows, reload, lazy restore, pinning, back/forward, scroll, private and closed tabs, mobile and window isolation');
  }finally{await browser.close();app.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
