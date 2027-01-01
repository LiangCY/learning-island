import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,webcrypto} from 'node:crypto';
import {updateSafe} from '../dist/pwa.js';
import {runInNewContext} from 'node:vm';
import {offlineManifest,manifestSource} from '../scripts/prepare-pwa.mjs';

const dist=new URL('../dist/',import.meta.url);
const text=file=>readFile(new URL(file,dist),'utf8');
const generated=await offlineManifest();

test('离线清单覆盖所有发布文件且版本对应当前内容，排除历史未发布素材',async()=>{
 assert.equal(await text('offline-manifest.js'),manifestSource(generated),'发布前运行 npm run prepare:pwa');
 for(const file of ['./','./app.js','./gomoku-worker.js','./backup.js','./poetry-data.js','./thinking.js','./thinking-bank.js','./thinking-ui.js','./quiz-ui.js','./thinking.css','./dino/museum.js','./avatar/model.js','./avatar/studio.js'])assert.ok(generated.shell.includes(file),file);
 assert.ok(generated.assets.includes('./assets/companions/fox-v3.webp'));
 assert.ok(generated.assets.includes('./twenty-four/island.webp'));
 assert.ok(!generated.shell.some(file=>/\.(png|svg|jpe?g|webp)$/i.test(file)&&!file.startsWith('./icons/')));
 assert.equal(generated.assets.filter(file=>file.startsWith('./assets/cards/teenieping/')).length,40);
 assert.ok(generated.assets.includes('./assets/cards/teenieping/silkyping.webp'));
 assert.ok(generated.shell.includes('./myths-cards.js'));
 for(const sheet of ['heroes','legends','mountains'])assert.ok(generated.assets.includes(`./assets/cards/myths-${sheet}.webp`));
 assert.ok(!generated.assets.some(file=>file.startsWith('./assets/games/')||file.startsWith('./assets/cards/zootopia/')));
 for(const file of [...generated.shell,...generated.assets]){
  const bytes=await readFile(new URL(file==='./'?'index.html':file,dist));
  assert.equal(generated.hashes[file],sha256(bytes),file);
 }
 const manifest=JSON.parse(await text('manifest.webmanifest'));
 assert.equal(manifest.display,'standalone');
 for(const icon of manifest.icons){
  assert.ok(generated.shell.includes(icon.src));
  const bytes=await readFile(new URL(icon.src,dist));
  assert.equal(bytes.readUInt32BE(0),0x89504e47);
 }
});

