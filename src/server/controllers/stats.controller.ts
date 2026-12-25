import {QUESTIONS_PER_GAME,QUESTION_MS,pointsFor} from '../../utils/scoring';
import {db,withTransaction} from '../db';
import type {DbClient} from '../db';
import type {Badge,UserStats} from '../db/schema';
import * as badgesModel from '../models/badges.model';
import * as statsModel from '../models/stats.model';
import type {StatsPeriod,StatsValues} from '../models/stats.model';
import * as usersModel from '../models/users.model';
import {getSessionUserId} from '../utils/session';

const PERIODS:StatsPeriod[]=['daily','weekly','all_time'];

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

function jsonError(status:number,field:string,message:string){
 return Response.json({field,message},{status,headers:{'Cache-Control':'no-store'}});
}

/** Start of the current day (daily) or week (weekly, Monday 00:00) in server local time. */
function periodStart(period:StatsPeriod,now:Date):Date|null{
 if(period==='all_time')return null;
 const d=new Date(now);
 d.setHours(0,0,0,0);
 if(period==='weekly'){
  const daysSinceMonday=(d.getDay()+6)%7;
  d.setDate(d.getDate()-daysSinceMonday);
 }
 return d;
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
 const user=await usersModel.findUserById(userId);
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
  const auth=await requireUser(request);
  if('error' in auth)return auth.error;
  try{
   await withTransaction(async tx=>{
    await statsModel.saveQuestionStats(auth.user.id,{questionsAttempted:[],correctAnswers:[]},tx);
    await statsModel.ensureStatsRow(auth.user.id,'all_time',tx);
    await statsModel.setCurrentMatchScore(auth.user.id,0,tx);
   });
   return Response.json({ok:true,currentMatch:{score:0,questionsAttempted:[],correctAnswers:[]}},{headers:{'Cache-Control':'no-store'}});
  }catch(err){
   logError('could not start match',err);
   return jsonError(500,'form','Could not start the match. Try again.');
  }
 },

 async recordAnswer(request:Request){
  const auth=await requireUser(request);
  if('error' in auth)return auth.error;

  let payload:unknown;
  try{payload=await request.json()}
  catch{return jsonError(400,'form','Send a JSON body with questionId, correct and ms.')}
  const body=(payload&&typeof payload==='object'?payload:{}) as {questionId?:unknown;correct?:unknown;ms?:unknown};
  const questionId=parseQuestionId(body.questionId);
  if(questionId===null)return jsonError(400,'questionId','Send a valid question number.');
  if(typeof body.correct!=='boolean')return jsonError(400,'correct','Send whether the answer was correct.');
  if(typeof body.ms!=='number'||!Number.isFinite(body.ms)||body.ms<0||body.ms>QUESTION_MS){
   return jsonError(400,'ms',`Send a response time between 0 and ${QUESTION_MS} ms.`);
  }
  const points=pointsFor(body.ms,body.correct);

  try{
   const result=await withTransaction(async tx=>{
    await statsModel.ensureQuestionStats(auth.user.id,tx);
    const current=await statsModel.lockQuestionStats(auth.user.id,tx);
    if(!current)throw new StatsError(409,'form','No match in progress.');
    if(current.questionsAttempted.includes(questionId)){
     throw new StatsError(409,'questionId','This question was already answered in this match.');
    }
    await statsModel.ensureStatsRow(auth.user.id,'all_time',tx);
    const attempted=[...current.questionsAttempted,questionId];
    const correctAnswers=body.correct?[...current.correctAnswers,questionId]:current.correctAnswers;
    const score=await statsModel.addCurrentMatchScore(auth.user.id,points,tx);
    await statsModel.saveQuestionStats(auth.user.id,{questionsAttempted:attempted,correctAnswers},tx);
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

  let payload:unknown;
  try{payload=await request.json()}
  catch{return jsonError(400,'form','Send a JSON body with bestStreak.')}
  const body=(payload&&typeof payload==='object'?payload:{}) as {bestStreak?:unknown};
  if(typeof body.bestStreak!=='number'||!Number.isInteger(body.bestStreak)||body.bestStreak<0||body.bestStreak>QUESTIONS_PER_GAME){
   return jsonError(400,'bestStreak',`Send a whole-number best streak between 0 and ${QUESTIONS_PER_GAME}.`);
  }
  const bestStreak=body.bestStreak;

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
    }
    await statsModel.saveQuestionStats(auth.user.id,{questionsAttempted:[],correctAnswers:[]},tx);

    const allBadges=await badgesModel.listBadges(tx);
    const earned=allBadges.filter(badge=>meetsBadge(badge,nextAllTime!)).map(badge=>badge.id);
    const newlyUnlocked=await statsModel.unlockAchievements(auth.user.id,earned,tx);

    const built=await buildPayload(tx,auth.user.id,now);
    return{...built,newlyUnlocked};
   });
   return Response.json(result,{headers:{'Cache-Control':'no-store'}});
  }catch(err){
   if(err instanceof StatsError)return jsonError(err.status,err.field,err.message);
   logError('could not finish match',err);
   return jsonError(500,'form','Could not save your game. Try again.');
  }
 },
};
