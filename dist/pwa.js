export function setupPWA(){
 let registration=null,error='',job=null;
 const supported=window.isSecureContext&&'serviceWorker' in navigator;
 const ready=supported?navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(async value=>{registration=value;await navigator.serviceWorker.ready;return value;}).catch(()=>{error='离线准备未能启动，请联网后重新打开应用。';return null;}):Promise.resolve(null);
 return {
  status:()=>!supported?'当前环境不支持离线缓存，请使用支持离线功能的浏览器打开 HTTPS 地址。':error|| (registration?.waiting?'新版已准备好，关闭所有应用窗口后重新打开即可更新。':'请保持联网，点下方按钮准备全部素材。'),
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
   })().finally(()=>{job=null;});
   return job;
  }
 };
}
