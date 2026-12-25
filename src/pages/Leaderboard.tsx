import {useState} from 'react';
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
 return(
  <Page>
   <h1 className="font-display text-6xl font-black tracking-tighter">Leaderboard</h1>
   <div role="tablist" className="mt-6 inline-flex rounded-full bg-white p-1.5">
    {TABS.map(([id,l])=>(
     <button key={id} role="tab" aria-selected={k===id} onClick={()=>setK(id)} className="relative cursor-pointer rounded-full px-5 py-3 font-bold">
      {k===id&&<motion.span layoutId="lb-tab" className="absolute inset-0 rounded-full bg-ink"/>}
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
