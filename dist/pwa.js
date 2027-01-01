import {version,changes} from './release.js';

export function updateSafe(view,params={}){
 if(view==='games')return !params.game&&!params.tab;
 return view!=='avatar'&&view!=='practice'&&view!=='museum'&&view!=='puzzles'&&!((view==='poetry'||view==='thinking')&&params.round);
}

export function setupPWA(){
 document.body.dataset.appVersion=version;
 const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 const sw=window.isSecureContext?navigator.serviceWorker:null;
 const banner=document.querySelector('#update-notice');
 const update=banner.querySelector('button'),later=banner.querySelector('[data-later]');
 const message=banner.querySelector('strong'),bar=banner.querySelector('progress');
 const statusKey='math-island-v1:last-update-check:'+location.pathname.replace(/index\.html$/,'');
 let registration,job,checking,applying,progress,revision,lastCheck=0,checked=0;
 let safe=false,controlled=!!sw?.controller,reloadPending=false;
 let error='',hint='',dismissed=false,autoTimer,port,timeout;
 const watched=new WeakSet();
 const idleTime=30000;
 let lastInteraction=0;
 try{checked=Number(localStorage.getItem(statusKey))||0;}catch{}
 const canSwitch=()=>safe&&!job&&!document.querySelector('dialog[open],:is(input,textarea,[contenteditable]):focus');
 const available=()=>registration?.waiting;
 const pending=()=>available()||progress||error;
 function status(){
  if(local)return '本机开发模式，刷新即可读取最新文件。';
  if(!sw)return '此浏览器不支持离线更新。';
  if(applying)return '正在确认其他窗口的进度…';
  if(hint)return hint;
  if(available())return dismissed||!safe?'新版已准备好。':'新版已准备好，空闲 30 秒后自动更新。';
  if(error)return error;
  if(progress)return '发现新版本，正在准备 '+Math.floor(100*progress.done/progress.total)+'%';
  if(registration?.installing)return '正在准备首次离线使用…';
  if(checking)return '正在检查更新…';
  if(!navigator.onLine)return '当前离线，联网后会再检查。';
  return checked?'当前已是最新版本。':'正在连接更新服务…';
 }
 function render(){
  const waiting=available();
  const notice=!!pending()&&!dismissed&&!job&&safe;
  banner.hidden=!notice;
  message.textContent=status();
  update.hidden=!(waiting||error);
  update.disabled=!!(applying||checking);
  update.textContent=waiting?'立即更新':'重新尝试';
  later.disabled=!!applying;
  bar.hidden=!progress||!!waiting||!!error;
  if(progress){bar.max=progress.total;bar.value=progress.done;}
  const panel=document.querySelector('#version-panel');
  if(!panel)return;
  panel.querySelector('#app-version').textContent=version+(revision?' · '+revision.slice(0,8):'');
  panel.querySelector('#update-status').textContent=status();
  panel.querySelector('#last-check').textContent=checked?new Date(checked).toLocaleString('zh-CN',{hour12:false}):'尚未检查';
  const action=panel.querySelector('#check-update');
  action.hidden=local||!sw;
  action.disabled=!!(checking||applying||job);
  action.textContent=waiting?'立即更新':error?'重新尝试':'检查更新';
 }
 // Count idle time from the last interaction. A modal or an active game
 // postpones the entire switch, even when another tab initiated it.
 function schedule(delay=idleTime,confirmed=false){
  clearTimeout(autoTimer);
  if(!available()||dismissed||!safe||applying||job||document.hidden)return;
  autoTimer=setTimeout(()=>{
   if(canSwitch()&&!document.hidden)apply(!confirmed);
   else schedule(delay,confirmed);
  },delay);
 }
 function finish(text=''){
  clearTimeout(timeout);
  port?.close();
  applying=false;hint=text;
  render();
 }
 function apply(automatic=false){
  const worker=available();
  if(!worker||applying||!canSwitch())return;
  clearTimeout(autoTimer);
  applying=true;dismissed=false;
  render();
  const channel=new MessageChannel();
  port=channel.port1;
  port.onmessage=event=>{
   if(event.data==='later'){dismissed=true;finish();return;}
   const blocked=event.data==='unavailable';
   finish(blocked?'其他窗口暂时没有响应，关闭旧版窗口后可重试。':'其他窗口正在使用，结束后会自动更新。');
   if(!blocked)schedule(5000,!automatic);
  };
  timeout=setTimeout(()=>finish('切换超时，请稍后重试。'),15000);
  try{worker.postMessage({type:'apply-update',coordinated:true,automatic},[channel.port2]);}
  catch{finish('版本已变化，请重新检查。');}
 }
 function watch(){
  const worker=registration.installing;
  if(!worker||watched.has(worker))return;
  watched.add(worker);
  const upgrading=!!registration.active;
  if(upgrading){
   error=hint='';dismissed=false;
   progress={done:0,total:1};
   worker.postMessage({type:'get-progress'});
  }
  worker.addEventListener('statechange',()=>{
   if(worker.state==='redundant'){
    progress=null;
    if(!registration.waiting&&(!registration.installing||registration.installing===worker))error='新版未能准备好，已保留当前版本。';
   }else if(worker.state==='installed'){
    progress=null;error=hint='';
    schedule();
   }
   render();
  });
  render();
 }
 function checkedNow(){
  checked=lastCheck=Date.now();
  try{localStorage.setItem(statusKey,String(checked));}catch{}
 }
 function check(force=false){
  if(!sw||local||checking||applying)return;
  if(force){dismissed=false;hint='';}
  if(available()||registration?.installing){render();schedule();return;}
  if(!navigator.onLine&&registration){error='';render();return;}
  if(!force&&Date.now()-lastCheck<60000)return;
  lastCheck=Date.now();
  error='';
  checking=(async()=>{
   if(!registration||(!registration.active&&!registration.installing&&!registration.waiting)){
    registration=await sw.register('./sw.js',{updateViaCache:'none'});
    registration.addEventListener('updatefound',watch);
    watch();
   }
   if(!navigator.onLine)return;
   if(registration.active&&!registration.waiting&&!registration.installing)await registration.update();
   checkedNow();
   watch();
  })().catch(()=>{error='检查更新失败，请联网后重试。';})
   .finally(()=>{checking=null;render();schedule();});
  render();
  return checking;
 }
 function warm(worker){
  worker?.postMessage({type:'get-version'});
  if(navigator.onLine)worker?.postMessage({type:'warm-images'});
 }
 function reloadIfSafe(){
  if(reloadPending&&canSwitch()){reloadPending=false;location.reload();}
 }
 later.onclick=()=>{dismissed=true;clearTimeout(autoTimer);render();};
 update.onclick=()=>available()?apply():check(true);
 if(sw&&local){
  // Only retire the worker belonging to this local project.
  sw.getRegistration('./').then(reg=>{
   if(reg?.scope===new URL('./',location.href).href)return reg.unregister();
  }).catch(()=>{});
 }else if(sw){
  sw.addEventListener('message',event=>{
   const data=event.data;
   if(data?.type==='check-update-safe'){
    const postponed=data.automatic&&dismissed;
    const interacting=data.automatic&&!document.hidden&&Date.now()-lastInteraction<idleTime;
    event.ports[0]?.postMessage(postponed?'later':canSwitch()&&!interacting?'ready':'busy');
   }else if(data?.type==='version'&&event.source===sw.controller){
    revision=data.revision;render();
   }else if(data?.type==='update-progress'&&controlled&&
     event.source===registration?.installing){
    if(data.failed){progress=null;error='更新未完成，已保留当前版本。';}
    else progress=data;
    render();
   }
  });
  sw.addEventListener('controllerchange',()=>{
   if(!sw.controller)return;
   const replacing=controlled;
   controlled=true;
   progress=null;error='';
   finish();
   if(replacing){reloadPending=true;reloadIfSafe();}
   else warm(sw.controller);
  });
  document.addEventListener('close',reloadIfSafe,true);
  document.addEventListener('focusout',()=>{if(reloadPending)queueMicrotask(reloadIfSafe);});
  for(const event of ['pointerdown','keydown','input','scroll']){
   document.addEventListener(event,()=>{
    lastInteraction=Date.now();
    if(available())schedule();
   },{passive:true});
  }
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden){reloadIfSafe();check();schedule();}
  });
  window.addEventListener('online',()=>{lastCheck=0;check();warm(sw.controller);});
  window.addEventListener('offline',render);
  window.addEventListener('pageshow',event=>{if(event.persisted)check();});
  setInterval(()=>{if(!document.hidden&&navigator.onLine)check();},5*60*1000);
  check();
  sw.ready.then(reg=>{warm(reg.active);render();});
 }
 return {
  setView(view,params){
   safe=updateSafe(view,params);
   render();schedule();
   if(reloadPending)queueMicrotask(reloadIfSafe);
  },
  mount(panel,modal){
   const list=panel.querySelector('ul');
   for(const line of changes){
    const item=document.createElement('li');item.textContent=line;list.append(item);
   }
   panel.querySelector('#check-update').onclick=()=>{
    if(!available())return check(true);
    if(document.querySelector('#import-preview')?.childElementCount){
     panel.querySelector('#update-status').textContent='请先完成或取消存档导入。';return;
    }
    modal.close();apply();
   };
   render();
   return !!sw&&!local;
  },
  prepare(onProgress,{repair=false}={}){
   if(job)return job;
   job=(async()=>{
    if(!sw||local)throw Error('离线使用需要 HTTPS 地址，请先完成远程部署。');
    const reg=await Promise.race([sw.ready,new Promise(resolve=>setTimeout(()=>resolve(null),30000))]);
    if(!reg?.active)throw Error(error||'应用仍在准备，请稍后再试。');
    const channel=new MessageChannel();
    await new Promise((resolve,reject)=>{
     let timer;
     const timeout=()=>{clearTimeout(timer);timer=setTimeout(()=>finish(new Error('下载超时，请检查网络后重试。')),60000);};
     const finish=err=>{clearTimeout(timer);channel.port1.close();err?reject(err):resolve();};
     channel.port1.onmessage=event=>{
      const message=event.data;
      if(message.type==='queued'){timeout();onProgress('正在完成后台下载，请稍候…');}
      if(message.type==='progress'){timeout();onProgress(`正在准备离线素材：${message.done} / ${message.total}`);}
      if(message.type==='done'){onProgress('全部离线素材已准备好，可以断网继续玩。浏览器清理缓存后需重新准备。');finish();}
      if(message.type==='error')finish(new Error(message.failed?`还有 ${message.failed} 份素材未准备好，请保持联网后重试；已完成的素材会保留。`:'图片缓存无法写入，请检查网络或设备剩余空间后重试。'));
     };
     timeout();reg.active.postMessage({type:'prepare-offline',repair},[channel.port2]);
    });
   })().finally(()=>{job=null;render();schedule();reloadIfSafe();});
   render();
   return job;
  }
 };
}
