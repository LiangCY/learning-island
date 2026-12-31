// An older development worker may still own a local tab. Retire it without
// touching storage, interrupting a worksheet or affecting other scopes.
if (['localhost','127.0.0.1','[::1]'].includes(self.location.hostname)) {
 self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
 // Claim without a fetch handler. The next network-loaded page unregisters
 // this scope, avoiding an unregister/activation race on fast reloads.
 self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
} else {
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
 const signal=typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(images.has(url)?300000:120000):undefined;
 const response=await download(new Request(url,{cache:'reload',signal}));
 if(!await verified(response,url))throw Error('文件校验失败 '+url);
 return response;
}

// The previous release stored plain paths in one cache per revision.
async function legacyNames(){
 return (await caches.keys()).filter(name=>name.startsWith(prefix)&&/^[a-f0-9]{20}$/.test(name.slice(prefix.length)));
}

const isApp=client=>{
 const url=new URL(client.url);
 return url.origin===self.location.origin && [pathname('./'),pathname('./index.html')].includes(url.pathname);
};
async function pages(){
 return (await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(isApp);
}
let progress;
async function report(done,failed=false){
 progress={type:'update-progress',revision:manifest.revision,done,total:shell.length,failed};
 for(const client of await pages())client.postMessage?.(progress);
}

// Installation never waits on artwork. The active release keeps its own hashed
// entries until every essential file in the candidate has passed verification.
async function install(){
 const cache=await caches.open(CACHE);
 const legacy=await Promise.all((await legacyNames()).map(name=>caches.open(name)));
 const queue=[...shell];
 let done=0,failed=false;
 await report(0);
 async function worker(){
  while(queue.length&&!failed){
   const url=queue.shift();
   if(!usable(await cache.match(key(url)),url)){
    let copy;
    for(const old of legacy){
     const saved=await old.match(url);
     if(await verified(saved,url)){copy=saved;break;}
    }
    await cache.put(key(url),copy||await loadFile(url));
   }
   if(++done%4===0||done===shell.length)await report(done);
  }
 }
 try{await Promise.all(Array.from({length:4},worker));}
 catch(error){failed=true;await report(done,true);throw error;}
}

// Keep a previous picture for offline use until the replacement is verified.
// No background job ever deletes a candidate release's files.
const priorImages=new Map();
async function activate(){
 const cache=await caches.open(CACHE);
 const keep=new Set([...hashes.keys()].map(url=>new URL(key(url),scope).href));
 keep.add(completeKey);
 const stored=new Set((await cache.keys()).map(request=>request.url));
 for(const url of stored){
  if(keep.has(url))continue;
  const path=new URL(url).pathname;
  if(images.has(path)&&!stored.has(new URL(key(path),scope).href)){
   priorImages.set(path,url);
  }else await cache.delete(url);
 }
 await self.clients.claim();
}

self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil(activate()));

const inFlight=new Map();
async function previousImages(cache){
 const prior=new Map();
 for(const {url} of await cache.keys()){
  const path=new URL(url).pathname;
  if(images.has(path)&&url!==new URL(key(path),scope).href)prior.set(path,url);
 }
 return prior;
}
function saveImage(cache,path,previous){
 if(inFlight.has(path))return inFlight.get(path);
 const job=(async()=>{
  const response=await loadFile(path);
  try{
   await cache.put(key(path),response.clone());
   if(previous)await cache.delete(previous);
   priorImages.delete(path);
   return {response,saved:true};
  }catch{
   // A full disk must not turn a successful online image into a broken one.
   return {response,saved:false};
  }
 })().finally(()=>inFlight.delete(path));
 inFlight.set(path,job);
 return job;
}
async function readImage(cache,path){
 const previous=priorImages.get(path);
 try{return (await saveImage(cache,path,previous)).response.clone();}
 catch(error){
  // The worker may have restarted while the device was offline.
  const fallback=previous||(await previousImages(cache)).get(path);
  const saved=fallback&&await cache.match(fallback);
  if(usable(saved,path))return saved;
  for(const name of await legacyNames()){
   const old=await (await caches.open(name)).match(path);
   if(usable(old,path))return old;
  }
  throw error;
 }
}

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
  if(cache&&images.has(path))return readImage(cache,path);
  const response=await loadFile(path);
  if(cache)event.waitUntil(cache.put(key(path),response.clone()).catch(()=>{}));
  return response;
 })());
});

