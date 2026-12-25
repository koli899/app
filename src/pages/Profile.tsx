import {Btn,Card,Page} from '../components/ui';
import {BADGES} from '../features/achievements/badges';
import {useAsync} from '../hooks/useAsync';
import {usePlay} from '../hooks/usePlay';
import {badgesApi} from '../services/badges';
import {useAuth} from '../store/authStore';
import {loadStats} from '../utils/storage';

// lime, lavender and coral are bright in both themes, so their tiles keep the
// fixed dark `night` text; the white tiles follow the theme.
const TILE=[['bg-lime','text-night'],['bg-lav','text-night'],['bg-coral','text-night'],['bg-white',''],['bg-white',''],['bg-lime','text-night']];

export default function Profile(){
 const play=usePlay();
 const {user,logOut}=useAuth();
 const s=loadStats();
 // Badges come from the server (admin-managed). Until they load, show the built-in list.
 const {data:serverBadges}=useAsync(badgesApi.getBadges);
 const achievements=serverBadges??BADGES.map(b=>({id:b.id,emoji:b.emoji,name:b.name,description:b.desc,unlocked:b.test(s)}));
 const acc=s.answered?Math.round(s.correct/s.answered*100):0,avg=s.games?Math.round(s.totalScore/s.games):0;
 const tiles=[['Games played',`${s.games}`],['Highest score',s.best.toLocaleString()],['Average score',avg.toLocaleString()],['Accuracy',`${acc}%`],['Best streak',`${s.bestStreak}`],['Perfect 7s',`${s.perfects}`]];
 return(
  <Page>
   <div className="flex flex-wrap items-end justify-between gap-4"><div className="min-w-0"><h1 className="break-all font-display text-5xl font-black tracking-tighter sm:text-6xl">{user?.username}</h1><p className="mt-1 break-all text-ink/70">{user?.email}</p></div><Btn size="sm" tone="white" onClick={logOut}>Log out</Btn></div>
   {!s.games&&<Card className="mt-6 flex flex-wrap items-center justify-between gap-4"><p className="text-lg font-bold">No games played yet. Your stats and badges appear after your first blitz.</p><Btn size="sm" onClick={play}>Play now</Btn></Card>}
   <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
    {tiles.map(([l,v],i)=><div key={l} className={`rounded-3xl p-5 ${TILE[i][0]} ${TILE[i][1]}`}><p className="opacity-70">{l}</p><p className="font-display text-4xl font-black tabular-nums">{v}</p></div>)}
   </div>
   <h2 className="mt-10 font-display text-3xl font-black">Achievements</h2>
   <ul className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
    {achievements.map(b=>(
     <li key={b.id} className={`flex items-center gap-4 rounded-3xl p-4 ${b.unlocked?'bg-white':'bg-ink/5 opacity-60'}`}>
      <span className={`grid h-14 w-14 place-items-center rounded-2xl text-3xl ${b.unlocked?'bg-lime':'bg-ink/10 grayscale'}`}>{b.emoji}</span>
      <span><span className="block font-bold">{b.name}</span><span className="text-sm text-ink/70">{b.unlocked?b.description:`Locked: ${b.description}`}</span></span>
     </li>
    ))}
   </ul>
  </Page>
 );
}
