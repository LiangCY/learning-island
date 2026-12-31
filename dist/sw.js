importScripts('./offline-manifest.js');
const scope=self.registration.scope;
const manifest=self.OFFLINE_MANIFEST;
const prefix=new URL(scope).pathname==='/'?'learning-island-':'learning-island:'+scope+':';
const CACHE='learning-island:files:'+scope;
const completeKey=new URL('./.offline-complete',scope).href;
const pathname=file=>new URL(file,scope).pathname;
const shell=manifest.shell.map(pathname);
const assets=manifest.assets.map(pathname);
const images=new Set(assets);
const hashes=new Map(Object.entries(manifest.hashes).map(([file,hash])=>[pathname(file),hash]));
// These URLs are internal Cache Storage keys. Network requests use the original paths.
const key=url=>url+'?v='+hashes.get(url);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

function usable(response,url){
 if(!response?.ok||response.headers.get('content-length')==='0')return false;
 if(!images.has(url))return true;
 const type=(response.headers.get('content-type')||'').toLowerCase();
 return type.startsWith('image/')||type.startsWith('application/octet-stream');
}
async function download(request){
 let response;
 for(let attempt=0;attempt<3;attempt++){
  try{
   response=await fetch(request);
   if(response.status<500&&response.status!==429||attempt===2)return response;
   await response.body?.cancel().catch(()=>{});
  }catch(error){if(attempt===2)throw error;}
  await delay(350*(attempt+1));
 }
 return response;
}

async function verified(response,url){
 if(!usable(response,url))return false;
 const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')===hashes.get(url);
}

async function loadFile(url){
 const response=await download(new Request(url,{cache:'reload'}));
 if(!await verified(response,url))throw Error('文件校验失败 '+url);
 return response;
}

// The previous release stored plain paths in one cache per revision.
async function legacyNames(){
 return (await caches.keys()).filter(name=>name.startsWith(prefix)&&/^[a-f0-9]{20}$/.test(name.slice(prefix.length)));
}

async function install(){
 const cache=await caches.open(CACHE);
 const legacy=await Promise.all((await legacyNames()).map(name=>caches.open(name)));
 const previous=new Set((await cache.keys()).map(request=>new URL(request.url).pathname));
 const complete=await cache.match(completeKey);
 const queue=[...shell,...assets];
 async function worker(){
  while(queue.length){
   const url=queue.shift();
   if(usable(await cache.match(key(url)),url))continue;
   let required=!images.has(url)||complete||previous.has(url);
   let copy;
   for(const old of legacy){
    const saved=await old.match(url);
    if(!saved)continue;
    required=true;
    if(await verified(saved,url)){copy=saved;break;}
   }
   // Only populate previously cached images unless full offline mode was requested.
   if(required)await cache.put(key(url),copy||await loadFile(url));
  }
 }
 await Promise.all(Array.from({length:4},worker));
}

async function activate(){
 const cache=await caches.open(CACHE);
 const keep=new Set([...hashes.keys()].map(url=>new URL(key(url),scope).href));
 keep.add(completeKey);
 const stored=new Set((await cache.keys()).map(request=>request.url));
 // Recognize complete collections migrated from the old format without a marker.
 if(!stored.has(completeKey)&&assets.every(url=>stored.has(new URL(key(url),scope).href))){
  await cache.put(completeKey,new Response('1'));
 }
 for(const url of stored)if(!keep.has(url))await cache.delete(url);
 for(const name of await legacyNames())await caches.delete(name);
 await self.clients.claim();
}

self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil(activate()));

self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 const path=url.pathname;
 if(event.request.method!=='GET'||url.origin!==self.location.origin||url.search||!hashes.has(path))return;
 event.respondWith((async()=>{
  let cache;
  try{
   cache=await caches.open(CACHE);
   const saved=await cache.match(key(path));
   if(usable(saved,path))return saved;
  }catch{cache=null;}
  const response=await loadFile(path);
  if(cache)event.waitUntil(cache.put(key(path),response.clone()).catch(()=>{}));
  return response;
 })());
});

// A waiting worker sees the old worker's clients only with includeUncontrolled.
self.addEventListener('message',event=>{
 if(event.data?.type!=='apply-update'||!event.source||!event.ports[0])return;
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const other=windows.some(client=>client.id!==event.source.id&&
   [pathname('./'),pathname('./index.html')].includes(new URL(client.url).pathname));
  if(other){event.ports[0].postMessage('busy');return;}
  await self.skipWaiting();
 })());
});

// Serialize preparations. Each caller receives progress and failures only after
// every worker has finished, so a retry does not race unfinished cache writes.
let preparation=Promise.resolve();
self.addEventListener('message',event=>{
 if(event.data?.type!=='prepare-offline'||!event.ports[0])return;
 const port=event.ports[0],repair=event.data.repair===true;
 const job=preparation.catch(()=>{}).then(async()=>{
  let done=0,index=0,failed=0,heartbeat;
  const send=()=>port.postMessage({type:'progress',done,total:assets.length,failed});
  try{
   const cache=await caches.open(CACHE);
   send();heartbeat=setInterval(send,15000);
   await Promise.all(Array.from({length:3},async()=>{
    while(index<assets.length){
     const url=assets[index++];
     try{
      const saved=repair?null:await cache.match(key(url));
      if(!usable(saved,url)){
       await cache.put(key(url),await loadFile(url));
      }
      done++;
     }catch{failed++;}
     send();
    }
   }));
   if(!failed)await cache.put(completeKey,new Response('1'));
   port.postMessage({type:failed?'error':'done',failed});
  }catch{port.postMessage({type:'error'});}finally{clearInterval(heartbeat);port.close();}
 });
 preparation=job;event.waitUntil(job);
});
