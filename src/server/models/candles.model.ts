import {eq,sql} from 'drizzle-orm';
import {type CandleRules} from '../../utils/candles';
import {db} from '../db';
import type {DbClient,Transaction} from '../db';
import {userCandles} from '../db/schema';
import type {UserCandle} from '../db/schema';

/** Models (M in MVC): database access for candle energy. */

export async function findCandles(userId:string,client:DbClient=db):Promise<UserCandle|undefined>{
 const [row]=await client.select().from(userCandles).where(eq(userCandles.userId,userId)).limit(1);
 return row;
}

/** Makes sure the candle row exists so a following SELECT ... FOR UPDATE always has a row to lock. */
export async function ensureCandlesRow(userId:string,maxCandles:number,tx:Transaction){
 await tx.insert(userCandles).values({userId,candles:maxCandles}).onConflictDoNothing();
}

export async function lockCandles(userId:string,tx:Transaction):Promise<UserCandle|undefined>{
 const [row]=await tx.select().from(userCandles).where(eq(userCandles.userId,userId)).for('update');
 return row;
}

/**
 * Writes a row's candles + refill timer. The `maxCandles` / `refillSeconds`
 * override columns are only touched when the caller supplies them, so a normal
 * game start never clears a per-player override.
 */
export async function saveCandles(
 userId:string,
 data:{candles:number;refillAt:Date|null;maxCandles?:number|null;refillSeconds?:number|null},
 tx:Transaction,
){
 const updatedAt=new Date();
 const values:{userId:string;candles:number;refillAt:Date|null;maxCandles?:number|null;refillSeconds?:number|null;updatedAt:Date}={
  userId,...data,updatedAt,
 };
 const set:{candles:number;refillAt:Date|null;updatedAt:Date;maxCandles?:number|null;refillSeconds?:number|null}={
  candles:data.candles,refillAt:data.refillAt,updatedAt,
 };
 if('maxCandles' in data)set.maxCandles=data.maxCandles??null;
 if('refillSeconds' in data)set.refillSeconds=data.refillSeconds??null;
 await tx.insert(userCandles).values(values).onConflictDoUpdate({target:userCandles.userId,set});
}

/**
 * Bulk refill for every row whose next candle is due. Runs as one statement so
 * the cron never loops over users in JS: `gained` is how many refill ticks have
 * elapsed since `refill_at` (including the one that just came due), and the next
 * refill time advances by the same number of ticks. Each row uses its own
 * override when set, otherwise the global rules. Rows at the maximum drop their
 * refill time entirely.
 */
export async function refillDueCandles(global:CandleRules,client:DbClient=db):Promise<number>{
 const result=await client.execute<{user_id:string}>(sql`
  with rules as (
   select user_id, candles, refill_at,
    coalesce(max_candles, ${global.maxCandles}) as max_candles,
    coalesce(refill_seconds, ${global.refillSeconds}) as refill_seconds
   from user_candles
  ),
  due as (
   select user_id, candles, refill_at, max_candles, refill_seconds,
    floor(extract(epoch from (now() - refill_at)) / refill_seconds)::int + 1 as gained
   from rules
   where refill_at is not null and refill_at <= now() and candles < max_candles
  )
  update user_candles c
  set candles = least(due.max_candles, due.candles + due.gained),
      refill_at = case when due.candles + due.gained >= due.max_candles then null
                       else due.refill_at + make_interval(secs => due.gained * due.refill_seconds) end,
      updated_at = now()
  from due
  where c.user_id = due.user_id
  returning c.user_id
 `);
 return result.rows.length;
}