for(const path of ['/','/s/demo/']){
 const base=new URL(path,'https://example.org');
 test('入口、图片和 PWA 均从部署目录加载 '+path,async()=>{
  const manifest=JSON.parse(await text('manifest.webmanifest'));
  assert.equal(new URL(manifest.scope,base).href,base.href);
  assert.equal(new URL(manifest.start_url,base).href,base.href+'#/home');
  const urls=new Set([...generated.shell,...generated.assets].map(file=>new URL(file,base).href));
  for(const url of urls)assert.ok(url.startsWith(base.href),url);
  const html=await text('index.html');
  for(const [,ref] of html.matchAll(/(?:src|href)="(?!data:|#)([^"]+)"/g)){
   assert.ok(urls.has(new URL(ref,base).href),ref);
  }
  for(const file of generated.shell.filter(f=>/\.(css|js)$/.test(f))){
   const source=await text(file);
   assert.doesNotMatch(source,/["'`(]\/(?:assets\/|icons\/|sw\.js)/,file);
   if(file.endsWith('.css')){
    for(const [,ref] of source.matchAll(/url\(["']?(?!data:|#)([^"')]+)["']?\)/g)){
     assert.ok(urls.has(new URL(ref,new URL(file,base)).href),file+' '+ref);
    }
   }
  }
 });
}

function sha256(content){return createHash('sha256').update(content).digest('hex');}
const worker=await text('sw.js');
const origin='https://example.org';
const fixture={'./':'html','./app.js':'app','./assets/a.png':'a','./assets/b.png':'b'};
const response=(file,content)=>new Response(content,{headers:{'Content-Type':file.endsWith('.png')?'image/png':'text/javascript'}});

function storage(){
 const stores=new Map();
 const absolute=key=>new URL(key,origin).href;
 return {
  keys:async()=>[...stores.keys()],
  delete:async name=>stores.delete(name),
  async open(name){
   if(!stores.has(name))stores.set(name,new Map());
   const data=stores.get(name);
   return {
    keys:async()=>[...data.keys()].map(url=>({url})),
    match:async key=>data.get(absolute(key))?.clone(),
    put:async(key,value)=>data.set(absolute(key),value),
    delete:async key=>data.delete(absolute(key))
   };
  }
 };
}

// Run the real service worker with a persistent cache and a separate network per release.
function release(caches,path='/',files=fixture){
 const scope=origin+path;
 const handlers={},requests=[],windows=[];
 const network={...files};
 let skipped=false;
 const self={
  registration:{scope},location:new URL(scope),
  clients:{claim(){},matchAll:async()=>windows},
  skipWaiting(){skipped=true;},
  addEventListener:(name,fn)=>(handlers[name]??=[]).push(fn)
 };
 const importScripts=file=>{
  assert.equal(new URL(file,scope).href,scope+'offline-manifest.js');
  self.OFFLINE_MANIFEST={
   shell:Object.keys(files).filter(k=>!k.startsWith('./assets/')),
   assets:Object.keys(files).filter(k=>k.startsWith('./assets/')),
   hashes:Object.fromEntries(Object.entries(files).map(([key,body])=>[key,sha256(body)]))
  };
 };
 class LocalRequest extends Request{
  constructor(url,init){super(new URL(url,scope),init);}
 }
 const fetch=async request=>{
  assert.equal(request.cache,'reload');
  assert.ok(request.url.startsWith(scope),request.url);
  const file='./'+request.url.slice(scope.length);
  requests.push(file);
  if(!Object.hasOwn(network,file))return new Response(null,{status:404});
  return response(file,network[file]);
 };
 runInNewContext(worker,{self,caches,importScripts,URL,Request:LocalRequest,Response,crypto:webcrypto,fetch,
  setInterval,clearInterval,setTimeout,clearTimeout,MessageChannel});
 async function dispatch(name,properties={}){
  const pending=[];
  for(const fn of handlers[name])fn({...properties,waitUntil:p=>pending.push(p)});
  await Promise.all(pending);
 }
 return {
  requests,network,windows,get skipped(){return skipped;},
  install:()=>dispatch('install'),activate:()=>dispatch('activate'),
  async read(file){
   let result;
   await dispatch('fetch',{request:new LocalRequest(file),respondWith:p=>{result=p;}});
   return (await result).text();
  },
  async message(type,repair=false){
   let last;
   await dispatch('message',{data:{type,repair},source:{id:'here'},ports:[{postMessage:m=>{last=m;},close(){}}]});
   return last;
  }
 };
}

test('同源根目录和子目录独立更新，只请求有变化的文件，激活后才清理旧内容',async()=>{
 const caches=storage(),root=release(caches),sub=release(caches,'/s/demo/');
 for(const sw of [root,sub]){
  await sw.install();await sw.activate();
  assert.deepEqual(sw.requests.sort(),['./','./app.js']);
  assert.equal((await sw.message('prepare-offline')).type,'done');
 }
 const next=release(caches,'/',{...fixture,'./app.js':'updated'});
 await next.install();
 assert.deepEqual(next.requests,['./app.js']);
 assert.equal(await root.read('./app.js'),'app');
 await next.activate();
 assert.equal(await next.read('./app.js'),'updated');
 assert.equal(await sub.read('./app.js'),'app');
 assert.equal(await next.read('./assets/a.png'),'a');
 assert.deepEqual(next.requests,['./app.js']);
 assert.equal((await caches.keys()).length,2);
 const cache=await caches.open((await caches.keys())[0]);
 assert.ok(!(await cache.keys()).some(({url})=>url.endsWith(sha256('app'))));
});

test('迁移旧版时按字节校验旧文件，复用匹配的图片，不提前删除旧缓存',async()=>{
 const caches=storage(),name='learning-island-'+'a'.repeat(20);
 const old=await caches.open(name);
 for(const [file,body] of Object.entries(fixture))await old.put(file,response(file,body));
 await old.put('./app.js',response('./app.js','old'));
 const next=release(caches);
 await next.install();
 assert.deepEqual(next.requests,['./app.js']);
 assert.ok((await caches.keys()).includes(name));
 await next.activate();
 assert.ok((await caches.keys()).includes(name));
 await next.message('warm-images');
 assert.deepEqual(next.requests,['./app.js']);
 assert.ok(!(await caches.keys()).includes(name));
 const added=release(caches,'/',{...fixture,'./assets/c.png':'c','./assets/a.png':'new'});
 await added.install();
 assert.deepEqual(added.requests,[]);
 await added.activate();
 await added.message('warm-images');
 assert.deepEqual(added.requests.sort(),['./assets/a.png','./assets/c.png']);
});

test('部分离线时只更新已用过的图片，未用过的仍按需加载',async()=>{
 const caches=storage(),old=release(caches);
 await old.install();await old.activate();
 assert.equal(await old.read('./assets/a.png'),'a');
 const next=release(caches,'/',{...fixture,'./assets/a.png':'new','./assets/b.png':'other'});
 await next.install();await next.activate();
 assert.deepEqual(next.requests,[]);
 await next.message('warm-images');
 assert.deepEqual(next.requests,['./assets/a.png']);
 assert.equal(await next.read('./assets/b.png'),'other');
 assert.equal(await next.read('./assets/b.png'),'other');
 assert.deepEqual(next.requests,['./assets/a.png','./assets/b.png']);
});

test('下载错误、内容过旧或修复失败均保留可用旧版，重试成功后再切换',async()=>{
 const caches=storage(),old=release(caches);
 await old.install();await old.activate();await old.message('prepare-offline');
 const next=release(caches,'/',{...fixture,'./app.js':'v2'});
 delete next.network['./app.js'];
 await assert.rejects(next.install(),/文件校验失败/);
 next.network['./app.js']='app';
 await assert.rejects(next.install(),/文件校验失败/);
 assert.equal(await old.read('./app.js'),'app');
 delete old.network['./assets/a.png'];
 assert.equal((await old.message('prepare-offline',true)).failed,1);
 assert.equal(await old.read('./assets/a.png'),'a');
 next.network['./app.js']='v2';
 await next.install();await next.activate();
 assert.equal(await next.read('./app.js'),'v2');
});

test('同一部署目录有其他窗口时延后切换，不影响另一目录',async()=>{
 const sw=release(storage());
 sw.windows.push({id:'here',url:origin+'/#/home'},{id:'other',url:origin+'/index.html#/practice'});
 assert.equal(await sw.message('apply-update'),'busy');
 assert.equal(sw.skipped,false);
 sw.windows[1].url=origin+'/s/demo/#/practice';
 await sw.message('apply-update');
 assert.equal(sw.skipped,true);
});

test('已准备全部离线素材的设备，图片失败不阻塞代码更新，保留旧图，重连后补齐',async()=>{
 const caches=storage(),old=release(caches);
 await old.install();await old.activate();await old.message('prepare-offline');
 const next=release(caches,'/',{...fixture,'./app.js':'v2','./assets/a.png':'updated','./assets/new.png':'new'});
 delete next.network['./assets/a.png'];
 await next.install();await next.activate();
 assert.deepEqual(next.requests,['./app.js']);
 assert.equal(await next.read('./app.js'),'v2');
 await next.message('warm-images');
 assert.equal(await next.read('./assets/new.png'),'new');
 assert.equal(await next.read('./assets/a.png'),'a');
 next.network['./assets/a.png']='updated';
 await next.message('warm-images');
 assert.equal(await next.read('./assets/a.png'),'updated');
 assert.ok(!next.requests.includes('./assets/b.png'));
});

test('游戏大厅和浏览页面可更新，练习、单个游戏、拼图与考古需要等待',()=>{
 for(const view of ['home','cards','games','history','mistakes','poetry','thinking','english','pets'])assert.ok(updateSafe(view));
 for(const [view,params] of [['avatar'],['practice'],['poetry',{round:'test'}],['thinking',{round:'test'}],['games',{game:'twentyfour'}],
  ['games',{game:'gomoku'}],['games',{tab:'studio'}],['games',{tab:'puzzle'}],['museum'],['puzzles']])
  assert.equal(updateSafe(view,params),false);
});

test('同目录窗口按实际状态协商，空闲时共同切换，不依据过期的 URL 判断',async()=>{
 const sw=release(storage());
 let answer='busy';
 const peer={id:'second',url:origin+'/#/games',postMessage(msg,ports){
  if(msg.type==='check-update-safe'){ports[0].postMessage(answer);ports[0].close();}
 }};
 sw.windows.push(peer);
 assert.equal(await sw.message('apply-update'),'busy');
 assert.equal(sw.skipped,false);
 answer='ready';
 await sw.message('apply-update');
 assert.equal(sw.skipped,true);
});

test('安装进度只发给同目录页面，错误内容拒绝激活并发出失败提示',async()=>{
 const sw=release(storage(),'/s/demo/'),received=[];
 sw.windows.push({id:'current',url:origin+'/s/demo/#/games',postMessage:data=>received.push(data)},
   {id:'other',url:origin+'/#/games',postMessage:()=>assert.fail('其他目录不能收到提示')});
 await sw.install();
 assert.deepEqual(received.map(r=>r.done),[0,2]);
 const failed=release(storage(),'/s/demo/');
 failed.windows.push(...sw.windows);
 failed.network['./app.js']='bad';
 await assert.rejects(failed.install(),/校验失败/);
 assert.equal(received.at(-1).failed,true);
});
