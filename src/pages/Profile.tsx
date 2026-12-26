import {useState} from 'react';
import {useNavigate} from '@tanstack/react-router';
import {motion} from 'framer-motion';
import {Btn,Card,Page} from '../components/ui';
import {BadgeTile} from '../features/achievements/BadgeTile';
import {useAchievements} from '../features/achievements/useAchievements';
import {usePlay} from '../hooks/usePlay';
import {useAuth} from '../store/authStore';
import {loadStats} from '../utils/storage';
import {when} from '../utils/when';

// lime, lavender and coral are bright in both themes, so their tiles keep the
// fixed dark `night` text; the white tiles follow the theme.
const TILE=[['bg-lime','text-night'],['bg-lav','text-night'],['bg-coral','text-night'],['bg-white',''],['bg-white',''],['bg-lime','text-night'],['bg-lav','text-night'],['bg-white','']];

export default function Profile(){
 const play=usePlay();
 const nav=useNavigate();
 const {user,logOut,deleteAccount,busy,error,clearError}=useAuth();
 const [confirmOpen,setConfirmOpen]=useState(false);
 const s=loadStats();
 const achievements=useAchievements();
 const unlocked=achievements.filter(b=>b.unlocked).length;
 const acc=s.answered?Math.round(s.correct/s.answered*100):0;
 const avg=s.games?Math.round(s.totalScore/s.games):0;
 const tiles:[string,string][]=[
  ['Games played',`${s.games}`],['Highest score',s.best.toLocaleString()],['Average score',avg.toLocaleString()],['Accuracy',`${acc}%`],
  ['Best streak',`${s.bestStreak}`],['Perfect 7s',`${s.perfects}`],['Total score',s.totalScore.toLocaleString()],['Answered',`${s.answered}`],
 ];
 // Unlocked first, so the preview leads with what the player has earned.
 const preview=[...achievements].sort((a,b)=>Number(b.unlocked)-Number(a.unlocked)).slice(0,8);
 const recent=s.recent.slice(0,3);
 return(
  <Page>
   <div className="mx-auto w-full max-w-3xl">
    <header className="flex items-center gap-4">
     <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-white text-4xl shadow-[0_12px_30px_-16px_rgba(36,37,31,.35)]" aria-hidden>{user?.avatar||'🙂'}</span>
     <div className="min-w-0">
      <h1 className="break-all font-display text-4xl font-black tracking-tighter sm:text-5xl">{user?.username}</h1>
      <p className="mt-1 break-all text-ink/60">{user?.email}</p>
     </div>
     <Btn size="sm" tone="white" className="ml-auto shrink-0" onClick={logOut}>Log out</Btn>
    </header>

    <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
     {tiles.map(([label,value],i)=>(
      <div key={label} className={`rounded-3xl p-5 ${TILE[i][0]} ${TILE[i][1]}`}>
       <p className="text-sm opacity-70">{label}</p>
       <p className="mt-1 font-display text-3xl font-black tabular-nums">{value}</p>
      </div>
     ))}
    </div>

    <div className="mt-10 flex flex-wrap items-end justify-between gap-3">
     <div>
      <h2 className="font-display text-3xl font-black">Achievements</h2>
      <p className="mt-1 text-sm font-bold text-ink/60"><span className="text-ink">{unlocked}</span> of {achievements.length} unlocked</p>
     </div>
     <Btn size="sm" tone="white" onClick={()=>nav({to:'/achievements'})}>View all achievements</Btn>
    </div>
    <ul aria-label="Achievements preview" className="mt-4 grid gap-3 sm:grid-cols-2">
     {preview.map(b=><BadgeTile key={b.id} emoji={b.emoji} name={b.name} desc={b.desc} unlocked={b.unlocked}/>)}
    </ul>

    <div className="mt-10 flex flex-wrap items-end justify-between gap-3">
     <h2 className="font-display text-3xl font-black">Recent activity</h2>
     {s.games>0&&<Btn size="sm" tone="white" onClick={()=>nav({to:'/activity'})}>More rots</Btn>}
    </div>
    {s.games===0
     ?<Card className="mt-4 flex flex-wrap items-center justify-between gap-4"><p className="font-bold">No games yet. Your stats and badges appear after your first rot.</p><Btn size="sm" onClick={play}>Play now</Btn></Card>
     :recent.length>0
      ?<ul className="mt-4 space-y-2">
       {recent.map(r=>(
        <li key={r.at} className="flex items-center gap-4 rounded-2xl bg-white px-5 py-4">
         <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl font-display text-sm font-black tabular-nums ${r.correct===7?'bg-lime text-night':'bg-ink/5'}`}>{r.correct}/7</span>
         <span className="min-w-0">
          <span className="block font-bold tabular-nums">{r.score.toLocaleString()} pts</span>
          <span className="block text-sm text-ink/55">{when(r.at)}</span>
         </span>
         {r.correct===7&&<span className="ml-auto shrink-0 rounded-full bg-lime px-3 py-1 text-sm font-black text-night">Perfect</span>}
        </li>
       ))}
      </ul>
      :null}

    <div className="mt-10">
     <h2 className="font-display text-3xl font-black">Danger zone</h2>
     <Card className="mt-4 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
       <p className="font-bold">Delete account</p>
       <p className="mt-1 text-sm text-ink/60">Permanently removes your profile, stats, badges and progress. This can't be undone.</p>
      </div>
      <Btn size="sm" tone="coral" className="shrink-0" onClick={()=>{clearError();setConfirmOpen(true)}}>Delete account</Btn>
     </Card>
    </div>
   </div>

   {confirmOpen&&(
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 p-5" onClick={()=>{if(!busy)setConfirmOpen(false)}}>
     <motion.div role="dialog" aria-modal="true" aria-labelledby="delete-title" onClick={e=>e.stopPropagation()} initial={{opacity:0,scale:.9,y:20}} animate={{opacity:1,scale:1,y:0}} transition={{type:'spring',damping:20,stiffness:260}} className="my-auto w-full max-w-md rounded-[2rem] bg-cream p-7 shadow-2xl">
      <h2 id="delete-title" className="font-display text-3xl font-black">Delete your account?</h2>
      <p className="mt-2 text-ink/70">This permanently deletes <span className="font-bold break-all">{user?.username}</span> and all your stats, badges and progress. You can sign in with Google again later and start fresh, but your old data won't come back.</p>
      {error?.field==='form'&&<p role="alert" className="mt-4 rounded-lg bg-coral/25 px-3 py-2 font-bold">{error.message}</p>}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
       <Btn size="sm" tone="white" disabled={busy} onClick={()=>{clearError();setConfirmOpen(false)}}>Cancel</Btn>
       <Btn size="sm" tone="coral" disabled={busy} onClick={()=>void deleteAccount()}>{busy?'Deleting…':'Yes, delete'}</Btn>
      </div>
     </motion.div>
    </div>
   )}
  </Page>
 );
}
