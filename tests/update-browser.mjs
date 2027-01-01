// Optional browser regression suite. Run "node tests/update-browser.mjs" with
// playwright-core installed, or set PLAYWRIGHT_CORE and CHROMIUM_PATH.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {GAME_REGISTRY} from '../dist/game-catalog.js';
import {offlineManifest,manifestSource} from '../scripts/prepare-pwa.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||'playwright-core');
const dist=new URL('../dist/',import.meta.url);
const manifest=await offlineManifest();
const source=await readFile(new URL('release.js',dist),'utf8');
const digest=body=>createHash('sha256').update(body).digest('hex');
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',png:'image/png',webp:'image/webp',webmanifest:'application/manifest+json'};
let build=0,broken=false,blockImages=false,releaseImage;
const legacy=process.env.PWA_PREVIOUS_COMMIT;
const old=new Map();
const legacyFile=file=>{
 if(!old.has(file))old.set(file,execFileSync('git',['show',legacy+':dist/'+file],{maxBuffer:12000000}));
 return old.get(file);
};
const network=[];
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 const file=path.replace(/^\/(?:school\/)?/,'')||'index.html';
 if(!/^[\w./-]+$/.test(file)||file.includes('..'))return res.writeHead(404).end();
 if(file==='api/health')return res.writeHead(200,{'Content-Type':'application/json'}).end('{"app":"math-island"}');
 const current=build;
 network.push([current,file]);
 try{
  let body;
  if(legacy&&current===-1)body=legacyFile(file);
  else{
   const script=source.replace(/version='[^']+'/, "version='Test."+current+"'");
   if(file==='offline-manifest.js'){
    const copy=structuredClone(manifest);
    copy.hashes['./release.js']=digest(script);
    copy.revision=digest(script).slice(0,20);
    if(current>0)copy.hashes['./twenty-four/island.webp']=digest(Buffer.concat([await readFile(new URL('twenty-four/island.webp',dist)),Buffer.from([current])]));
    body=manifestSource(copy);
   }else if(file==='release.js'){
    if(current>0)await new Promise(resolve=>setTimeout(resolve,600));
    body=broken?'/* corrupt */':script;
   }else{
    body=await readFile(new URL(file,dist));
    if(current>0&&file==='twenty-four/island.webp'){
     if(blockImages)await new Promise(resolve=>{releaseImage=resolve;});
     body=Buffer.concat([body,Buffer.from([current])]);
    }
   }
  }
  res.writeHead(200,{'Content-Type':types[file.split('.').pop()]||'application/octet-stream','Cache-Control':'no-cache'});
  res.end(body);
 }catch{res.writeHead(404).end();}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const port=server.address().port;
