// Local fixtures only. Use a real profile so restarting Chromium exercises disk storage.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {mkdtemp,rm}=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
(async()=>{
  const {createApp}=await import('../../server.mjs');
  const app=createApp(async url=>({base:url,host:'example.org',mime:'text/html',html:'<title>Saved page</title><h1>Fixture</h1>'}));
  const profile=await mkdtemp(path.join(os.tmpdir(),'browser-saved-'));
  const errors=[];
  let context,p;
  try{
    app.listen(0,'127.0.0.1');await once(app,'listening');
    const base='http://127.0.0.1:'+app.address().port;
    const start=async width=>{
      context=await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROME_EXECUTABLE||undefined,viewport:{width,height:840}});
      p=context.pages()[0]||await context.newPage();
      p.setDefaultTimeout(6500);
      p.on('pageerror',error=>errors.push(error.message));
      await p.route('**/*',r=>{
        const u=new URL(r.request().url());
        if(u.origin===base)return r.continue();
        if(u.pathname==='/api/stream/youtubeeducation/normal00001')
          return r.fulfill({headers:{'Access-Control-Allow-Origin':base},json:{url:'https://www.youtubeeducation.com/embed/normal00001'}});
        if(u.origin==='https://www.youtubeeducation.com')
          return r.fulfill({contentType:'text/html',body:'<button onclick="parent.postMessage({event:\'infoDelivery\',info:{duration:80,currentTime:12,playerState:1,videoData:{title:\'Example title\'}}},\'*\')">Test play</button>'});
        return r.abort();
      });
      await p.goto(base);
      await p.waitForSelector('#browseAddress');
    };
    const visit=async value=>{
      await p.fill('#browseAddress',value);
      await p.press('#browseAddress','Enter');
    };
    const button=name=>p.getByRole('button',{name,exact:true});
    const history=async()=>{
      await visit('www.youtube.com/feed/history');
      await p.waitForSelector('.ytx-library .ytx-entry');
    };
    const saved=()=>p.evaluate(async()=>{
      const {readWatches}=await import('./youtube-history.js');
      let before=null;
      const entries=[];
      do{
        const page=await readWatches('',before);
        entries.push(...page.entries);before=page.next;
      }while(before);
      return entries;
    });
    await start(1180);
    await visit('www.youtube.com/');
    await p.waitForSelector('.lb-yt-empty');
    await p.click('#desktopStar');
    await p.reload();
    await p.waitForSelector('.lb-yt-empty');
    await p.click('#browseHome');
    await p.waitForSelector('#savedBar button');
    await p.click('#allBookmarks');
    const chooser=p.waitForEvent('filechooser');
    await button('JSONを読み込む').click();
    await (await chooser).setFiles({name:'bookmarks.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify([
      {url:'https://example.org/b',title:'Imported'},{url:'https://example.org/b',title:'Duplicate'},
      {url:'javascript:void(0)',title:'Invalid'}
    ]))});
    await p.locator('.lb-tool-name',{hasText:'Imported'}).waitFor();
    await p.click('#browseDone');
    await p.evaluate(()=>{
      const rows=Array.from({length:1000},(_,i)=>{
        const id=String(i).padStart(11,'0');
        return [id,{id,title:'Old video '+i,at:1700000000000+i,position:35,length:90,watched:28}];
      });
      localStorage.setItem('browser.youtube.v1.history',JSON.stringify(rows));
    });
    await visit('www.youtube.com/watch?v=normal00001');
    await p.frameLocator('.lb-yt-player iframe').getByText('Test play').click();
    await p.waitForFunction(async()=>!!(await (await import('./youtube-history.js')).lastWatch('normal00001')));
    assert.equal(await p.evaluate(()=>localStorage.getItem('browser.youtube.v1.history')),null);
    await p.click('#browseHome');
    await p.click('#desktopOptions');await p.uncheck('#runOnFetch');await p.keyboard.press('Escape');
    // Exercise the same captured media events as an MP4, without external media.
    async function play(path,at){
      await visit('www.youtube.com/'+path);
      await p.waitForSelector('.lb-yt-player');
      await p.locator('.lb-yt-player').evaluate((holder,position)=>{
        const video=document.createElement('video');
        holder.replaceChildren(video);
        let t=1,paused=false;
        Object.defineProperties(video,{duration:{value:90},currentTime:{get:()=>t},paused:{get:()=>paused}});
        video.dispatchEvent(new Event('playing'));
        t=position;video.dispatchEvent(new Event('timeupdate'));
        paused=true;video.dispatchEvent(new Event('pause'));
      },at);
    }
    await play('watch?v=repeat00001',21);
    await play('shorts/shorts00001',15);
    await play('watch?v=repeat00001',45);
    await p.click('#browseTools');
    await button('履歴と一時キャッシュを消去').click();
    await p.click('#browseTools');await p.click('#desktopPrivate');
    await play('watch?v=secret00001',9);
    await context.close();context=null;
    await start(390);
    await p.waitForSelector('.lb-yt-player');
    assert.equal(await p.inputValue('#browseAddress'),'https://www.youtube.com/watch?v=repeat00001');
    await p.click('#phoneMenu');await p.click('#phoneNew');
    const marks=p.locator('.lb-home-main .phone-mark');
    assert.equal(await marks.count(),2);
    await p.click('#phoneMenu');await p.click('#phoneBookmarks');
    await p.locator('.lb-tool-row',{hasText:'Imported'}).locator('.lb-tool-x').click();
    await p.click('#browseDone');
    await p.reload();
    await marks.first().waitFor();assert.equal(await marks.count(),1);
    await visit('example.org/new');await p.waitForSelector('#browseReader h1');
    await p.click('#phoneMenu');await p.click('#phoneBookmark');
    await p.reload();
    await p.waitForSelector('#browseReader h1');
    assert.equal(await p.inputValue('#browseAddress'),'https://example.org/new');
    await p.click('#phoneMenu');await p.click('#phoneNew');
    await marks.nth(1).waitFor();
    await history();
    const all=await saved();
    assert.equal(all.length,1004);
    assert.equal(all.at(-1).title,'Old video 0');
    assert.deepEqual(all.filter(v=>v.id==='repeat00001').map(v=>v.position),[45,21]);
    assert.equal(all.some(v=>v.id==='secret00001'),false);
    assert.equal(all.find(v=>v.id==='shorts00001').short,true);
    assert.equal(all.find(v=>v.id==='normal00001').position,12);
    assert.equal(all.find(v=>v.id==='normal00001').title,'Example title');
    await button('さらに表示').click();
    await p.locator('.ytx-entry').nth(119).waitFor();
    await p.getByPlaceholder('履歴を検索').fill('Old video 0');
    await p.locator('.ytx-entry',{hasText:'Old video 0'}).waitFor();
    await button('Old video 0 を履歴から削除').click();
    await p.getByText('一致する履歴がありません。',{exact:true}).waitFor();
    await p.reload();assert.equal((await saved()).length,1003);
    await history();
    p.once('dialog',d=>d.accept());
    await button('履歴をすべて削除').click();
    await p.getByText('視聴した動画がここに表示されます。').waitFor();
    await p.reload();assert.equal((await saved()).length,0);
    await p.waitForSelector('.ytx-library');
    await p.click('#phoneMenu');await p.click('#phoneNew');
    await marks.nth(1).waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS bookmarks, JSON, migration, 1004 watches, repeats, Shorts, privacy and separate deletion');
  }finally{
    if(context)await context.close();
    app.close();
    await rm(profile,{recursive:true,force:true,maxRetries:3});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
