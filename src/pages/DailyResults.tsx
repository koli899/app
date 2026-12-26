import {useEffect} from 'react';
import {Link,Navigate} from '@tanstack/react-router';
import {motion,useIsPresent} from 'framer-motion';
import {Flame,Trophy} from 'lucide-react';
import {useGame} from '../store/gameStore';
import {usePlayDaily} from '../hooks/usePlayDaily';
import {Btn,Card,Page} from '../components/ui';
import {Confetti,Count} from '../animations';
import {sfx} from '../utils/sound';
import {DAILY_MAX_SCORE,DAILY_PATH,DAILY_QUESTION_COUNT,formatDateKey} from '../utils/daily';

/** Result screen for the one-attempt daily challenge. */
export default function DailyResults(){
 const play=usePlayDaily();
 const {status,answers,daily,dailyResult}=useGame();
 const present=useIsPresent();
 const correct=answers.filter(a=>a.correct).length;
 const perfect=correct===DAILY_QUESTION_COUNT;

 useEffect(()=>{if(status==='done')perfect?sfx.win():sfx.right()},[]);
 if(status!=='done')return present?<Navigate to={DAILY_PATH} replace/>:null;

 const result=dailyResult;
 const score=result?.score??0;
 const rank=result?.rank??0;
 const streak=result?.bestStreak??0;
 const theme=daily?.theme??'Daily challenge';

 return(
  <Page>
   {perfect&&<Confetti/>}
   <div className="mx-auto w-full max-w-2xl">
    <p className="font-display text-sm font-black uppercase tracking-widest text-ink/50">
     Daily challenge{daily?.date?` · ${formatDateKey(daily.date)}`:''}
    </p>
    <h1 className="mt-1 font-display text-4xl font-black tracking-tighter sm:text-5xl">{theme}</h1>

    <div className="mt-6 rounded-3xl bg-night p-8 text-paper">
     <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
       <p className="font-display text-8xl font-black leading-none tabular-nums sm:text-9xl"><Count to={score}/></p>
       <p className="mt-2 text-xl text-paper/70">out of {DAILY_MAX_SCORE.toLocaleString()}</p>
      </div>
      <div className="text-right">
       <p className="flex items-center justify-end gap-2 font-display text-2xl font-black text-lime"><Trophy size={22}/>{rank>0?`Rank #${rank}`:'Ranking…'}</p>
       <p className="mt-1 text-paper/70">{correct}/{DAILY_QUESTION_COUNT} correct</p>
      </div>
     </div>
     <div className="mt-6 flex gap-2" aria-label="Result of each question">
      {answers.map((a,i)=><motion.span key={i} initial={{scale:0}} animate={{scale:1}} transition={{delay:.6+i*.1}} className={`h-4 flex-1 rounded-full ${a.correct?'bg-lime':'bg-coral'}`}/>)}
     </div>
     {perfect&&<motion.p initial={{scale:.6,opacity:0}} animate={{scale:1,opacity:1}} transition={{delay:1.4}} className="mt-6 inline-block -rotate-2 rounded-2xl bg-lime px-4 py-2 font-display text-2xl font-black text-night">🏆 Flawless run</motion.p>}
    </div>

    <div className="mt-4 grid grid-cols-2 gap-3">
     <Card><p className="flex items-center gap-1 text-ink/60"><Flame size={16}/>Best streak</p><p className="font-display text-5xl font-black tabular-nums">{streak}</p></Card>
     <Card><p className="text-ink/60">Today's rank</p><p className="font-display text-5xl font-black tabular-nums">{rank>0?`#${rank}`:'—'}</p></Card>
    </div>

    <div className="mt-8 flex flex-wrap gap-4">
     <Link to={DAILY_PATH}><Btn>See today's board</Btn></Link>
     <Link to="/"><Btn tone="white">Back home</Btn></Link>
    </div>
    <p className="mt-4 text-ink/60">One attempt per day. A new theme and question set unlock after midnight.</p>
   </div>
  </Page>
 );
}
