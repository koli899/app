import {eq,sql} from 'drizzle-orm';
import {db} from '../db';
import type {DbClient,Transaction} from '../db';
import {userCandles} from '../db/schema';
import type {UserCandle} from '../db/schema';
import {CANDLE_REFILL_SECONDS,MAX_CANDLES} from '../../utils/candles';

/** Models (M in MVC): database access for candle energy. */

export async function findCandles(userId:string,client:DbClient=db):Promise<UserCandle|undefined>{
 const [row]=await client.select().from(userCandles).where(eq(userCandles.userId,userId)).limit(1);
 return row;
}

/** Makes sure the candle row exists so a following SELECT ... FOR UPDATE always has a row to lock. */
export async function ensureCandlesRow(userId:string,tx:Transaction){
 await tx.insert(userCandles).values({userId,candles:MAX_CANDLES}).onConflictDoNothing();
}

export async function lockCandles(userId:string,tx:Transaction):Promise<UserCandle|undefined>{
 const [row]=await tx.select().from(userCandles).where(eq(userCandles.userId,userId)).for('update');
 return row;
}

export async function saveCandles(userId:string,data:{candles:number;refillAt:Date|null},tx:Transaction){
 const updatedAt=new Date();
 await tx.insert(userCandles).values({userId,...data,updatedAt})
  .onConflictDoUpdate({target:userCandles.userId,set:{...data,updatedAt}});
}

/**
 * Bulk refill for every row whose next candle is due. Runs as one statement so
 * the cron never loops over users in JS: `gained` is how many 15-minute ticks
 * have elapsed since `refill_at` (including the one that just came due), and
 * the next refill time advances by the same number of ticks. Rows that reach
 * the maximum drop their refill time entirely.
 */
export async function refillDueCandles(client:DbClient=db):Promise<number>{
 const result=await client.execute<{user_id:string}>(sql`
  with due as (
   select user_id, candles, refill_at,
    floor(extract(epoch from (now() - refill_at)) / ${CANDLE_REFILL_SECONDS})::int + 1 as gained
   from user_candles
   where refill_at is not null and refill_at <= now() and candles < ${MAX_CANDLES}
  )
  update user_candles c
  set candles = least(${MAX_CANDLES}, due.candles + due.gained),
      refill_at = case when due.candles + due.gained >= ${MAX_CANDLES} then null
                       else due.refill_at + make_interval(secs => due.gained * ${CANDLE_REFILL_SECONDS}) end,
      updated_at = now()
  from due
  where c.user_id = due.user_id
  returning c.user_id
 `);
 return result.rows.length;
}
