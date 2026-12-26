import {
 CANDLE_MAX_CANDLES_LIMIT,CANDLE_REFILL_MAX_MINUTES,CANDLE_REFILL_MIN_MINUTES,
 type CandleRules,type CandleState,
} from '../../utils/candles';
import {vaultConfig} from '../config/vault';
import type {Question,UserStats} from '../db/schema';
import {runCandleRefill} from '../jobs/candleRefill.job';
import * as achievementsModel from '../models/achievements.model';
import * as badgesModel from '../models/badges.model';
import {ensureCandleSettings,loadCandleRules,updateCandleSettings} from '../models/candleSettings.model';
import * as deletedAccountsModel from '../models/deletedAccounts.model';
import * as leaderboardModel from '../models/leaderboard.model';
import type {Difficulty} from '../models/questions.model';
import * as questionsModel from '../models/questions.model';
import * as usersModel from '../models/users.model';
import * as vaultModel from '../models/vault.model';
import {invalidateLeaderboard,invalidateQuestions,invalidateUser} from '../services/cache.service';
import {adminSetCandleState,applyRefill,resolveRules,toPublicCandleState} from '../services/candles.service';
import {pgError} from '../utils/postgres';
import {cronStatus} from '../utils/cronRegistry';
import {clearLogs as clearLogStore,snapshot as logSnapshot} from '../utils/logger';
import {parsePeriod,periodStart,type StatsPeriod} from '../utils/period';

/** Owner control-room data operations: overview, players, candles, questions, leaderboard, badges. */

const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BADGE_ID_RE=/^[a-z0-9_]{2,32}$/;
const DIFFICULTIES:ReadonlySet<string>=new Set<Difficulty>(['easy','medium','hard']);
const MAX_IMAGE_CHARS=2_000_000;
const NO_STORE={'Cache-Control':'no-store'};

function json(data:unknown,status=200){
 return Response.json(data,{status,headers:NO_STORE});
}
function fail(status:number,field:string,message:string){
 return Response.json({field,message},{status,headers:NO_STORE});
}

async function readBody(request:Request):Promise<{body?:Record<string,unknown>;error?:Response}>{
 let payload:unknown;
 try{payload=await request.json()}
 catch{return{error:fail(400,'form','Send a JSON body.')}}
 if(!payload||typeof payload!=='object'||Array.isArray(payload)){
  return{error:fail(400,'form','Send a JSON body.')}
 }
 return{body:payload as Record<string,unknown>};
}

function intParam(value:string|null,fallback:number,min:number,max:number){
 if(value===null||value.trim()==='')return fallback;
 const parsed=Number(value);
 return Number.isInteger(parsed)?Math.max(min,Math.min(max,parsed)):fallback;
}

function parseQuestionId(value:string){
 if(!/^\d+$/.test(value))return null;
 const id=Number(value);
 return Number.isInteger(id)&&id>0&&id<=2147483647?id:null;
}

function publicCandleState(
 candleRow:{candles:number;refillAt:Date|null;maxCandles?:number|null;refillSeconds?:number|null}|null,
 global:CandleRules,
 now:Date,
):CandleState{
 const rules=resolveRules(global,candleRow);
 return toPublicCandleState(applyRefill(candleRow,rules,now),rules,now);
}

/** Effective stats for one period: a stale daily/weekly row counts as zero, matching /api/stats. */
function publicPeriodStats(rows:UserStats[],period:StatsPeriod,now:Date){
 const row=rows.find(entry=>entry.period===period);
 const start=periodStart(period,now);
 const active=row&&(!start||row.updatedAt.getTime()>=start.getTime())?row:null;
 const score=active?.score??0;
 const highestScore=active?.highestScore??0;
 const gamesPlayed=active?.gamesPlayed??0;
 const correctAnswers=active?.correctAnswers??0;
 const questionsAnswered=active?.questionsAnswered??0;
 return{
  score,highestScore,gamesPlayed,correctAnswers,questionsAnswered,
  bestStreak:active?.bestStreak??0,perfectSevens:active?.perfectSevens??0,
  accuracy:questionsAnswered>0?Math.round(correctAnswers/questionsAnswered*100):0,
  averageScore:gamesPlayed>0?Math.round(score/gamesPlayed):0,
  updatedAt:active?active.updatedAt.toISOString():null,
 };
}

