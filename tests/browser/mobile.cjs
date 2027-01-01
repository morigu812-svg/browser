// Touch-sized viewports and local fixtures. No external sites or microphone access.
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {chromium}=require('playwright');
(async()=>{
  const {createApp}=await import('../../server.mjs');
  const app=createApp(async url=>({base:url,host:'example.org',mime:'text/html',
    html:'<title>Example</title><h1>Mobile test</h1><a href="/two">Second</a>'}));
  const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||undefined});
  try{
    app.listen(0,'127.0.0.1');await once(app,'listening');
    const base='http://127.0.0.1:'+app.address().port;
    for(const [width,height] of [[320,568],[390,844],[430,932],[700,540]]){
      const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,
        colorScheme:width===430?'dark':'light',reducedMotion:width===320?'reduce':'no-preference'});
      page.setDefaultTimeout(4500);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      await page.goto(base);
      const tap=id=>page.tap('#'+id);
      const box=selector=>page.locator(selector).boundingBox();
      const overview=async()=>{await tap('phoneMenu');await tap('phoneTabs');};
      await page.waitForSelector('#phoneMenu');
      assert.equal(await page.isVisible('.lb-tabs'),false);
      assert.equal(await page.isVisible('#browseHomeSearch'),false);
      assert.equal(await page.isVisible('#browseSubmit'),false);
      assert.equal(await page.isVisible('#phoneCancel'),false);
      assert.equal(await page.isVisible('#browseMore'),false);
      const favorites=await page.locator('.lb-home-links [data-site]').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON()));
      assert.equal(favorites.length,4);
      for(const rect of favorites){
        assert.ok(rect.width>60&&rect.x>=0&&rect.right<=width);
        assert.equal(rect.y,favorites[0].y);
      }
      await tap('phoneEdit');
      await page.uncheck('#runOnFetch');
      await page.getByLabel('背景画像',{exact:true}).uncheck();
      await tap('browseDone');
      assert.ok(await page.isVisible('#sourceGuide.phone-plain'));
      await page.fill('#browseAddress','example.org/test');
      assert.equal(await page.isVisible('#phoneMenu'),false);
      await tap('phoneCancel');
      assert.equal(await page.inputValue('#browseAddress'),'');
      await page.fill('#browseAddress','example.org/test');
      await tap('browseSubmit');
      await page.waitForSelector('#browseReader h1');
      await tap('browseMore');
      assert.ok(await page.isVisible('#toggleSource'));
      await tap('browseMore');
      await tap('phoneMenu');
      const menu=await box('#browseShelf');
      assert.ok(menu.x>0&&menu.x+menu.width<=width&&menu.y>0&&menu.y+menu.height<=height);
      await tap('phoneBookmark');
      await tap('phoneMenu');await tap('phoneNew');
      await page.waitForSelector('.lb-home-main .phone-mark');
      await overview();
      const cards=page.locator('.lb-tab-cards .lb-tool-row:visible');
      assert.equal(await cards.count(),2);
      await page.waitForFunction(()=>!document.querySelector('.lb-tab-cards').getAnimations().length);
      for(const item of await cards.all()){
        const tile=await item.locator('.lb-site-tile').boundingBox();
        const close=await item.locator('.lb-tool-x').boundingBox();
        assert.ok(tile.width>width*.4&&tile.x<=close.x&&close.x+close.width<=tile.x+tile.width+1);
      }
      await tap('phoneTabOptions');
      await page.fill('.phone-tab-options [type=search]','example.org');
      assert.equal(await cards.count(),1);
      await page.fill('.phone-tab-options [type=search]','');
      await tap('phoneTabOptions');
      await page.tap('.phone-segments button:first-child');assert.equal(await cards.count(),0);
      await tap('phoneAddTab');
      assert.ok(await page.isVisible('#phonePrivate'));
      assert.equal(await page.isVisible('.lb-home-main .phone-mark'),false);
      await overview();
      assert.equal(await cards.count(),1);
      await page.tap('.phone-segments button:last-child');
      assert.equal(await cards.count(),2);
      await cards.first().locator('.lb-tool-name').tap();
      await page.waitForSelector('#browseReader h1');
      await tap('phoneMenu');await tap('phoneSettings');
      await page.getByRole('button',{name:'ホームに戻る'}).tap();
      await tap('phoneEdit');
      await page.getByLabel('お気に入り',{exact:true}).uncheck();
      await page.setViewportSize({width:768,height:1024});
      await page.waitForSelector('#desktopBrand');
      await page.waitForSelector('.lb-home-links [data-site]');
      await tap('desktopOptions');
      assert.ok(await page.isVisible('#runOnFetch'));
      assert.equal(await page.isChecked('#runOnFetch'),false);
      await page.setViewportSize({width,height});await page.waitForSelector('#phoneEdit');
      await page.waitForSelector('#sourceGuide #runOnFetch',{state:'attached'});
      assert.equal(await page.isVisible('.lb-home-links'),false);
      await tap('phoneEdit');
      const picker=page.waitForEvent('filechooser');
      await tap('sourceChoose');
      await (await picker).setFiles({name:'doc.md',mimeType:'text/markdown',buffer:Buffer.from('# Markdown')});
      await page.waitForSelector('#browseReader h1');
      await tap('browseMore');
      assert.ok(await page.isVisible('#clearSource'));
      assert.deepEqual(errors,[]);
      await page.close();
      console.log('PASS compact controls, previews, privacy, settings, files and desktop handoff at '+width);
    }
  }finally{await browser.close();app.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