// A waiting worker cannot infer the current hash route from Client.url.
// Ask each live page about unsaved work. Older or suspended pages fail closed.
function probe(client,automatic){
 if(!client.postMessage)return Promise.resolve('busy');
 return new Promise(resolve=>{
  const channel=new MessageChannel();
  function finish(status){clearTimeout(timer);channel.port1.close();resolve(status);}
  const timer=setTimeout(()=>finish('unavailable'),3000);
  channel.port1.onmessage=event=>finish(['ready','later'].includes(event.data)?event.data:'busy');
  try{client.postMessage({type:'check-update-safe',automatic},[channel.port2]);}
  catch{finish('unavailable');}
 });
}
self.addEventListener('message',event=>{
 const port=event.ports[0];
 if(!event.source)return;
 if(event.data?.type==='get-progress'&&progress)event.source.postMessage(progress);
 if(event.data?.type==='get-version')event.source.postMessage({type:'version',revision:manifest.revision});
 if(event.data?.type!=='apply-update'||!port)return;
 event.waitUntil((async()=>{
  const clients=await pages();
  // Old single-window releases check the invoking page before sending.
  const peers=clients.filter(c=>event.data.coordinated||c.id!==event.source.id);
  const states=await Promise.all(peers.map(client=>probe(client,event.data.automatic)));
  if(states.includes('later'))return port.postMessage('later');
  if(states.includes('unavailable'))return port.postMessage('unavailable');
  if(states.includes('busy'))return port.postMessage('busy');
  const known=new Set(clients.map(c=>c.id));
  if((await pages()).some(c=>!known.has(c.id)))return port.postMessage('busy');
  await self.skipWaiting();
 })());
});

let preparation=Promise.resolve(),warming=null;
async function prepareImages({background,repair,port}){
 const cache=await caches.open(CACHE);
 const prior=await previousImages(cache);
 const names=await legacyNames();
 const legacy=await Promise.all(names.map(name=>caches.open(name)));
 const full=!background||!!await cache.match(completeKey);
 let done=0,index=0,failed=0;
 const send=()=>port?.postMessage({type:'progress',done,total:assets.length,failed});
 const heartbeat=port&&setInterval(send,15000);
 try{
  send();
  await Promise.all(Array.from({length:3},async()=>{
   while(index<assets.length){
    const url=assets[index++];
    try{
     const saved=repair?null:await cache.match(key(url));
     if(!usable(saved,url)){
      let required=full||prior.has(url),copy;
      for(const old of legacy){
       const previous=await old.match(url);
       if(!previous)continue;
       required=true;
       if(!repair&&await verified(previous,url)){copy=previous;break;}
      }
      if(copy)await cache.put(key(url),copy);
      else if(required){
       const result=await saveImage(cache,url,prior.get(url));
       if(!result.saved)throw Error('图片无法保存');
      }
      else continue;
     }
     done++;
    }catch{failed++;}
    send();
   }
  }));
  if(done===assets.length)await cache.put(completeKey,new Response('1'));
  if(!failed)for(const name of names)await caches.delete(name);
  port?.postMessage({type:failed?'error':'done',failed});
 }finally{if(heartbeat)clearInterval(heartbeat);}
}
self.addEventListener('message',event=>{
 const background=event.data?.type==='warm-images';
 const port=event.ports[0];
 if(!background&&!(event.data?.type==='prepare-offline'&&port))return;
 if(background&&warming){event.waitUntil(warming);return;}
 // An explicit request may follow a slow automatic download. Keep its
 // progress channel alive while queued without starting duplicate requests.
 const queued=port&&setInterval(()=>port.postMessage({type:'queued'}),15000);
 const job=preparation.then(()=>{
  if(queued)clearInterval(queued);
  return prepareImages({background,repair:event.data.repair===true,port});
 })
  .catch(()=>port?.postMessage({type:'error'})).finally(()=>port?.close());
 preparation=job;
 if(background)warming=job.finally(()=>{warming=null;});
 event.waitUntil(job);
});
}
