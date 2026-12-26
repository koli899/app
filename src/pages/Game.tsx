import {useEffect,useMemo} from 'react';
import {Link,Navigate,useNavigate} from '@tanstack/react-router';
import {motion,useIsPresent} from 'framer-motion';
import {Flame,X} from 'lucide-react';
import {useGame} from '../store/gameStore';
import {useQuestionTimer} from '../features/game/useQuestionTimer';
import {QUESTION_MS} from '../utils/scoring';
import {sfx} from '../utils/sound';
import {Btn,MuteBtn,Notice,Page} from '../components/ui';
import Arena from '../components/Arena';
import QuestionImage from '../components/QuestionImage';
import {useCandles} from '../features/candles/useCandles';
import {formatCandleCountdown} from '../utils/candles';
import {DAILY_PATH,DAILY_RESULTS_PATH} from '../utils/daily';

const C=2*Math.PI*54;

/** Shown when the server refuses to start a match because all candles are charging. */
function OutOfCandles({onBack,onRetry}:{onBack:()=>void;onRetry:()=>void}){
 const view=useCandles();
 const left=view.remaining;
 const body=left!==null
  ?`Next candle in ${formatCandleCountdown(left)}. Come back then for another rot.`
  :'All three candles are charging. Come back in a few minutes.';
 return(
  <Notice emoji="🕯️" title="Out of candles" body={body}>
   {view.candles!==null&&view.candles>0&&<Btn size="sm" onClick={onRetry}>Try again</Btn>}
   <Btn size="sm" tone="white" onClick={onBack}>Back home</Btn>
  </Notice>
 );
}

// The feedback line is flavoured, so a round does not read the same way every
// time. One line is picked per answer and held while it is on screen.
const CORRECT_LINES=['Nice','Spot on','Boom','Yes!','Nailed it'];
const WRONG_LINES=['Not quite','Not this one','So close','Missed it','Nope'];
const TIMEOUT_LINES=["Time's up",'Too slow','Out of time','Tick tock'];
const pick=(lines:string[])=>lines[Math.floor(Math.random()*lines.length)];

