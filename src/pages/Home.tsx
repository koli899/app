import {useEffect,useState} from 'react';
import {Link} from '@tanstack/react-router';
import {motion} from 'framer-motion';
import type {Variants} from 'framer-motion';
import {Play} from 'lucide-react';
import {Btn,Card,Logo,Page} from '../components/ui';
import {CandleMeter} from '../features/candles/CandleMeter';
import {useCandles} from '../features/candles/useCandles';
import {BoardRow} from '../features/leaderboard/BoardRow';
import {Count} from '../animations';
import {useAsync} from '../hooks/useAsync';
import {leaderboardApi} from '../services/leaderboard';
import {dailyApi} from '../services/daily';
import {usePlay} from '../hooks/usePlay';
import {useAuth} from '../store/authStore';
import {loadStats} from '../utils/storage';
import {MAX_SCORE} from '../utils/scoring';
import {DAILY_PATH} from '../utils/daily';

const THEMES=['Science','Geography','History','Sports','Technology','Business','General Knowledge'];
const TICKER=['Science','Geography','History','Sports','Technology','Business','General Knowledge','Movies','Music','Food','Animals','Mythology'];
const CHIPS=[['?','bg-lav'],['!','bg-coral'],['⚡','bg-lime']] as const;
const STEPS:[string,string,string][]=[
 ['01','Tap play','Seven random questions, one at a time.'],
 ['02','Beat the clock','Five seconds each. A fast answer scores 1,000.'],
 ['03','Climb the board','Daily, weekly and all-time ranks update with every rot.'],
];

// One orchestrated entrance for the hero and rail, so the page settles instead of
// fading every block on its own. Reduced motion is handled globally.
const wrap:Variants={hidden:{},show:{transition:{staggerChildren:.09,delayChildren:.05}}};
const rise:Variants={hidden:{opacity:0,y:26},show:{opacity:1,y:0,transition:{type:'spring',stiffness:260,damping:24}}};

/** Time left until midnight, refreshed every 30 seconds. */
function useMidnight(){
 const [left,setLeft]=useState('');
 useEffect(()=>{
  const tick=()=>{
   const now=new Date(),end=new Date(now);end.setHours(24,0,0,0);
   const ms=Math.max(0,+end-+now);
   setLeft(`${Math.floor(ms/3.6e6)}h ${Math.floor(ms/6e4)%60}m`);
  };
  tick();
  const id=setInterval(tick,30000);
  return()=>clearInterval(id);
 },[]);
 return left;
}

