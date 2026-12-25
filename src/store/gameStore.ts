import {create} from 'zustand';
import type {Answer,Question} from '../types';
import {api} from '../services/api';
import {pickQuestions,preloadImages} from '../features/game/engine';
import {QUESTION_MS,pointsFor} from '../utils/scoring';
import {loadStats,saveGame} from '../utils/storage';
import {isMuted,setMuted} from '../utils/sound';

type Status='idle'|'loading'|'error'|'playing'|'done';
interface S{status:Status;questions:Question[];index:number;answers:Answer[];score:number;streak:number;bestStreak:number;prevBest:number;muted:boolean;
 start:()=>Promise<void>;answer:(choice:string|null,ms:number)=>Answer;next:()=>void;toggleMute:()=>void}
const fresh={questions:[] as Question[],index:0,answers:[] as Answer[],score:0,streak:0,bestStreak:0};

export const useGame=create<S>((set,get)=>({
 status:'idle',...fresh,prevBest:0,muted:isMuted(),
 start:async()=>{
  if(get().status==='loading')return;
  set({...fresh,status:'loading'});
  try{const qs=pickQuestions(await api.getQuestions());await preloadImages(qs.flatMap(q=>q.image?[q.image]:[]));set({questions:qs,status:'playing'})}catch{set({status:'error'})}
 },
 // Returns the existing answer if the question was already answered, so double taps never score twice.
 answer:(choice,ms)=>{
  const s=get(),q=s.questions[s.index],prev=s.answers[s.index];
  if(prev)return prev;
  const correct=choice!==null&&choice===q.correct,t=Math.min(ms,QUESTION_MS);
  const a:Answer={questionId:q.id,choice,correct,ms:t,points:pointsFor(t,correct)};
  const streak=correct?s.streak+1:0;
  set({answers:[...s.answers,a],score:s.score+a.points,streak,bestStreak:Math.max(s.bestStreak,streak)});
  return a;
 },
 next:()=>{
  const s=get();
  if(s.status!=='playing'||s.answers.length<=s.index)return;
  if(s.index+1<s.questions.length){set({index:s.index+1});return}
  const prevBest=loadStats().best;
  saveGame(s.score,s.answers,s.bestStreak);
  set({prevBest,status:'done'});
 },
 toggleMute:()=>{const m=!get().muted;setMuted(m);set({muted:m})},
}));