export default function Game({daily=false}:{daily?:boolean}={}){
 const nav=useNavigate();
 const present=useIsPresent();
 const {status,error,questions,index,answers,score,streak,start,startDaily,answer,next}=useGame();
 const q=questions[index],a=answers[index];
 const {elapsed,read}=useQuestionTimer(status==='playing'&&!!q&&!a,q?.id??'',()=>submit(null));
 // Held stable for as long as the current answer is on screen.
 const line=useMemo(()=>{
  if(!a)return '';
  if(a.correct)return `${pick(CORRECT_LINES)} +${a.points}`;
  return pick(a.choice?WRONG_LINES:TIMEOUT_LINES);
 },[a]);
 useEffect(()=>{if(status==='idle')(daily?startDaily():start())},[]);
 useEffect(()=>{if(!a)return;const t=setTimeout(next,1700);return()=>clearTimeout(t)},[a,next]);

 const submit=(choice:string|null)=>{
  if(useGame.getState().answers.length>index)return;
  const r=answer(choice,choice===null?QUESTION_MS:read());
  r.correct?sfx.right():sfx.wrong();
 };

 if(status==='done')return present?<Navigate to={daily?DAILY_RESULTS_PATH:'/results'} replace/>:null;
 if(status==='error'){
  if(daily&&error==='daily-unavailable')return<Page><Arena/><Notice emoji="🗓️" title="No challenge today" body="There's no daily challenge ready right now. Check back later."><Btn size="sm" onClick={()=>nav({to:DAILY_PATH})}>Back to daily</Btn><Btn size="sm" tone="white" onClick={()=>nav({to:'/'})}>Home</Btn></Notice></Page>;
  if(daily&&error==='daily-played')return<Page><Arena/><Notice emoji="✅" title="Already played" body="You've used today's attempt. Come back after midnight for a new one."><Btn size="sm" onClick={()=>nav({to:DAILY_PATH})}>See today's board</Btn><Btn size="sm" tone="white" onClick={()=>nav({to:'/'})}>Home</Btn></Notice></Page>;
  if(!daily&&error==='no-candles')return<Page><Arena/><OutOfCandles onBack={()=>nav({to:'/'})} onRetry={()=>start()}/></Page>;
  const retry=daily?startDaily:start;
  return<Page><Arena/><Notice emoji="📡" title="Couldn't load questions" body="Check your connection, then try again."><Btn size="sm" onClick={()=>retry()}>Retry</Btn><Btn size="sm" tone="white" onClick={()=>nav({to:daily?DAILY_PATH:'/'})}>Back {daily?'to daily':'home'}</Btn></Notice></Page>;
 }
 if(!q)return<Page><Arena/><p className="py-32 text-center font-display text-3xl font-black">Shuffling questions…</p></Page>;

 const left=Math.max(0,(QUESTION_MS-elapsed)/1000),hot=left<2&&!a;
 return(
  <Page>
   <Arena hot={hot}/>
   <div className="flex items-center justify-between gap-3">
    <Link to={daily?DAILY_PATH:'/'} aria-label="Quit game" className="grid h-12 w-12 place-items-center rounded-full bg-white shadow"><X/></Link>
    <p className="font-display text-2xl font-black tabular-nums">{String(index+1).padStart(2,'0')} <span className="text-ink/40">/ {String(questions.length).padStart(2,'0')}</span></p>
    <MuteBtn/>
   </div>
   <div className="mt-5 h-3 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index+(a?1:0)}>
    <motion.div className="h-full rounded-full bg-ink" animate={{width:`${(index+(a?1:0))/questions.length*100}%`}}/>
   </div>
   <div className="mt-5 flex min-h-10 items-center justify-between">
    <p className="font-display text-xl font-black">Score <span className="tabular-nums">{score.toLocaleString()}</span></p>
    {streak>=2&&<motion.span key={streak} initial={{scale:.5}} animate={{scale:1}} className="flex items-center gap-1 rounded-full bg-coral px-4 py-1.5 font-black text-night"><Flame size={18}/>×{streak}</motion.span>}
   </div>
   <div className="mt-6 grid items-start gap-8 lg:grid-cols-[220px_1fr]">
    <div className="relative mx-auto h-32 w-32 sm:h-44 sm:w-44 lg:h-52 lg:w-52" role="timer" aria-label={`${Math.ceil(left)} seconds left`}>
     <svg viewBox="0 0 120 120" className="-rotate-90">
      <circle cx="60" cy="60" r="54" fill="var(--c-white)" stroke="var(--c-ink)" strokeOpacity=".13" strokeWidth="9"/>
      <circle cx="60" cy="60" r="54" fill="none" stroke={hot?'#FF795E':'var(--c-ink)'} strokeWidth="9" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C*elapsed/QUESTION_MS}/>
     </svg>
     <span className={`absolute inset-0 grid place-items-center font-display text-5xl font-black sm:text-7xl tabular-nums ${hot?'text-coral':''}`}>{Math.ceil(left)}</span>
    </div>
    <motion.div key={q.id} initial={{opacity:0,x:48}} animate={{opacity:1,x:0}}>
     <span className="rounded-full bg-lav px-4 py-1.5 text-sm font-bold text-night">{q.category}</span>
     <h1 className="mt-4 font-display text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">{q.question}</h1>
     {q.image&&<QuestionImage src={q.image} alt={q.imageAlt??'Image for this question'}/>}
     <div className={`mt-6 grid gap-3 ${q.image?'grid-cols-2':'sm:grid-cols-2'}`}>
      {Object.entries(q.options).map(([id,text],i)=>{
       const right=!!a&&a.correct&&id===q.correct,bad=a?.choice===id&&!right;
       return(
        <motion.button key={id} disabled={!!a} onClick={()=>submit(id)} animate={bad?{x:[0,-10,10,-6,6,0]}:right?{scale:[1,1.04,1]}:{}} transition={{duration:.4}}
         className={`flex cursor-pointer items-center gap-3 rounded-3xl border-2 border-ink p-4 text-left font-display text-lg font-bold sm:gap-4 sm:p-5 sm:text-xl transition enabled:hover:-translate-y-1 enabled:active:scale-[.98] ${right?'bg-lime text-night':bad?'bg-coral text-night':'bg-white'} ${a&&!right&&!bad?'opacity-40':''}`}>
         <span className="grid h-8 w-8 shrink-0 sm:h-10 sm:w-10 place-items-center rounded-full bg-ink text-cream">{'ABCD'[i]}</span>{text}
        </motion.button>
       );
      })}
     </div>
     <div className="mt-5 min-h-24" aria-live="polite">
      {a&&(
       <motion.div initial={{opacity:0,y:10}} animate={{opacity:1,y:0}}>
        <p className="font-display text-3xl font-black">{line}</p>
        {/* Only explain once it's been answered right — never give the answer away. */}
        {a.correct&&q.explanation&&<p className="text-ink/70">{q.explanation}</p>}
       </motion.div>
      )}
     </div>
    </motion.div>
   </div>
  </Page>
 );
}
