import {and,asc,eq,notInArray,sql} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient} from '../db';
import {questions} from '../db/schema';
import type {Question} from '../db/schema';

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
