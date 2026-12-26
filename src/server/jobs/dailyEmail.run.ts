import {pool} from '../db';
import {runDailyEmailPass} from './dailyEmail.job';

/** One-shot cron pass: `npm run cron:daily-email` (for external schedulers). */
try{
 const result=await runDailyEmailPass('cron');
 console.log(`[mail] ${result?.status??'failed'}${result?` — ${result.sent} sent, ${result.failed} failed`:' (see the error above)'}`);
 await pool.end();
}catch(err){
 console.error('[mail] daily digest failed:',err instanceof Error?err.message:err);
 await pool.end().catch(()=>undefined);
 process.exitCode=1;
}
