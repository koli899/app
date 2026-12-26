import {create} from 'zustand';
import type {Answer,Question} from '../types';
import {api} from '../services/api';
import {DailyRequestError,dailyApi} from '../services/daily';
import type {DailyFinishResult} from '../services/daily';
import {StatsRequestError,statsApi} from '../services/stats';
import type {ServerStats} from '../services/stats';
import {pickQuestions,preloadImages} from '../features/game/engine';
import {QUESTION_MS,pointsFor} from '../utils/scoring';
import {applyServerStats,loadStats,saveGame} from '../utils/storage';
import {isMuted,setMuted} from '../utils/sound';
import {useCandlesStore} from './candleStore';

export type GameMode='blitz'|'daily';
export type GameError='network'|'no-candles'|'daily-unavailable'|'daily-played';
type Status='idle'|'loading'|'error'|'playing'|'done';

/** Extra state for the one-attempt daily challenge (null during a regular game). */
interface DailyContext{attemptId:string;date:string;theme:string;questionCount:number;startedAnswers:number}

interface S{
 status:Status;mode:GameMode;error:GameError|null;
 questions:Question[];index:number;answers:Answer[];score:number;streak:number;bestStreak:number;prevBest:number;muted:boolean;
 daily:DailyContext|null;dailyResult:DailyFinishResult|null;
 start:()=>Promise<void>;startDaily:()=>Promise<void>;
 answer:(choice:string|null,ms:number)=>Answer;next:()=>void;toggleMute:()=>void;
}

const fresh={
 questions:[] as Question[],index:0,answers:[] as Answer[],score:0,streak:0,bestStreak:0,
 error:null as GameError|null,daily:null as DailyContext|null,dailyResult:null as DailyFinishResult|null,
};

/** Score, correct count and streaks derived from the local answer list. */
function figuresFor(answers:Answer[]){
 let score=0,correct=0,streak=0,best=0;
 for(const answer of answers){
  score+=answer.points;
  if(answer.correct){correct+=1;streak+=1;if(streak>best)best=streak}
  else streak=0;
 }
 return{score,correct,streak,best};
}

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
 status:'idle',mode:'blitz',...fresh,prevBest:0,muted:isMuted(),

 start:async()=>{
  if(get().status==='loading')return;
  set({...fresh,mode:'blitz',status:'loading'});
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
  if(startResult.noCandles){set({...fresh,mode:'blitz',error:'no-candles',status:'error'});return}
  if(!questionsResult.ok){set({...fresh,mode:'blitz',error:'network',status:'error'});return}
  try{
   const qs=pickQuestions(questionsResult.items);
   await preloadImages(qs.flatMap(q=>q.image?[q.image]:[]));
   set({...fresh,questions:qs,index:0,answers:[],score:0,streak:0,bestStreak:0,mode:'blitz',error:null,status:'playing'});
  }catch{set({...fresh,mode:'blitz',error:'network',status:'error'})}
 },

 // The daily challenge opens one attempt per day. An unfinished attempt resumes;
 // a finished one returns the daily-played error so the UI stays honest.
 startDaily:async()=>{
  if(get().status==='loading')return;
  set({...fresh,mode:'daily',status:'loading'});
  let started;
  try{started=await dailyApi.start()}
  catch(err){
   if(err instanceof DailyRequestError&&err.code==='NO_CHALLENGE'){
    set({...fresh,mode:'daily',error:'daily-unavailable',status:'error'});return;
   }
   if(err instanceof DailyRequestError&&err.code==='ALREADY_PLAYED'){
    set({...fresh,mode:'daily',error:'daily-played',status:'error'});return;
   }
   set({...fresh,mode:'daily',error:'network',status:'error'});return;
  }
  try{
   const qs=started.questions;
   await preloadImages(qs.flatMap(q=>q.image?[q.image]:[]));
   const answers:Answer[]=started.answers.map(answer=>({
    questionId:answer.questionId,choice:answer.choice,correct:answer.correct,ms:answer.ms,points:answer.points,
   }));
   const figures=figuresFor(answers);
   const context:DailyContext={
    attemptId:started.attemptId,date:started.date,theme:started.theme,
    questionCount:started.questionCount,startedAnswers:answers.length,
   };
   // Every question was already answered (the player came back before finishing);
   // lock the attempt and go straight to the result.
   if(answers.length>=qs.length){
    try{
     const result=await dailyApi.finish(started.attemptId);
     set({...fresh,questions:qs,answers,score:result.score,bestStreak:result.bestStreak,daily:context,dailyResult:result,mode:'daily',status:'done'});
    }catch{set({...fresh,mode:'daily',error:'network',status:'error'})}
    return;
   }
   set({...fresh,questions:qs,index:answers.length,answers,score:figures.score,streak:figures.streak,bestStreak:figures.best,daily:context,mode:'daily',error:null,status:'playing'});
  }catch{set({...fresh,mode:'daily',error:'network',status:'error'})}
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
  if(s.mode==='daily'&&s.daily){
   const choiceText=choice?q.options[choice]??null:null;
   const attemptId=s.daily.attemptId;
   enqueue(()=>dailyApi.answer({attemptId,questionId:q.id,choiceText,ms:t}));
  }else{
   enqueue(()=>statsApi.recordAnswer(q.id,correct,t));
  }
  return a;
 },

 next:()=>{
  const s=get();
  if(s.status!=='playing'||s.answers.length<=s.index)return;
  if(s.index+1<s.questions.length){set({index:s.index+1});return}

  if(s.mode==='daily'&&s.daily){
   const context=s.daily;
   const figures=figuresFor(s.answers);
   // Show the local result at once, then swap in the server's final rank.
   set({
    prevBest:0,status:'done',
    dailyResult:{
     completed:true,date:context.date,score:figures.score,correctAnswers:figures.correct,
     totalQuestions:s.questions.length,bestStreak:figures.best,rank:0,completedAt:new Date().toISOString(),
    },
   });
   void enqueue(()=>dailyApi.finish(context.attemptId)).then(result=>{
    if(result)set({dailyResult:result});
   });
   return;
  }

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
