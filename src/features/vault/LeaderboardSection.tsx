import {useCallback,useEffect,useState} from 'react';
import {Users} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {VaultLeaderboardItem} from '../../services/vault';
import {Chip,Empty,ErrorNote,MiniBtn,OkNote,Panel,errText,fmt,fmtDate,isAuthError} from './shared';

const PERIOD_TABS:[string,string][]=[['daily','Today'],['weekly','This week'],['all_time','All time']];

/** Live leaderboard per period with an admin option to zero a player's row for that period. */
export default function LeaderboardSection({onExpired}:{onExpired:()=>void}){
 const [period,setPeriod]=useState('all_time');
 const [items,setItems]=useState<VaultLeaderboardItem[]|null>(null);
 const [since,setSince]=useState<string|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [confirmKey,setConfirmKey]=useState<string|null>(null);

 const load=useCallback(async()=>{
  setBusy(true);setError(null);
  try{
   const result=await vaultApi.leaderboard(period,100);
   setItems(result.items);setSince(result.since);
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setBusy(false)}
 },[period,onExpired]);

 useEffect(()=>{void load()},[load]);

 const remove=async(item:VaultLeaderboardItem)=>{
  const key=`${period}:${item.userId}`;
  if(confirmKey!==key){setConfirmKey(key);return}
  setConfirmKey(null);setError(null);setNotice(null);
  try{
   await vaultApi.removeFromLeaderboard(period,item.userId);
   setNotice(`${item.username||'Player'}'s ${period==='all_time'?'all-time':period} row was zeroed.`);
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }
 };

 return(
  <Panel>
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <h2 className="font-display text-2xl font-extrabold">Leaderboard</h2>
     <p className="mt-1 text-ink/65">The real board players see. Removing someone zeroes their score, games and accuracy for that period only.</p>
    </div>
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Leaderboard period">
     {PERIOD_TABS.map(([value,label])=>(
      <button
       key={value}
       type="button"
       role="tab"
       aria-selected={period===value}
       onClick={()=>{setPeriod(value);setConfirmKey(null);setNotice(null)}}
       className={`min-h-11 cursor-pointer rounded-full border-2 border-ink px-4 font-display text-sm font-extrabold transition ${period===value?'bg-ink text-cream':'bg-white text-ink hover:bg-cream'}`}
      >{label}</button>
     ))}
    </div>
   </div>
   {since&&<p className="mt-2 text-sm text-ink/60">Counting stats updated since {fmtDate(since)}.</p>}
   {notice&&<div className="mt-4"><OkNote message={notice}/></div>}
   {error&&<div className="mt-4"><ErrorNote message={error}/></div>}

   <div className="mt-4 space-y-2">
    {busy&&!items&&<p className="font-bold text-ink/60">Loading the board…</p>}
    {items&&items.length===0&&<Empty>No one has played in this period yet.</Empty>}
    {items?.map(item=>{
     const key=`${period}:${item.userId}`;
     return(
      <div key={item.userId} className="rounded-2xl bg-cream px-4 py-3">
       <div className="flex flex-wrap items-center gap-3">
        <span className="w-8 shrink-0 font-display text-2xl font-black tabular-nums">{item.rank}</span>
        <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-2xl" aria-hidden>{item.avatar||<Users size={18}/>}</span>
        <div className="min-w-0 flex-1">
         <p className="truncate font-bold">{item.username}</p>
         <p className="text-sm text-ink/60">{fmt(item.gamesPlayed)} games · {fmt(item.questionsAnswered)} answers · {item.accuracy}% accuracy</p>
        </div>
        <div className="text-right">
         <p className="font-display text-2xl font-black tabular-nums leading-none">{fmt(item.score)}</p>
         <p className="mt-1 text-xs font-bold text-ink/50">best {fmt(item.highestScore)} · streak {item.bestStreak}</p>
        </div>
       </div>
       <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <Chip>{item.userId.slice(0,8)}…</Chip>
        <div className="flex flex-wrap items-center gap-1.5">
         {confirmKey===key?(
          <>
           <span className="text-xs font-bold">Zero this period?</span>
           <MiniBtn onClick={()=>setConfirmKey(null)}>Cancel</MiniBtn>
           <MiniBtn tone="coral" onClick={()=>void remove(item)}>Zero for good</MiniBtn>
          </>
         ):(
          <MiniBtn tone="coral" onClick={()=>void remove(item)}>Remove from board</MiniBtn>
         )}
        </div>
       </div>
      </div>
     );
    })}
   </div>
  </Panel>
 );
}
