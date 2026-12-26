import {useEffect,useMemo,useState} from 'react';
import {Navigate} from '@tanstack/react-router';
import {motion,useIsPresent} from 'framer-motion';
import {Download,Link2,MessageCircle,Share2} from 'lucide-react';
import {useGame} from '../store/gameStore';
import {usePlay} from '../hooks/usePlay';
import {Btn,Card,Page} from '../components/ui';
import {CandleMeter} from '../features/candles/CandleMeter';
import {useCandles} from '../features/candles/useCandles';
import {Confetti,Count} from '../animations';
import {MAX_SCORE,QUESTIONS_PER_GAME,rankFor} from '../utils/scoring';
import {sfx} from '../utils/sound';
import {challengeUrl,copyLink,downloadCard,nativeShare,shareText,whatsapp} from '../utils/share';

export default function Results(){
 const play=usePlay();
 const candleView=useCandles();
 const {status,answers,score,prevBest}=useGame();
 const [open,setOpen]=useState(false),[msg,setMsg]=useState('');
 const present=useIsPresent();
 const url=useMemo(()=>challengeUrl(score),[score]);
 const correct=answers.filter(a=>a.correct).length,perfect=correct===QUESTIONS_PER_GAME;
 useEffect(()=>{if(status==='done')perfect?sfx.win():sfx.right()},[]);
 // While the page animates out after "Play again", skip the redirect: start() resets
 // the game and the outgoing page must not send the player back home.
 if(status!=='done')return present?<Navigate to="/" replace/>:null;

 const avg=answers.reduce((t,a)=>t+a.ms,0)/answers.length/1000,diff=score-prevBest,text=shareText(score),rank=rankFor(score);
 const flash=(m:string)=>{setMsg(m);setTimeout(()=>setMsg(''),2200)};
 const challenge=async()=>{if(!(await nativeShare(text,url)))whatsapp(text,url)};
 return(
  <Page>
   {perfect&&<Confetti/>}
   <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
    <div className="rounded-3xl bg-night p-8 text-paper">
     <p className="font-display text-2xl font-bold text-lime">{rank}</p>
     <p className="mt-2 font-display text-8xl font-black leading-none tabular-nums sm:text-9xl"><Count to={score}/></p>
     <p className="mt-2 text-xl text-paper/70">out of {MAX_SCORE.toLocaleString()}</p>
     <div className="mt-6 flex gap-2" aria-label="Result of each question">
      {answers.map((a,i)=><motion.span key={i} initial={{scale:0}} animate={{scale:1}} transition={{delay:.8+i*.1}} className={`h-4 flex-1 rounded-full ${a.correct?'bg-lime':'bg-coral'}`}/>)}
     </div>
     {perfect&&<motion.p initial={{scale:.6,opacity:0}} animate={{scale:1,opacity:1}} transition={{delay:1.6}} className="mt-6 inline-block -rotate-2 rounded-2xl bg-lime px-4 py-2 font-display text-2xl font-black text-night">🏆 Perfect 7 unlocked</motion.p>}
    </div>
    <div className="grid grid-cols-2 gap-3">
     <Card><p className="text-ink/60">Correct</p><p className="font-display text-5xl font-black">{correct}/{QUESTIONS_PER_GAME}</p></Card>
     <Card><p className="text-ink/60">Average time</p><p className="font-display text-5xl font-black tabular-nums">{avg.toFixed(1)}s</p></Card>
     <Card className="col-span-2"><p className="text-ink/60">Personal best</p>
      <p className="font-display text-2xl font-black">{diff>0?`New best, up ${diff.toLocaleString()}`:`${Math.abs(diff).toLocaleString()} short of ${prevBest.toLocaleString()}`}</p></Card>
    </div>
   </div>
   <div className="mt-8 flex flex-wrap gap-4">
    <Btn onClick={play} disabled={candleView.outOfCandles} aria-describedby="results-candles">PLAY AGAIN</Btn>
    <Btn tone="lav" onClick={challenge}>CHALLENGE A FRIEND</Btn>
    <Btn tone="white" aria-expanded={open} onClick={()=>setOpen(o=>!o)}>SHARE SCORE</Btn>
   </div>
   <div className="mt-4">
    <CandleMeter view={candleView} id="results-candles"/>
   </div>
   {open&&(
    <Card className="mt-6 flex flex-wrap gap-3">
     {'share' in navigator&&<Btn size="sm" tone="white" onClick={()=>nativeShare(text,url)}><Share2 className="mr-2 inline" size={18}/>Share</Btn>}
     <Btn size="sm" tone="white" onClick={()=>whatsapp(text,url)}><MessageCircle className="mr-2 inline" size={18}/>WhatsApp</Btn>
     <Btn size="sm" tone="white" onClick={async()=>flash((await copyLink(url))?'Link copied':"Couldn't copy the link")}><Link2 className="mr-2 inline" size={18}/>Copy link</Btn>
     <Btn size="sm" tone="white" onClick={()=>{downloadCard(score,correct,rank);flash('Result card saved')}}><Download className="mr-2 inline" size={18}/>Download card</Btn>
    </Card>
   )}
   <p className="mt-4 min-h-6 font-bold" aria-live="polite">{msg}</p>
  </Page>
 );
}
