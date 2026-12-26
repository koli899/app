import {DAILY_QUESTION_COUNT,nextMidnightIso,todayKey} from '../../utils/daily';
import {QUESTION_MS,pointsFor} from '../../utils/scoring';
import {withTransaction} from '../db';
import type {DailyAnswer,DailyChallengeAttempt,Question} from '../db/schema';
import * as dailyModel from '../models/daily.model';
import * as questionsModel from '../models/questions.model';
import {getUser} from '../services/cache.service';
import {publicQuestion} from '../services/questions.service';
import {rateLimit} from '../utils/rateLimit';
import {getSessionUserId} from '../utils/session';

const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE={'Cache-Control':'no-store'};

class DailyError extends Error{
 constructor(public status:number,public code:string,message:string){super(message)}
}

function json(data:unknown,status=200){
 return Response.json(data,{status,headers:NO_STORE});
}
function fail(status:number,field:string,code:string,message:string){
 return Response.json({field,code,message},{status,headers:NO_STORE});
}
function tooMany(retryAfterSeconds:number){
 return Response.json(
  {field:'form',code:'RATE_LIMITED',message:'Too many requests. Slow down a little.'},
  {status:429,headers:{...NO_STORE,'Retry-After':String(retryAfterSeconds)}},
 );
}
function logError(scope:string,err:unknown){
 console.error(`[daily] ${scope}:`,err instanceof Error?err.message:err);
}

async function requireUser(request:Request){
 const userId=getSessionUserId(request);
 if(!userId)return{error:fail(401,'form','UNAUTHENTICATED','Log in with Google to continue.')};
 const user=await getUser(userId);
 if(!user)return{error:fail(401,'form','UNAUTHENTICATED','Log in with Google to continue.')};
 return{user};
}

/** Accepts a numeric id or a frontend id like "q01"; returns the positive integer or null. */
function parseQuestionId(value:unknown):number|null{
 if(typeof value==='number')return Number.isInteger(value)&&value>0&&value<=2147483647?value:null;
 if(typeof value!=='string')return null;
 const match=/^q?0*(\d+)$/i.exec(value.trim());
 if(!match)return null;
 const id=Number(match[1]);
 return Number.isInteger(id)&&id>0&&id<=2147483647?id:null;
}

/** Server-side score, correct count and best streak from the stored answer sequence. */
function computeFigures(answers:DailyAnswer[]){
 let score=0,correct=0,streak=0,best=0;
 for(const answer of answers){
  score+=answer.points;
  if(answer.correct){
   correct+=1;
   streak+=1;
   if(streak>best)best=streak;
  }else{
   streak=0;
  }
 }
 return{score,correct,best};
}

interface BoardSource{userId:string;username:string|null;avatar:string|null;score:number;correctAnswers:number;bestStreak:number}

function publicEntry(row:BoardSource,rank:number,viewerId:string){
 return{
  rank,userId:row.userId,username:row.username??'Player',avatar:row.avatar??'',
  score:row.score,correctAnswers:row.correctAnswers,totalQuestions:DAILY_QUESTION_COUNT,
  bestStreak:row.bestStreak,isMe:row.userId===viewerId,
 };
}

function publicAttempt(attempt:DailyChallengeAttempt){
 const figures=computeFigures(attempt.answers);
 return{
  id:attempt.id,
  completed:attempt.completedAt!==null,
  score:figures.score,
  correctAnswers:figures.correct,
  answered:attempt.answers.length,
  bestStreak:figures.best,
  startedAt:attempt.startedAt.toISOString(),
  completedAt:attempt.completedAt?attempt.completedAt.toISOString():null,
 };
}

/**
 * Daily challenge controller (player).
 * - GET  /api/daily      -> today's theme, the player's attempt, and the day's board
 * - POST /api/daily/start  -> opens (or resumes) the single attempt for today
 * - POST /api/daily/answer -> stores one answer; correctness and points live server-side
 * - POST /api/daily/finish -> locks the attempt and returns the final rank
 *
 * The attempt is free: it never touches the candle energy used by regular games.
 */
