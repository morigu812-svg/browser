// All external responses are local fixtures. clock.mp4 is 90s of silent black
// frames (32x32, 2 fps) so the browser performs real media seeks.
const {chromium}=require('playwright');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const path=require('node:path');
const {mkdtemp,rm,readFile}=require('node:fs/promises');
const os=require('node:os');
(async()=>{
  const {createApp}=await import('../../server.mjs');
  const id='video000001',short='short000001';
  const reel={shortsLockupViewModel:{
    accessibilityText:'テスト動画',onTap:{innertubeCommand:{watchEndpoint:{videoId:short}}}
  }};
  const fresh='fresh000001';
  const catalog=[{videoRenderer:{videoId:id,title:{simpleText:'Resume me'},ownerText:{runs:[
    {text:'Channel',navigationEndpoint:{browseEndpoint:{browseId:'UCabcdefghijklmnopqrstuv'}}}
  ]}}},{videoRenderer:{videoId:fresh,title:{simpleText:'Unwatched'}}},reel];
  const app=createApp(async url=>({base:url,host:'www.youtube.com',mime:'text/html',
    html:'var ytInitialData = '+JSON.stringify({contents:new URL(url).pathname==='/shorts/'?[reel]:catalog})}));
  const dir=await mkdtemp(path.join(os.tmpdir(),'browser-video-'));
  const errors=[];
  let context,p;
  try{
    app.listen(0,'127.0.0.1');await once(app,'listening');
    const base='http://127.0.0.1:'+app.address().port;
    const clip=await readFile(path.join(__dirname,'clock.mp4'));
    const media='https://fixture.googlevideo.com/clock.mp4';
    async function start(width,upgrade=false){
      context=await chromium.launchPersistentContext(dir,{executablePath:process.env.CHROME_EXECUTABLE||undefined,viewport:{width,height:820}});
      context.setDefaultTimeout(7000);
      p=context.pages()[0]||await context.newPage();
      p.on('pageerror',e=>errors.push(e.message));
      await p.route('**/*',r=>{
        const u=new URL(r.request().url());
        const headers={'Access-Control-Allow-Origin':base};
        if(u.origin===base)return r.continue();
        if(u.pathname.startsWith('/api/stream/youtubeeducation/'))
          return r.fulfill({headers,json:{url:'https://www.youtubeeducation.com/embed/'+u.pathname.split('/').pop()}});
        if(u.origin==='https://www.youtubeeducation.com')
          return r.fulfill({contentType:'text/html',body:'<body>Local player</body>'});
        if(u.pathname==='/api/stream/'+id)return r.fulfill({headers,json:{id,streams:{muxed:[
          {mediaType:'muxed',height:360,ext:'mp4',url:media}]}}});
        if(u.href===media){
          const range=r.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/);
          const start=Number(range?.[1]||0),end=Number(range?.[2]||clip.length-1);
          headers['Accept-Ranges']='bytes';
          if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+clip.length;
          return r.fulfill({headers,status:range?206:200,contentType:'video/mp4',body:clip.subarray(start,end+1)});
        }
        return r.abort();
      });
      if(upgrade){
        // Existing installations have tab URLs and viewing history, but
        // their old tab entries do not have a per-tab playback position.
        await p.goto(base+'/icon.svg');
        await p.evaluate(()=>{
          const id='legacy00001';
          localStorage.setItem('browser.youtube.v1.history',JSON.stringify([
            [id,{id,title:'Legacy',position:26.7,length:90,at:Date.now()}]
          ]));
          localStorage.setItem('browser.openTabs.v1.legacy',JSON.stringify({
            active:0,tabs:[{position:0,history:[{url:'https://www.youtube.com/watch?v='+id}]}]
          }));
        });
      }
      await p.goto(base);
      await p.waitForSelector('#browsePanel[open]');
    }
    const visit=async path=>{
      await p.fill('#browseAddress','www.youtube.com/'+path);await p.press('#browseAddress','Enter');
    };
    const frame=()=>p.locator('.lb-yt-player iframe');
    const search=()=>visit('results?search_query=resume');
    const card=name=>p.locator('.lb-yt-grid strong',{hasText:name});
    const checkStart=async(seconds,videoId=id)=>{
      const url=new URL(await frame().getAttribute('src'));
      assert.equal(url.pathname,'/embed/'+videoId);
      assert.equal(Number(url.searchParams.get('start')),seconds);
    };
    const send=async(currentTime,playerState,video_id=id)=>{
      await p.frameLocator('.lb-yt-player iframe').locator('body').evaluate((_,info)=>{
        parent.postMessage({event:'infoDelivery',info},'*');
      },{duration:90,currentTime,playerState,videoData:{video_id}});
    };
    const saved=async seconds=>p.waitForFunction(n=>{
      const data=JSON.parse(sessionStorage.getItem('browser.tabs.v1'));
      const t=data.tabs[data.active];return (t.history[t.position].youtube?.position||0)===n;
    },seconds);
    await start(1180,true);
    await checkStart(26,'legacy00001');
    await visit('watch?v='+id);await checkStart(0);
    await send(12.8,1);await saved(12);
    await p.click('#browseNew');
    await visit('watch?v='+id);await checkStart(0);
    await send(43.5,1);await send(47,2);await saved(47);
    await p.click('#browseTools');await p.click('#desktopPrivate');
    await search();await card('Resume me').click();await checkStart(0);
    await send(78,1);
    await context.close();context=null;
    await start(1180);
    await checkStart(47);
    assert.equal(await p.textContent('#browseTabs'),'2');
    await send(0,-1);await send(81,1,'wrong000001');
    await p.click('.lb-other-tab');await checkStart(12);
    await p.click('.lb-other-tab');await checkStart(47);
    const mp4=async()=>{
      await p.getByRole('button',{name:'再生できない場合',exact:true}).click();
      await p.locator('[data-quality="360p"]').click();
      await p.waitForFunction(()=>document.querySelector('.lb-yt-player video')?.readyState>=2);
      return p.locator('.lb-yt-player video');
    };
    const video=await mp4();
    const at=await video.evaluate(v=>{v.pause();return v.currentTime;});
    assert.ok(at>=47&&at<50,'Restored MP4 started at '+at);
    await video.evaluate(v=>{v.currentTime=62.5});
    await saved(62);
    await p.reload();await checkStart(62);
    await send(90,0);await saved(0);
    await p.reload();await checkStart(0);
    await visit('watch?v='+id+'&t=15s');await checkStart(15);
    await send(35,1);await saved(35);
    await p.reload();await checkStart(35);
    await visit('shorts/');await checkStart(0,short);
    await send(9,1,short);await saved(9);
    await context.close();context=null;
    await start(390);await checkStart(9,short);
    // Repeated plays must resume the selected row, even after a restart.
    const history=async()=>{
      await visit('feed/history');
      await p.waitForSelector('.ytx-entry');
    };
    const row=(name,stamp)=>p.locator('.ytx-entry',{hasText:stamp}).locator('a[href*="'+name+'"]').first();
    await history();
    await row(short,'0:09 /').click();await checkStart(9,short);
    await history();
    await row(id,'0:47 /').click();await checkStart(47);
    await saved(47);
    await send(48,1);await send(90,0);await saved(0);
    await p.reload();await checkStart(0);
    await history();
    await row(id,'1:30 /').click();await checkStart(0);
    await history();
    await row(id,'1:02 /').click();await checkStart(62);
    const resumed=await mp4();
    const clock=await resumed.evaluate(v=>{v.pause();return v.currentTime;});
    assert.ok(clock>=62&&clock<65,'History MP4 started at '+clock);
    await visit('watch?v=library0001');await checkStart(0,'library0001');
    await send(23,1,'library0001');await send(89,2,'library0001');await saved(89);
    await visit('watch?v='+id);await checkStart(0);
    await p.click('.ytx-more summary');
    for(const name of ['ライブラリ','視聴履歴'])await p.getByRole('button',{name,exact:true}).click();
    await p.locator('.ytx-title',{hasText:'library0001'}).click();
    await checkStart(89,'library0001');
    await p.reload();await checkStart(89,'library0001');
    await history();
    await row(id,'0:12 /').click({modifiers:['Shift']});
    await checkStart(12);
    assert.equal(await p.inputValue('#browseAddress'),'https://www.youtube.com/watch?v='+id);
    await p.reload();await checkStart(12);
    // The selected history row above must not replace the newest actual play.
    await send(30,1);await send(38.8,2);await saved(38);
    await search();await card('Resume me').click();await checkStart(38);
    await saved(38);
    await card('Unwatched').click();await checkStart(0,fresh);
    await p.locator('.lb-yt-grid a[href$="'+id+'"] .lb-yt-thumb').click();
    await checkStart(38);
    const suggested=await mp4();
    const seconds=await suggested.evaluate(v=>{v.pause();return v.currentTime;});
    assert.ok(seconds>=38&&seconds<41,'Recommended MP4 started at '+seconds);
    await suggested.evaluate(v=>{v.currentTime=59.5});
    await saved(59);
    await visit('');await card('Resume me').click({modifiers:['Shift']});await checkStart(59);
    await send(60,1);await send(90,0);await saved(0);
    await search();await card('Resume me').click();await checkStart(0);
    await search();await card('テスト動画').click();await checkStart(9,short);
    // A background card may still be unopened when the outer window closes.
    await search();await card('テスト動画').click({modifiers:['Control']});
    await context.close();context=null;
    await start(1180);
    await card('Resume me').waitFor();
    await p.locator('.lb-other-tab').last().click();
    await checkStart(9,short);
    assert.deepEqual(errors,[]);
    console.log('PASS YouTube resume from search, recommendations, home, tabs, history, library, MP4, privacy and Shorts');
  }finally{
    if(context)await context.close();
    app.close();await rm(dir,{recursive:true,force:true,maxRetries:3});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