/* ---------------- Question validation & shapes ---------------- */

interface QuestionValues{
 question:string;correctAnswer:string;incorrectAnswers:[string,string,string];
 category:string|null;difficulty:Difficulty;explanation:string|null;hints:string|null;
 image:string|null;imageAlt:string|null;
}
type FieldError={field:string;message:string};

function readOptionalText(value:unknown,field:string,max:number,label:string,required=false):{value?:string|null;error?:FieldError}{
 if(value===undefined||value===null||value===''){
  if(required)return{error:{field,message:`${label} is required.`}};
  return{value:null};
 }
 if(typeof value!=='string')return{error:{field,message:`${label} must be text.`}};
 const text=value.trim();
 if([...text].length>max)return{error:{field,message:`${label} must be ${max} characters or fewer.`}};
 if(required&&text.length===0)return{error:{field,message:`${label} is required.`}};
 return{value:text||null};
}

function validateQuestion(input:{
 question:unknown;correctAnswer:unknown;incorrectAnswers:unknown;
 category:unknown;difficulty:unknown;explanation:unknown;hints:unknown;image:unknown;imageAlt:unknown;
}):{values?:QuestionValues;error?:FieldError}{
 const text=readOptionalText(input.question,'question',500,'Question',true);
 if(text.error)return{error:text.error};
 if([...(text.value??'')].length<3)return{error:{field:'question',message:'Question must be at least 3 characters.'}};

 const correct=readOptionalText(input.correctAnswer,'correctAnswer',200,'Correct answer',true);
 if(correct.error)return{error:correct.error};

 if(!Array.isArray(input.incorrectAnswers))return{error:{field:'incorrectAnswers',message:'Send exactly three wrong answers.'}};
 if(input.incorrectAnswers.length!==3)return{error:{field:'incorrectAnswers',message:'Send exactly three wrong answers.'}};
 const wrong:string[]=[];
 for(let i=0;i<3;i++){
  const entry=readOptionalText(input.incorrectAnswers[i],'incorrectAnswers',200,`Wrong answer ${i+1}`,true);
  if(entry.error)return{error:entry.error};
  wrong.push(entry.value!);
 }
 const unique=new Set([correct.value!,...wrong].map(value=>value.toLowerCase()));
 if(unique.size!==4)return{error:{field:'incorrectAnswers',message:'All four answers must be different.'}};

 const category=readOptionalText(input.category,'category',60,'Category');
 if(category.error)return{error:category.error};

 const rawDifficulty=input.difficulty===undefined||input.difficulty===null||input.difficulty===''
  ?'medium'
  :String(input.difficulty).trim().toLowerCase();
 if(!DIFFICULTIES.has(rawDifficulty))return{error:{field:'difficulty',message:'Difficulty must be easy, medium or hard.'}};

 const explanation=readOptionalText(input.explanation,'explanation',1500,'Explanation');
 if(explanation.error)return{error:explanation.error};
 const hints=readOptionalText(input.hints,'hints',1000,'Hint');
 if(hints.error)return{error:hints.error};
 const imageAlt=readOptionalText(input.imageAlt,'imageAlt',200,'Image description');
 if(imageAlt.error)return{error:imageAlt.error};

 let image:string|null=null;
 if(input.image!==undefined&&input.image!==null&&input.image!==''){
  if(typeof input.image!=='string'||!input.image.startsWith('data:image/')){
   return{error:{field:'image',message:'Image must be an inline data:image/... URL.'}};
  }
  if(input.image.length>MAX_IMAGE_CHARS){
   return{error:{field:'image',message:'Image is too large. Pick one under 1.4 MB.'}};
  }
  image=input.image;
 }

 return{
  values:{
   question:text.value!,
   correctAnswer:correct.value!,
   incorrectAnswers:[wrong[0],wrong[1],wrong[2]],
   category:category.value??null,
   difficulty:rawDifficulty as Difficulty,
   explanation:explanation.value??null,
   hints:hints.value??null,
   image,
   imageAlt:image?(imageAlt.value??null):null,
  },
 };
}

