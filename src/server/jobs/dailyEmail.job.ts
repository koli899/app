import {sendDailyDigest} from '../services/dailyEmail.service';
import type {DigestPassResult} from '../services/dailyEmail.service';
import {recordCronRun,registerCron,setCronEnabled,setCronRunning} from '../utils/cronRegistry';

/**
 * Morning digest cron.
 *
 * Every tick asks the service whether today's mail is due (enabled, send time
 * passed, not sent yet) and sends it. Jobs are idempotent per player per day,
 * so several app instances can run this safely. For hosts with an external
 * scheduler, `npm run cron:daily-email` runs one pass.
 */

const NAME='daily-email';
const DEFAULT_INTERVAL_MS=5*60_000;

interface CronState{timer:ReturnType<typeof setInterval>|null}
const globalForCron=globalThis as unknown as {gkbDailyEmailCron?:CronState};
const state=globalForCron.gkbDailyEmailCron??(globalForCron.gkbDailyEmailCron={timer:null});

function intervalMs(){
 const value=Number(process.env.DAILY_EMAIL_CRON_INTERVAL_MS);
 return Number.isFinite(value)&&value>=10_000?value:DEFAULT_INTERVAL_MS;
}

// Always visible in the control room, even before the first request boots it.
registerCron({name:NAME,label:'Morning digest',intervalMs:intervalMs()});

/** One pass. Returns the service result (or null when it threw). */
export async function runDailyEmailPass(trigger:'cron'|'manual'='cron'):Promise<DigestPassResult|null>{
 try{
  return await sendDailyDigest(trigger);
 }catch(err){
  console.error('[mail] daily digest pass failed:',err instanceof Error?err.message:err);
  return null;
 }
}

/** Starts the in-process loop once per Node process (survives dev hot reloads). */
export function ensureDailyEmailCron(){
 if(state.timer)return;
 setCronEnabled(NAME,true);
 let running=false;
 const tick=async()=>{
  if(running)return;
  running=true;
  setCronRunning(NAME,true);
  const startedAt=Date.now();
  try{
   const result=await runDailyEmailPass('cron');
   const durationMs=Date.now()-startedAt;
   if(!result){
    recordCronRun(NAME,{durationMs,error:'pass failed (see logs)'});
   }else{
    recordCronRun(NAME,{durationMs,result:result.status==='sent'?`${result.sent} sent, ${result.failed} failed`:result.status});
    if(result.status==='sent'&&(result.sent>0||result.failed>0)){
     console.log(`[mail] digest pass: ${result.sent} sent, ${result.failed} failed`);
    }
   }
  }finally{
   running=false;
   setCronRunning(NAME,false);
  }
 };
 state.timer=setInterval(()=>{void tick()},intervalMs());
 // Do not keep a short-lived process (tests, build scripts) alive just for the cron.
 (state.timer as {unref?:()=>void}).unref?.();
}
