import {rewardHistory} from './twenty-four/state.js';
import {validPoetryQuestion,library} from './poetry.js';
import {layoutId,pageSize} from './practice-layout.js';
export const PREFIX='math-island-v1:';
let reported=false;
export const storage={
 read(key,fallback){try{const raw=localStorage.getItem(PREFIX+key);return raw===null?fallback:JSON.parse(raw);}catch{return fallback;}},
 write(key,value){try{localStorage.setItem(PREFIX+key,JSON.stringify(value));return true;}catch{if(!reported){reported=true;window.dispatchEvent(new CustomEvent('storage-failed'));}return false;}},
 remove(key){try{localStorage.removeItem(PREFIX+key);}catch{window.dispatchEvent(new CustomEvent('storage-failed'));}}
};
export function validQuestion(q){return q&&typeof q.expression==='string'&&q.expression.length<180&&q.expression.split('□').length===2&&Number.isFinite(q.answer)&&q.answer>=0&&typeof q.explanation==='string';}
export function validHistoryRecord(r){return !!(r&&r.mode!=='twentyfour'&&typeof r.id==='string'&&[1,2,3,4,5,6].includes(r.grade)&&Array.isArray(r.details)&&r.details.length&&(r.mode==='poetry'?r.details.every(q=>validPoetryQuestion(q)&&library.get(q.poemId).grade===r.grade&&q.correct===(q.answer===q.userAnswer)):r.details.every(validQuestion))&&Number.isFinite(r.elapsed)&&typeof r.name==='string'&&typeof r.date==='string'&&Number.isFinite(r.accuracy)&&Number.isFinite(r.correct)&&Number.isFinite(r.total)&&Number.isInteger(r.stars)&&r.stars>=0&&r.stars<=3&&Number.isFinite(r.blank)&&Number.isFinite(r.wrong)&&r.details.every(q=>typeof q.userAnswer==='string'&&typeof q.correct==='boolean'));}
export function loadHistory(){const value=storage.read('history',[]);return Array.isArray(value)?value.filter(validHistoryRecord):[];}
export function loadRewardHistory(){return rewardHistory(loadHistory(),storage.read('games',{}));}
export function validSession(s){return !!(s&&Array.isArray(s.questions)&&s.questions.length&&s.questions.every(validQuestion)&&Array.isArray(s.answers)&&s.answers.length===s.questions.length&&s.answers.every(a=>typeof a==='string')&&[1,2,3,4,5,6].includes(s.grade)&&typeof s.name==='string'&&Number.isFinite(s.elapsed)&&Number.isInteger(s.page)&&s.page>=0&&s.page<Math.ceil(s.questions.length/pageSize(s.layout)));}
export function validPoetrySession(s){
 return !!s && typeof s.id==='string' && typeof s.name==='string' && Number.isFinite(s.elapsed) && s.elapsed>=0 &&
 Array.isArray(s.questions) && s.questions.length>0 && s.questions.length<=20 &&
 s.questions.every(q=>validPoetryQuestion(q)&&library.get(q.poemId).grade===s.grade) &&
 Number.isInteger(s.index)&&s.index>=0&&s.index<s.questions.length &&
 Array.isArray(s.answers) && s.answers.length===s.questions.length && s.answers.every((value,i)=>{
  if(value==='')return true;
  const q=s.questions[i];
  if(typeof value!=='string')return false;
  if(q.type!=='order')return q.options.includes(value);
  const parts=value.split(' / ');
  return new Set(parts).size===parts.length && parts.every(part=>q.options.includes(part));
 });
}
export function loadPoetrySession(){const s=storage.read('poetry-session',null);return validPoetrySession(s)?s:null;}
export function loadSession(){const s=storage.read('session',null);return validSession(s)?{...s,layout:layoutId(s.layout),paused:true}:null;}
