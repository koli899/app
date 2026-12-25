import {sql} from 'drizzle-orm';
import {check,integer,pgTable,timestamp,varchar} from 'drizzle-orm/pg-core';

/** Stats a badge can be earned from. Rules are evaluated in stats.controller.ts. */
export const BADGE_METRICS=['games_played','highest_score','best_streak','perfect_sevens','accuracy'] as const;
export type BadgeMetric=typeof BADGE_METRICS[number];

/**
 * Badge definitions (admin-managed via /api/badges CRUD).
 * - `id` is a stable slug used as the key in user_achievements.
 * - `metric` + `threshold` (+ `minGames`) describe the unlock rule.
 *   For `accuracy`, threshold is a percentage (0-100).
 */
export const badges=pgTable('badges',{
 id:varchar('id',{length:32}).primaryKey(),
 name:varchar('name',{length:60}).notNull(),
 description:varchar('description',{length:160}).notNull(),
 emoji:varchar('emoji',{length:16}).notNull(),
 metric:varchar('metric',{length:32}).$type<BadgeMetric>().notNull(),
 threshold:integer('threshold').notNull(),
 minGames:integer('min_games').notNull().default(0),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 check('badges_metric_valid',sql`${t.metric} in ('games_played','highest_score','best_streak','perfect_sevens','accuracy')`),
 check('badges_threshold_valid',sql`${t.threshold} >= 0`),
 check('badges_min_games_valid',sql`${t.minGames} >= 0`),
 check('badges_accuracy_range',sql`${t.metric} <> 'accuracy' or ${t.threshold} <= 100`),
]);

export type Badge=typeof badges.$inferSelect;
export type NewBadge=typeof badges.$inferInsert;
