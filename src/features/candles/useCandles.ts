import {useEffect,useRef,useState} from 'react';
import {useCandlesStore} from '../../store/candleStore';
import {CANDLE_REFILL_SECONDS,MAX_CANDLES} from '../../utils/candles';

/**
 * Reads the shared candle state, ticks the countdown locally every second,
 * refreshes when the timer hits zero / the tab regains focus, and polls once a
 * minute to pick up cron refills or other tabs.
 */
export function useCandles(){
 const snapshot=useCandlesStore(s=>s.snapshot);
 const loading=useCandlesStore(s=>s.loading);
 const error=useCandlesStore(s=>s.error);
 const refresh=useCandlesStore(s=>s.refresh);
 const [now,setNow]=useState(()=>Date.now());
 const zeroHandled=useRef(false);

 useEffect(()=>{
  void refresh();
  const onFocus=()=>{void refresh()};
  const onVisible=()=>{if(document.visibilityState==='visible')void refresh()};
  window.addEventListener('focus',onFocus);
  document.addEventListener('visibilitychange',onVisible);
  const tick=setInterval(()=>setNow(Date.now()),1000);
  const poll=setInterval(()=>{if(document.visibilityState==='visible')void refresh()},60_000);
  return()=>{
   window.removeEventListener('focus',onFocus);
   document.removeEventListener('visibilitychange',onVisible);
   clearInterval(tick);
   clearInterval(poll);
  };
 },[refresh]);

 const nextRefillAt=snapshot?.nextRefillAt??null;
 // A fresh snapshot (from refresh or a started game) resets the clock to "now".
 useEffect(()=>{setNow(Date.now())},[nextRefillAt]);

 const remaining=nextRefillAt!==null?Math.max(0,Math.ceil((nextRefillAt-now)/1000)):null;

 // When the countdown reaches zero, ask the server once for the new candle.
 useEffect(()=>{
  if(remaining===0&&nextRefillAt!==null){
   if(!zeroHandled.current){
    zeroHandled.current=true;
    void refresh();
   }
  }else if(remaining===null||remaining>0){
   zeroHandled.current=false;
  }
 },[remaining,nextRefillAt,refresh]);

 const max=snapshot?.max??MAX_CANDLES;
 const refillSeconds=snapshot?.refillSeconds??CANDLE_REFILL_SECONDS;
 const candles=snapshot?.candles??null;
 // The next unlit candle fills from the bottom as its 15-minute timer runs down.
 const charge=remaining!==null&&remaining>0?Math.min(1,Math.max(0,1-remaining/refillSeconds)):0;

 return{
  snapshot,loading,error,refresh,
  candles,max,refillSeconds,remaining,charge,ready:snapshot!==null,
  outOfCandles:snapshot!==null&&snapshot.candles===0,
 };
}

export type CandlesView=ReturnType<typeof useCandles>;
