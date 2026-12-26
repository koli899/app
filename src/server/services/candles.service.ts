import {db,withTransaction} from '../db';
import type {DbClient,Transaction} from '../db';
import type {UserCandle} from '../db/schema';
import * as candlesModel from '../models/candles.model';
import {
 CANDLE_REFILL_MS,CANDLE_REFILL_SECONDS,MAX_CANDLES,formatCandleCountdown,
 type CandleState,
} from '../../utils/candles';

/**
 * Candle (energy) rules: 3 candles max, one burns per started game, one lights
 * every 15 minutes in order. The effective state is always derived from the
 * stored row plus the clock, so a delayed/missed cron run never costs a player
 * a recharge. The cron just keeps the table tidy in bulk.
 */

export interface EffectiveCandles{candles:number;nextRefillAt:Date|null}

/** Applies every 15-minute tick that has elapsed since `refill_at`. */
export function applyRefill(row:Pick<UserCandle,'candles'|'refillAt'>|null|undefined,now=new Date()):EffectiveCandles{
 if(!row)return{candles:MAX_CANDLES,nextRefillAt:null};
 let candles=Math.max(0,Math.min(MAX_CANDLES,row.candles));
 if(candles>=MAX_CANDLES)return{candles:MAX_CANDLES,nextRefillAt:null};
 let next=row.refillAt;
 if(next&&next.getTime()<=now.getTime()){
  const gained=Math.floor((now.getTime()-next.getTime())/CANDLE_REFILL_MS)+1;
  candles=Math.min(MAX_CANDLES,candles+gained);
  next=candles>=MAX_CANDLES?null:new Date(next.getTime()+gained*CANDLE_REFILL_MS);
 }
 // Invariant guard: a partially charged row always has a running timer.
 if(!next)next=new Date(now.getTime()+CANDLE_REFILL_MS);
 return{candles,nextRefillAt:next};
}

export function toPublicCandleState(effective:EffectiveCandles,now=new Date()):CandleState{
 const next=effective.candles>=MAX_CANDLES?null:effective.nextRefillAt;
 const secondsToNext=next?Math.max(0,Math.ceil((next.getTime()-now.getTime())/1000)):null;
 return{
  candles:effective.candles,
  max:MAX_CANDLES,
  refillSeconds:CANDLE_REFILL_SECONDS,
  nextRefillAt:next?next.toISOString():null,
  secondsToNext,
 };
}

/** Effective candle state without writing (used by GET /api/candles). */
export async function getCandleState(userId:string,client:DbClient=db,now=new Date()):Promise<CandleState>{
 const row=await candlesModel.findCandles(userId,client);
 return toPublicCandleState(applyRefill(row,now),now);
}

/**
 * Burns one candle inside the caller's transaction. Locks the candle row so
 * two simultaneous game starts can never both spend the same last candle.
 */
export async function consumeCandle(
 userId:string,
 tx:Transaction,
 now=new Date(),
):Promise<{ok:true;state:CandleState}|{ok:false;state:CandleState}>{
 // Ensure a row exists first: SELECT ... FOR UPDATE cannot lock an absent row.
 await candlesModel.ensureCandlesRow(userId,tx);
 const row=await candlesModel.lockCandles(userId,tx);
 const effective=applyRefill(row,now);
 if(effective.candles<1){
  const next=effective.nextRefillAt??new Date(now.getTime()+CANDLE_REFILL_MS);
  return{ok:false,state:toPublicCandleState({candles:0,nextRefillAt:next},now)};
 }
 const nextCandles=effective.candles-1;
 // While below max the existing timer keeps running; leaving full starts a fresh 15-minute timer.
 const nextRefillAt=effective.nextRefillAt??new Date(now.getTime()+CANDLE_REFILL_MS);
 await candlesModel.saveCandles(userId,{candles:nextCandles,refillAt:nextRefillAt},tx);
 return{ok:true,state:toPublicCandleState({candles:nextCandles,nextRefillAt},now)};
}

/**
 * Owner control-room override: set an exact candle count (with a fresh timer)
 * or add candles to the current effective state. Returns the public state.
 */
export async function adminSetCandleState(
 userId:string,
 input:{candles?:number;add?:number;minutes?:number},
 now=new Date(),
):Promise<CandleState>{
 return withTransaction(async tx=>{
  await candlesModel.ensureCandlesRow(userId,tx);
  const row=await candlesModel.lockCandles(userId,tx);
  const effective=applyRefill(row,now);
  let nextCandles:number;
  let nextRefillAt:Date|null;
  if(typeof input.candles==='number'){
   nextCandles=Math.max(0,Math.min(MAX_CANDLES,input.candles));
   nextRefillAt=nextCandles>=MAX_CANDLES
    ?null
    :new Date(now.getTime()+(input.minutes??CANDLE_REFILL_SECONDS/60)*60_000);
  }else{
   nextCandles=Math.max(0,Math.min(MAX_CANDLES,effective.candles+(input.add??0)));
   nextRefillAt=nextCandles>=MAX_CANDLES?null:(effective.nextRefillAt??new Date(now.getTime()+CANDLE_REFILL_MS));
  }
  await candlesModel.saveCandles(userId,{candles:nextCandles,refillAt:nextRefillAt},tx);
  return toPublicCandleState({candles:nextCandles,nextRefillAt},now);
 });
}

/** Message shown when a start attempt has no candle left, e.g. "Out of candles. Next one in 12:34." */
export function outOfCandlesMessage(state:CandleState){
 const seconds=state.secondsToNext??CANDLE_REFILL_SECONDS;
 return `Out of candles. Next one in ${formatCandleCountdown(seconds)}.`;
}
