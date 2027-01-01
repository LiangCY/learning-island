// Skin IDs are persisted in appearance and practice reports. Keep them stable.
export const SKINS={
 midnight:{name:'元旦钟声',main:'#394fa5',dark:'#24377c',tint:'#e0eaff',paper:'#f5f8ff',ink:'#1d2c5a',muted:'#465883',line:'#cad8ef',illustrated:true,greeting:'元旦快乐，小小探险家！'},
 newyear:{name:'春节灯会',main:'#b72b27',dark:'#85221f',tint:'#ffe6d5',paper:'#fff8ef',ink:'#51271e',muted:'#795044',line:'#ebcdb4',illustrated:true,greeting:'新春快乐，小小探险家！'},
 green:{name:'森林绿',main:'#12796b',dark:'#09584e',tint:'#e5f2ec',paper:'#f7faf5',ink:'#193f3a',muted:'#61786f',line:'#d8e6db'},
 pink:{name:'樱花粉',main:'#ad3e72',dark:'#812a53',tint:'#fbe6ef',paper:'#fff7fa',ink:'#54263c',muted:'#896375',line:'#efd5e0'},
 blue:{name:'天空蓝',main:'#216eb0',dark:'#174b80',tint:'#e1effb',paper:'#f6faff',ink:'#203c56',muted:'#60778d',line:'#d4e2f0'},
 yellow:{name:'阳光黄',main:'#906300',dark:'#684700',tint:'#fff1bc',paper:'#fffdf4',ink:'#4a3b1a',muted:'#807453',line:'#e9dfbd'},
 purple:{name:'星空紫',main:'#784bb1',dark:'#54307f',tint:'#efe6fc',paper:'#fbf8ff',ink:'#413052',muted:'#7b698c',line:'#e3d8ef'},
 red:{name:'珊瑚红',main:'#b74343',dark:'#853030',tint:'#fce5e3',paper:'#fff8f5',ink:'#572d2b',muted:'#8c6966',line:'#efd7d2'}
};

export const greeting=skin=>SKINS[skin].greeting||'小小探险家，准备好了吗？';

export function skinChoices(current){
 const scenes=[],colors=[];
 for(const [id,s] of Object.entries(SKINS)){
  const active=id===current;
  const photo=s.illustrated?'<i aria-hidden="true"></i>':'';
  const swatch=`<span aria-hidden="true">${active?'✓':''}</span>`;
  const list=s.illustrated?scenes:colors;
  list.push(`<button type="button" class="skin-choice${active?' active':''}" data-skin="${id}" style="--swatch:${s.main};--swatch-bg:${s.tint}" aria-pressed="${active}">${photo}${swatch}${s.name}</button>`);
 }
 return `<fieldset class="skin-scenes"><legend>主题皮肤</legend>${scenes.join('')}</fieldset>
 <fieldset class="skin-colors"><legend>基础配色</legend>${colors.join('')}</fieldset>`;
}
