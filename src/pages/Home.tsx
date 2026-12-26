import {Link} from '@tanstack/react-router';
import {motion} from 'framer-motion';
import {Play} from 'lucide-react';
import {Btn,Card,Logo,Page} from '../components/ui';
import {BoardRow} from '../features/leaderboard/BoardRow';
import {useAsync} from '../hooks/useAsync';
import {leaderboardApi} from '../services/leaderboard';
import {usePlay} from '../hooks/usePlay';
import {useAuth} from '../store/authStore';
import {loadStats} from '../utils/storage';
import {QUESTIONS_PER_GAME} from '../utils/scoring';

const THEMES=['Science','Geography','History','Sports','Technology','Business','General Knowledge'];
const CHIPS=[['?','bg-lav'],['!','bg-coral'],['⚡','bg-lime']];

export default function Home(){
 const play=usePlay();
 const user=useAuth(s=>s.user);
 const s=loadStats();
 const {data:board,error}=useAsync(()=>leaderboardApi.get('daily'));
 const theme=THEMES[Math.floor(Date.now()/864e5)%THEMES.length];
 return(
  <Page>
   <header className="flex items-center justify-between gap-3"><Logo/><span className="max-w-[50%] truncate rounded-full bg-white px-4 py-2 font-bold">Hi, {user?.username}</span></header>
   <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
    <section>
     <h1 className="font-display text-6xl font-black leading-[.9] tracking-tighter sm:text-8xl">
      <span className="block">7 QUESTIONS.</span>
      <span className="block">5 SECONDS <span className="inline-block -rotate-2 rounded-2xl bg-lime px-3">EACH.</span></span>
     </h1>
     <p className="mt-6 max-w-md text-xl text-ink/70">Four answers, one correct. The faster you tap, the more you score.</p>
     <div className="mt-8 flex flex-wrap items-center gap-8">
      <Btn size="xl" onClick={play}><span className="inline-flex items-center gap-3"><Play fill="currentColor"/>PLAY NOW</span></Btn>
      <div className="hidden gap-3 sm:flex" aria-hidden>
       {CHIPS.map(([t,c],i)=><motion.div key={t} animate={{y:[0,-12,0],rotate:[-6,6,-6]}} transition={{repeat:Infinity,duration:3.5+i,ease:'easeInOut'}} className={`grid h-16 w-16 place-items-center rounded-2xl border-2 border-ink font-display text-3xl font-black ${c}`}>{t}</motion.div>)}
      </div>
     </div>
    </section>
    <div className="space-y-5">
     <section className="rounded-3xl bg-lav p-6">
      <h2 className="font-display text-xl font-extrabold">Daily challenge</h2>
      <p className="mt-2 font-display text-4xl font-black leading-none">{theme}</p>
      <p className="mt-2 text-ink/80">Score 4,500 or more to land in today's top five.</p>
      <Btn tone="white" size="sm" className="mt-4" onClick={play}>Take the challenge</Btn>
     </section>
     <Card>
      <h2 className="font-display text-xl font-extrabold">Personal best</h2>
      <p className="font-display text-5xl font-black tabular-nums">{s.best?s.best.toLocaleString():'No score yet'}</p>
      <h3 className="mt-5 font-bold">Recent activity</h3>
      {s.recent.length?(
       <ul className="mt-2 space-y-2">{s.recent.slice(0,3).map(r=>(
        <li key={r.at} className="flex justify-between"><span className="font-bold tabular-nums">{r.score.toLocaleString()}</span><span className="text-ink/60">{r.correct}/{QUESTIONS_PER_GAME} correct on {new Date(r.at).toLocaleDateString()}</span></li>
       ))}</ul>
      ):<p className="mt-2 text-ink/60">No games yet. Your first blitz takes 35 seconds.</p>}
     </Card>
     <Card>
      <div className="mb-3 flex items-baseline justify-between"><h2 className="font-display text-xl font-extrabold">Top today</h2><Link to="/leaderboard" className="font-bold underline">See all</Link></div>
      {error?<p className="text-ink/60">Couldn't load the leaderboard. Reload to try again.</p>
       :board?board.top.length?<ol className="space-y-2">{board.top.slice(0,3).map(e=><BoardRow key={e.userId} e={e} bar={false}/>)}</ol>:<p className="text-ink/60">No scores yet today. Be the first.</p>
       :<p className="text-ink/60">Loading…</p>}
     </Card>
    </div>
   </div>
  </Page>
 );
}