function questionValues(row:Question){
 return{
  question:row.question.text,
  correctAnswer:row.correctAnswer,
  incorrectAnswers:row.incorrectAnswers,
  category:row.category,
  difficulty:row.difficulty,
  explanation:row.explanation,
  hints:row.hints,
  image:row.image,
  imageAlt:row.imageAlt,
 };
}

function publicQuestionList(row:questionsModel.QuestionListItem){
 return{
  id:row.id,question:row.question.text,correctAnswer:row.correctAnswer,
  incorrectAnswers:row.incorrectAnswers,category:row.category,difficulty:row.difficulty,
  explanation:row.explanation,hints:row.hints,hasImage:Boolean(row.hasImage),imageAlt:row.imageAlt,
 };
}

function publicQuestionFull(row:Question){
 return{
  id:row.id,question:row.question.text,correctAnswer:row.correctAnswer,
  incorrectAnswers:row.incorrectAnswers,category:row.category,difficulty:row.difficulty,
  explanation:row.explanation,hints:row.hints,image:row.image,imageAlt:row.imageAlt,
  hasImage:!!row.image,
 };
}

function publicBadge(badge:vaultModel.VaultBadgeRow){
 return{
  id:badge.id,name:badge.name,description:badge.description,emoji:badge.emoji,
  metric:badge.metric,threshold:badge.threshold,minGames:badge.minGames,
  unlockCount:badge.unlockCount,
  createdAt:badge.createdAt.toISOString(),updatedAt:badge.updatedAt.toISOString(),
 };
}

