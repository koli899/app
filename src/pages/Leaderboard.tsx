import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {motion} from 'framer-motion';
import {Btn,Notice,Page} from '../components/ui';
import {BoardRow} from '../features/leaderboard/BoardRow';
import {Podium} from '../features/leaderboard/Podium';
import {usePlay} from '../hooks/usePlay';
import {leaderboardApi} from '../services/leaderboard';
import type {LeaderboardPeriod,LeaderboardView} from '../services/leaderboard';

const TABS:[LeaderboardPeriod,string][]=[['daily','Daily'],['weekly','Weekly'],['all_time','All-time']];
const RESET:Record<LeaderboardPeriod,string>={
 daily:'resets at midnight',
 weekly:'resets every Monday',
 all_time:'every game counts',
};
const EMPTY:Record<LeaderboardPeriod,{title:string;body:string}>={
 daily:{title:'No scores yet today',body:'Be the first on the board. One blitz takes 35 seconds.'},
 weekly:{title:'No scores this week yet',body:'Be the first on the board. One blitz takes 35 seconds.'},
 all_time:{title:'No scores yet',body:'Be the first on the board. One blitz takes 35 seconds.'},
};

const Skeleton=()=>(
 <div className="space-y-2" aria-busy>{[0,1,2,3,4].map(i=><div key={i} className="h-16 animate-pulse rounded-2xl bg-white"/>)}</div>
);

function Empty({title,body,onPlay}:{title:string;body:string;onPlay:()=>void}){
 return(
  <div className="flex flex-col items-center gap-3 rounded-3xl bg-white p-10 text-center">
   <span className="text-6xl">🏁</span>
   <p className="font-display text-3xl font-black">{title}</p>
   <p className="max-w-sm text-ink/70">{body}</p>
   <Btn className="mt-2" onClick={onPlay}>Play now</Btn>
  </div>
 );
}

export default function Leaderboard(){
 const play=usePlay();
 const [period,setPeriod]=useState<LeaderboardPeriod>('daily');
 const [view,setView]=useState<LeaderboardView|null>(null);
 const [error,setError]=useState(false);
 // One persistent pill slides to the active tab. (A shared layoutId pill blocks the
 // page's exit animation once the tab has been switched.)
 const tabs=useRef<(HTMLButtonElement|null)[]>([]);
 const [pill,setPill]=useState<{x:number;w:number}|null>(null);
 const active=TABS.findIndex(([id])=>id===period);

 useEffect(()=>{
  let live=true;
  setView(null);setError(false);
  leaderboardApi.get(period).then(v=>{if(live)setView(v)}).catch(()=>{if(live)setError(true)});
  return()=>{live=false};
 },[period]);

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

 const label=TABS[active][1];
 const top=view?.top??[];
 const me=view?.me??null;
 const max=top[0]?.score??0;
 const meOutside=!!me&&me.rank>top.length;

 return(
  <Page>
   <div className="mx-auto w-full max-w-2xl">
    <div className="flex flex-wrap items-end justify-between gap-3">
     <div>
      <h1 className="font-display text-6xl font-black tracking-tighter sm:text-7xl">Leaderboard</h1>
      <p className="mt-1 text-lg text-ink/60">{label} top {view?.limit??50} <span className="text-ink/40">({RESET[period]})</span></p>
     </div>
     {me&&<span className="rounded-full bg-ink px-5 py-2.5 font-display text-lg font-black tabular-nums text-cream">You're #{me.rank}</span>}
    </div>

    <div role="tablist" className="relative mt-6 inline-flex rounded-full bg-white p-1.5">
     {pill&&<motion.span aria-hidden initial={false} animate={{x:pill.x,width:pill.w}} transition={{type:'spring',stiffness:500,damping:35}} className="absolute inset-y-1.5 left-0 rounded-full bg-ink"/>}
     {TABS.map(([id,l],i)=>(
      <button key={id} ref={el=>{tabs.current[i]=el}} role="tab" aria-selected={period===id} onClick={()=>setPeriod(id)} className="relative z-10 cursor-pointer rounded-full px-5 py-3 font-bold">
       <span className={`relative ${period===id?'text-cream':''}`}>{l}</span>
      </button>
     ))}
    </div>

    <div className="mt-8">
     {error?<Notice emoji="📡" title="Leaderboard unavailable" body="We couldn't load the rankings. Reload to try again."><Btn size="sm" onClick={()=>location.reload()}>Reload</Btn></Notice>
      :!view?<Skeleton/>
      :top.length===0?<Empty title={EMPTY[period].title} body={EMPTY[period].body} onPlay={play}/>
      :(<>
       <div className="rounded-[2rem] bg-ink/5 px-4 pb-5 pt-8 sm:px-8"><Podium entries={top.slice(0,3)}/></div>
       {top.length>3&&<ol className="mt-7 space-y-2">{top.slice(3).map(e=><BoardRow key={e.userId} e={e} max={max}/>)}</ol>}
       {meOutside&&me&&(
        <div className="mt-7">
         <p className="mb-2 text-sm font-bold text-ink/60">Your standing</p>
         <ol><BoardRow e={me} max={max}/></ol>
        </div>
       )}
      </>)}
    </div>
   </div>
  </Page>
 );
}
