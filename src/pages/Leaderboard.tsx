import {useLayoutEffect,useRef,useState} from 'react';
import {motion} from 'framer-motion';
import {Btn,Notice,Page} from '../components/ui';
import {LbRow} from '../features/leaderboard/Row';
import {Period,ranked} from '../features/leaderboard/rank';
import {api} from '../services/api';
import {useAsync} from '../hooks/useAsync';
import {loadStats} from '../utils/storage';

const TABS:[Period,string][]=[['d','Daily'],['w','Weekly'],['a','All-time']];

export default function Leaderboard(){
 const [k,setK]=useState<Period>('d');
 const {data,error}=useAsync(api.getLeaderboard);
 const s=loadStats();
 // One persistent pill slides to the active tab. (A shared layoutId pill blocks the
 // page's exit animation once the tab has been switched.)
 const tabs=useRef<(HTMLButtonElement|null)[]>([]);
 const [pill,setPill]=useState<{x:number;w:number}|null>(null);
 const active=TABS.findIndex(([id])=>id===k);
 useLayoutEffect(()=>{
  const el=tabs.current[active];
  if(!el)return;
  const measure=()=>setPill({x:el.offsetLeft,w:el.offsetWidth});
  measure();
  const ro=new ResizeObserver(measure);
  ro.observe(el);
  document.fonts?.ready.then(measure);
  return()=>ro.disconnect();
 },[active]);
 return(
  <Page>
   <h1 className="font-display text-6xl font-black tracking-tighter">Leaderboard</h1>
   <div role="tablist" className="relative mt-6 inline-flex rounded-full bg-white p-1.5">
    {pill&&<motion.span aria-hidden initial={false} animate={{x:pill.x,width:pill.w}} transition={{type:'spring',stiffness:500,damping:35}} className="absolute inset-y-1.5 left-0 rounded-full bg-ink"/>}
    {TABS.map(([id,l],i)=>(
     <button key={id} ref={el=>{tabs.current[i]=el}} role="tab" aria-selected={k===id} onClick={()=>setK(id)} className="relative z-10 cursor-pointer rounded-full px-5 py-3 font-bold">
      <span className={`relative ${k===id?'text-cream':''}`}>{l}</span>
     </button>
    ))}
   </div>
   {!s.games&&<p className="mt-4 text-ink/70">Play a game to put your name on the board.</p>}
   <div className="mt-6 max-w-2xl">
    {error?<Notice emoji="📡" title="Leaderboard unavailable" body="We couldn't load the rankings. Reload to try again."><Btn size="sm" onClick={()=>location.reload()}>Reload</Btn></Notice>
     :!data?<div className="space-y-2" aria-busy>{[0,1,2,3,4].map(i=><div key={i} className="h-16 animate-pulse rounded-2xl bg-white"/>)}</div>
     :!data.length?<p className="text-ink/60">No scores yet today. Be the first.</p>
     :<motion.ol key={k} initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} className="space-y-2">{ranked(data,k,s).map((r,i)=><LbRow key={r.n} r={r} i={i} k={k}/>)}</motion.ol>}
   </div>
  </Page>
 );
}
