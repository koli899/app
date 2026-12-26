import {and,asc,desc,eq,isNotNull,sql} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient,Transaction} from '../db';
import {dailyChallengeAttempts,dailyChallenges,users} from '../db/schema';
import type {DailyAnswer,DailyChallenge,DailyChallengeAttempt,NewDailyChallengeAttempt} from '../db/schema';

/**
 * Models (M in MVC): database access for the daily challenge
 * (schedule rows, per-player attempts and per-day leaderboards).
 * Request validation and response shaping live in the controllers.
 */

export interface DailyChallengeRow{
 id:string;challengeDate:string;theme:string;questionIds:number[];
 createdAt:Date;updatedAt:Date;attempts:number;completed:number;
}

export interface DailyLeaderboardRow{
 userId:string;username:string|null;avatar:string|null;
 score:number;correctAnswers:number;bestStreak:number;completedAt:Date;
}

/** All scheduled challenges in [from, to] (inclusive), with attempt counts. */
export async function listChallengesInRange(from:string,to:string,client:DbClient=db):Promise<DailyChallengeRow[]>{
 const result=await client.execute<{
  id:string;challenge_date:string;theme:string;question_ids:number[];created_at:Date;updated_at:Date;
  attempts:number;completed:number;
 }>(sql`
  select c.id, c.challenge_date, c.theme, c.question_ids, c.created_at, c.updated_at,
   (select count(*)::int from daily_challenge_attempts a where a.challenge_id = c.id) as attempts,
   (select count(*)::int from daily_challenge_attempts a where a.challenge_id = c.id and a.completed_at is not null) as completed
  from daily_challenges c
  where c.challenge_date between ${from} and ${to}
  order by c.challenge_date
 `);
 return result.rows.map(row=>({
  id:row.id,
  challengeDate:row.challenge_date,
  theme:row.theme,
  questionIds:row.question_ids,
  createdAt:new Date(row.created_at),
  updatedAt:new Date(row.updated_at),
  attempts:row.attempts,
  completed:row.completed,
 }));
}

export async function findChallengeByDate(date:string,client:DbClient=db):Promise<DailyChallenge|undefined>{
 const [row]=await client.select().from(dailyChallenges).where(eq(dailyChallenges.challengeDate,date)).limit(1);
 return row;
}

export async function upsertChallenge(input:{date:string;theme:string;questionIds:number[]},client:DbClient=db):Promise<DailyChallenge>{
 const [row]=await client.insert(dailyChallenges).values({
  challengeDate:input.date,
  theme:input.theme,
  questionIds:input.questionIds,
 }).onConflictDoUpdate({
  target:dailyChallenges.challengeDate,
  set:{theme:input.theme,questionIds:input.questionIds,updatedAt:new Date()},
 }).returning();
 return row;
}

export async function deleteChallengeByDate(date:string,client:DbClient=db):Promise<boolean>{
 const rows=await client.delete(dailyChallenges).where(eq(dailyChallenges.challengeDate,date)).returning({id:dailyChallenges.id});
 return rows.length>0;
}

export async function countAttemptsForChallenge(challengeId:string,client:DbClient=db):Promise<number>{
 const [row]=await client.select({count:sql<number>`count(*)::int`})
  .from(dailyChallengeAttempts)
  .where(eq(dailyChallengeAttempts.challengeId,challengeId));
 return row?.count??0;
}

export async function lockAttemptForDate(userId:string,date:string,tx:Transaction):Promise<DailyChallengeAttempt|undefined>{
 const [row]=await tx.select().from(dailyChallengeAttempts)
  .where(and(eq(dailyChallengeAttempts.userId,userId),eq(dailyChallengeAttempts.challengeDate,date)))
  .for('update');
 return row;
}

export async function findAttemptForDate(userId:string,date:string,client:DbClient=db):Promise<DailyChallengeAttempt|undefined>{
 const [row]=await client.select().from(dailyChallengeAttempts)
  .where(and(eq(dailyChallengeAttempts.userId,userId),eq(dailyChallengeAttempts.challengeDate,date)))
  .limit(1);
 return row;
}

