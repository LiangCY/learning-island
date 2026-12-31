import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {offlineManifest,manifestSource} from '../scripts/prepare-pwa.mjs';

const dist=new URL('../dist/',import.meta.url);
const text=file=>readFile(new URL(file,dist),'utf8');
const generated=await offlineManifest();

test('离线清单覆盖所有发布文件且版本对应当前内容，排除历史未发布素材',async()=>{
 assert.equal(await text('offline-manifest.js'),manifestSource(generated),'发布前运行 npm run prepare:pwa');
 for(const file of ['./','./app.js','./gomoku-worker.js','./backup.js','./poetry-data.js','./dino/museum.js'])assert.ok(generated.shell.includes(file),file);
 assert.ok(generated.assets.includes('./assets/companions/fox-v3.png'));
 assert.ok(!generated.assets.some(file=>file.startsWith('./assets/games/')||file.startsWith('./assets/cards/zootopia/')));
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

test('同源根目录与子目录安装离线缓存，升级只清理各自旧版',async()=>{
 const worker=await text('sw.js');
 const cachesByName=new Map();
 const caches={
  open:async name=>({addAll:paths=>cachesByName.set(name,Array.from(paths))}),
  keys:async()=>[...cachesByName.keys()],
  delete:async name=>cachesByName.delete(name)
 };
 async function install(path,revision){
  const scope='https://example.org'+path;
  const handlers={};
  const self={registration:{scope},clients:{claim(){}},addEventListener:(name,fn)=>{handlers[name]=fn;}};
  const importScripts=file=>{
   assert.equal(new URL(file,scope).href,scope+'offline-manifest.js');
   self.OFFLINE_MANIFEST={...generated,revision};
  };
  runInNewContext(worker,{self,caches,importScripts,URL});
  for(const event of ['install','activate']){
   let pending;
   handlers[event]({waitUntil:promise=>{pending=promise;}});
   await pending;
  }
  const entry=[...cachesByName].find(([,paths])=>paths.includes(path));
  assert.ok(entry);
  assert.deepEqual(entry[1],generated.shell.map(file=>new URL(file,scope).pathname));
  return entry[0];
 }
 const a=await install('/','old'),b=await install('/s/demo/','old');
 assert.notEqual(a,b);
 const c=await install('/','new');
 assert.deepEqual([...cachesByName.keys()],[b,c]);
 const d=await install('/s/demo/','new');
 assert.deepEqual([...cachesByName.keys()],[c,d]);
});
