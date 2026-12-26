import {and,eq,sql} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient,Transaction} from '../db';
import {userAchievements,userQuestionStats,userStats} from '../db/schema';
import type {UserQuestionStats,UserStats} from '../db/schema';

/** Models (M in MVC): database access for stats, question stats and achievements only. */

export type StatsPeriod=UserStats['period'];

export interface StatsValues{
 score:number;highestScore:number;gamesPlayed:number;correctAnswers:number;
 questionsAnswered:number;currentMatchScore:number;bestStreak:number;perfectSevens:number;
}

export async function listUserStats(userId:string,client:DbClient=db):Promise<UserStats[]>{
 return client.select().from(userStats).where(eq(userStats.userId,userId));
}

export async function lockUserStats(userId:string,tx:Transaction):Promise<UserStats[]>{
 return tx.select().from(userStats).where(eq(userStats.userId,userId)).for('update');
}

/** Creates the row with defaults when missing; never touches an existing row. */
export async function ensureStatsRow(userId:string,period:StatsPeriod,tx:Transaction){
 await tx.insert(userStats).values({userId,period}).onConflictDoNothing();
}

export async function saveStatsRow(userId:string,period:StatsPeriod,values:StatsValues,tx:Transaction){
 const updatedAt=new Date();
 await tx.insert(userStats).values({userId,period,...values,updatedAt})
  .onConflictDoUpdate({target:[userStats.userId,userStats.period],set:{...values,updatedAt}});
}

/** Live score for the current match lives on the all_time row only. */
export async function setCurrentMatchScore(userId:string,score:number,tx:Transaction){
 await tx.update(userStats).set({currentMatchScore:score,updatedAt:new Date()})
  .where(and(eq(userStats.userId,userId),eq(userStats.period,'all_time')));
}

/** Creates the all_time row if needed and resets the live score in one statement. */
export async function resetCurrentMatchScore(userId:string,tx:Transaction){
 const updatedAt=new Date();
 await tx.insert(userStats).values({userId,period:'all_time',currentMatchScore:0,updatedAt})
  .onConflictDoUpdate({
   target:[userStats.userId,userStats.period],
   set:{currentMatchScore:0,updatedAt},
  });
}

/**
 * Adds points to the live match score. Creates the all_time row on first use,
 * so one upsert replaces the old "ensure row then update" pair.
 */
export async function ensureAndAddCurrentMatchScore(userId:string,points:number,tx:Transaction):Promise<number>{
 const updatedAt=new Date();
 const [row]=await tx.insert(userStats).values({userId,period:'all_time',currentMatchScore:points,updatedAt})
  .onConflictDoUpdate({
   target:[userStats.userId,userStats.period],
   set:{
    currentMatchScore:sql`${userStats.currentMatchScore} + ${points}`,
    updatedAt,
   },
  })
  .returning({currentMatchScore:userStats.currentMatchScore});
 return row?.currentMatchScore??0;
}

export async function addCurrentMatchScore(userId:string,points:number,tx:Transaction):Promise<number>{
 const [row]=await tx.update(userStats)
  .set({currentMatchScore:sql`${userStats.currentMatchScore} + ${points}`,updatedAt:new Date()})
  .where(and(eq(userStats.userId,userId),eq(userStats.period,'all_time')))
  .returning({currentMatchScore:userStats.currentMatchScore});
 return row?.currentMatchScore??0;
}

export async function getQuestionStats(userId:string,client:DbClient=db):Promise<UserQuestionStats|undefined>{
 const [row]=await client.select().from(userQuestionStats).where(eq(userQuestionStats.userId,userId)).limit(1);
 return row;
}

export async function ensureQuestionStats(userId:string,tx:Transaction){
 await tx.insert(userQuestionStats).values({userId}).onConflictDoNothing();
}

export async function lockQuestionStats(userId:string,tx:Transaction):Promise<UserQuestionStats|undefined>{
 const [row]=await tx.select().from(userQuestionStats).where(eq(userQuestionStats.userId,userId)).for('update');
 return row;
}

export async function saveQuestionStats(
 userId:string,
 data:{questionsAttempted:number[];correctAnswers:number[];matchStartedAt?:Date|null},
 tx:Transaction,
){
 const updatedAt=new Date();
 const {matchStartedAt,...match}=data;
 await tx.insert(userQuestionStats).values({userId,...match,matchStartedAt:matchStartedAt??null,updatedAt})
  .onConflictDoUpdate({
   target:userQuestionStats.userId,
   // Only touch matchStartedAt when the caller passes it, so live answers keep the start timestamp.
   set:{...match,updatedAt,...(matchStartedAt!==undefined?{matchStartedAt}:{})},
  });
}

export async function listAchievements(userId:string,client:DbClient=db):Promise<string[]>{
 const rows=await client.select({badgeId:userAchievements.badgeId}).from(userAchievements).where(eq(userAchievements.userId,userId));
 return rows.map(r=>r.badgeId);
}

/** Inserts only badges the user doesn't have yet and returns the newly unlocked ids. */
export async function unlockAchievements(userId:string,badgeIds:string[],tx:Transaction):Promise<string[]>{
 if(!badgeIds.length)return[];
 const rows=await tx.insert(userAchievements).values(badgeIds.map(badgeId=>({userId,badgeId})))
  .onConflictDoNothing()
  .returning({badgeId:userAchievements.badgeId});
 return rows.map(r=>r.badgeId);
}
