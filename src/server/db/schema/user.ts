import {relations,sql} from 'drizzle-orm';
import {boolean,date,index,integer,pgEnum,pgTable,primaryKey,timestamp,uniqueIndex,uuid,varchar} from 'drizzle-orm/pg-core';
import {badges} from './badge';
import {questions} from './question';

/**
 * Per-user stats buckets:
 * - daily: resets at the start of each day
 * - weekly: resets at the start of each week
 * - all_time: lifetime totals ("till now")
 *
 * Accuracy = correctAnswers / questionsAnswered. It is derived, not stored,
 * so it can never drift out of sync with the underlying counts.
 */
export const statsPeriod=pgEnum('stats_period',['daily','weekly','all_time']);

/**
 * Account details only.
 * - `googleId` is the Google account id ("sub") used for Google sign-in.
 * - New Google users start with no username/avatar; the setup popup fills
 *   them in (username stays NULL until then, and NULLs don't clash in the
 *   unique index).
 * - `emailOptOut` is set when the player clicks "Unsubscribe" in a mail; from
 *   then on the daily digest and broadcasts skip them.
 */
export const users=pgTable('users',{
 id:uuid('id').primaryKey().defaultRandom(),
 username:varchar('username',{length:20}),
 avatar:varchar('avatar',{length:255}),
 email:varchar('email',{length:254}).notNull(),
 googleId:varchar('google_id',{length:255}),
 emailOptOut:boolean('email_opt_out').notNull().default(false),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 // Same rules as the app: usernames/emails are unique regardless of letter case.
 uniqueIndex('users_username_lower_unique').on(sql`lower(${t.username})`),
 uniqueIndex('users_email_lower_unique').on(sql`lower(${t.email})`),
 uniqueIndex('users_google_id_unique').on(t.googleId),
]);

/**
 * One row per user per period (daily / weekly / all_time).
 * Holds score, accuracy counts (correctAnswers / questionsAnswered), highest
 * score, best streak, perfect 7s, games played and the live current match score.
 * currentMatchScore is a single live value, so the model keeps it on the
 * all_time row (the other period rows leave it at 0).
 */
export const userStats=pgTable('user_stats',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 period:statsPeriod('period').notNull(),
 score:integer('score').notNull().default(0),
 highestScore:integer('highest_score').notNull().default(0),
 gamesPlayed:integer('games_played').notNull().default(0),
 correctAnswers:integer('correct_answers').notNull().default(0),
 questionsAnswered:integer('questions_answered').notNull().default(0),
 currentMatchScore:integer('current_match_score').notNull().default(0),
 bestStreak:integer('best_streak').notNull().default(0),
 perfectSevens:integer('perfect_sevens').notNull().default(0),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 // One stats row per user per period.
 primaryKey({columns:[t.userId,t.period],name:'user_stats_pk'}),
 // Leaderboard reads top scores per period; this index keeps those queries fast.
 index('user_stats_period_score_idx').on(t.period,t.score),
]);

/** Unlocked achievements/badges; a badge can be unlocked only once per user. */
export const userAchievements=pgTable('user_achievements',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 badgeId:varchar('badge_id',{length:32}).notNull().references(()=>badges.id,{onDelete:'cascade'}),
 unlockedAt:timestamp('unlocked_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 // Same achievement cannot be added twice for a user.
 primaryKey({columns:[t.userId,t.badgeId],name:'user_achievements_pk'}),
]);

/**
 * Current-match question state: one row per user.
 * - questionsAttempted: question numbers attempted in the current match
 * - correctAnswers: question numbers answered correctly in the current match
 *
 * Counts for the current match are the lengths of these arrays. Both arrays are
 * kept duplicate-free in the model layer (merge with a Set before saving) —
 * Postgres cannot enforce element uniqueness inside an array.
 */
