// Local fixtures only. Verify the same live session survives the compact breakpoint.
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {chromium}=require('playwright');
(async()=>{
  const {createApp}=await import('../../server.mjs');
  const app=createApp(async url=>({
    base:url,host:'example.org',mime:'text/html',
    html:'<title>Example page</title><h1>Sample</h1>'
  }));
  const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined});
  try{
    app.listen(0,'127.0.0.1');
    await once(app,'listening');
    const base='http://127.0.0.1:'+app.address().port;
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4500);
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base);
    await page.waitForSelector('#desktopBrand');
    const click=sel=>page.click(sel);
    const resize=async width=>{
      await page.setViewportSize({width,height:820});
      await page.waitForFunction(w=>document.querySelector('#browseTabs').parentElement.matches(w>700?'.lb-tabs':'.lb-window-actions'),width);
      assert.equal(await page.isVisible('#desktopBrand'),width>700);
      assert.equal(await page.isVisible('#runOnFetch'),width<=700);
      assert.equal(await page.isVisible('#browseCompact'),false);
      assert.equal(await page.locator('#browsePanel').evaluate(el=>el.scrollWidth),width);
    };
    for(const w of [1440,1024,768,701,700,390,1280])await resize(w);
    assert.equal((await page.locator('.lb-address-row').boundingBox()).y,41);
    assert.ok((await page.locator('#browseTabs').boundingBox()).x<10);
    await click('#desktopCustomize');
    await click('[data-theme=mountain]');
    assert.equal(await page.getAttribute('#sourceGuide','data-background'),'mountain');
    await click('#desktopCustomize');await click('[data-theme=default]');
    await click('#addShortcut');
    await page.fill('.shortcut-form input:first-of-type >> nth=0','Example');
    await page.locator('.shortcut-form input').last().fill('example.org');
    await click('.shortcut-form button[type=submit]');
    await click('#desktopOptions');
    await page.uncheck('#runOnFetch');
    await page.keyboard.press('Escape');
    await click('.custom-link');
    await page.getByRole('heading',{name:'Sample'}).waitFor();
    await click('#desktopStar');
    assert.equal(await page.getAttribute('#desktopStar','aria-pressed'),'true');
    await click('#browseNew');
    await page.fill('#browseAddress','examp');
    await page.waitForSelector('#addressChoices button');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.inputValue('#browseAddress'),'https://example.org/');
    await page.keyboard.press('Escape');
    await page.hover('.lb-other-tab');
    await page.waitForSelector('#tabHover canvas');
    await page.click('.lb-other-tab',{button:'right'});
    await page.getByRole('button',{name:'固定',exact:true}).click();
    await page.waitForSelector('.lb-other-tab.pinned');
    await page.click('.lb-other-tab',{button:'middle'});
    assert.equal(await page.innerText('#browseTabs'),'1');
    await page.emulateMedia({colorScheme:'dark'});
    await resize(768);
    for(let i=0;i<12;i++)await click('#browseNew');
    assert.equal(await page.innerText('#browseTabs'),'13');
    const active=await page.locator('.lb-current-tab').boundingBox();
    assert.ok(active.x>=35&&active.x+active.width<640);
    await resize(390);
    assert.equal(await page.isChecked('#runOnFetch'),false);
    await resize(768);
    assert.equal(await page.innerText('#browseTabs'),'13');
    assert.deepEqual(errors,[]);
    console.log('PASS Windows frame, options, shortcuts, bookmark, suggestions, tab previews and compact handoff');
  }finally{await browser.close();app.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
