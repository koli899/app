import {pingDatabase} from '../db';
import {ensureCandleCron} from '../jobs/candleRefill.job';
import {ensureDailyEmailCron} from '../jobs/dailyEmail.job';
import {cacheBackend} from '../utils/cache';

/** Controllers (C in MVC): request/response handling and business logic. */
export const healthController={
 async check(){
  try{
   await pingDatabase();
   // The host pings health, so this is the reliable place to boot the
   // in-process crons (both are idempotent and safe on several instances).
   ensureCandleCron();
   ensureDailyEmailCron();
   return Response.json({status:'ok',database:'connected',cache:cacheBackend()});
  }catch(err){
   console.error('[health] database unreachable:',err instanceof Error?err.message:err);
   return Response.json({status:'error',database:'unreachable',cache:cacheBackend()},{status:503});
  }
 },
};
