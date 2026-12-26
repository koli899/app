import type {Answer,Stats} from '../types';
import {getUser} from './session';
/** Stats are stored per username so several players can share one device. */
const K=()=>`gkb-stats:${getUser()?.username.toLowerCase()??'guest'}`;
const empty:Stats={games:0,best:0,totalScore:0,correct:0,answered:0,bestStreak:0,perfects:0,recent:[]};
export const loadStats=():Stats=>{try{return{...empty,...JSON.parse(localStorage.getItem(K())||'{}')}}catch{return empty}};
/** Drops the cached totals for one username (used when that account is deleted). */
export function clearStatsFor(username:string){
 try{localStorage.removeItem(`gkb-stats:${username.toLowerCase()}`)}catch{/* storage unavailable */}
}
export function saveGame(score:number,answers:Answer[],streak:number){
 const s=loadStats(),c=answers.filter(a=>a.correct).length;
 const n:Stats={games:s.games+1,best:Math.max(s.best,score),totalScore:s.totalScore+score,correct:s.correct+c,answered:s.answered+answers.length,bestStreak:Math.max(s.bestStreak,streak),perfects:s.perfects+(c===answers.length&&c>0?1:0),recent:[{score,correct:c,at:Date.now()},...s.recent].slice(0,50)};
 try{localStorage.setItem(K(),JSON.stringify(n))}catch{/* storage unavailable */}
}
/** Overwrites the cached totals with the server's all-time stats; local recent games are kept. */
export function applyServerStats(allTime:{
 gamesPlayed:number;highestScore:number;score:number;correctAnswers:number;
 questionsAnswered:number;bestStreak:number;perfectSevens:number;
}){
 const s=loadStats();
 const n:Stats={...s,games:allTime.gamesPlayed,best:allTime.highestScore,totalScore:allTime.score,correct:allTime.correctAnswers,answered:allTime.questionsAnswered,bestStreak:allTime.bestStreak,perfects:allTime.perfectSevens};
 try{localStorage.setItem(K(),JSON.stringify(n))}catch{/* storage unavailable */}
}