const base='http://island.localhost:'+port+'/school/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const errors=[];
const context=await browser.newContext({viewport:{width:1024,height:768},reducedMotion:'reduce'});
const open=async url=>{
 const p=await context.newPage();
 p.setDefaultTimeout(14000);
 p.on('pageerror',error=>errors.push(error.message));
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.locator('#app > *').first().waitFor();
 return p;
};
const ready=page=>page.waitForFunction(()=>!!navigator.serviceWorker.controller);
const click=(page,selector)=>page.locator(selector).click();
const banner='#update-notice';
const check=async page=>{
 await click(page,'#device-tools');
 await click(page,'#check-update');
 await click(page,'#close-device-tools');
};
const waiting=page=>page.locator(banner+' .primary:visible').filter({hasText:'立即更新'}).waitFor();
const confirm=page=>click(page,banner+' .primary');
const version=async(page,number)=>{
 await page.waitForFunction(n=>document.body.dataset.appVersion==='Test.'+n,number);
};
try{
 for(const host of ['localhost','127.0.0.1']){
  const dev=await open('http://'+host+':'+port+'/#/games');
  await click(dev,'#device-tools');
  assert.match(await dev.locator('#update-status').innerText(),/本机开发/);
  assert.equal(await dev.evaluate(async()=>!!await navigator.serviceWorker.getRegistration()),false);
  await dev.close();
 }
 console.log('PASS local development on both loopback hosts');
 if(legacy){
  build=-1;
  const localPage=await open('http://127.0.0.1:'+port+'/school/#/games');
  const legacyWorker=await localPage.evaluate(async()=>!!await navigator.serviceWorker.getRegistration());
  if(legacyWorker)await ready(localPage);
  const oldPage=await open(base+'#/games');
  await ready(oldPage);
  await oldPage.reload();
  await oldPage.locator('[data-open-game=twentyfour]').waitFor();
  build=0;
  if(legacyWorker){
   // Observe the actual handoff, not a transient gap between workers.
   const original=await localPage.evaluateHandle(()=>navigator.serviceWorker.controller);
   await localPage.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
   await localPage.waitForFunction(old=>navigator.serviceWorker.controller!==old,original);
   await original.dispose();
   await localPage.reload({waitUntil:'domcontentloaded'});await version(localPage,0);
   await localPage.waitForFunction(async()=>!(await navigator.serviceWorker.getRegistration()));
   await localPage.reload({waitUntil:'domcontentloaded'});await version(localPage,0);
   assert.equal(await localPage.evaluate(()=>!!navigator.serviceWorker.controller),false);
   console.log('PASS previously cached loopback worker retires without a reset');
  }
  await localPage.close();
  await check(oldPage);
  await waiting(oldPage);await confirm(oldPage);await version(oldPage,0);
  await oldPage.close();
  console.log('PASS previous production release upgraded');
 }
 const a=await open(base+'#/games');
 await ready(a);
 await a.reload();await version(a,0);
 const b=await open(base+'#/cards');
 const c=await open(base+'#/cards');
 await click(a,'[data-open-game=twentyfour]');
 await click(a,'[data-card="0"]');await click(a,'[data-op="0"]');await click(a,'[data-card="1"]');
 await a.locator('[data-card="3"]').waitFor({state:'detached'});
 await click(a,'#back');
 const saved=await a.evaluate(()=>localStorage.getItem('math-island-v1:games'));
 assert.ok(saved);
 await click(a,'#device-tools');await click(a,'summary');
 if(process.env.PWA_SHOTS)await a.screenshot({path:process.env.PWA_SHOTS+'/panel.png'});
 await click(a,'#close-device-tools');
 blockImages=true;build=1;
 await check(a);
 await a.locator(banner+' progress:visible').waitFor();
 await waiting(a);await waiting(b);
 assert.ok(!network.some(([n,f])=>n===1&&f==='twenty-four/island.webp'));
 if(process.env.PWA_SHOTS)await a.screenshot({path:process.env.PWA_SHOTS+'/notice.png'});
 await confirm(a);
 await Promise.all([version(a,1),version(b,1),version(c,1)]);
 await c.close();
 assert.equal(await a.evaluate(()=>localStorage.getItem('math-island-v1:games')),saved);
 assert.deepEqual(await a.locator('[data-open-game]').evaluateAll(nodes=>nodes.map(n=>n.dataset.openGame).sort()),GAME_REGISTRY.list().map(g=>g.id).sort());
 assert.match(b.url(),/#\/cards/);
 blockImages=false;releaseImage?.();
 console.log('PASS live progress, idle tabs, delayed background art and unchanged game save');
 await click(a,'[data-open-game=twentyfour]');
 await a.locator('[data-card="2"]').waitFor();
 assert.equal(await a.locator('[data-card]').count(),3);
 build=2;
 await check(b);await waiting(b);await confirm(b);
 await b.locator(banner+' strong').filter({hasText:'其他窗口'}).waitFor();
 assert.equal(await a.locator(banner).isVisible(),false);
 assert.equal(await a.locator('[data-card]').count(),3);
 await click(a,'#back');
 await Promise.all([version(a,2),version(b,2)]);
 console.log('PASS active game blocks switch and pending update resumes on return');
 build=3;broken=true;
 await check(a);
 await a.locator(banner+' .primary').filter({hasText:'重新尝试'}).waitFor();
 await version(a,2);
 broken=false;
 await confirm(a);await waiting(a);
 await click(a,banner+' [data-later]');
 assert.equal(await a.locator(banner).isVisible(),false);
 await click(a,'#device-tools');await click(a,'#check-update');
 await Promise.all([version(a,3),version(b,3)]);
 console.log('PASS corrupt release, retry, postpone and manual switch');
 await click(b,'[data-nav=home]');await click(b,'#start');await b.fill('#answer-0','7');
 build=4;await check(a);await waiting(a);await confirm(a);
 await a.locator(banner+' strong').filter({hasText:'其他窗口'}).waitFor();
 assert.equal(await b.locator('#answer-0').inputValue(),'7');
 await click(b,'[data-nav=home]');
 await Promise.all([version(a,4),version(b,4)]);
 assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('math-island-v1:session')).answers[0]),'7');
 console.log('PASS unfinished practice protected and restored');
 await click(a,'#device-tools');await click(a,'#prepare-offline');
 await a.locator('#offline-status').filter({hasText:'全部离线素材已准备好'}).waitFor({timeout:90000});
 await click(a,'#close-device-tools');
 await a.setViewportSize({width:390,height:844});
 await click(a,'#device-tools');
 if(process.env.PWA_SHOTS)await a.screenshot({path:process.env.PWA_SHOTS+'/phone.png'});
 await click(a,'#close-device-tools');
 build=5;
 await check(a);await waiting(a);
 if(process.env.PWA_SHOTS)await a.screenshot({path:process.env.PWA_SHOTS+'/phone-notice.png'});
 await a.waitForFunction(()=>document.body.dataset.appVersion==='Test.5',null,{timeout:43000});
 await version(b,5);
 console.log('PASS automatic update after real 30s idle and mobile layout');
 await context.setOffline(true);
 await a.reload();await a.locator('[data-open-game=twentyfour]').waitFor();
 await a.getByRole('button',{name:'收集',exact:true}).click();
 await a.locator('.collection-intro').waitFor();
 const category=a.locator('#collection-tabs [aria-current]');
 assert.equal(await category.innerText(),'卡牌');
 await a.getByRole('link',{name:'考古'}).click();
 await a.locator('[data-do="rewards"]').waitFor();
 await a.reload();
 await a.locator('[data-do="rewards"]').waitFor();
 assert.equal(await category.innerText(),'考古');
 await click(a,'#collection-tabs [href="#/puzzles"]');
 await a.locator('.puzzle-room').waitFor();
 await a.reload();
 await a.locator('.puzzle-room').waitFor();
 assert.equal(await category.innerText(),'拼图');
 assert.equal(await a.locator('.puzzle-grid i').count(),9);
 assert.equal(await a.locator('.puzzle-room img').count(),4);
 await a.locator('.puzzle-room img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
 console.log('PASS all four puzzle images decode offline after reload');
 assert.equal(await a.locator('.site-header [aria-current]').innerText(),'收集');
 await click(a,'[data-nav=history]');
 assert.equal(await a.locator('#collection-tabs').isVisible(),false);
 await click(a,'[href="#/history?subject=thinking"]');
 await a.waitForURL('**/#/history?subject=thinking');
 await a.getByRole('link',{name:'错题',exact:true}).click();
 await a.waitForURL('**/#/mistakes?subject=thinking');
 await a.reload();
 await a.getByText('思维错题',{exact:false}).first().waitFor();
 assert.equal(await a.locator('.site-header [aria-current]').innerText(),'记录');
 assert.equal(await a.locator('[aria-label="记录分类"] [aria-current]').innerText(),'错题');
 await a.getByRole('link',{name:'练习',exact:true}).click();
 await a.waitForURL('**/#/history?subject=thinking');
 await click(a,'[data-nav=games]');
 await click(a,'[data-open-game=twentyfour]');await a.locator('[data-card="2"]').waitFor();
 assert.equal(await a.locator('[data-card]').count(),3);
 await a.goto(base+'#/games?game=park');
 await a.reload();
 await a.locator('#lines').waitFor();
 await click(a,'#climate');
 await click(a,'[data-do="season 3"]');
 await click(a,'[data-do="apply"]');
 await a.locator('#placement').waitFor({state:'hidden'});
 await a.reload();
 await a.locator('#park[data-season="3"] .building').first().waitFor();
 assert.equal(await a.locator('.building').count(),5);
 console.log('PASS park models, weather and save restored offline');
 assert.deepEqual(errors,[]);
 console.log('PASS complete offline cache, reload with network disabled');
}catch(e){
 for(const p of context.pages())console.error(p.url(),(await p.locator('body').innerText({timeout:1000}).catch(()=>'' )).slice(0,400));
 console.error(errors,network.slice(-6));throw e;
}finally{
 releaseImage?.();
 await browser.close();server.closeAllConnections();server.close();
}
