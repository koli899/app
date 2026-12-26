import {relations,sql} from 'drizzle-orm';
import {check,date,index,integer,jsonb,pgTable,timestamp,uniqueIndex,uuid,varchar} from 'drizzle-orm/pg-core';
import {DAILY_MAX_SCORE,DAILY_QUESTION_COUNT,DAILY_THEME_MAX} from '../../../utils/daily';
import {users} from './user';

/**
 * One day of the daily challenge: a theme and exactly seven question ids.
 * Rows are scheduled from the Vault for today and the next seven days. The
 * question set is a snapshot per day, so editing one day never changes others.
 */
export const dailyChallenges=pgTable('daily_challenges',{
 id:uuid('id').primaryKey().defaultRandom(),
 challengeDate:date('challenge_date').notNull(),
 theme:varchar('theme',{length:DAILY_THEME_MAX}).notNull(),
 questionIds:integer('question_ids').array().notNull(),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 uniqueIndex('daily_challenges_date_unique').on(t.challengeDate),
 // Literals are inlined with sql.raw so the migration carries real numbers, not $1 placeholders.
 check('daily_challenges_question_count',sql`cardinality(${t.questionIds}) = ${sql.raw(String(DAILY_QUESTION_COUNT))}`),
]);

/** One answered question inside a daily attempt, stored in order. */
export interface DailyAnswer{
 questionId:number;
 choice:string|null;
 correct:boolean;
 ms:number;
 points:number;
}

/**
 * A player's single attempt for one challenge day.
 * - `questionIds` snapshots the day's questions, so later Vault edits cannot
 *   change a game already in progress.
 * - `answers` keeps the submitted answers in order; the server derives the
 *   score, correct count and best streak from these, never from the client.
 * - `completedAt` is set once by the finish endpoint; after that the attempt is
 *   locked and the leaderboard row is final.
 */
export const dailyChallengeAttempts=pgTable('daily_challenge_attempts',{
 id:uuid('id').primaryKey().defaultRandom(),
 challengeId:uuid('challenge_id').notNull().references(()=>dailyChallenges.id,{onDelete:'cascade'}),
 challengeDate:date('challenge_date').notNull(),
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 questionIds:integer('question_ids').array().notNull(),
 answers:jsonb('answers').$type<DailyAnswer[]>().notNull().default([]),
 score:integer('score').notNull().default(0),
 correctAnswers:integer('correct_answers').notNull().default(0),
 bestStreak:integer('best_streak').notNull().default(0),
 startedAt:timestamp('started_at',{withTimezone:true}).notNull().defaultNow(),
 completedAt:timestamp('completed_at',{withTimezone:true}),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 uniqueIndex('daily_challenge_attempts_user_date_unique').on(t.userId,t.challengeDate),
 index('daily_challenge_attempts_date_score_idx').on(t.challengeDate,t.score),
 check('daily_challenge_attempts_score_range',sql`${t.score} >= 0 and ${t.score} <= ${sql.raw(String(DAILY_MAX_SCORE))}`),
 check('daily_challenge_attempts_correct_range',sql`${t.correctAnswers} >= 0 and ${t.correctAnswers} <= ${sql.raw(String(DAILY_QUESTION_COUNT))}`),
]);

export const dailyChallengesRelations=relations(dailyChallenges,({many})=>({
 attempts:many(dailyChallengeAttempts),
}));

export const dailyChallengeAttemptsRelations=relations(dailyChallengeAttempts,({one})=>({
 challenge:one(dailyChallenges,{fields:[dailyChallengeAttempts.challengeId],references:[dailyChallenges.id]}),
 user:one(users,{fields:[dailyChallengeAttempts.userId],references:[users.id]}),
}));

export type DailyChallenge=typeof dailyChallenges.$inferSelect;
export type NewDailyChallenge=typeof dailyChallenges.$inferInsert;
export type DailyChallengeAttempt=typeof dailyChallengeAttempts.$inferSelect;
export type NewDailyChallengeAttempt=typeof dailyChallengeAttempts.$inferInsert;
