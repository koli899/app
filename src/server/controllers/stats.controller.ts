import {QUESTIONS_PER_GAME,QUESTION_MS,pointsFor} from '../../utils/scoring';
import {dateKey} from '../../utils/daily';
import {CANDLE_REFILL_SECONDS,type CandleState} from '../../utils/candles';
import {db,withTransaction} from '../db';
import type {DbClient} from '../db';
import type {Badge,UserStats} from '../db/schema';
import {ensureCandleCron} from '../jobs/candleRefill.job';
import * as mailModel from '../models/mail.model';
import * as questionProgressModel from '../models/question-progress.model';
import * as statsModel from '../models/stats.model';
import type {StatsValues} from '../models/stats.model';
import {getBadges,getQuestionIds,getUser,invalidateLeaderboard} from '../services/cache.service';
import {consumeCandle,getCandleState,outOfCandlesMessage} from '../services/candles.service';
import {PERIODS,periodStart,type StatsPeriod} from '../utils/period';
import {rateLimit} from '../utils/rateLimit';
import {getSessionUserId} from '../utils/session';

const ZERO:StatsValues={
 score:0,highestScore:0,gamesPlayed:0,correctAnswers:0,questionsAnswered:0,
 currentMatchScore:0,bestStreak:0,perfectSevens:0,
};

/** True when the player's all-time stats satisfy a badge rule (defined in the badges table). */
function meetsBadge(badge:Badge,stats:StatsValues):boolean{
 if(stats.gamesPlayed<badge.minGames)return false;
 switch(badge.metric){
  case 'games_played':return stats.gamesPlayed>=badge.threshold;
  case 'highest_score':return stats.highestScore>=badge.threshold;
  case 'best_streak':return stats.bestStreak>=badge.threshold;
  case 'perfect_sevens':return stats.perfectSevens>=badge.threshold;
  case 'accuracy':return stats.questionsAnswered>0&&(stats.correctAnswers/stats.questionsAnswered)*100>=badge.threshold;
  default:return false;
 }
}

class StatsError extends Error{
 constructor(public status:number,public field:string,message:string){super(message)}
}

/** Thrown inside the start transaction when no candle is left; carries the state for a 409 response. */
class NoCandlesError extends Error{
 constructor(public state:CandleState){super(outOfCandlesMessage(state))}
}

/** Reloading/retrying a match within this window is treated as the same game and does not burn another candle. */
const MATCH_RESUME_WINDOW_MS=5*60*1000;

function jsonError(status:number,field:string,message:string){
 return Response.json({field,message},{status,headers:{'Cache-Control':'no-store'}});
}

function tooMany(retryAfterSeconds:number){
 return Response.json(
  {field:'form',message:'Too many requests. Slow down a little.'},
  {status:429,headers:{'Cache-Control':'no-store','Retry-After':String(retryAfterSeconds)}},
 );
}

/** Returns the row when it belongs to the current period, otherwise null (stale = reset). */
function activeRow(row:UserStats|undefined,period:StatsPeriod,now:Date):UserStats|null{
 if(!row)return null;
 const start=periodStart(period,now);
 if(start&&row.updatedAt.getTime()<start.getTime())return null;
 return row;
}

function valuesOf(row:UserStats):StatsValues{
 return{
  score:row.score,highestScore:row.highestScore,gamesPlayed:row.gamesPlayed,
  correctAnswers:row.correctAnswers,questionsAnswered:row.questionsAnswered,
  currentMatchScore:row.currentMatchScore,bestStreak:row.bestStreak,perfectSevens:row.perfectSevens,
 };
}

/** Effective totals for a period: stale daily/weekly rows count as zero. */
function baseline(row:UserStats|undefined,period:StatsPeriod,now:Date):StatsValues{
 const active=activeRow(row,period,now);
 return active?valuesOf(active):{...ZERO};
}

