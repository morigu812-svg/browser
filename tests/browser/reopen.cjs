// A previously used outer tab may still have a sessionStorage copy when
// the user navigates back to the app after closing other windows.
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {mkdtemp,rm}=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const {createApp}=await import('../../server.mjs');
  const app=createApp(async url=>({
    base:url,host:'example.org',mime:'text/html',
    html:'<title>'+new URL(url).pathname+'</title><h1>'+new URL(url).pathname+'</h1>'
  }));
  const dir=await mkdtemp(path.join(os.tmpdir(),'restore-windows-'));
  let context;
  const errors=[];
  try{
    app.listen(0,'127.0.0.1');await once(app,'listening');
    const base='http://127.0.0.1:'+app.address().port;
    const launch=async width=>{
      context=await chromium.launchPersistentContext(dir,{
        executablePath:process.env.CHROME_EXECUTABLE||undefined,viewport:{width,height:840}
      });
      context.setDefaultTimeout(5500);
      context.on('weberror',e=>errors.push(e.error().message));
      await context.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
      return context.pages()[0]||context.newPage();
    };
    const open=async p=>{
      await p.goto(base);await p.waitForSelector('#browsePanel[open]');
    };
    const visit=async(p,name)=>{
      await p.fill('#browseAddress','example.org/'+name);
      await p.press('#browseAddress','Enter');
      await p.getByRole('heading',{name:'/'+name,exact:true}).waitFor();
    };
    const urls=p=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('browser.tabs.v1')).tabs
      .map(t=>t.history[t.position].url).sort());
    const first=await launch(1200);
    await open(first);
    await first.click('#desktopOptions');await first.uncheck('#runOnFetch');
    await first.keyboard.press('Escape');
    await visit(first,'one');
    await first.click('#browseNew');await visit(first,'two');
    const second=await context.newPage();
    await open(second);
    assert.equal(await second.inputValue('#browseAddress'),'');
    await second.goto(base+'/icon.svg');
    await first.close();
    await open(second);
    assert.equal(await second.textContent('#browseTabs'),'2');
    assert.equal(await second.inputValue('#browseAddress'),'https://example.org/two');
    await second.click('#browseNew');await visit(second,'three');
    const third=await context.newPage();
    await open(third);await visit(third,'four');
    await third.close();
    // An ordinary refresh keeps this window independent.
    await second.reload();await second.waitForSelector('#browsePanel[open]');
    assert.equal(await second.textContent('#browseTabs'),'3');
    await second.goto(base+'/icon.svg');await open(second);
    const expected=['one','two','three','four'].map(s=>'https://example.org/'+s).sort();
    assert.deepEqual(await urls(second),expected);
    // A window can return to the app after another window has already
    // restored its saved tabs. Its old session copy must not duplicate them.
    await second.goto(base+'/icon.svg');
    const owner=await context.newPage();
    await open(owner);
    assert.deepEqual(await urls(owner),expected);
    await open(second);
    assert.equal(await second.textContent('#browseTabs'),'1');
    assert.equal(await second.inputValue('#browseAddress'),'');
    await context.close();context=null;
    const phone=await launch(390);
    await open(phone);await phone.waitForSelector('#browseReader h1');
    assert.deepEqual(await urls(phone),expected);
    await phone.click('#phoneMenu');await phone.click('#phoneTabs');
    assert.equal(await phone.locator('.lb-tab-cards .lb-tool-row:visible').count(),4);
    assert.deepEqual(errors,[]);
    console.log('PASS reopen from an existing window, merge once and restart with four normal tabs');
  }finally{
    if(context)await context.close();
    app.close();
    await rm(dir,{recursive:true,force:true,maxRetries:3});
  }
})().catch(e=>{console.error(e);process.exitCode=1});
