import {eq} from 'drizzle-orm';
import {pgView} from 'drizzle-orm/pg-core';
import {users,userStats} from './user';

/**
 * Read-only leaderboard view.
 *
 * There is no separate leaderboard table: rankings are the per-period rows in
 * `user_stats` (daily / weekly / all_time) joined to the player's name and
 * avatar. Keeping it a view means one source of truth — the stats controller
 * already owns the daily/weekly reset, so the board can never drift out of sync.
 *
 * `period` and `updatedAt` are exposed so the model can drop stale daily/weekly
 * rows (a row is "active" only when it was updated on or after the period start).
 */
export const leaderboard=pgView('leaderboard').as(qb=>
 qb.select({
  userId:users.id,
  username:users.username,
  avatar:users.avatar,
  period:userStats.period,
  score:userStats.score,
  highestScore:userStats.highestScore,
  gamesPlayed:userStats.gamesPlayed,
  correctAnswers:userStats.correctAnswers,
  questionsAnswered:userStats.questionsAnswered,
  bestStreak:userStats.bestStreak,
  perfectSevens:userStats.perfectSevens,
  updatedAt:userStats.updatedAt,
 }).from(userStats).innerJoin(users,eq(userStats.userId,users.id))
);

export type LeaderboardRow=typeof leaderboard.$inferSelect;
