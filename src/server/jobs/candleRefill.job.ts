import {refillDueCandles} from '../models/candles.model';
import {loadCandleRules} from '../models/candleSettings.model';
import {recordCronRun,registerCron,setCronEnabled,setCronRunning} from '../utils/cronRegistry';

/**
 * Candle refill cron.
 *
 * Runs as a single bulk SQL pass every minute (one statement, indexed on
 * refill_at) and is completely idempotent, so multiple app instances can run
 * it safely. Reads and game starts also compute due refills lazily, so a late
 * or missed run never blocks a player. For hosts that sleep between requests,
 * `npm run cron:candles` runs the same pass once for an external scheduler.
 */

const NAME='candles';
const DEFAULT_INTERVAL_MS=60_000;

interface CronState{timer:ReturnType<typeof setInterval>|null}
const globalForCron=globalThis as unknown as {gkbCandleCron?:CronState};
const state=globalForCron.gkbCandleCron??(globalForCron.gkbCandleCron={timer:null});

function intervalMs(){
 const value=Number(process.env.CANDLE_CRON_INTERVAL_MS);
 return Number.isFinite(value)&&value>=1_000?value:DEFAULT_INTERVAL_MS;
}

// Always visible in the control room, even before the first request boots it.
registerCron({name:NAME,label:'Candle refill',intervalMs:intervalMs()});

/** Runs one refill pass and returns how many rows changed. */
export async function runCandleRefill():Promise<number>{
 const rules=await loadCandleRules();
 return refillDueCandles(rules);
}

/** Starts the in-process refill loop once per Node process (survives dev hot reloads). */
export function ensureCandleCron(){
 if(state.timer)return;
 setCronEnabled(NAME,true);
 let running=false;
 const tick=async()=>{
  if(running)return;
  running=true;
  setCronRunning(NAME,true);
  const startedAt=Date.now();
  try{
   const updated=await runCandleRefill();
   recordCronRun(NAME,{durationMs:Date.now()-startedAt,result:updated>0?`refilled ${updated} row${updated===1?'':'s'}`:'nothing to refill'});
   if(updated>0)console.log(`[candles] refilled ${updated} row${updated===1?'':'s'}`);
  }catch(err){
   const message=err instanceof Error?err.message:String(err);
   recordCronRun(NAME,{durationMs:Date.now()-startedAt,error:message});
   console.error('[candles] refill cron failed:',message);
  }finally{
   running=false;
   setCronRunning(NAME,false);
  }
 };
 state.timer=setInterval(()=>{void tick()},intervalMs());
 // Do not keep a short-lived process (tests, build scripts) alive just for the cron.
 (state.timer as {unref?:()=>void}).unref?.();
}
