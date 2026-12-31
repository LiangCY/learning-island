importScripts('./offline-manifest.js');
const scope=self.registration.scope;
// Cache Storage is shared across the origin. Only the root owns the legacy prefix.
const prefix=new URL(scope).pathname==='/'?'learning-island-':'learning-island:'+scope+':';
const CACHE=prefix+self.OFFLINE_MANIFEST.revision;
const scopedPaths=paths=>paths.map(path=>new URL(path,scope).pathname);
const shell=scopedPaths(self.OFFLINE_MANIFEST.shell);
const assets=scopedPaths(self.OFFLINE_MANIFEST.assets);
const allowed=new Set([...shell,...assets]);
const images=new Set(assets);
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

self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(shell)));
 // Keep the current app running until its windows close before activating updates.
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin||url.search||!allowed.has(url.pathname))return;
 event.respondWith((async()=>{
  let cache;
  try{
   cache=await caches.open(CACHE);
   const saved=await cache.match(url.pathname);
   if(usable(saved,url.pathname))return saved;
   if(saved)await cache.delete(url.pathname);
  }catch{cache=null;}
  const response=await download(event.request);
  if(cache&&usable(response,url.pathname)){
   // Deliver the network response immediately. Slow or failed cache writes
   // must never turn a successfully downloaded image into a broken image.
   const copy=response.clone();
   event.waitUntil(Promise.resolve().then(()=>cache.put(url.pathname,copy)).catch(()=>{}));
  }
  return response;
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
   if(repair)await Promise.all(assets.map(url=>cache.delete(url)));
   await Promise.all(Array.from({length:3},async()=>{
    while(index<assets.length){
     const url=assets[index++];
     try{
      const saved=await cache.match(url);
      if(!usable(saved,url)){
       if(saved)await cache.delete(url);
       const response=await download(new Request(url,{cache:'reload'}));
       if(!usable(response,url))throw Error('图片响应无效');
       await cache.put(url,response);
      }
      done++;
     }catch{failed++;}
     send();
    }
   }));
   port.postMessage({type:failed?'error':'done',failed});
  }catch{port.postMessage({type:'error'});}finally{clearInterval(heartbeat);port.close();}
 });
 preparation=job;event.waitUntil(job);
});
