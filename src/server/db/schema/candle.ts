import {relations,sql} from 'drizzle-orm';
import {check,index,integer,pgTable,timestamp,uuid,varchar} from 'drizzle-orm/pg-core';
import {users} from './user';

/**
 * Owner-editable candle rules. A single row (key = 'default') sets how many
 * candles fit and how long one takes to relight. Players use these unless a
 * per-player override is set on their `user_candles` row.
 */
export const candleSettings=pgTable('candle_settings',{
 key:varchar('key',{length:16}).primaryKey(),
 maxCandles:integer('max_candles').notNull().default(3),
 refillSeconds:integer('refill_seconds').notNull().default(900),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
});

/**
 * Per-user candle energy: every game burns one candle and each missing candle
 * recharges, one at a time.
 *
 * No row means "full". A row is created on the first game start:
 * - `candles`: how many candles are lit/available right now
 * - `refillAt`: when the next candle lights; NULL while the meter is full
 * - `maxCandles` / `refillSeconds`: optional per-player overrides; NULL means
 *   "use the global candle_settings row"
 *
 * Reads compute the effective state lazily from `refillAt`, so the player
 * never waits on the cron job. The cron bulk-updates due rows in one SQL pass.
 */
export const userCandles=pgTable('user_candles',{
 userId:uuid('user_id').primaryKey().references(()=>users.id,{onDelete:'cascade'}),
 candles:integer('candles').notNull().default(3),
 refillAt:timestamp('refill_at',{withTimezone:true}),
 maxCandles:integer('max_candles'),
 refillSeconds:integer('refill_seconds'),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 check('user_candles_range_check',sql`${t.candles} >= ${sql.raw('0')}`),
 // The bulk refill job looks up rows whose refill time has passed.
 index('user_candles_refill_at_idx').on(t.refillAt),
]);

export const userCandlesRelations=relations(userCandles,({one})=>({
 user:one(users,{fields:[userCandles.userId],references:[users.id]}),
}));

export type CandleSettingsRow=typeof candleSettings.$inferSelect;
export type UserCandle=typeof userCandles.$inferSelect;
export type NewUserCandle=typeof userCandles.$inferInsert;
