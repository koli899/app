import {
 DAILY_QUESTION_COUNT,DAILY_THEME_MAX,DAILY_THEME_MIN,dailyWindow,isValidDateKey,
} from '../../utils/daily';
import * as dailyModel from '../models/daily.model';
import * as questionsModel from '../models/questions.model';
import {pgError} from '../utils/postgres';

const NO_STORE={'Cache-Control':'no-store'};

function json(data:unknown,status=200){
 return Response.json(data,{status,headers:NO_STORE});
}
function fail(status:number,field:string,message:string){
 return Response.json({field,message},{status,headers:NO_STORE});
}
function logError(scope:string,err:unknown){
 console.error(`[daily-admin] ${scope}:`,err instanceof Error?err.message:err);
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

/** A date is schedulable only inside today..today+7. */
function schedulable(date:string){
 return dailyWindow().keys.includes(date);
}

function publicSlot(row:dailyModel.DailyChallengeRow,questions:questionsModel.QuestionSummary[]){
 return{
  date:row.challengeDate,
  theme:row.theme,
  questionIds:row.questionIds,
  questions,
  attempts:row.attempts,
  completed:row.completed,
  updatedAt:row.updatedAt.toISOString(),
 };
}

/** Normalises a question id list: exactly seven distinct positive integers. */
function readQuestionIds(value:unknown):number[]|null{
 if(!Array.isArray(value)||value.length!==DAILY_QUESTION_COUNT)return null;
 const ids:number[]=[];
 for(const entry of value){
  const id=typeof entry==='number'?entry:Number(entry);
  if(!Number.isInteger(id)||id<1||id>2147483647)return null;
  ids.push(id);
 }
 return new Set(ids).size===DAILY_QUESTION_COUNT?ids:null;
}

function sameSet(a:number[],b:number[]){
 if(a.length!==b.length)return false;
 const left=[...a].sort((x,y)=>x-y);
 const right=[...b].sort((x,y)=>x-y);
 return left.every((value,index)=>value===right[index]);
}

/**
 * Vault controller for the daily challenge scheduler.
 * - GET    /daily-challenges                 -> today + next seven days
 * - PUT    /daily-challenges/:date           -> save a day's theme and questions
 * - DELETE /daily-challenges/:date           -> clear a day that nobody has played
 * - GET    /daily-challenges/:date/leaderboard -> that day's completed board
 */
export const dailyAdminController={
 async list(){
  const window=dailyWindow();
  try{
   const rows=await dailyModel.listChallengesInRange(window.from,window.to);
   const ids=[...new Set(rows.flatMap(row=>row.questionIds))];
   const summaries=await questionsModel.listQuestionSummariesByIds(ids);
   const byId=new Map(summaries.map(row=>[row.id,row]));
   const saved=new Map(rows.map(row=>[row.challengeDate,row]));
   const slots=window.keys.map(date=>{
    const row=saved.get(date);
    if(!row){
     return{date,theme:'',questionIds:[],questions:[],attempts:0,completed:0,updatedAt:null};
    }
    const questions=row.questionIds.map(id=>byId.get(id)).filter((entry):entry is questionsModel.QuestionSummary=>Boolean(entry));
    return publicSlot(row,questions);
   });
   return json({from:window.from,to:window.to,slots});
  }catch(err){
   logError('could not list the schedule',err);
   return fail(500,'form','Could not load the daily challenge schedule. Try again.');
  }
 },

 async save(request:Request,date:string){
  if(!isValidDateKey(date)||!schedulable(date)){
   return fail(400,'date','Pick a day between today and the next seven days.');
  }
  const parsed=await readBody(request);
  if(parsed.error)return parsed.error;
  const body=parsed.body!;
  const theme=typeof body.theme==='string'?body.theme.trim():'';
  if([...theme].length<DAILY_THEME_MIN||[...theme].length>DAILY_THEME_MAX){
   return fail(400,'theme',`Theme must be ${DAILY_THEME_MIN} to ${DAILY_THEME_MAX} characters.`);
  }
  const questionIds=readQuestionIds(body.questionIds);
  if(!questionIds){
   return fail(400,'questionIds',`Pick exactly ${DAILY_QUESTION_COUNT} different questions.`);
  }
  const summaries=await questionsModel.listQuestionSummariesByIds(questionIds);
  if(summaries.length!==DAILY_QUESTION_COUNT){
   return fail(400,'questionIds','Some selected questions no longer exist.');
  }
  try{
   const existing=await dailyModel.findChallengeByDate(date);
   if(existing){
    const attempts=await dailyModel.countAttemptsForChallenge(existing.id);
    if(attempts>0&&!sameSet(existing.questionIds,questionIds)){
     return fail(409,'questionIds',"Players have already taken this day, so its question set is locked. You can still change the theme.");
    }
   }
   const row=await dailyModel.upsertChallenge({date,theme,questionIds});
   const ordered=questionIds.map(id=>summaries.find(entry=>entry.id===id)).filter((entry):entry is questionsModel.QuestionSummary=>Boolean(entry));
   const [attempts,completed]=await Promise.all([
    dailyModel.countAttemptsForChallenge(row.id),
    dailyModel.countCompleted(date),
   ]);
   return json({slot:publicSlot({...row,attempts,completed},ordered)});
  }catch(err){
   if(pgError(err).code==='23505')return fail(409,'date','That day already has a challenge.');
   logError('could not save the day',err);
   return fail(500,'form','Could not save that day. Try again.');
  }
 },

 async remove(request:Request,date:string){
  if(!isValidDateKey(date)||!schedulable(date)){
   return fail(400,'date','Pick a day between today and the next seven days.');
  }
  try{
   const existing=await dailyModel.findChallengeByDate(date);
   if(!existing)return fail(404,'date','That day has no challenge.');
   const attempts=await dailyModel.countAttemptsForChallenge(existing.id);
   if(attempts>0)return fail(409,'date','Players have already taken this day, so it cannot be cleared.');
   await dailyModel.deleteChallengeByDate(date);
   return json({ok:true,date});
  }catch(err){
   logError('could not clear the day',err);
   return fail(500,'form','Could not clear that day. Try again.');
  }
 },

 async leaderboard(request:Request,date:string){
  if(!isValidDateKey(date)||!schedulable(date)){
   return fail(400,'date','Pick a day between today and the next seven days.');
  }
  try{
   const [rows,completed]=await Promise.all([
    dailyModel.listChallengeLeaderboard(date,100),
    dailyModel.countCompleted(date),
   ]);
   return json({
    date,
    completed,
    items:rows.map((row,index)=>({
     rank:index+1,userId:row.userId,username:row.username??'Player',avatar:row.avatar??'',
     score:row.score,correctAnswers:row.correctAnswers,totalQuestions:DAILY_QUESTION_COUNT,
     bestStreak:row.bestStreak,completedAt:row.completedAt.toISOString(),
    })),
   });
  }catch(err){
   logError('could not load the day board',err);
   return fail(500,'form','Could not load that day\'s board. Try again.');
  }
 },
};
