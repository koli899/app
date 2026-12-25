import type {CSSProperties} from 'react';
import {createPortal} from 'react-dom';

const Bolt=({className='',style}:{className?:string;style?:CSSProperties})=>(
 <svg viewBox="0 0 24 24" aria-hidden className={className} style={style}><path d="M13 1.6 3.4 13.7H9l-1 8.7 9.6-11.9H12z" fill="currentColor"/></svg>
);

/**
 * Decorative full-viewport backdrop for the question screen: the BrainRot neon
 * ambience (colour glows, a grid floor, a slow scan and drifting lightning) so
 * the quiz never sits on a flat, dim page. Portaled to <body> because the page
 * container animates its transform, which would otherwise trap a fixed layer.
 * Hidden from assistive tech; only decorative properties animate. `hot` adds an
 * urgency vignette in the last couple of seconds.
 */
export default function Arena({hot=false}:{hot?:boolean}){
 if(typeof document==='undefined')return null;
 return createPortal(
  <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
   {/* colour field — spread across the whole viewport */}
   <div className="arena-glow arena-glow--purple drift absolute left-1/2 top-[-24%] -ml-[24rem] h-[48rem] w-[48rem]"/>
   <div className="arena-glow arena-glow--lav drift absolute -left-56 top-[14%] h-[40rem] w-[40rem]" style={{animationDelay:'-4s'}}/>
   <div className="arena-glow arena-glow--coral drift absolute -right-52 top-[38%] h-[36rem] w-[36rem]" style={{animationDelay:'-8s'}}/>
   <div className="arena-glow arena-glow--lime drift absolute bottom-[-16%] left-[4%] h-[32rem] w-[32rem]" style={{animationDelay:'-11s'}}/>
   <div className="arena-glow arena-glow--purple drift absolute bottom-[-12%] right-[6%] h-[28rem] w-[28rem]" style={{animationDelay:'-2s'}}/>

   {/* grid floor + scan */}
   <div className="arena-grid absolute inset-x-0 bottom-0 h-3/5"/>
   <div className="arena-sweep absolute inset-x-0 top-0 h-1/4" style={{background:'linear-gradient(to bottom,transparent,rgba(255,255,255,.08),transparent)'}}/>

   {/* drifting lightning */}
   <Bolt className="floaty absolute left-[8%] top-[24%] h-8 w-8 text-lav/45 dark:text-lav/55" style={{animationDelay:'-1.2s'}}/>
   <Bolt className="floaty absolute right-[11%] top-[36%] h-6 w-6 text-coral/45 dark:text-coral/55" style={{animationDelay:'-2.6s'}}/>
   <Bolt className="floaty absolute bottom-[26%] left-[18%] h-5 w-5 text-ink/10 dark:text-lav/45" style={{animationDelay:'-3.4s'}}/>

   <div className="absolute inset-0 shadow-[inset_0_0_130px_30px_var(--c-cream)]"/>
   {hot&&<div className="arena-hot absolute inset-0 shadow-[inset_0_0_120px_28px_rgba(255,121,94,.5)]"/>}
  </div>,
  document.body,
 );
}
