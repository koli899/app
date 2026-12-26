/** API client for /api/candles (the signed-in player's candle energy). */
import type {CandleState} from '../utils/candles';

async function request<T>(url:string):Promise<T>{
 let res:Response;
 try{res=await fetch(url,{credentials:'same-origin'})}
 catch{throw new Error('Candles request failed. Check your connection and try again.')}
 let data:unknown=null;
 try{data=await res.json()}catch{/* empty or non-JSON body */}
 if(!res.ok){
  const body=(data&&typeof data==='object'?data:{}) as {message?:unknown};
  throw new Error(typeof body.message==='string'?body.message:'Could not load your candles. Try again.');
 }
 return data as T;
}

export const candlesApi={
 get:()=>request<CandleState>('/api/candles'),
};
