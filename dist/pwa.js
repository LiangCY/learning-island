export function setupPWA(){
 let registration=null,error='',job=null;
 const supported=window.isSecureContext&&'serviceWorker' in navigator;
 const banner=document.querySelector('#update-notice');
 const update=banner.querySelector('button');
 const message=banner.querySelector('strong');
 let safe=false,dismissed=null,applying=false,lastCheck=0;
 let timer,port;
 const pendingText=()=>safe?'新版已准备好，关闭此面板后可立即更新。':'新版已准备好，回到首页后可更新。';

 function render(){
  const waiting=registration?.waiting;
  banner.hidden=!safe||!waiting||waiting===dismissed||!!job;
  update.disabled=applying;
 }
 function watch(){
  const worker=registration.installing;
  worker?.addEventListener('statechange',()=>{
   if(worker.state==='installed'||worker.state==='redundant')render();
  });
  render();
 }
 async function check(force=false){
  if(!supported)return '当前环境不支持离线更新。';
  if(!registration)return error||'离线服务尚未就绪，请稍后重试。';
  if(force){
   dismissed=null;
   message.textContent='发现新版本';
  }
  if(!registration.installing&&!registration.waiting&&(force||Date.now()-lastCheck>60000)){
   lastCheck=Date.now();
   try{await registration.update();}
   catch{return '检查更新失败，请联网后重试。';}
  }
  const worker=registration.installing;
  if(force&&worker){
   // update() resolves before the worker has finished validating the release.
   await new Promise(resolve=>{
    function done(){
     clearTimeout(timeout);
     worker.removeEventListener('statechange',onChange);
     resolve();
    }
    function onChange(){if(worker.state!=='installing')done();}
    const timeout=setTimeout(done,30000);
    worker.addEventListener('statechange',onChange);
    onChange();
   });
   if(worker.state==='redundant')return '新版未能准备好，已保留当前版本。请稍后重试。';
  }
  render();
  if(registration.waiting)return pendingText();
  return registration.installing?'仍在后台准备，完成后会提示。':'当前已是最新版本。';
 }
 const ready=supported?navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(async value=>{
  registration=value;
  registration.addEventListener('updatefound',watch);
  watch();
  if(registration.active)check();
  await navigator.serviceWorker.ready;
  return value;
 }).catch(()=>{error='离线准备未能启动，请联网后重新打开应用。';return null;}):Promise.resolve(null);

 function finish(text){
  clearTimeout(timer);
  port?.close();
  applying=false;
  message.textContent=text;
  render();
 }
 banner.querySelector('[data-later]').onclick=()=>{
  if(!applying){dismissed=registration?.waiting;render();}
 };
 update.onclick=()=>{
  const worker=registration?.waiting;
  if(!worker||!safe||job||applying)return;
  applying=true;
  message.textContent='正在切换版本…';
  render();
  const channel=new MessageChannel();
  port=channel.port1;
  port.onmessage=()=>finish('请先关闭其他学习探险岛窗口，再点立即更新。');
  timer=setTimeout(()=>finish('切换超时，请稍后重试。'),15000);
  worker.postMessage({type:'apply-update'},[channel.port2]);
 };
 if(supported){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
   const reload=applying&&safe&&!job;
   finish('发现新版本');
   if(reload)location.reload();
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  window.addEventListener('online',()=>{lastCheck=0;check();});
 }
 return {
  setView(view,params){
   // Never replace an active worksheet, drawing, game or museum session.
   if(!safe&&!applying)message.textContent='发现新版本';
   safe=!['practice','games','museum'].includes(view)&&!(view==='poetry'&&params.round);
   render();
  },
  check:()=>check(true),
  status:()=>!supported?'当前环境不支持离线缓存，请使用支持离线功能的浏览器打开 HTTPS 地址。':error|| (registration?.waiting&&registration.waiting!==dismissed?pendingText():'请保持联网，点下方按钮准备全部素材。'),
  prepare(onProgress,{repair=false}={}){
   if(job)return job;
   job=(async()=>{
    if(!supported)throw Error('离线使用需要 HTTPS 地址，请先完成远程部署。');
    const reg=await Promise.race([ready,new Promise(resolve=>setTimeout(()=>resolve(null),30000))]);
    if(!reg?.active)throw Error(error||'应用仍在准备，请稍后再试。');
    const channel=new MessageChannel();
    await new Promise((resolve,reject)=>{
     let timer;
     const timeout=()=>{clearTimeout(timer);timer=setTimeout(()=>finish(new Error('下载超时，请检查网络后重试。')),60000);};
     const finish=err=>{clearTimeout(timer);channel.port1.close();err?reject(err):resolve();};
     channel.port1.onmessage=event=>{
      const message=event.data;
      if(message.type==='progress'){timeout();onProgress(`正在准备离线素材：${message.done} / ${message.total}`);}
      if(message.type==='done'){onProgress('全部离线素材已准备好，可以断网继续玩。浏览器清理缓存后需重新准备。');finish();}
      if(message.type==='error')finish(new Error(message.failed?`还有 ${message.failed} 份素材未准备好，请保持联网后重试；已完成的素材会保留。`:'图片缓存无法写入，请检查网络或设备剩余空间后重试。'));
     };
     timeout();reg.active.postMessage({type:'prepare-offline',repair},[channel.port2]);
    });
   })().finally(()=>{job=null;render();});
   render();
   return job;
  }
 };
}
