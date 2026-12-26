import {and,asc,desc,eq,ilike,inArray,notInArray,or,sql} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient} from '../db';
import {questions} from '../db/schema';
import type {NewQuestion,Question} from '../db/schema';

/** Models (M in MVC): database access for the `questions` table only. */

/** Difficulty values the `question_difficulty` enum accepts. */
export type Difficulty='easy'|'medium'|'hard';

export interface QuestionFilter{
 category?:string;
 difficulty?:Difficulty;
}

/**
 * Builds the shared WHERE clause; returns undefined when nothing is filtered.
 * `excludeIds` drops specific questions (e.g. ones the player already solved).
 */
function where(filter:QuestionFilter,excludeIds:number[]=[]){
 const parts=[];
 if(filter.category)parts.push(sql`lower(${questions.category}) = ${filter.category.trim().toLowerCase()}`);
 if(filter.difficulty)parts.push(eq(questions.difficulty,filter.difficulty));
 if(excludeIds.length)parts.push(notInArray(questions.id,excludeIds));
 return parts.length?and(...parts):undefined;
}

export async function countQuestions(filter:QuestionFilter={},excludeIds:number[]=[],client:DbClient=db):Promise<number>{
 const [row]=await client.select({count:sql<number>`count(*)::int`}).from(questions).where(where(filter,excludeIds));
 return row?.count??0;
}

export async function listQuestions(filter:QuestionFilter={},client:DbClient=db):Promise<Question[]>{
 return client.select().from(questions).where(where(filter)).orderBy(asc(questions.id));
}

/** A random sample, used to build a fresh round so every game differs. */
export async function listRandomQuestions(filter:QuestionFilter,count:number,excludeIds:number[]=[],client:DbClient=db):Promise<Question[]>{
 return client.select().from(questions).where(where(filter,excludeIds)).orderBy(sql`random()`).limit(count);
}

export async function findQuestion(id:number,client:DbClient=db):Promise<Question|undefined>{
 const [row]=await client.select().from(questions).where(eq(questions.id,id)).limit(1);
 return row;
}

/** Full rows for a set of ids (daily challenge questions), in the order asked. */
export async function listQuestionsByIds(ids:number[],client:DbClient=db):Promise<Question[]>{
 if(ids.length===0)return[];
 const rows=await client.select().from(questions).where(inArray(questions.id,ids));
 const byId=new Map(rows.map(row=>[row.id,row]));
 return ids.map(id=>byId.get(id)).filter((row):row is Question=>Boolean(row));
}

export interface QuestionSummary{id:number;question:string;category:string|null;difficulty:Difficulty|null}

/** Lightweight question rows for the Vault's daily scheduler (no image payload). */
export async function listQuestionSummariesByIds(ids:number[],client:DbClient=db):Promise<QuestionSummary[]>{
 if(ids.length===0)return[];
 const rows=await client.select({
  id:questions.id,
  question:questions.question,
  category:questions.category,
  difficulty:questions.difficulty,
 }).from(questions).where(inArray(questions.id,ids));
 const byId=new Map(rows.map(row=>[row.id,{...row,question:row.question.text}]));
 return ids.map(id=>byId.get(id)).filter((row):row is QuestionSummary=>Boolean(row));
}

/** ---- Admin (control room) question management ---- */

export interface QuestionPageQuery{
 query?:string;
 category?:string;
 difficulty?:Difficulty;
 page:number;
 limit:number;
}

export type QuestionListItem=Omit<Question,'image'>&{hasImage:boolean};

function adminWhere(filter:QuestionPageQuery){
 const parts=[];
 const search=filter.query?.trim();
 if(search){
  const pattern=`%${search.replace(/[\\%_]/g,'\\$&')}%`;
  parts.push(or(
   ilike(sql`${questions.question}->>'text'`,pattern),
   ilike(questions.category,pattern),
   ilike(questions.imageAlt,pattern),
  ));
 }
 if(filter.category)parts.push(sql`lower(coalesce(${questions.category},'')) = ${filter.category.trim().toLowerCase()}`);
 if(filter.difficulty)parts.push(eq(questions.difficulty,filter.difficulty));
 return parts.length?and(...parts):undefined;
}

export async function countQuestionsAdmin(filter:QuestionPageQuery,client:DbClient=db):Promise<number>{
 const [row]=await client.select({count:sql<number>`count(*)::int`}).from(questions).where(adminWhere(filter));
 return row?.count??0;
}

/** One page of questions, newest first, without the (potentially large) image payload. */
export async function listQuestionsAdmin(filter:QuestionPageQuery,client:DbClient=db):Promise<QuestionListItem[]>{
 return client.select({
  id:questions.id,
  question:questions.question,
  correctAnswer:questions.correctAnswer,
  incorrectAnswers:questions.incorrectAnswers,
  category:questions.category,
  difficulty:questions.difficulty,
  explanation:questions.explanation,
  hints:questions.hints,
  imageAlt:questions.imageAlt,
  hasImage:sql<boolean>`${questions.image} is not null`,
 }).from(questions)
  .where(adminWhere(filter))
  .orderBy(desc(questions.id))
  .limit(filter.limit)
  .offset((filter.page-1)*filter.limit);
}

export async function listCategories(client:DbClient=db):Promise<string[]>{
 const rows=await client.selectDistinct({category:questions.category}).from(questions)
  .where(sql`${questions.category} is not null and btrim(${questions.category}) <> ''`)
  .orderBy(asc(questions.category));
 return rows.map(row=>row.category).filter((value):value is string=>Boolean(value));
}

export async function createQuestion(data:NewQuestion,client:DbClient=db):Promise<Question>{
 const [row]=await client.insert(questions).values(data).returning();
 return row;
}

export async function updateQuestion(id:number,data:Partial<NewQuestion>,client:DbClient=db):Promise<Question|undefined>{
 const [row]=await client.update(questions).set(data).where(eq(questions.id,id)).returning();
 return row;
}

export async function deleteQuestion(id:number,client:DbClient=db):Promise<boolean>{
 const rows=await client.delete(questions).where(eq(questions.id,id)).returning({id:questions.id});
 return rows.length>0;
}
