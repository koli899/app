import type {Question} from '../types';

/** API client for /api/daily (today's challenge, its attempt and its board). */

export class DailyRequestError extends Error{
 constructor(
  public status:number,
  public code:string,
  public field:string,
  message:string,
 ){
  super(message);
  this.name='DailyRequestError';
 }
}

async function request<T>(url:string,init?:RequestInit):Promise<T>{
 let res:Response;
 try{
  res=await fetch(url,{
   credentials:'same-origin',
   ...init,
   headers:{...(init?.body?{'Content-Type':'application/json'}:{}),...(init?.headers??{})},
  });
 }catch{throw new DailyRequestError(0,'NETWORK','form','Daily challenge request failed. Check your connection and try again.')}
 let data:unknown=null;
 try{data=await res.json()}catch{/* empty or non-JSON body */}
 if(!res.ok){
  const body=(data&&typeof data==='object'?data:{}) as {field?:unknown;code?:unknown;message?:unknown};
  throw new DailyRequestError(
   res.status,
   typeof body.code==='string'?body.code:'ERROR',
   typeof body.field==='string'?body.field:'form',
   typeof body.message==='string'?body.message:'Could not load the daily challenge. Try again.',
  );
 }
 return data as T;
}

export interface DailyBoardEntry{
 rank:number;userId:string;username:string;avatar:string;
 score:number;correctAnswers:number;totalQuestions:number;bestStreak:number;isMe:boolean;
}

export interface DailyAttemptState{
 id:string;completed:boolean;score:number;correctAnswers:number;answered:number;
 bestStreak:number;startedAt:string;completedAt:string|null;
}

export interface DailyView{
 available:boolean;
 date:string;
 reason?:'no-challenge'|'incomplete';
 resetsAt:string;
 challenge?:{theme:string;questionCount:number};
 attempt?:DailyAttemptState|null;
 leaderboard?:{items:DailyBoardEntry[];me:DailyBoardEntry|null};
}

export interface DailyStartAnswer{
 questionId:string;choice:string|null;correct:boolean;ms:number;points:number;
}
export interface DailyStart{
 attemptId:string;date:string;theme:string;questionCount:number;resumed:boolean;
 score:number;correctAnswers:number;bestStreak:number;
 answers:DailyStartAnswer[];
 questions:Question[];
}

export interface DailyAnswerResult{
 ok:true;correct:boolean;points:number;score:number;correctAnswers:number;answered:number;bestStreak:number;
}

export interface DailyFinishResult{
 completed:true;date:string;score:number;correctAnswers:number;totalQuestions:number;
 bestStreak:number;rank:number;completedAt:string;
}

const post=(payload:unknown):RequestInit=>({method:'POST',body:JSON.stringify(payload)});

export const dailyApi={
 get:()=>request<DailyView>('/api/daily'),
 start:()=>request<DailyStart>('/api/daily/start',post({})),
 answer:(payload:{attemptId:string;questionId:string;choiceText:string|null;ms:number})=>
  request<DailyAnswerResult>('/api/daily/answer',post(payload)),
 finish:(attemptId:string)=>request<DailyFinishResult>('/api/daily/finish',post({attemptId})),
};
