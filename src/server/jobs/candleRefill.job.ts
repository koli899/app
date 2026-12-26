import {refillDueCandles} from '../models/candles.model';

/**
 * Candle refill cron.
 *
 * Runs as a single bulk SQL pass every minute (one statement, indexed on
 * refill_at) and is completely idempotent, so multiple app instances can run
 * it safely. Reads and game starts also compute due refills lazily, so a late
 * or missed run never blocks a player. For hosts that sleep between requests,
 * `npm run cron:candles` runs the same pass once for an external scheduler.
 */

const DEFAULT_INTERVAL_MS=60_000;

interface CronState{timer:ReturnType<typeof setInterval>|null}
const globalForCron=globalThis as unknown as {gkbCandleCron?:CronState};
const state=globalForCron.gkbCandleCron??(globalForCron.gkbCandleCron={timer:null});

function intervalMs(){
 const value=Number(process.env.CANDLE_CRON_INTERVAL_MS);
 return Number.isFinite(value)&&value>=1_000?value:DEFAULT_INTERVAL_MS;
}

/** Runs one refill pass and returns how many rows changed. */
export async function runCandleRefill():Promise<number>{
 return refillDueCandles();
}

/** Starts the in-process refill loop once per Node process (survives dev hot reloads). */
export function ensureCandleCron(){
 if(state.timer)return;
 let running=false;
 const tick=async()=>{
  if(running)return;
  running=true;
  try{
   const updated=await runCandleRefill();
   if(updated>0)console.log(`[candles] refilled ${updated} row${updated===1?'':'s'}`);
  }catch(err){
   console.error('[candles] refill cron failed:',err instanceof Error?err.message:err);
  }finally{
   running=false;
  }
 };
 state.timer=setInterval(()=>{void tick()},intervalMs());
 // Do not keep a short-lived process (tests, build scripts) alive just for the cron.
 (state.timer as {unref?:()=>void}).unref?.();
}
