import type {Question} from '../db/schema';
import type {Difficulty} from '../models/questions.model';
import * as progressModel from '../models/question-progress.model';
import {getQuestionBank,getUser} from '../services/cache.service';
import {getSessionUserId} from '../utils/session';

/** Biggest random batch a caller may ask for in one request. */
export const QUESTIONS_MAX_COUNT=50;
const DIFFICULTIES:ReadonlySet<string>=new Set<Difficulty>(['easy','medium','hard']);
const OPTION_KEYS=['a','b','c','d'];

function jsonError(status:number,field:string,message:string){
 return Response.json({field,message},{status,headers:{'Cache-Control':'no-store'}});
}

function jsonData(data:unknown,status=200){
 return Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
}

/** Fisher-Yates, so the correct answer is not always option "a". */
function shuffle<T>(items:T[]):T[]{
 const out=[...items];
 for(let i=out.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [out[i],out[j]]=[out[j],out[i]];
 }
 return out;
}

/**
 * The table stores one correct answer plus three wrong ones. The UI wants four
 * lettered options with the correct key, so the order is shuffled here and the
 * correct answer is mapped to whichever letter it landed on.
 */
function buildOptions(row:Question){
 const ordered=shuffle([row.correctAnswer,...row.incorrectAnswers]);
 const options:Record<string,string>={};
 let correct=OPTION_KEYS[0];
 ordered.forEach((text,index)=>{
  const key=OPTION_KEYS[index];
  options[key]=text;
  if(text===row.correctAnswer)correct=key;
 });
 return{options,correct};
}

function publicQuestion(row:Question,withImages:boolean){
 const{options,correct}=buildOptions(row);
 const item:Record<string,unknown>={
  id:String(row.id),
  question:row.question.text,
  category:row.category,
  difficulty:row.difficulty,
  options,
  correct,
  explanation:row.explanation,
  hasImage:!!row.image,
 };
 // The base64 image is only sent when asked for: it keeps the plain list light.
 if(withImages){
  item.image=row.image;
  item.imageAlt=row.imageAlt;
 }
 return item;
}

function truthy(value:string|null){
 return value!==null&&['1','true','yes','on'].includes(value.toLowerCase());
}

function matchesFilter(row:Question,filter:{category?:string;difficulty?:Difficulty}){
 if(filter.category&&(row.category??'').trim().toLowerCase()!==filter.category.trim().toLowerCase())return false;
 if(filter.difficulty&&row.difficulty!==filter.difficulty)return false;
 return true;
}

/**
 * Builds a fresh round from the cached bank. Questions the player has already
 * solved are skipped; when fewer than `count` unsolved questions remain, the
 * rest are topped up with repeats, so a player who has solved the whole bank
 * still gets a full round instead of an empty one.
 */
function sampleRound(pool:Question[],count:number,solvedIds:number[]):Question[]{
 const solved=new Set(solvedIds);
 const unsolved=pool.filter(row=>!solved.has(row.id));
 if(unsolved.length>=count)return shuffle(unsolved).slice(0,count);
 const fresh=shuffle(unsolved);
 const topUp=shuffle(pool).slice(0,Math.max(0,count-fresh.length));
 return shuffle([...fresh,...topUp]);
}

/**
 * Questions controller.
 * GET /api/questions — the question bank, optionally filtered and/or sampled.
 * Query: category, difficulty (easy|medium|hard), count (1..50, random sample),
 * withImages (1/true) to inline the base64 picture.
 *
 * The bank is cached (see services/cache.service.ts), so a round is sampled in
 * memory instead of running count + random() queries on every game start.
 */
export const questionsController={
 async list(request:Request){
  const userId=getSessionUserId(request);
  if(!userId)return jsonError(401,'form','Log in with Google to continue.');
  const user=await getUser(userId);
  if(!user)return jsonError(401,'form','Log in with Google to continue.');

  const url=new URL(request.url);
  const category=url.searchParams.get('category')?.trim()||undefined;
  const rawDifficulty=(url.searchParams.get('difficulty')?.trim().toLowerCase()||undefined) as Difficulty|undefined;
  if(rawDifficulty&&!DIFFICULTIES.has(rawDifficulty)){
   return jsonError(400,'difficulty','Difficulty must be easy, medium or hard.');
  }

  let count:number|null=null;
  const rawCount=url.searchParams.get('count');
  if(rawCount!==null){
   const parsed=Number(rawCount);
   if(!Number.isInteger(parsed)||parsed<1||parsed>QUESTIONS_MAX_COUNT){
    return jsonError(400,'count',`Count must be a whole number between 1 and ${QUESTIONS_MAX_COUNT}.`);
   }
   count=parsed;
  }
  const withImages=truthy(url.searchParams.get('withImages'));
  const filter={category,difficulty:rawDifficulty};

  try{
   const bank=await getQuestionBank();
   const pool=bank.filter(row=>matchesFilter(row,filter));
   const total=pool.length;
   let rows:Question[];
   if(count===null){
    rows=pool;
   }else{
    // A fresh round: skip questions this player has already solved.
    const solvedIds=await progressModel.listSolvedQuestionIds(userId);
    rows=sampleRound(pool,count,solvedIds);
   }
   return jsonData({total,count:rows.length,items:rows.map(row=>publicQuestion(row,withImages))});
  }catch(err){
   console.error('[questions] could not load questions:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not load the questions. Try again.');
  }
 },
};
