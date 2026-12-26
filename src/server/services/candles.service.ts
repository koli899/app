import {db,withTransaction} from '../db';
import type {DbClient,Transaction} from '../db';
import type {UserCandle} from '../db/schema';
import {formatCandleCountdown,type CandleRules,type CandleState} from '../../utils/candles';
import * as candlesModel from '../models/candles.model';
import {loadCandleRules} from '../models/candleSettings.model';

/**
 * Candle (energy) rules: a match burns one candle and one lights again on a
 * timer, one at a time. How many fit and how fast they relight comes from the
 * global `candle_settings` row, unless a player has their own override. The
 * effective state is always derived from the stored row plus the clock, so a
 * delayed/missed cron run never costs a player a recharge.
 */

export interface EffectiveCandles{candles:number;nextRefillAt:Date|null}

/** The row's effective rules: its own override when set, otherwise the global ones. */
export function resolveRules(global:CandleRules,row:{maxCandles?:number|null;refillSeconds?:number|null}|null|undefined):CandleRules{
 return{maxCandles:row?.maxCandles??global.maxCandles,refillSeconds:row?.refillSeconds??global.refillSeconds};
}

function clamp(value:number,min:number,max:number){
 return Math.max(min,Math.min(max,value));
}

/** Applies every refill tick that has elapsed since `refill_at`, using `rules`. */
export function applyRefill(row:Pick<UserCandle,'candles'|'refillAt'>|null|undefined,rules:CandleRules,now=new Date()):EffectiveCandles{
 const max=rules.maxCandles;
 const refillMs=rules.refillSeconds*1000;
 if(!row)return{candles:max,nextRefillAt:null};
 let candles=clamp(row.candles,0,max);
 if(candles>=max)return{candles:max,nextRefillAt:null};
 let next=row.refillAt;
 if(next&&next.getTime()<=now.getTime()){
  const gained=Math.floor((now.getTime()-next.getTime())/refillMs)+1;
  candles=Math.min(max,candles+gained);
  next=candles>=max?null:new Date(next.getTime()+gained*refillMs);
 }
 // Invariant guard: a partially charged row always has a running timer.
 if(!next)next=new Date(now.getTime()+refillMs);
 return{candles,nextRefillAt:next};
}

export function toPublicCandleState(effective:EffectiveCandles,rules:CandleRules,now=new Date()):CandleState{
 const next=effective.candles>=rules.maxCandles?null:effective.nextRefillAt;
 const secondsToNext=next?Math.max(0,Math.ceil((next.getTime()-now.getTime())/1000)):null;
 return{
  candles:effective.candles,
  max:rules.maxCandles,
  refillSeconds:rules.refillSeconds,
  nextRefillAt:next?next.toISOString():null,
  secondsToNext,
 };
}

/** Effective candle state without writing (used by GET /api/candles). */
export async function getCandleState(userId:string,client:DbClient=db,now=new Date()):Promise<CandleState>{
 const global=await loadCandleRules(false,client);
 const row=await candlesModel.findCandles(userId,client);
 const rules=resolveRules(global,row);
 return toPublicCandleState(applyRefill(row,rules,now),rules,now);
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
 const global=await loadCandleRules(false,tx);
 // Ensure a row exists first: SELECT ... FOR UPDATE cannot lock an absent row.
 await candlesModel.ensureCandlesRow(userId,global.maxCandles,tx);
 const row=await candlesModel.lockCandles(userId,tx);
 const rules=resolveRules(global,row);
 const refillMs=rules.refillSeconds*1000;
 const effective=applyRefill(row,rules,now);
 if(effective.candles<1){
  const next=effective.nextRefillAt??new Date(now.getTime()+refillMs);
  return{ok:false,state:toPublicCandleState({candles:0,nextRefillAt:next},rules,now)};
 }
 const nextCandles=effective.candles-1;
 // While below max the existing timer keeps running; leaving full starts a fresh timer.
 const nextRefillAt=effective.nextRefillAt??new Date(now.getTime()+refillMs);
 await candlesModel.saveCandles(userId,{candles:nextCandles,refillAt:nextRefillAt},tx);
 return{ok:true,state:toPublicCandleState({candles:nextCandles,nextRefillAt},rules,now)};
}

export interface AdminCandleInput{
 candles?:number;
 add?:number;
 /** One-off: light the next candle in this many minutes. */
 minutes?:number;
 /** Per-player override; a number sets it, null clears it back to the global rules. */
 maxCandles?:number|null;
 refillSeconds?:number|null;
}

/**
 * Owner control-room override: set an exact candle count (with a fresh timer),
 * add candles, and/or set the player's own max/refill rules. Returns the public
 * state. Sending `maxCandles: null` / `refillSeconds: null` clears that override.
 */
export async function adminSetCandleState(userId:string,input:AdminCandleInput,now=new Date()):Promise<CandleState>{
 const global=await loadCandleRules();
 return withTransaction(async tx=>{
  await candlesModel.ensureCandlesRow(userId,global.maxCandles,tx);
  const row=await candlesModel.lockCandles(userId,tx);
  const overrides:{maxCandles:number|null;refillSeconds:number|null}={
   maxCandles:row?.maxCandles??null,
   refillSeconds:row?.refillSeconds??null,
  };
  if(input.maxCandles!==undefined)overrides.maxCandles=input.maxCandles;
  if(input.refillSeconds!==undefined)overrides.refillSeconds=input.refillSeconds;
  const rules=resolveRules(global,overrides);
  let nextCandles:number;
  let nextRefillAt:Date|null;
  if(typeof input.candles==='number'){
   nextCandles=clamp(input.candles,0,rules.maxCandles);
   nextRefillAt=nextCandles>=rules.maxCandles
    ?null
    :new Date(now.getTime()+(input.minutes??rules.refillSeconds/60)*60_000);
  }else{
   const effective=applyRefill(row,rules,now);
   nextCandles=clamp(effective.candles+(input.add??0),0,rules.maxCandles);
   nextRefillAt=nextCandles>=rules.maxCandles?null:(effective.nextRefillAt??new Date(now.getTime()+rules.refillSeconds*1000));
  }
  await candlesModel.saveCandles(userId,{candles:nextCandles,refillAt:nextRefillAt,maxCandles:overrides.maxCandles,refillSeconds:overrides.refillSeconds},tx);
  return toPublicCandleState({candles:nextCandles,nextRefillAt},rules,now);
 });
}

/** Message shown when a start attempt has no candle left, e.g. "Out of candles. Next one in 12:34." */
export function outOfCandlesMessage(state:CandleState){
 const seconds=state.secondsToNext??state.refillSeconds;
 return `Out of candles. Next one in ${formatCandleCountdown(seconds)}.`;
}