function publicPeriod(row:UserStats|undefined,period:StatsPeriod,now:Date){
 const active=activeRow(row,period,now);
 const v=active?valuesOf(active):ZERO;
 const accuracy=v.questionsAnswered>0?Math.round(v.correctAnswers/v.questionsAnswered*100):0;
 const averageScore=v.gamesPlayed>0?Math.round(v.score/v.gamesPlayed):0;
 return{
  score:v.score,highestScore:v.highestScore,gamesPlayed:v.gamesPlayed,
  correctAnswers:v.correctAnswers,questionsAnswered:v.questionsAnswered,
  bestStreak:v.bestStreak,perfectSevens:v.perfectSevens,accuracy,averageScore,
  updatedAt:active?active.updatedAt.toISOString():null,
 };
}

/** Shapes the stats response from current DB state (derived values live here, not in the DB). */
async function buildPayload(client:DbClient,userId:string,now:Date){
 const rows=await statsModel.listUserStats(userId,client);
 const byPeriod=new Map(rows.map(r=>[r.period,r]));
 const questionStats=await statsModel.getQuestionStats(userId,client);
 const achievements=await statsModel.listAchievements(userId,client);
 const allTime=byPeriod.get('all_time');
 return{
  stats:{
   daily:publicPeriod(byPeriod.get('daily'),'daily',now),
   weekly:publicPeriod(byPeriod.get('weekly'),'weekly',now),
   all_time:publicPeriod(allTime,'all_time',now),
  },
  currentMatch:{
   score:allTime?.currentMatchScore??0,
   questionsAttempted:questionStats?.questionsAttempted??[],
   correctAnswers:questionStats?.correctAnswers??[],
  },
  achievements,
 };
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

async function requireUser(request:Request){
 const userId=getSessionUserId(request);
 if(!userId)return{error:jsonError(401,'form','Log in with Google to continue.')};
 const user=await getUser(userId);
 if(!user)return{error:jsonError(401,'form','Log in with Google to continue.')};
 return{user};
}

function logError(scope:string,err:unknown){
 console.error(`[stats] ${scope}:`,err instanceof Error?err.message:err);
}

/**
 * Stats controller: all stat rules live here.
 * - GET  /api/stats          -> effective daily/weekly/all_time stats + current match + badges
 * - POST /api/stats/start    -> resets the current match (score + question arrays)
 * - POST /api/stats/answer   -> records one live answer, computes points server-side
 * - POST /api/stats/finish   -> folds the live match into daily/weekly/all_time, unlocks badges, resets match
 */
export const statsController={
 async get(request:Request){
  const auth=await requireUser(request);
  if('error' in auth)return auth.error;
  try{
   const payload=await buildPayload(db,auth.user.id,new Date());
   return Response.json(payload,{headers:{'Cache-Control':'no-store'}});
  }catch(err){
   logError('could not load stats',err);
   return jsonError(500,'form','Could not load your stats. Try again.');
  }
 },

 async start(request:Request){
  // The candle refill cron boots with the first API touch and keeps running in the background.
  ensureCandleCron();
  const auth=await requireUser(request);
  if('error' in auth)return auth.error;
  const limit=await rateLimit('stats-start',auth.user.id,60,60);
  if(!limit.allowed)return tooMany(limit.retryAfterSeconds);
  try{
   const result=await withTransaction(async tx=>{
    const now=new Date();
    const current=await statsModel.lockQuestionStats(auth.user.id,tx);
    // One game = one candle. A recent unfinished match (reload/retry) is the
    // same game and resumes with its original start time; a finished match
    // clears matchStartedAt, so "Play again" always burns a candle.
    const startedAt=current?.matchStartedAt??null;
    const resuming=!!startedAt&&now.getTime()-startedAt.getTime()<MATCH_RESUME_WINDOW_MS;
    let candles:CandleState;
    if(resuming){
     candles=await getCandleState(auth.user.id,tx,now);
    }else{
     const consumed=await consumeCandle(auth.user.id,tx,now);
     if(!consumed.ok)throw new NoCandlesError(consumed.state);
     candles=consumed.state;
    }
    await statsModel.saveQuestionStats(
     auth.user.id,
     {questionsAttempted:[],correctAnswers:[],matchStartedAt:resuming?startedAt:now},
     tx,
    );
    await statsModel.resetCurrentMatchScore(auth.user.id,tx);
    return{ok:true,currentMatch:{score:0,questionsAttempted:[],correctAnswers:[]},candles};
   });
   return Response.json(result,{headers:{'Cache-Control':'no-store'}});
  }catch(err){
   if(err instanceof NoCandlesError){
    const seconds=err.state.secondsToNext??CANDLE_REFILL_SECONDS;
    return Response.json(
     {field:'candles',code:'NO_CANDLES',message:outOfCandlesMessage(err.state),candles:err.state},
     {status:409,headers:{'Cache-Control':'no-store','Retry-After':String(seconds)}},
    );
   }
   logError('could not start match',err);
   return jsonError(500,'form','Could not start the match. Try again.');
  }
 },

 async recordAnswer(request:Request){
  const auth=await requireUser(request);
  if('error' in auth)return auth.error;
  const limit=await rateLimit('stats-answer',auth.user.id,120,60);
  if(!limit.allowed)return tooMany(limit.retryAfterSeconds);

  let payload:unknown;
  try{payload=await request.json()}
  catch{return jsonError(400,'form','Send a JSON body with questionId, correct and ms.')}
  const body=(payload&&typeof payload==='object'?payload:{}) as {questionId?:unknown;correct?:unknown;ms?:unknown};
  const questionId=parseQuestionId(body.questionId);
  if(questionId===null)return jsonError(400,'questionId','Send a valid question number.');
  if(typeof body.correct!=='boolean')return jsonError(400,'correct','Send whether the answer was correct.');
  const correct=body.correct;
  if(typeof body.ms!=='number'||!Number.isFinite(body.ms)||body.ms<0||body.ms>QUESTION_MS){
   return jsonError(400,'ms',`Send a response time between 0 and ${QUESTION_MS} ms.`);
  }
  const points=pointsFor(body.ms,correct);
  const knownIds=await getQuestionIds();

  try{
   const result=await withTransaction(async tx=>{
    // Hot path: the current-match row already exists, so this is one locked read.
    let current=await statsModel.lockQuestionStats(auth.user.id,tx);
    if(!current){
     await statsModel.ensureQuestionStats(auth.user.id,tx);
     current=await statsModel.lockQuestionStats(auth.user.id,tx);
    }
    if(!current)throw new StatsError(409,'form','No match in progress.');
    if(current.questionsAttempted.includes(questionId)){
     throw new StatsError(409,'questionId','This question was already answered in this match.');
    }
    const attempted=[...current.questionsAttempted,questionId];
    const correctAnswers=correct?[...current.correctAnswers,questionId]:current.correctAnswers;
    // One upsert creates the all_time row if missing and adds the points.
    const score=await statsModel.ensureAndAddCurrentMatchScore(auth.user.id,points,tx);
    await statsModel.saveQuestionStats(auth.user.id,{questionsAttempted:attempted,correctAnswers},tx);
    // Lifetime memory: a correct answer here marks the question as solved, so
    // it will not be served again until the player has solved everything.
    // The cached question bank already tells us whether the id exists.
    await questionProgressModel.recordQuestionAnswer(auth.user.id,questionId,correct,tx,knownIds.has(questionId));
    return{points,currentMatch:{score,questionsAttempted:attempted,correctAnswers}};
   });
   return Response.json({ok:true,...result},{headers:{'Cache-Control':'no-store'}});
  }catch(err){
   if(err instanceof StatsError)return jsonError(err.status,err.field,err.message);
   logError('could not record answer',err);
   return jsonError(500,'form','Could not save your answer. Try again.');
  }
 },

 async finish(request:Request){
  const auth=await requireUser(request);
  if('error' in auth)return auth.error;
  const limit=await rateLimit('stats-finish',auth.user.id,60,60);
  if(!limit.allowed)return tooMany(limit.retryAfterSeconds);

  let payload:unknown;
  try{payload=await request.json()}
  catch{return jsonError(400,'form','Send a JSON body with bestStreak.')}
  const body=(payload&&typeof payload==='object'?payload:{}) as {bestStreak?:unknown};
  if(typeof body.bestStreak!=='number'||!Number.isInteger(body.bestStreak)||body.bestStreak<0||body.bestStreak>QUESTIONS_PER_GAME){
   return jsonError(400,'bestStreak',`Send a whole-number best streak between 0 and ${QUESTIONS_PER_GAME}.`);
  }
  const bestStreak=body.bestStreak;
  const allBadges=await getBadges();

  try{
   const result=await withTransaction(async tx=>{
    const current=await statsModel.lockQuestionStats(auth.user.id,tx);
    if(!current||current.questionsAttempted.length===0)throw new StatsError(409,'form','No match in progress.');
    const attempted=current.questionsAttempted.length;
    if(attempted>QUESTIONS_PER_GAME)throw new StatsError(409,'form','This match has too many answers.');
    const correctCount=current.correctAnswers.length;
    if(bestStreak>correctCount)throw new StatsError(400,'bestStreak','Best streak cannot be higher than correct answers.');

    const rows=await statsModel.lockUserStats(auth.user.id,tx);
    const byPeriod=new Map(rows.map(r=>[r.period,r]));
    const allTimeRow=byPeriod.get('all_time');
    const gameScore=allTimeRow?.currentMatchScore??0;
    const perfect=attempted===QUESTIONS_PER_GAME&&correctCount===QUESTIONS_PER_GAME;
    const now=new Date();
    let nextAllTime:StatsValues|null=null;

    for(const period of PERIODS){
     const base=baseline(byPeriod.get(period),period,now);
     const values:StatsValues={
      score:base.score+gameScore,
      highestScore:Math.max(base.highestScore,gameScore),
      gamesPlayed:base.gamesPlayed+1,
      correctAnswers:base.correctAnswers+correctCount,
      questionsAnswered:base.questionsAnswered+attempted,
      currentMatchScore:0,
      bestStreak:Math.max(base.bestStreak,bestStreak),
      perfectSevens:base.perfectSevens+(perfect?1:0),
     };
     await statsModel.saveStatsRow(auth.user.id,period,values,tx);
     if(period==='all_time')nextAllTime=values;
     // Keep today's numbers for the morning digest, which is sent after this
     // day's stats row has already been overwritten by later games.
     if(period==='daily'){
      await mailModel.upsertDayStats(auth.user.id,dateKey(now),{
       score:values.score,highestScore:values.highestScore,gamesPlayed:values.gamesPlayed,
       correctAnswers:values.correctAnswers,questionsAnswered:values.questionsAnswered,bestStreak:values.bestStreak,
      },tx);
     }
    }
    await statsModel.saveQuestionStats(auth.user.id,{questionsAttempted:[],correctAnswers:[],matchStartedAt:null},tx);

    const earned=allBadges.filter(badge=>meetsBadge(badge,nextAllTime!)).map(badge=>badge.id);
    const newlyUnlocked=await statsModel.unlockAchievements(auth.user.id,earned,tx);

    const built=await buildPayload(tx,auth.user.id,now);
    return{...built,newlyUnlocked};
   });
   // The finished game changed the player's board entries.
   await invalidateLeaderboard(auth.user.id);
   return Response.json(result,{headers:{'Cache-Control':'no-store'}});
  }catch(err){
   if(err instanceof StatsError)return jsonError(err.status,err.field,err.message);
   logError('could not finish match',err);
   return jsonError(500,'form','Could not save your game. Try again.');
  }
 },
};
