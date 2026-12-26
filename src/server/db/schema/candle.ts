import {relations,sql} from 'drizzle-orm';
import {check,index,integer,pgTable,timestamp,uuid} from 'drizzle-orm/pg-core';
import {users} from './user';

/**
 * Per-user candle energy: every game burns one candle and each missing candle
 * recharges after 15 minutes, one at a time.
 *
 * No row means "full" (3 candles). A row is created on the first game start:
 * - `candles`: how many candles are lit/available right now (0..3)
 * - `refillAt`: when the next candle lights; NULL while the meter is full
 *
 * Reads compute the effective state lazily from `refillAt`, so the player
 * never waits on the cron job. The cron bulk-updates due rows in one SQL pass.
 */
export const userCandles=pgTable('user_candles',{
 userId:uuid('user_id').primaryKey().references(()=>users.id,{onDelete:'cascade'}),
 candles:integer('candles').notNull().default(3),
 refillAt:timestamp('refill_at',{withTimezone:true}),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
},(t)=>[
 check('user_candles_range_check',sql`${t.candles} >= 0 and ${t.candles} <= 3`),
 // The bulk refill job looks up rows whose refill time has passed.
 index('user_candles_refill_at_idx').on(t.refillAt),
]);

export const userCandlesRelations=relations(userCandles,({one})=>({
 user:one(users,{fields:[userCandles.userId],references:[users.id]}),
}));

export type UserCandle=typeof userCandles.$inferSelect;
export type NewUserCandle=typeof userCandles.$inferInsert;
