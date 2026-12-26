import {useEffect,useState} from 'react';
import {Link} from '@tanstack/react-router';
import {motion} from 'framer-motion';
import {CalendarDays,Flame,Trophy} from 'lucide-react';
import {Btn,Card,Notice,Page} from '../components/ui';
import {usePlayDaily} from '../hooks/usePlayDaily';
import {dailyApi} from '../services/daily';
import type {DailyBoardEntry,DailyView} from '../services/daily';
import {DAILY_QUESTION_COUNT,formatMidnightCountdown} from '../utils/daily';

/** Ticks down to the next midnight, when today's attempt resets. */
function useResetCountdown(resetsAt:string|undefined){
 const [left,setLeft]=useState<number|null>(null);
 useEffect(()=>{
  if(!resetsAt){setLeft(null);return}
  const end=new Date(resetsAt).getTime();
  const tick=()=>setLeft(Math.max(0,Math.round((end-Date.now())/1000)));
  tick();
  const id=setInterval(tick,1000);
  return()=>clearInterval(id);
 },[resetsAt]);
 return left;
}

const medal=(rank:number)=>rank===1?'🥇':rank===2?'🥈':rank===3?'🥉':String(rank);

function DailyRow({e,max}:{e:DailyBoardEntry;max:number}){
 const pct=max>0?Math.max(5,Math.min(100,Math.round(e.score/max*100))):0;
 return(
  <li className={`rounded-2xl px-4 py-3 ${e.isMe?'bg-lime text-night ring-2 ring-ink':'bg-white'}`}>
   <div className="flex items-center gap-3">
    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-sm font-black tabular-nums ${e.rank<=3?'bg-cream':e.rank<=10?'bg-ink text-cream':'bg-cream'}`}>{medal(e.rank)}</span>
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cream text-2xl">{e.avatar||'🙂'}</span>
    <span className="min-w-0 flex-1">
     <span className="block truncate font-bold">{e.username}{e.isMe&&' (you)'}</span>
     <span className={`block text-sm ${e.isMe?'text-night/60':'text-ink/60'}`}>{e.correctAnswers}/{e.totalQuestions} correct{e.bestStreak>=2?` · streak ${e.bestStreak}`:''}</span>
    </span>
    <span className="font-display text-lg font-black tabular-nums">{e.score.toLocaleString()}</span>
   </div>
   <div className={`mt-2.5 h-1.5 overflow-hidden rounded-full ${e.isMe?'bg-night/20':'bg-ink/10'}`}>
    <span className={`block h-full rounded-full ${e.isMe?'bg-night/40':'bg-lime'}`} style={{width:`${pct}%`}}/>
   </div>
  </li>
 );
}

export default function Daily(){
 const play=usePlayDaily();
 const [view,setView]=useState<DailyView|null>(null);
 const [error,setError]=useState(false);
 const left=useResetCountdown(view?.resetsAt);

 useEffect(()=>{
  let live=true;
  dailyApi.get().then(v=>{if(live)setView(v)}).catch(()=>{if(live)setError(true)});
  return()=>{live=false};
 },[]);

 if(error){
  return(
   <Page>
    <Notice emoji="📡" title="Daily challenge unavailable" body="We couldn't load today's challenge. Check your connection and try again.">
     <Btn size="sm" onClick={()=>location.reload()}>Reload</Btn>
     <Link to="/"><Btn size="sm" tone="white">Home</Btn></Link>
    </Notice>
   </Page>
  );
 }
 if(!view){
  return(
   <Page>
    <div className="mx-auto max-w-2xl space-y-4" aria-busy>
     <div className="h-44 animate-pulse rounded-3xl bg-white"/>
     <div className="h-64 animate-pulse rounded-3xl bg-white"/>
    </div>
   </Page>
  );
 }
 if(!view.available){
  const incomplete=view.reason==='incomplete';
  return(
   <Page>
    <Notice emoji="🗓️" title={incomplete?"Today's challenge isn't ready":"No challenge today"} body={incomplete?"The question set for today is still being finalised. Check back soon.":"There's no daily challenge scheduled for today. Come back tomorrow."}>
     <Link to="/"><Btn size="sm">Play a normal game</Btn></Link>
    </Notice>
   </Page>
  );
 }

 const challenge=view.challenge!;
 const attempt=view.attempt??null;
 const board=view.leaderboard?.items??[];
 const me=view.leaderboard?.me??null;
 const max=board[0]?.score??0;
 const played=!!attempt?.completed;

 return(
  <Page>
   <div className="mx-auto w-full max-w-2xl">
    <div className="flex flex-wrap items-end justify-between gap-3">
     <div>
      <p className="flex items-center gap-2 font-display text-sm font-black uppercase tracking-widest text-ink/50"><CalendarDays size={16}/>Daily challenge</p>
      <h1 className="mt-1 font-display text-5xl font-black tracking-tighter sm:text-6xl">{challenge.theme}</h1>
     </div>
     <span className="shrink-0 rounded-full bg-ink px-5 py-2.5 font-display text-lg font-black tabular-nums text-cream">{left!==null?formatMidnightCountdown(left):'--:--:--'}</span>
    </div>

    <motion.section initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} className="mt-6 rounded-3xl bg-lav p-6 text-night">
     <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
       <p className="font-display text-2xl font-black">{DAILY_QUESTION_COUNT} questions · one attempt</p>
       <p className="mt-1 text-night/70">
        {played
         ?`You scored ${attempt!.score.toLocaleString()} today. Come back after midnight for a fresh challenge.`
         :'Same questions for everyone today. Five seconds each, then your rank locks in.'}
       </p>
      </div>
      {played?(
       <div className="text-right">
        <p className="font-display text-5xl font-black tabular-nums">{attempt!.score.toLocaleString()}</p>
        <p className="text-sm font-bold text-night/70">{attempt!.correctAnswers}/{DAILY_QUESTION_COUNT} correct{me?` · #${me.rank}`:''}</p>
       </div>
      ):(
       <Btn tone="ink" onClick={play}>Take the challenge</Btn>
      )}
     </div>
    </motion.section>

    {played&&me&&(
     <div className="mt-4 grid grid-cols-3 gap-3">
      <Card><p className="text-ink/60">Your rank</p><p className="font-display text-4xl font-black tabular-nums">#{me.rank}</p></Card>
      <Card><p className="text-ink/60">Correct</p><p className="font-display text-4xl font-black tabular-nums">{attempt!.correctAnswers}/{DAILY_QUESTION_COUNT}</p></Card>
      <Card><p className="flex items-center gap-1 text-ink/60"><Flame size={16}/>Streak</p><p className="font-display text-4xl font-black tabular-nums">{attempt!.bestStreak}</p></Card>
     </div>
    )}

    <section className="mt-8">
     <div className="flex items-baseline justify-between gap-3">
      <h2 className="flex items-center gap-2 font-display text-2xl font-black"><Trophy size={22}/>Today's board</h2>
      <span className="text-sm font-bold text-ink/50">resets at midnight</span>
     </div>
     <div className="mt-4">
      {board.length===0?(
       <Card className="text-center">
        <p className="text-5xl">🏁</p>
        <p className="mt-2 font-display text-2xl font-black">No scores yet today</p>
        <p className="mt-1 text-ink/70">Be the first to finish today's challenge.</p>
        {!played&&<Btn className="mt-4" onClick={play}>Take the challenge</Btn>}
       </Card>
      ):(<>
       <ol className="space-y-2">{board.map(e=><DailyRow key={e.userId} e={e} max={max}/>)}</ol>
       {me&&me.rank>board.length&&(
        <div className="mt-4">
         <p className="mb-2 text-sm font-bold text-ink/60">Your standing</p>
         <ol><DailyRow e={me} max={max}/></ol>
        </div>
       )}
      </>)}
     </div>
    </section>
   </div>
  </Page>
 );
}
