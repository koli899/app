import {create} from 'zustand';
import type {Answer,Question} from '../types';
import {api} from '../services/api';
import {StatsRequestError,statsApi} from '../services/stats';
import type {ServerStats} from '../services/stats';
import {pickQuestions,preloadImages} from '../features/game/engine';
import {QUESTION_MS,pointsFor} from '../utils/scoring';
import {applyServerStats,loadStats,saveGame} from '../utils/storage';
import {isMuted,setMuted} from '../utils/sound';
import {useCandlesStore} from './candleStore';

export type GameError='network'|'no-candles';
type Status='idle'|'loading'|'error'|'playing'|'done';
interface S{status:Status;error:GameError|null;questions:Question[];index:number;answers:Answer[];score:number;streak:number;bestStreak:number;prevBest:number;muted:boolean;
 start:()=>Promise<void>;answer:(choice:string|null,ms:number)=>Answer;next:()=>void;toggleMute:()=>void}

const fresh={
 questions:[] as Question[],index:0,answers:[] as Answer[],score:0,streak:0,bestStreak:0,
 error:null as GameError|null,
};

// Stats calls must arrive in order (start -> answers -> finish). The chain keeps
// going even when a call fails so the game itself never blocks on the network.
let statsQueue:Promise<unknown>=Promise.resolve();
const enqueue=<T,>(task:()=>Promise<T>):Promise<T|undefined>=>{
 const result=statsQueue.then(()=>task());
 statsQueue=result.then(()=>undefined,()=>undefined);
 void result.catch(()=>undefined);
 return result;
};

export const useGame=create<S>((set,get)=>({
 status:'idle',...fresh,prevBest:0,muted:isMuted(),

 start:async()=>{
  if(get().status==='loading')return;
  set({...fresh,status:'loading'});
  // Start the match and fetch the round together. The server burns a candle
  // here: "no candles" must stop the game before it begins, while any other
  // stats failure keeps the old offline-friendly flow (play locally, sync when possible).
  const started=enqueue(()=>statsApi.startMatch())
   .then(result=>{
    if(result?.candles)useCandlesStore.getState().apply(result.candles);
    return{noCandles:false};
   })
   .catch((err:unknown)=>{
    if(err instanceof StatsRequestError&&err.code==='NO_CANDLES'){
     if(err.candles)useCandlesStore.getState().apply(err.candles);
     return{noCandles:true};
    }
    return{noCandles:false};
   });
  const round=api.getQuestions()
   .then(items=>({ok:true as const,items}))
   .catch(()=>({ok:false as const}));
  const [questionsResult,startResult]=await Promise.all([round,started]);
  if(startResult.noCandles){set({...fresh,error:'no-candles',status:'error'});return}
  if(!questionsResult.ok){set({...fresh,error:'network',status:'error'});return}
  try{
   const qs=pickQuestions(questionsResult.items);
   await preloadImages(qs.flatMap(q=>q.image?[q.image]:[]));
   set({...fresh,questions:qs,index:0,answers:[],score:0,streak:0,bestStreak:0,error:null,status:'playing'});
  }catch{set({...fresh,error:'network',status:'error'})}
 },

 // Returns the existing answer if the question was already answered, so double taps never score twice.
 answer:(choice,ms)=>{
  const s=get(),q=s.questions[s.index],prev=s.answers[s.index];
  if(!q)return{questionId:'',choice,correct:false,ms,points:0};
  if(prev)return prev;
  const correct=choice!==null&&choice===q.correct,t=Math.min(ms,QUESTION_MS);
  const a:Answer={questionId:q.id,choice,correct,ms:t,points:pointsFor(t,correct)};
  const streak=correct?s.streak+1:0;
  set({answers:[...s.answers,a],score:s.score+a.points,streak,bestStreak:Math.max(s.bestStreak,streak)});
  enqueue(()=>statsApi.recordAnswer(q.id,correct,t));
  return a;
 },

 next:()=>{
  const s=get();
  if(s.status!=='playing'||s.answers.length<=s.index)return;
  if(s.index+1<s.questions.length){set({index:s.index+1});return}
  const prevBest=loadStats().best;
  saveGame(s.score,s.answers,s.bestStreak);
  set({prevBest,status:'done'});
  // Fold the finished match into the server stats, then refresh the local cache.
  void enqueue(()=>statsApi.finishMatch(s.bestStreak)).then(result=>{
   const data=result as ServerStats|undefined;
   if(data?.stats?.all_time)applyServerStats(data.stats.all_time);
  });
 },

 toggleMute:()=>{const m=!get().muted;setMuted(m);set({muted:m})},
}));