export default function Home(){
 const play=usePlay();
 const candleView=useCandles();
 const user=useAuth(s=>s.user);
 const s=loadStats();
 const {data:board,error}=useAsync(()=>leaderboardApi.get('daily'));
 const {data:daily}=useAsync(()=>dailyApi.get());
 const left=useMidnight();
 const theme=THEMES[Math.floor(Date.now()/864e5)%THEMES.length];
 const dailyReady=!!daily?.available;
 const dailyTheme=dailyReady?daily!.challenge!.theme:theme;
 const dailyPlayed=!!daily?.attempt?.completed;
 const played=s.games>0;
 const acc=s.answered?Math.round(s.correct/s.answered*100):0;
 const recent=[...s.recent].slice(0,6).reverse();

 return(
  <Page>
   <header className="flex items-center justify-between gap-3">
    <Logo/>
    <span className="flex min-w-0 items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 font-bold shadow-[0_12px_30px_-16px_rgba(36,37,31,.35)]">
     <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cream text-lg" aria-hidden>{user?.avatar||'🙂'}</span>
     <span className="truncate">Hi, {user?.username}</span>
    </span>
   </header>

   <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-start lg:gap-12">
    <motion.section variants={wrap} initial="hidden" animate="show">
     <motion.h1 variants={rise} className="font-display text-5xl font-black leading-[.9] tracking-tighter sm:text-7xl lg:text-8xl">
      <span className="block">7 QUESTIONS.</span>
      <span className="block">5 SECONDS <span className="inline-block -rotate-2 rounded-2xl bg-lime px-3 text-night">EACH.</span></span>
     </motion.h1>
     <motion.p variants={rise} className="mt-6 max-w-md text-lg text-ink/70 sm:text-xl">
      Four answers, one correct. The faster you tap, the more you score — up to {MAX_SCORE.toLocaleString()} a rot.
     </motion.p>
     <motion.div variants={rise} className="mt-8 flex flex-wrap items-center gap-6">
      <Btn size="xl" onClick={play} disabled={candleView.outOfCandles} aria-describedby="candle-meter"><span className="inline-flex items-center gap-3"><Play fill="currentColor"/>PLAY NOW</span></Btn>
      <div className="flex gap-3" aria-hidden>
       {CHIPS.map(([t,c],i)=>(
        <motion.div key={t} animate={{y:[0,-12,0],rotate:[-7,7,-7]}} transition={{repeat:Infinity,duration:3.4+i*.7,ease:'easeInOut'}}
         className={`grid h-14 w-14 place-items-center rounded-2xl border-2 border-ink font-display text-2xl font-black text-night sm:h-16 sm:w-16 sm:text-3xl ${c}`}>{t}</motion.div>
       ))}
      </div>
     </motion.div>
     <motion.div variants={rise} className="mt-6">
      <CandleMeter view={candleView} id="candle-meter"/>
     </motion.div>
    </motion.section>

    <motion.aside variants={wrap} initial="hidden" animate="show" className="space-y-5">
     <motion.section variants={rise} className="rounded-3xl bg-lav p-6 text-night">
      <div className="flex items-start justify-between gap-3">
       <h2 className="font-display text-xl font-extrabold">Daily challenge</h2>
       <span className="shrink-0 rounded-full bg-night/10 px-3 py-1 font-display text-sm font-black tabular-nums">{left}</span>
      </div>
      <p className="mt-2 font-display text-4xl font-black leading-none tracking-tight">{dailyReady?dailyTheme:'No challenge today'}</p>
      <p className="mt-3 text-night/70">
       {dailyReady
        ?(dailyPlayed?'You\'ve played today. See where you landed on the board.':'Same seven questions for everyone. One attempt before midnight.')
        :'The daily challenge opens once a theme is set. Check back soon.'}
      </p>
      {dailyReady
       ?<Link to={DAILY_PATH}><Btn tone="white" size="sm" className="mt-4">{dailyPlayed?'See the board':'Take the challenge'}</Btn></Link>
       :<Btn tone="white" size="sm" className="mt-4" disabled>Not ready yet</Btn>}
     </motion.section>

     <motion.div variants={rise}>
      <Card>
       <h2 className="font-display text-xl font-extrabold">Personal best</h2>
       {played?<>
        <p className="mt-2 font-display text-5xl font-black tabular-nums"><Count to={s.best}/></p>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-4 text-ink/60"><span>{s.games} {s.games===1?'game':'games'} played</span><span>{acc}% accuracy</span></p>
        {recent.length>0&&<>
         <div className="mt-5 flex h-16 items-end gap-1.5" aria-hidden>
          {recent.map(r=>(
           <motion.span key={r.at} initial={{height:0}} animate={{height:`${Math.max(8,Math.round(r.score/MAX_SCORE*100))}%`}}
            transition={{type:'spring',stiffness:200,damping:22}} className="flex-1 rounded-t-md bg-lime"/>
          ))}
         </div>
         <p className="mt-2 text-sm text-ink/50">Last {recent.length} rot{recent.length===1?'':'s'}</p>
        </>}
       </>:<p className="mt-2 text-ink/60">No games yet. Your first rot takes 35 seconds.</p>}
      </Card>
     </motion.div>

     <motion.section variants={rise}>
      <div className="flex items-baseline justify-between gap-3">
       <h2 className="font-display text-xl font-extrabold">Top today</h2>
       <Link to="/leaderboard" className="text-sm font-bold underline decoration-2 underline-offset-4 hover:no-underline">See all</Link>
      </div>
      {error?<p className="mt-3 text-ink/60">Couldn't load the leaderboard. Reload to try again.</p>
       :board?board.top.length?<ol className="mt-3 space-y-2">{board.top.slice(0,3).map(e=><BoardRow key={e.userId} e={e} bar={false}/>)}</ol>
       :<p className="mt-3 text-ink/60">No scores yet today. One rot gets you on the board.</p>
       :<p className="mt-3 text-ink/60" aria-busy>Loading…</p>}
     </motion.section>
    </motion.aside>
   </div>

   <section className="relative mt-12 -mx-5 overflow-hidden border-y-2 border-ink bg-ink py-3 text-cream" aria-hidden>
    <div className="marquee flex w-max">
     {[0,1].map(k=>(
      <div key={k} className="flex shrink-0">
       {TICKER.map(c=>(
        <span key={c} className="flex items-center gap-6 whitespace-nowrap px-6 font-display text-lg font-black">
         <span>{c}</span><span className="h-2 w-2 shrink-0 rounded-full bg-lime"/>
        </span>
       ))}
      </div>
     ))}
    </div>
   </section>

   <section className="mt-12">
    <h2 className="font-display text-2xl font-black">How BrainRot works</h2>
    <ol className="mt-5 grid gap-5 sm:grid-cols-3">
     {STEPS.map(([n,t,d])=>(
      <li key={n} className="flex gap-4 sm:block">
       <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-lime font-display text-lg font-black text-night">{n}</span>
       <div className="sm:mt-3"><p className="font-display text-lg font-extrabold">{t}</p><p className="mt-1 text-ink/70">{d}</p></div>
      </li>
     ))}
    </ol>
   </section>
  </Page>
 );
}