export const dailyController={
 async get(request:Request){
  const auth=await requireUser(request);
  if('error' in auth)return auth.error;
  const date=todayKey();
  try{
   const challenge=await dailyModel.findChallengeByDate(date);
   const resetsAt=nextMidnightIso();
   if(!challenge){
    return json({available:false,date,reason:'no-challenge',resetsAt});
   }
   const questionRows=await questionsModel.listQuestionsByIds(challenge.questionIds);
   if(questionRows.length!==DAILY_QUESTION_COUNT){
    return json({available:false,date,reason:'incomplete',resetsAt});
   }
   const [attempt,board]=await Promise.all([
    dailyModel.findAttemptForDate(auth.user.id,date),
    dailyModel.listChallengeLeaderboard(date,50),
   ]);
   const items=board.map((row,index)=>publicEntry(row,index+1,auth.user.id));
   let me=items.find(entry=>entry.isMe)??null;
   if(attempt?.completedAt&&!me){
    const rank=await dailyModel.getAttemptRank({
     challengeDate:attempt.challengeDate,
     score:attempt.score,
     correctAnswers:attempt.correctAnswers,
     completedAt:attempt.completedAt,
    });
    me=publicEntry({
     userId:auth.user.id,
     username:auth.user.username,
     avatar:auth.user.avatar,
     score:attempt.score,
     correctAnswers:attempt.correctAnswers,
     bestStreak:attempt.bestStreak,
    },rank,auth.user.id);
   }
   return json({
    available:true,
    date,
    resetsAt,
    challenge:{theme:challenge.theme,questionCount:DAILY_QUESTION_COUNT},
    attempt:attempt?publicAttempt(attempt):null,
    leaderboard:{items,me},
   });
  }catch(err){
   logError('could not load the challenge',err);
   return fail(500,'form','SERVER_ERROR','Could not load the daily challenge. Try again.');
  }
 },

 async start(request:Request){
  const auth=await requireUser(request);
  if('error' in auth)return auth.error;
  const limit=await rateLimit('daily-start',auth.user.id,60,60);
  if(!limit.allowed)return tooMany(limit.retryAfterSeconds);

  const date=todayKey();
  try{
   const challenge=await dailyModel.findChallengeByDate(date);
   if(!challenge)throw new DailyError(404,'NO_CHALLENGE',"There's no challenge for today.");
   const questionRows=await questionsModel.listQuestionsByIds(challenge.questionIds);
   if(questionRows.length!==DAILY_QUESTION_COUNT){
    throw new DailyError(404,'NO_CHALLENGE',"Today's challenge isn't ready yet.");
   }
   const byId=new Map(questionRows.map(row=>[row.id,row]));

   const attempt=await withTransaction(async tx=>{
    const inserted=await dailyModel.insertAttemptIfAbsent({
     challengeId:challenge.id,
     challengeDate:date,
     userId:auth.user.id,
     questionIds:challenge.questionIds,
    },tx);
    if(inserted)return inserted;
    const existing=await dailyModel.lockAttemptForDate(auth.user.id,date,tx);
    if(!existing)throw new Error('Attempt row disappeared during start.');
    if(existing.completedAt){
     throw new DailyError(409,'ALREADY_PLAYED',"You've already played today's challenge.");
    }
    return existing;
   });

   const questions=attempt.questionIds.map(id=>byId.get(id)).filter((row):row is Question=>Boolean(row));
   if(questions.length!==DAILY_QUESTION_COUNT){
    throw new DailyError(404,'NO_CHALLENGE',"Today's challenge changed mid-game.");
   }
   const figures=computeFigures(attempt.answers);
   return json({
    attemptId:attempt.id,
    date,
    theme:challenge.theme,
    questionCount:DAILY_QUESTION_COUNT,
    resumed:attempt.answers.length>0,
    score:figures.score,
    correctAnswers:figures.correct,
    bestStreak:figures.best,
    answers:attempt.answers.map(answer=>({
     questionId:String(answer.questionId),
     choice:answer.choice,
     correct:answer.correct,
     ms:answer.ms,
     points:answer.points,
    })),
    questions:questions.map(row=>publicQuestion(row,true)),
   });
  }catch(err){
   if(err instanceof DailyError)return fail(err.status,'form',err.code,err.message);
   logError('could not start the challenge',err);
   return fail(500,'form','SERVER_ERROR','Could not start the challenge. Try again.');
  }
 },

 async answer(request:Request){
  const auth=await requireUser(request);
  if('error' in auth)return auth.error;
  const limit=await rateLimit('daily-answer',auth.user.id,180,60);
  if(!limit.allowed)return tooMany(limit.retryAfterSeconds);

  let payload:unknown;
  try{payload=await request.json()}
  catch{return fail(400,'form','BAD_REQUEST','Send a JSON body with attemptId, questionId and ms.')}
  const body=(payload&&typeof payload==='object'?payload:{}) as {attemptId?:unknown;questionId?:unknown;choiceText?:unknown;ms?:unknown};
  const attemptId=typeof body.attemptId==='string'?body.attemptId.trim():'';
  if(!UUID_RE.test(attemptId))return fail(400,'attemptId','BAD_REQUEST','Send a valid attempt id.');
  const questionId=parseQuestionId(body.questionId);
  if(questionId===null)return fail(400,'questionId','BAD_REQUEST','Send a valid question number.');
  let choiceText:string|null=null;
  if(body.choiceText!==undefined&&body.choiceText!==null){
   if(typeof body.choiceText!=='string'||body.choiceText.length>200){
    return fail(400,'choiceText','BAD_REQUEST','Send the chosen answer text, or null for a timeout.');
   }
   choiceText=body.choiceText;
  }
  if(typeof body.ms!=='number'||!Number.isFinite(body.ms)||body.ms<0||body.ms>QUESTION_MS){
   return fail(400,'ms','BAD_REQUEST',`Send a response time between 0 and ${QUESTION_MS} ms.`);
  }

  try{
   const result=await withTransaction(async tx=>{
    const attempt=await dailyModel.lockAttemptById(attemptId,auth.user.id,tx);
    if(!attempt)throw new DailyError(404,'form','That attempt does not exist.');
    if(attempt.completedAt)throw new DailyError(409,'ALREADY_PLAYED',"You've already played today's challenge.");
    const expected=attempt.questionIds[attempt.answers.length];
    if(expected===undefined)throw new DailyError(409,'form','This attempt already has every answer.');
    if(expected!==questionId)throw new DailyError(409,'questionId','Answer the current question first.');
    const row=await questionsModel.findQuestion(questionId,tx);
    if(!row)throw new DailyError(409,'form','That question is no longer available.');
    const correct=choiceText!==null&&choiceText===row.correctAnswer;
    const points=pointsFor(body.ms as number,correct);
    const answers=[...attempt.answers,{questionId,choice:choiceText,correct,ms:body.ms as number,points}];
    const figures=computeFigures(answers);
    const saved=await dailyModel.saveAttempt(attempt.id,{
     answers,score:figures.score,correctAnswers:figures.correct,bestStreak:figures.best,
    },tx);
    return{
     correct,points,score:saved.score,correctAnswers:saved.correctAnswers,
     answered:saved.answers.length,bestStreak:saved.bestStreak,
    };
   });
   return json({ok:true,...result});
  }catch(err){
   if(err instanceof DailyError){
    const field=err.code==='questionId'?'questionId':'form';
    return fail(err.status,field,err.code,err.message);
   }
   logError('could not record an answer',err);
   return fail(500,'form','SERVER_ERROR','Could not save your answer. Try again.');
  }
 },

 async finish(request:Request){
  const auth=await requireUser(request);
  if('error' in auth)return auth.error;
  const limit=await rateLimit('daily-finish',auth.user.id,60,60);
  if(!limit.allowed)return tooMany(limit.retryAfterSeconds);

  let payload:unknown;
  try{payload=await request.json()}
  catch{return fail(400,'form','BAD_REQUEST','Send a JSON body with attemptId.')}
  const body=(payload&&typeof payload==='object'?payload:{}) as {attemptId?:unknown};
  const attemptId=typeof body.attemptId==='string'?body.attemptId.trim():'';
  if(!UUID_RE.test(attemptId))return fail(400,'attemptId','BAD_REQUEST','Send a valid attempt id.');

  try{
   const result=await withTransaction(async tx=>{
    const attempt=await dailyModel.lockAttemptById(attemptId,auth.user.id,tx);
    if(!attempt)throw new DailyError(404,'form','That attempt does not exist.');
    if(attempt.completedAt){
     return{
      score:attempt.score,correctAnswers:attempt.correctAnswers,
      totalQuestions:attempt.questionIds.length,bestStreak:attempt.bestStreak,
      date:attempt.challengeDate,completedAt:attempt.completedAt,
     };
    }
    if(attempt.answers.length!==attempt.questionIds.length){
     throw new DailyError(409,'form','Answer all seven questions first.');
    }
    const figures=computeFigures(attempt.answers);
    const saved=await dailyModel.saveAttempt(attempt.id,{
     score:figures.score,correctAnswers:figures.correct,bestStreak:figures.best,completedAt:new Date(),
    },tx);
    return{
     score:saved.score,correctAnswers:saved.correctAnswers,
     totalQuestions:saved.questionIds.length,bestStreak:saved.bestStreak,
     date:saved.challengeDate,completedAt:saved.completedAt!,
    };
   });
   const rank=await dailyModel.getAttemptRank({
    challengeDate:result.date,score:result.score,correctAnswers:result.correctAnswers,
    completedAt:result.completedAt,
   });
   return json({
    completed:true,
    date:result.date,
    score:result.score,
    correctAnswers:result.correctAnswers,
    totalQuestions:result.totalQuestions,
    bestStreak:result.bestStreak,
    rank,
    completedAt:result.completedAt.toISOString(),
   });
  }catch(err){
   if(err instanceof DailyError)return fail(err.status,'form',err.code,err.message);
   logError('could not finish the challenge',err);
   return fail(500,'form','SERVER_ERROR','Could not save your result. Try again.');
  }
 },
};
