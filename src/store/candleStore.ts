import {create} from 'zustand';
import {candlesApi} from '../services/candles';
import {MAX_CANDLES,CANDLE_REFILL_SECONDS,type CandleState} from '../utils/candles';

/** Normalised candle snapshot with the next refill as an epoch timestamp for local ticking. */
export interface CandleSnapshot{
 candles:number;
 max:number;
 refillSeconds:number;
 nextRefillAt:number|null;
 secondsToNext:number|null;
}

interface S{
 snapshot:CandleSnapshot|null;
 loading:boolean;
 error:boolean;
 refresh:()=>Promise<void>;
 apply:(state:CandleState|undefined|null)=>void;
 reset:()=>void;
}

// One in-flight request shared by every caller so focus + mount never double-fetch.
let inflight:Promise<void>|null=null;

function normalise(state:CandleState):CandleSnapshot{
 const max=state.max>0?state.max:MAX_CANDLES;
 const next=state.nextRefillAt?Date.parse(state.nextRefillAt):NaN;
 return{
  candles:Math.max(0,Math.min(max,state.candles)),
  max,
  refillSeconds:state.refillSeconds>0?state.refillSeconds:CANDLE_REFILL_SECONDS,
  nextRefillAt:Number.isFinite(next)?next:null,
  secondsToNext:typeof state.secondsToNext==='number'?state.secondsToNext:null,
 };
}

/** Candle energy shared across screens; server remains the source of truth. */
export const useCandlesStore=create<S>((set,get)=>({
 snapshot:null,loading:false,error:false,
 refresh:async()=>{
  if(inflight)return inflight;
  set({loading:get().snapshot===null});
  inflight=(async()=>{
   try{
    const state=await candlesApi.get();
    set({snapshot:normalise(state),loading:false,error:false});
   }catch{
    set({loading:false,error:true});
   }finally{
    inflight=null;
   }
  })();
  return inflight;
 },
 // Merge a fresh state returned by /api/stats/start (success or no-candles error) without another request.
 apply:state=>{
  if(!state)return;
  set({snapshot:normalise(state),loading:false,error:false});
 },
 reset:()=>set({snapshot:null,loading:false,error:false}),
}));
