import {SKINS} from './skins.js';
export {SKINS};
export const PETS={
 fox:{name:'狐狸阿橙',nickname:'阿橙',row:0,effect:'暖阳闪光',stages:['林间幼崽','绿衣伙伴','森林探险家','太阳守护者'],accent:'#ec9246',spark:'✦'},
 rabbit:{name:'兔子朵朵',nickname:'朵朵',row:1,effect:'花瓣轻舞',stages:['软萌幼崽','花间伙伴','花园探险家','花园守护者'],accent:'#db74a3',spark:'❋'},
 panda:{name:'熊猫团团',nickname:'团团',row:2,effect:'竹林光环',stages:['竹林幼崽','竹叶伙伴','竹林探险家','竹林守护者'],accent:'#389f7b',spark:'❖'},
 cat:{name:'猫咪星米',nickname:'星米',row:3,effect:'星光旋转',stages:['好奇幼崽','星衣伙伴','星夜探险家','星空守护者'],accent:'#9374d3',spark:'✧'}
};
export const LEVELS=[0,60,180,360];
export const petId=id=>Object.hasOwn(PETS,id)?id:'fox';
export function appearance(value){return {skin:typeof value?.skin==='string'&&Object.hasOwn(SKINS,value.skin)?value.skin:'green',pet:petId(value?.pet)};}
export function progress(points=0){
 points=Number.isFinite(points)?Math.max(0,Math.floor(points)):0;
 let level=1;LEVELS.forEach((threshold,i)=>{if(points>=threshold)level=i+1;});
 const floor=LEVELS[level-1],next=LEVELS[level]??null;
 return {points,level,next,remaining:next===null?0:next-points,percent:next===null?100:(points-floor)/(next-floor)*100};
}
// Completed records are the source of truth: opening an old result cannot award points twice.
// Older rounds belong to the original fox, so existing practice still counts toward growth.
export function growthFromHistory(history){
 const totals=Object.fromEntries(Object.keys(PETS).map(id=>[id,0])),seen=new Set();
 for(const r of history){if(!r||typeof r.id!=='string'||seen.has(r.id))continue;seen.add(r.id);
  const earned=r.mode==='twentyfour'&&Number.isSafeInteger(r.points)?r.points:Array.isArray(r.details)?r.details.filter(q=>q.correct===true).length:0;
  totals[petId(r.petId)]+=earned;
 }
 return Object.fromEntries(Object.entries(totals).map(([id,points])=>[id,progress(points)]));
}
export function roundGrowth(history,id,correct){
 id=petId(id);const before=growthFromHistory(history)[id];
 const earned=Number.isFinite(correct)?Math.max(0,Math.floor(correct)):0,after=progress(before.points+earned);
 return {petId:id,earned,beforeLevel:before.level,level:after.level,points:after.points,leveledUp:after.level>before.level};
}