export const userQuestionStats=pgTable('user_question_stats',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 questionsAttempted:integer('questions_attempted').array().notNull().default([]),
 correctAnswers:integer('correct_answers').array().notNull().default([]),
 /** Set when a match starts, cleared on finish; a recent start is resumed without burning a second candle. */
 matchStartedAt:timestamp('match_started_at',{withTimezone:true}),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 // One current-match row per user.
 primaryKey({columns:[t.userId],name:'user_question_stats_pk'}),
]);

/**
 * One row per player per calendar day, written when a match finishes.
 * The `daily` stats row is overwritten as soon as the player plays again, so
 * this snapshot keeps yesterday's numbers for the morning digest email.
 */
export const userDayStats=pgTable('user_day_stats',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 day:date('day').notNull(),
 score:integer('score').notNull().default(0),
 highestScore:integer('highest_score').notNull().default(0),
 gamesPlayed:integer('games_played').notNull().default(0),
 correctAnswers:integer('correct_answers').notNull().default(0),
 questionsAnswered:integer('questions_answered').notNull().default(0),
 bestStreak:integer('best_streak').notNull().default(0),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 // One row per player per day.
 primaryKey({columns:[t.userId,t.day],name:'user_day_stats_pk'}),
 index('user_day_stats_day_idx').on(t.day),
]);

/**
 * Lifetime per-question progress: one row per user per question.
 * - `attempts` counts every time the player answered this question.
 * - `correctCount` counts how many of those were correct; a question counts as
 *   "solved" once correctCount > 0.
 * - `solvedAt` remembers the first correct answer.
 *
 * The game reads this so it does not serve a question again after the player
 * has already answered it correctly, until every question has been solved.
 */
export const userQuestionProgress=pgTable('user_question_progress',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 questionId:integer('question_id').notNull().references(()=>questions.id,{onDelete:'cascade'}),
 attempts:integer('attempts').notNull().default(0),
 correctCount:integer('correct_count').notNull().default(0),
 solvedAt:timestamp('solved_at',{withTimezone:true}),
 lastAnsweredAt:timestamp('last_answered_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 // One progress row per user per question.
 primaryKey({columns:[t.userId,t.questionId],name:'user_question_progress_pk'}),
]);

export const usersRelations=relations(users,({many,one})=>({
 stats:many(userStats),
 dayStats:many(userDayStats),
 achievements:many(userAchievements),
 questionStats:one(userQuestionStats),
 questionProgress:many(userQuestionProgress),
}));

export const userStatsRelations=relations(userStats,({one})=>({
 user:one(users,{fields:[userStats.userId],references:[users.id]}),
}));

export const userAchievementsRelations=relations(userAchievements,({one})=>({
 user:one(users,{fields:[userAchievements.userId],references:[users.id]}),
 badge:one(badges,{fields:[userAchievements.badgeId],references:[badges.id]}),
}));

export const userQuestionStatsRelations=relations(userQuestionStats,({one})=>({
 user:one(users,{fields:[userQuestionStats.userId],references:[users.id]}),
}));

export const userDayStatsRelations=relations(userDayStats,({one})=>({
 user:one(users,{fields:[userDayStats.userId],references:[users.id]}),
}));

export const userQuestionProgressRelations=relations(userQuestionProgress,({one})=>({
 user:one(users,{fields:[userQuestionProgress.userId],references:[users.id]}),
 question:one(questions,{fields:[userQuestionProgress.questionId],references:[questions.id]}),
}));

export type User=typeof users.$inferSelect;
export type NewUser=typeof users.$inferInsert;
export type UserStats=typeof userStats.$inferSelect;
export type NewUserStats=typeof userStats.$inferInsert;
export type UserDayStats=typeof userDayStats.$inferSelect;
export type NewUserDayStats=typeof userDayStats.$inferInsert;
export type UserAchievement=typeof userAchievements.$inferSelect;
export type NewUserAchievement=typeof userAchievements.$inferInsert;
export type UserQuestionStats=typeof userQuestionStats.$inferSelect;
export type NewUserQuestionStats=typeof userQuestionStats.$inferInsert;
export type UserQuestionProgress=typeof userQuestionProgress.$inferSelect;
export type NewUserQuestionProgress=typeof userQuestionProgress.$inferInsert;
