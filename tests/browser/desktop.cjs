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
      assert.equal(await page.isVisible('#runOnFetch'),false);
      assert.equal(await page.isVisible('#phoneEdit'),width<=700);
      assert.equal(await page.isVisible('#browseCompact'),false);
      assert.equal(await page.locator('#browsePanel').evaluate(el=>el.scrollWidth),width);
    };
    for(const w of [1440,1024,768,701,700,390,1280])await resize(w);
    assert.equal((await page.locator('.lb-address-row').boundingBox()).y,40);
    assert.ok((await page.locator('#browseTabs').boundingBox()).x<10);
    const bar=await page.locator('.lb-address-row').boundingBox();
    const search=await page.locator('#browseHomeSearch').boundingBox();
    assert.equal(bar.height,44);
    assert.equal((await page.locator('.lb-current-tab').boundingBox()).width,232);
    assert.deepEqual([search.y,search.width,search.height],[344,746,48]);
    assert.ok(await page.isVisible('#desktopStar'));
    await click('#desktopCustomize');
    assert.ok((await page.locator('#appearance').boundingBox()).x>800);
    assert.equal(await page.locator('.theme-choices button').count(),16);
    await click('[data-mode=dark]');
    assert.ok(await page.locator('body.night-mode').count());
    await click('[data-mode=device]');
    await click('#appearance input');
    assert.ok(await page.isHidden('#addShortcut'));
    await click('#appearance input');
    await click('[data-theme=mountain]');
    assert.equal(await page.getAttribute('#sourceGuide','data-background'),'mountain');
    await click('[data-theme=default]');await click('#appearanceClose');
    await page.locator('.tile-holder').first().hover();
    await page.locator('.edit-tile').first().click();
    await page.locator('.shortcut-form input').first().fill('YouTube test');
    await click('.shortcut-form button[type=submit]');
    assert.equal(await page.innerText('.custom-link'),'Y\nYouTube test');
    await click('#desktopCustomize');
    await page.getByRole('button',{name:'標準に戻す',exact:true}).click();
    await click('#appearanceClose');
    assert.equal(await page.locator('.custom-link').count(),0);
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
    await page.waitForSelector('#savedBar button');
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
    await click('#browseTabs');
    await page.fill('.tab-filter input','example.org');
    assert.equal(await page.locator('.recent-tabs .lb-tool-row:visible').count(),1);
    assert.equal(await page.locator('.lb-tab-cards .lb-tool-row:visible').count(),0);
    await page.keyboard.press('Enter');
    await page.getByRole('heading',{name:'Sample'}).waitFor();
    await click('#browseTabClose');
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
    // A short YouTube home page must fill the reader, even after rotating
    // an iPad. On phones the reserved toolbar inset should match the page.
    await click('.lb-home-links [data-site="https://www.youtube.com/"]');
    await page.waitForSelector('.lb-yt-empty');
    for(const [width,height] of [[1180,735],[820,1060],[390,844],[1366,900]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(h=>document.querySelector('#browsePanel').clientHeight===h,height);
      const layout=await page.evaluate(()=>{
        const reader=document.querySelector('#browseReader'),view=reader.querySelector('.lb-youtube');
        const style=getComputedStyle(reader);
        return {
          gap:reader.getBoundingClientRect().bottom-parseFloat(style.paddingBottom)-view.getBoundingClientRect().bottom,
          background:style.backgroundColor,video:getComputedStyle(view).backgroundColor
        };
      });
      assert.ok(layout.gap<=1,'Unfilled YouTube reader at '+width+'px: '+layout.gap+'px');
      assert.equal(layout.video,'rgb(15, 15, 15)');
      assert.equal(layout.background,layout.video);
    }
    console.log('PASS YouTube dark background fills landscape, portrait, phone and desktop readers');
    assert.deepEqual(errors,[]);
    console.log('PASS Windows frame, options, shortcuts, bookmark, suggestions, tab previews and compact handoff');
  }finally{await browser.close();app.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