export async function findAttemptById(id:string,client:DbClient=db):Promise<DailyChallengeAttempt|undefined>{
 const [row]=await client.select().from(dailyChallengeAttempts).where(eq(dailyChallengeAttempts.id,id)).limit(1);
 return row;
}

export async function lockAttemptById(id:string,userId:string,tx:Transaction):Promise<DailyChallengeAttempt|undefined>{
 const [row]=await tx.select().from(dailyChallengeAttempts)
  .where(and(eq(dailyChallengeAttempts.id,id),eq(dailyChallengeAttempts.userId,userId)))
  .for('update');
 return row;
}

/** Inserts the day's single attempt; a duplicate day returns undefined instead of throwing. */
export async function insertAttemptIfAbsent(values:NewDailyChallengeAttempt,tx:Transaction):Promise<DailyChallengeAttempt|undefined>{
 const rows=await tx.insert(dailyChallengeAttempts).values(values)
  .onConflictDoNothing({target:[dailyChallengeAttempts.userId,dailyChallengeAttempts.challengeDate]})
  .returning();
 return rows[0];
}

export async function saveAttempt(id:string,patch:{
 answers?:DailyAnswer[];score?:number;correctAnswers?:number;bestStreak?:number;completedAt?:Date|null;
},tx:Transaction):Promise<DailyChallengeAttempt>{
 const [row]=await tx.update(dailyChallengeAttempts)
  .set({...patch,updatedAt:new Date()})
  .where(eq(dailyChallengeAttempts.id,id))
  .returning();
 return row;
}

export async function listChallengeLeaderboard(date:string,limit:number,client:DbClient=db):Promise<DailyLeaderboardRow[]>{
 const rows=await client.select({
  userId:users.id,
  username:users.username,
  avatar:users.avatar,
  score:dailyChallengeAttempts.score,
  correctAnswers:dailyChallengeAttempts.correctAnswers,
  bestStreak:dailyChallengeAttempts.bestStreak,
  completedAt:dailyChallengeAttempts.completedAt,
 }).from(dailyChallengeAttempts)
  .innerJoin(users,eq(users.id,dailyChallengeAttempts.userId))
  .where(and(eq(dailyChallengeAttempts.challengeDate,date),isNotNull(dailyChallengeAttempts.completedAt)))
  .orderBy(desc(dailyChallengeAttempts.score),desc(dailyChallengeAttempts.correctAnswers),asc(dailyChallengeAttempts.completedAt))
  .limit(limit);
 // The WHERE filters nulls, but the row type still allows them: narrow here.
 return rows.filter((row):row is DailyLeaderboardRow=>row.completedAt!==null);
}

export interface AttemptRankFigures{
 challengeDate:string;score:number;correctAnswers:number;completedAt:Date;
}

/** 1-based place on the day's board, using the same ordering as the leaderboard. */
export async function getAttemptRank(attempt:AttemptRankFigures,client:DbClient=db):Promise<number>{
 const result=await client.execute<{rank:number}>(sql`
  select count(*)::int + 1 as rank
  from daily_challenge_attempts a
  where a.challenge_date = ${attempt.challengeDate}
   and a.completed_at is not null
   and (
    a.score > ${attempt.score}
    or (a.score = ${attempt.score} and a.correct_answers > ${attempt.correctAnswers})
    or (a.score = ${attempt.score} and a.correct_answers = ${attempt.correctAnswers} and a.completed_at < ${attempt.completedAt})
   )
 `);
 return result.rows[0]?.rank??1;
}

export async function countCompleted(date:string,client:DbClient=db):Promise<number>{
 const [row]=await client.select({count:sql<number>`count(*)::int`})
  .from(dailyChallengeAttempts)
  .where(and(eq(dailyChallengeAttempts.challengeDate,date),isNotNull(dailyChallengeAttempts.completedAt)));
 return row?.count??0;
}
