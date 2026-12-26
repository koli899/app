import {useEffect, useState} from 'react';
import type {ButtonHTMLAttributes,ReactNode} from 'react';
import {formatCandleCountdown} from '../../utils/candles';
import type {CandleState} from '../../utils/candles';

/** Small shared building blocks for the control room, all built from DESIGN.md tokens. */

export const inputCls='w-full rounded-2xl border-2 border-ink/20 bg-white px-4 py-3 text-base text-ink outline-none placeholder:text-ink/40 focus:border-ink';
export const labelCls='mb-1 block text-sm font-bold';

const MINI_TONES={
 lime:'bg-lime text-night',
 ink:'bg-ink text-cream',
 white:'bg-white text-ink',
 coral:'bg-coral text-night',
 lav:'bg-lav text-night',
} as const;

export function MiniBtn({tone='white',className='',...p}:ButtonHTMLAttributes<HTMLButtonElement>&{tone?:keyof typeof MINI_TONES}){
 return(
  <button
   type="button"
   {...p}
   className={`inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border-2 border-ink px-3.5 py-1.5 font-display text-sm font-extrabold shadow-[0_4px_0_var(--c-ink)] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_var(--c-ink)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0 ${MINI_TONES[tone]} ${className}`}
  />
 );
}

export function Chip({tone='plain',children}:{tone?:'plain'|'lime'|'coral'|'lav';children:ReactNode}){
 const tones={
  plain:'border-ink/15 bg-cream text-ink',
  lime:'border-ink bg-lime text-night',
  coral:'border-ink bg-coral text-night',
  lav:'border-ink bg-lav text-night',
 };
 return <span className={`inline-flex items-center rounded-full border-2 px-2.5 py-0.5 text-xs font-bold ${tones[tone]}`}>{children}</span>;
}

export function Panel({children,className='',tone='white'}:{children:ReactNode;className?:string;tone?:'white'|'night'}){
 return <section className={`rounded-3xl p-5 shadow-[0_12px_30px_-16px_rgba(36,37,31,.35)] sm:p-6 ${tone==='night'?'bg-night text-paper':'bg-white'} ${className}`}>{children}</section>;
}

export function ErrorNote({message}:{message:string|null}){
 if(!message)return null;
 return <p role="alert" className="rounded-2xl bg-coral/25 px-4 py-3 font-bold">{message}</p>;
}

export function OkNote({message}:{message:string|null}){
 if(!message)return null;
 return <p role="status" className="rounded-2xl bg-lime px-4 py-3 font-bold text-night">{message}</p>;
}

export function Empty({children}:{children:ReactNode}){
 return <p className="rounded-2xl bg-cream px-4 py-6 text-center font-bold text-ink/60">{children}</p>;
}

export const fmt=(value:number)=>value.toLocaleString('en-US');

export function fmtDate(iso:string|null|undefined){
 if(!iso)return '—';
 const date=new Date(iso);
 if(Number.isNaN(date.getTime()))return '—';
 return date.toLocaleString(undefined,{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
}

export function fmtDay(day:string){
 const date=new Date(`${day}T00:00:00`);
 if(Number.isNaN(date.getTime()))return day;
 return date.toLocaleDateString(undefined,{weekday:'short'});
}

export function errText(err:unknown){
 if(err&&typeof err==='object'&&'message' in err&&typeof (err as {message:unknown}).message==='string'){
  return (err as {message:string}).message;
 }
 return 'Something went wrong. Try again.';
}

export function isAuthError(err:unknown){
 return Boolean(err&&typeof err==='object'&&'status' in err&&(err as {status:unknown}).status===401);
}

/** Ticking countdown for a candle timer; aligns to the given ISO moment. */
export function useCountdown(targetIso:string|null){
 const [left,setLeft]=useState<number|null>(()=>targetIso?Math.max(0,Math.ceil((new Date(targetIso).getTime()-Date.now())/1000)):null);
 useEffect(()=>{
  if(!targetIso){setLeft(null);return}
  const end=new Date(targetIso).getTime();
  const tick=()=>setLeft(Math.max(0,Math.ceil((end-Date.now())/1000)));
  tick();
  const timer=setInterval(tick,1000);
  return()=>clearInterval(timer);
 },[targetIso]);
 return left;
}

export function CandlePips({state,label=true}:{state:CandleState;label?:boolean}){
 const seconds=useCountdown(state.nextRefillAt);
 return(
  <span className="inline-flex items-center gap-2">
   <span className="inline-flex items-end gap-1" aria-hidden>
    {Array.from({length:state.max},(_,i)=>(
     <span key={i} className={`block h-4 w-2 rounded-full border-2 border-ink ${i<state.candles?'bg-lime':'bg-ink/10'}`}/>
    ))}
   </span>
   {label&&(
    <span className="text-sm font-bold tabular-nums">
     {state.candles}/{state.max}
     {state.candles<state.max&&seconds!==null&&<span className="ml-1.5 font-normal text-ink/60">{formatCandleCountdown(seconds)}</span>}
    </span>
   )}
  </span>
 );
}

export function Pager({page,pages,onPage}:{page:number;pages:number;onPage:(page:number)=>void}){
 if(pages<=1)return null;
 return(
  <div className="mt-4 flex items-center justify-between gap-3">
   <MiniBtn disabled={page<=1} onClick={()=>onPage(page-1)}>Previous</MiniBtn>
   <span className="text-sm font-bold tabular-nums">Page {page} of {pages}</span>
   <MiniBtn disabled={page>=pages} onClick={()=>onPage(page+1)}>Next</MiniBtn>
  </div>
 );
}
