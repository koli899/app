import type {ReactNode} from 'react';
import {formatCandleCountdown} from '../../utils/candles';
import type {CandlesView} from './useCandles';

/**
 * One candle per potential game: lit candles have a lime flame, the next
 * unlit candle fills with lime as its 15-minute charge progresses. Calm white
 * pill so it sits next to PLAY NOW without competing with the hero headline.
 */
function Candle({lit,charge}:{lit:boolean;charge:number}){
 const fill=Math.max(0,Math.min(1,charge));
 return(
  <span aria-hidden className="flex h-12 w-6 flex-col items-center justify-end">
   {lit?(
    <svg viewBox="0 0 16 20" className="mb-[-3px] h-4 w-3 overflow-visible">
     <path
      d="M8 1.5c2.6 3.6 4.6 5.8 4.6 9.2a4.6 4.6 0 0 1-9.2 0c0-1.8.8-3.4 1.9-4.9.4 1.1.9 1.8 1.5 2.2.3-2.4.7-4.5 1.2-6.5Z"
      className="fill-lime stroke-ink"
      strokeWidth="1.6"
      strokeLinejoin="round"
     />
    </svg>
   ):<span className="h-4"/>}
   <span className={`relative z-10 h-1.5 w-0.5 rounded-full ${lit?'bg-ink':'bg-ink/25'}`}/>
   <span className={`relative block h-6 w-5 overflow-hidden rounded-b-lg rounded-t-md border-2 bg-white ${lit?'border-ink':'border-ink/25'}`}>
    {fill>0&&(
     <span
      className="absolute inset-x-0 bottom-0 bg-lime transition-[height] duration-1000 ease-linear"
      style={{height:`${Math.round(fill*100)}%`}}
     />
    )}
   </span>
  </span>
 );
}

interface Props{view:CandlesView;id?:string;className?:string}

export function CandleMeter({view,id,className=''}:Props){
 const{ready,candles,max,remaining,charge,refillSeconds}=view;
 const count=candles??0;
 const minutes=Math.round(refillSeconds/60);
 const countdown=remaining!==null?formatCandleCountdown(remaining):'—';

 let title:string;
 let detail:ReactNode;
 if(!ready){
  title='Candles';
  detail=`1 game burns 1 candle. Each recharges in ${minutes} min.`;
 }else if(count>=max){
  title=`${max} candles ready`;
  detail=`1 game burns 1 candle. Each recharges in ${minutes} min.`;
 }else if(count===0){
  title='Out of candles';
  detail=(
   <span className="inline-flex items-center gap-1.5 rounded-full bg-coral px-2.5 py-0.5 font-bold text-night">
    Next candle in <span className="tabular-nums">{countdown}</span>
   </span>
  );
 }else{
  title=`${count} of ${max} candles`;
  detail=<>Next candle in <span className="font-bold tabular-nums text-ink">{countdown}</span></>;
 }

 const chars=ready?`${candles} of ${max} candles lit.${remaining!==null?` Next candle in ${Math.ceil(remaining/60)} minutes.`:''}`:'Candles loading.';

 return(
  <div
   id={id}
   role="group"
   aria-label={chars}
   className={`inline-flex flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl bg-white px-5 py-4 shadow-[0_12px_30px_-16px_rgba(36,37,31,.35)] ${className}`}
  >
   <span className="flex items-end gap-1.5" aria-hidden>
    {Array.from({length:max},(_,i)=>{
     const lit=ready&&i<count;
     const charging=ready&&i===count&&count<max;
     return<Candle key={i} lit={lit} charge={charging?charge:0}/>;
    })}
   </span>
   <span className="min-w-0">
    <span className="block font-display text-lg font-extrabold leading-tight">{title}</span>
    <span className="mt-0.5 block text-sm text-ink/65">{detail}</span>
   </span>
  </div>
 );
}