export const vaultController={
 /* ---------------- Overview ---------------- */
 async overview(){
  const data=await vaultModel.getOverview();
  return json({...data,generatedAt:new Date().toISOString()});
 },

 /* ---------------- Players ---------------- */
 async listUsers(request:Request){
  const url=new URL(request.url);
  const query=(url.searchParams.get('q')??'').trim().slice(0,120);
  const page=intParam(url.searchParams.get('page'),1,1,100_000);
  const limit=intParam(url.searchParams.get('limit'),20,1,100);
  const {rows,total}=await vaultModel.listUsers({query,page,limit});
  const now=new Date();
  const rules=await loadCandleRules();
  const items=rows.map(row=>({
   id:row.id,username:row.username,email:row.email,avatar:row.avatar,
   joinedAt:row.createdAt.toISOString(),
   lastPlayedAt:row.lastPlayedAt?row.lastPlayedAt.toISOString():null,
   gamesPlayed:row.gamesPlayed,score:row.score,highestScore:row.highestScore,
   correctAnswers:row.correctAnswers,questionsAnswered:row.questionsAnswered,
   bestStreak:row.bestStreak,perfectSevens:row.perfectSevens,
   accuracy:row.questionsAnswered>0?Math.round(row.correctAnswers/row.questionsAnswered*100):0,
   averageScore:row.gamesPlayed>0?Math.round(row.score/row.gamesPlayed):0,
   achievementsCount:row.achievementsCount,solvedCount:row.solvedCount,
   candles:publicCandleState(row.candleRow,rules,now),
  }));
  return json({items,total,page,limit,pages:Math.max(1,Math.ceil(total/limit))});
 },

 async getUser(request:Request,userId:string){
  if(!UUID_RE.test(userId))return fail(400,'userId','Send a valid user id.');
  const detail=await vaultModel.getUserDetail(userId);
  if(!detail)return fail(404,'userId','That player does not exist.');
  const now=new Date();
  const rules=await loadCandleRules();
  const allTimeRow=detail.statsRows.find(row=>row.period==='all_time');
  return json({
   user:{
    id:detail.user.id,username:detail.user.username,email:detail.user.email,avatar:detail.user.avatar,
    googleLinked:Boolean(detail.user.googleLinked),
    joinedAt:detail.user.createdAt.toISOString(),updatedAt:detail.user.updatedAt.toISOString(),
   },
   stats:{
    daily:publicPeriodStats(detail.statsRows,'daily',now),
    weekly:publicPeriodStats(detail.statsRows,'weekly',now),
    all_time:publicPeriodStats(detail.statsRows,'all_time',now),
   },
   currentMatch:{
    score:allTimeRow?.currentMatchScore??0,
    questionsAttempted:detail.questionStats?.questionsAttempted??[],
    correctAnswers:detail.questionStats?.correctAnswers??[],
    startedAt:detail.questionStats?.matchStartedAt?detail.questionStats.matchStartedAt.toISOString():null,
   },
   candles:publicCandleState(detail.candleRow,rules,now),
   achievements:detail.achievements.map(row=>({
    badgeId:row.badgeId,emoji:row.emoji,name:row.name,description:row.description,
    unlockedAt:row.unlockedAt.toISOString(),
   })),
   progress:detail.progress,
  });
 },

 async setUserCandles(request:Request,userId:string){
  if(!UUID_RE.test(userId))return fail(400,'userId','Send a valid user id.');
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const body=parsed.body!;
  const hasCandles=body.candles!==undefined;
  const hasAdd=body.add!==undefined;
  const hasMax=body.maxCandles!==undefined;
  const hasRefill=body.refillSeconds!==undefined;
  if(hasCandles&&hasAdd)return fail(400,'form','Send either candles or add, not both.');
  if(!hasCandles&&!hasAdd&&!hasMax&&!hasRefill)return fail(400,'form','Send candles, add, maxCandles or refillSeconds.');

  let candles:number|undefined;
  let add:number|undefined;
  let minutes:number|undefined;
  if(hasCandles){
   if(typeof body.candles!=='number'||!Number.isInteger(body.candles)||body.candles<0||body.candles>CANDLE_MAX_CANDLES_LIMIT){
    return fail(400,'candles',`Candles must be a whole number from 0 to ${CANDLE_MAX_CANDLES_LIMIT}.`);
   }
   candles=body.candles;
  }
  if(hasAdd){
   if(typeof body.add!=='number'||!Number.isInteger(body.add)||body.add<1||body.add>CANDLE_MAX_CANDLES_LIMIT){
    return fail(400,'add',`Add must be a whole number from 1 to ${CANDLE_MAX_CANDLES_LIMIT}.`);
   }
   add=body.add;
  }
  if(body.minutes!==undefined){
   if(typeof body.minutes!=='number'||!Number.isInteger(body.minutes)||body.minutes<CANDLE_REFILL_MIN_MINUTES||body.minutes>CANDLE_REFILL_MAX_MINUTES){
    return fail(400,'minutes',`Minutes must be a whole number from ${CANDLE_REFILL_MIN_MINUTES} to ${CANDLE_REFILL_MAX_MINUTES}.`);
   }
   minutes=body.minutes;
  }

  // Per-player overrides: a number sets it, null clears it back to the global rules.
  let maxCandles:number|null|undefined;
  if(hasMax){
   if(body.maxCandles===null){maxCandles=null}
   else if(typeof body.maxCandles==='number'&&Number.isInteger(body.maxCandles)&&body.maxCandles>=1&&body.maxCandles<=CANDLE_MAX_CANDLES_LIMIT){maxCandles=body.maxCandles}
   else return fail(400,'maxCandles',`Max candles must be 1 to ${CANDLE_MAX_CANDLES_LIMIT}, or null to use the global setting.`);
  }
  let refillSeconds:number|null|undefined;
  if(hasRefill){
   if(body.refillSeconds===null){refillSeconds=null}
   else if(typeof body.refillSeconds==='number'&&Number.isInteger(body.refillSeconds)&&body.refillSeconds>=CANDLE_REFILL_MIN_MINUTES*60&&body.refillSeconds<=CANDLE_REFILL_MAX_MINUTES*60){refillSeconds=body.refillSeconds}
   else return fail(400,'refillSeconds',`Refill must be ${CANDLE_REFILL_MIN_MINUTES} to ${CANDLE_REFILL_MAX_MINUTES} minutes, or null to use the global setting.`);
  }

  const user=await usersModel.findUserById(userId);
  if(!user)return fail(404,'userId','That player does not exist.');
  const state=await adminSetCandleState(userId,{candles,add,minutes,maxCandles,refillSeconds});
  return json({candles:state});
 },

 async deleteUser(request:Request,userId:string){
  if(!UUID_RE.test(userId))return fail(400,'userId','Send a valid user id.');
  const user=await usersModel.findUserById(userId);
  if(!user)return fail(404,'userId','That player does not exist.');
  if(user.email.toLowerCase()===vaultConfig.ownerEmail){
   return fail(403,'form',"The owner's player account can't be deleted here.");
  }
  const deleted=await vaultModel.deleteUser(userId);
  if(!deleted)return fail(404,'userId','That player does not exist.');
  await Promise.all([invalidateUser(userId),invalidateLeaderboard(userId)]);
  return json({ok:true});
 },

 /* ---------------- Achievements ---------------- */
 async grantAchievement(request:Request,userId:string){
  if(!UUID_RE.test(userId))return fail(400,'userId','Send a valid user id.');
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const body=parsed.body!;
  const badgeId=typeof body.badgeId==='string'?body.badgeId.trim().toLowerCase():'';
  if(!BADGE_ID_RE.test(badgeId))return fail(400,'badgeId','Send a valid badge id.');
  let unlockedAt=new Date();
  if(body.unlockedAt!==undefined&&body.unlockedAt!==null&&body.unlockedAt!==''){
   const date=new Date(String(body.unlockedAt));
   if(Number.isNaN(date.getTime()))return fail(400,'unlockedAt','Send a valid date.');
   unlockedAt=date;
  }
  const [user,badge]=await Promise.all([usersModel.findUserById(userId),badgesModel.findBadgeById(badgeId)]);
  if(!user)return fail(404,'userId','That player does not exist.');
  if(!badge)return fail(404,'badgeId','That badge does not exist.');
  try{
   await achievementsModel.createUserAchievement({userId,badgeId,unlockedAt});
  }catch(err){
   if(pgError(err).code==='23505')return fail(409,'badgeId','That player already has this achievement.');
   throw err;
  }
  return json({achievement:{userId,badgeId,emoji:badge.emoji,name:badge.name,description:badge.description,unlockedAt:unlockedAt.toISOString()}},201);
 },

 async revokeAchievement(request:Request,userId:string,badgeIdRaw:string){
  if(!UUID_RE.test(userId))return fail(400,'userId','Send a valid user id.');
  const badgeId=badgeIdRaw.trim().toLowerCase();
  if(!BADGE_ID_RE.test(badgeId))return fail(400,'badgeId','Send a valid badge id.');
  const deleted=await achievementsModel.deleteUserAchievement(userId,badgeId);
  if(!deleted)return fail(404,'form','That achievement is not unlocked.');
  return json({ok:true});
 },

 /* ---------------- Questions ---------------- */
 async listQuestions(request:Request){
  const url=new URL(request.url);
  const query=(url.searchParams.get('q')??'').trim().slice(0,120);
  const category=(url.searchParams.get('category')??'').trim().slice(0,60)||undefined;
  const difficultyRaw=(url.searchParams.get('difficulty')??'').trim().toLowerCase();
  if(difficultyRaw&&!DIFFICULTIES.has(difficultyRaw)){
   return fail(400,'difficulty','Difficulty must be easy, medium or hard.');
  }
  const page=intParam(url.searchParams.get('page'),1,1,100_000);
  const limit=intParam(url.searchParams.get('limit'),20,1,100);
  const filter={query:query||undefined,category,difficulty:difficultyRaw as Difficulty|undefined,page,limit};
  const [rows,total,categories]=await Promise.all([
   questionsModel.listQuestionsAdmin(filter),
   questionsModel.countQuestionsAdmin(filter),
   questionsModel.listCategories(),
  ]);
  return json({
   items:rows.map(publicQuestionList),total,page,limit,
   pages:Math.max(1,Math.ceil(total/limit)),categories,
  });
 },

 async getQuestion(request:Request,idRaw:string){
  const id=parseQuestionId(idRaw);
  if(id===null)return fail(400,'questionId','Send a valid question number.');
  const row=await questionsModel.findQuestion(id);
  if(!row)return fail(404,'form','That question does not exist.');
  return json({question:publicQuestionFull(row)});
 },

 async createQuestion(request:Request){
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const body=parsed.body!;
  const checked=validateQuestion({
   question:body.question,correctAnswer:body.correctAnswer,incorrectAnswers:body.incorrectAnswers,
   category:body.category,difficulty:body.difficulty,explanation:body.explanation,hints:body.hints,
   image:body.image,imageAlt:body.imageAlt,
  });
  if(checked.error)return fail(400,checked.error.field,checked.error.message);
  const v=checked.values!;
  const row=await questionsModel.createQuestion({
   question:{text:v.question},correctAnswer:v.correctAnswer,incorrectAnswers:v.incorrectAnswers,
   category:v.category,difficulty:v.difficulty,explanation:v.explanation,hints:v.hints,
   image:v.image,imageAlt:v.imageAlt,
  });
  await invalidateQuestions();
  return json({question:publicQuestionFull(row)},201);
 },

 async updateQuestion(request:Request,idRaw:string){
  const id=parseQuestionId(idRaw);
  if(id===null)return fail(400,'questionId','Send a valid question number.');
  const existing=await questionsModel.findQuestion(id);
  if(!existing)return fail(404,'form','That question does not exist.');
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const body=parsed.body!;
  const current=questionValues(existing);
  const pick=<K extends keyof typeof current>(key:K)=>(key in body?body[key]:current[key]);
  const checked=validateQuestion({
   question:pick('question'),correctAnswer:pick('correctAnswer'),incorrectAnswers:pick('incorrectAnswers'),
   category:pick('category'),difficulty:pick('difficulty'),explanation:pick('explanation'),hints:pick('hints'),
   image:pick('image'),imageAlt:pick('imageAlt'),
  });
  if(checked.error)return fail(400,checked.error.field,checked.error.message);
  const v=checked.values!;
  const row=await questionsModel.updateQuestion(id,{
   question:{text:v.question},correctAnswer:v.correctAnswer,incorrectAnswers:v.incorrectAnswers,
   category:v.category,difficulty:v.difficulty,explanation:v.explanation,hints:v.hints,
   image:v.image,imageAlt:v.imageAlt,
  });
  if(!row)return fail(404,'form','That question does not exist.');
  await invalidateQuestions();
  return json({question:publicQuestionFull(row)});
 },

 async deleteQuestion(request:Request,idRaw:string){
  const id=parseQuestionId(idRaw);
  if(id===null)return fail(400,'questionId','Send a valid question number.');
  const deleted=await questionsModel.deleteQuestion(id);
  if(!deleted)return fail(404,'form','That question does not exist.');
  await invalidateQuestions();
  return json({ok:true});
 },

 /* ---------------- Candles ---------------- */
 async listCandles(request:Request){
  const url=new URL(request.url);
  const query=(url.searchParams.get('q')??'').trim().slice(0,120);
  const page=intParam(url.searchParams.get('page'),1,1,100_000);
  const limit=intParam(url.searchParams.get('limit'),20,1,100);
  const rules=await loadCandleRules();
  const [aggregate,list]=await Promise.all([
   vaultModel.getCandleAggregate(rules),
   vaultModel.listCandleRows({query,page,limit}),
  ]);
  const now=new Date();
  const untracked=Math.max(0,aggregate.totalUsers-aggregate.tracked);
  const items=list.rows.map(row=>{
   const own=resolveRules(rules,row);
   const rawDue=row.hasRow&&row.candles<own.maxCandles&&row.refillAt!==null&&row.refillAt.getTime()<=now.getTime();
   return{
    userId:row.userId,username:row.username,email:row.email,avatar:row.avatar,
    hasRow:row.hasRow,
    candles:publicCandleState(row.hasRow?{candles:row.candles,refillAt:row.refillAt,maxCandles:row.maxCandles,refillSeconds:row.refillSeconds}:null,rules,now),
    maxCandles:row.maxCandles,refillSeconds:row.refillSeconds,
    due:rawDue,
    refillAt:row.refillAt?row.refillAt.toISOString():null,
    updatedAt:row.updatedAt?row.updatedAt.toISOString():null,
   };
  });
  return json({
   settings:{maxCandles:rules.maxCandles,refillSeconds:rules.refillSeconds},
   summary:{
    tracked:aggregate.tracked,
    available:untracked*rules.maxCandles+aggregate.availableTracked,
    full:untracked+aggregate.fullTracked,
    charging:aggregate.charging,
    empty:aggregate.empty,
    dueNow:aggregate.dueNow,
    max:rules.maxCandles,
    refillSeconds:rules.refillSeconds,
   },
   items,total:list.total,page,limit,pages:Math.max(1,Math.ceil(list.total/limit)),
  });
 },

 /* ---------------- Candle settings (global) ---------------- */
 async getCandleSettings(){
  const row=await ensureCandleSettings();
  return json({settings:{maxCandles:row.maxCandles,refillSeconds:row.refillSeconds,updatedAt:row.updatedAt.toISOString()}});
 },

 async updateCandleSettings(request:Request){
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const body=parsed.body!;
  const patch:{maxCandles?:number;refillSeconds?:number}={};
  if(body.maxCandles!==undefined){
   if(typeof body.maxCandles!=='number'||!Number.isInteger(body.maxCandles)||body.maxCandles<1||body.maxCandles>CANDLE_MAX_CANDLES_LIMIT){
    return fail(400,'maxCandles',`Max candles must be a whole number from 1 to ${CANDLE_MAX_CANDLES_LIMIT}.`);
   }
   patch.maxCandles=body.maxCandles;
  }
  if(body.refillSeconds!==undefined){
   if(typeof body.refillSeconds!=='number'||!Number.isInteger(body.refillSeconds)||body.refillSeconds<CANDLE_REFILL_MIN_MINUTES*60||body.refillSeconds>CANDLE_REFILL_MAX_MINUTES*60){
    return fail(400,'refillSeconds',`Refill time must be ${CANDLE_REFILL_MIN_MINUTES} to ${CANDLE_REFILL_MAX_MINUTES} minutes.`);
   }
   patch.refillSeconds=body.refillSeconds;
  }
  if(patch.maxCandles===undefined&&patch.refillSeconds===undefined){
   return fail(400,'form','Send maxCandles and/or refillSeconds.');
  }
  const row=await updateCandleSettings(patch);
  return json({settings:{maxCandles:row.maxCandles,refillSeconds:row.refillSeconds,updatedAt:row.updatedAt.toISOString()}});
 },

 async refillCandles(){
  const updated=await runCandleRefill();
  return json({ok:true,updated});
 },

 /* ---------------- Leaderboard ---------------- */
 async listLeaderboard(request:Request){
  const url=new URL(request.url);
  const period=parsePeriod(url.searchParams.get('period')??'all_time');
  if(!period)return fail(400,'period','Period must be daily, weekly or all_time.');
  const limit=intParam(url.searchParams.get('limit'),50,1,200);
  const now=new Date();
  const since=periodStart(period,now);
  const rows=await leaderboardModel.listTop({period,since},limit);
  const items=rows.map((row,index)=>({
   rank:index+1,userId:row.userId,username:row.username??'',avatar:row.avatar??'',
   score:row.score,highestScore:row.highestScore,gamesPlayed:row.gamesPlayed,
   correctAnswers:row.correctAnswers,questionsAnswered:row.questionsAnswered,
   bestStreak:row.bestStreak,
   accuracy:row.questionsAnswered>0?Math.round(row.correctAnswers/row.questionsAnswered*100):0,
   updatedAt:row.updatedAt.toISOString(),
  }));
  return json({period,limit,since:since?since.toISOString():null,items});
 },

 async removeFromLeaderboard(request:Request,periodRaw:string,userId:string){
  const period=parsePeriod(periodRaw);
  if(!period)return fail(400,'period','Period must be daily, weekly or all_time.');
  if(!UUID_RE.test(userId))return fail(400,'userId','Send a valid user id.');
  const removed=await vaultModel.removeFromLeaderboard(period,userId);
  if(!removed)return fail(404,'form','That player has no row on this board.');
  await invalidateLeaderboard(userId);
  return json({ok:true});
 },

 /* ---------------- Deleted accounts (churn log) ---------------- */
 async listDeletedAccounts(request:Request){
  const url=new URL(request.url);
  const query=(url.searchParams.get('q')??'').trim().slice(0,120);
  const page=intParam(url.searchParams.get('page'),1,1,100_000);
  const limit=intParam(url.searchParams.get('limit'),20,1,100);
  const {rows,total}=await deletedAccountsModel.listDeletedAccounts({query,page,limit});
  const items=rows.map(row=>({
   id:row.id,username:row.username,email:row.email,deletionCount:row.deletionCount,
   firstDeletedAt:row.firstDeletedAt.toISOString(),lastDeletedAt:row.lastDeletedAt.toISOString(),
  }));
  return json({items,total,page,limit,pages:Math.max(1,Math.ceil(total/limit))});
 },

 async deleteDeletedAccount(request:Request,id:string){
  if(!UUID_RE.test(id))return fail(400,'id','Send a valid id.');
  const deleted=await deletedAccountsModel.deleteDeletedAccount(id);
  if(!deleted)return fail(404,'form','That entry does not exist.');
  return json({ok:true});
 },

 /* ---------------- Logs & cron jobs ---------------- */
 async listLogs(request:Request){
  const url=new URL(request.url);
  const levelRaw=url.searchParams.get('level');
  const level=levelRaw==='error'||levelRaw==='warn'||levelRaw==='info'?levelRaw:undefined;
  const scope=(url.searchParams.get('scope')??'').trim().slice(0,40);
  const q=(url.searchParams.get('q')??'').trim().slice(0,120);
  const limit=intParam(url.searchParams.get('limit'),200,1,500);
  const snap=logSnapshot({level,scope:scope||undefined,q:q||undefined,limit});
  return json({...snap,crons:cronStatus()});
 },

 async clearLogs(){
  clearLogStore();
  return json({ok:true});
 },

 /* ---------------- Badges & recent unlocks ---------------- */
 async listBadges(){
  const [badgeRows,recent]=await Promise.all([
   vaultModel.listBadgesWithCounts(),
   vaultModel.listRecentUnlocks(15),
  ]);
  return json({
   badges:badgeRows.map(publicBadge),
   recentUnlocks:recent.map(row=>({
    userId:row.userId,badgeId:row.badgeId,unlockedAt:row.unlockedAt.toISOString(),
    username:row.username,email:row.email,avatar:row.avatar,
    badgeName:row.badgeName,emoji:row.emoji,
   })),
  });
 },
};
