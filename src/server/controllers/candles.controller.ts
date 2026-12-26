import {ensureCandleCron} from '../jobs/candleRefill.job';
import {getUser} from '../services/cache.service';
import {getCandleState} from '../services/candles.service';
import {getSessionUserId} from '../utils/session';

function jsonError(status:number,field:string,message:string){
 return Response.json({field,message},{status,headers:{'Cache-Control':'no-store'}});
}

/**
 * Candles controller (energy for games).
 * GET /api/candles -> current candle count + countdown to the next candle.
 * Starting a game (POST /api/stats/start) burns one candle.
 */
export const candlesController={
 async get(request:Request){
  // First API touch boots the in-process candle refill cron (idempotent, once per process).
  ensureCandleCron();
  const userId=getSessionUserId(request);
  if(!userId)return jsonError(401,'form','Log in with Google to continue.');
  const user=await getUser(userId);
  if(!user)return jsonError(401,'form','Log in with Google to continue.');
  try{
   const state=await getCandleState(userId);
   return Response.json(state,{headers:{'Cache-Control':'no-store'}});
  }catch(err){
   console.error('[candles] could not load candles:',err instanceof Error?err.message:err);
   return jsonError(500,'form','Could not load your candles. Try again.');
  }
 },
};
