import {pool} from '../db';
import {runCandleRefill} from './candleRefill.job';

/** One-shot cron pass: `npm run cron:candles` (for external schedulers). */
try{
 const updated=await runCandleRefill();
 console.log(`[candles] refilled ${updated} row${updated===1?'':'s'}`);
 await pool.end();
}catch(err){
 console.error('[candles] refill failed:',err instanceof Error?err.message:err);
 await pool.end().catch(()=>undefined);
 process.exitCode=1;
}
