import {and,eq,gt,sql} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient,Transaction} from '../db';
import {questions,userQuestionProgress} from '../db/schema';

/**
 * Models (M in MVC): lifetime per-question progress.
 *
 * One row per (user, question). It is the memory behind "don't show a question
 * again once the player has answered it correctly": the game reads the solved
 * ids here and skips them while building a round.
 */

/**
 * Records one answer for a question.
 * - New row: attempts = 1, correctCount = 1/0, solvedAt set when correct.
 * - Existing row: attempts + 1, correctCount + 1/0, solvedAt keeps its first
 *   value (only filled in on the first correct answer).
 */
export async function recordQuestionAnswer(
 userId:string,
 questionId:number,
 correct:boolean,
 tx:Transaction,
 /** Pass true when the caller already knows the id exists (from the cached bank) to skip a query. */
 knownQuestion?:boolean,
){
 const now=new Date();
 // Stray or stale ids don't map to a real question; the progress table has a
 // foreign key to `questions`, so inserting would abort the whole answer
 // transaction. There is nothing to remember in that case, so skip it.
 if(!knownQuestion){
  const [known]=await tx.select({id:questions.id}).from(questions).where(eq(questions.id,questionId)).limit(1);
  if(!known)return;
 }
 await tx.insert(userQuestionProgress)
  .values({
   userId,
   questionId,
   attempts:1,
   correctCount:correct?1:0,
   solvedAt:correct?now:null,
   lastAnsweredAt:now,
  })
  .onConflictDoUpdate({
   target:[userQuestionProgress.userId,userQuestionProgress.questionId],
   set:{
    attempts:sql`${userQuestionProgress.attempts} + 1`,
    correctCount:sql`${userQuestionProgress.correctCount} + ${correct?1:0}`,
    // Keep the first solve time; a wrong answer leaves it untouched.
    solvedAt:correct
     ?sql`coalesce(${userQuestionProgress.solvedAt}, ${now})`
     :sql`${userQuestionProgress.solvedAt}`,
    lastAnsweredAt:now,
   },
  });
}

/** Ids of every question the user has answered correctly at least once. */
export async function listSolvedQuestionIds(userId:string,client:DbClient=db):Promise<number[]>{
 const rows=await client.select({questionId:userQuestionProgress.questionId})
  .from(userQuestionProgress)
  .where(and(eq(userQuestionProgress.userId,userId),gt(userQuestionProgress.correctCount,0)));
 return rows.map(r=>r.questionId);
}
