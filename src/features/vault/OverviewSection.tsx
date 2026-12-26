import {useCallback,useEffect,useState} from 'react';
import {RefreshCw,Users} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {VaultOverview} from '../../services/vault';
import {Chip,Empty,ErrorNote,MiniBtn,Panel,fmt,fmtDate,fmtDay,isAuthError} from './shared';

/** Editorial overview: one dark totals panel, then quiet detail rows (no KPI card grid). */
export default function OverviewSection({onExpired}:{onExpired:()=>void}){
 const [data,setData]=useState<VaultOverview|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState<string|null>(null);

 const load=useCallback(async()=>{
  setBusy(true);setError(null);
  try{setData(await vaultApi.overview())}
  catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(err&&typeof err==='object'&&'message' in err?String((err as {message:unknown}).message):'Could not load the overview. Try again.');
  }finally{setBusy(false)}
 },[onExpired]);

 useEffect(()=>{void load()},[load]);

 const refill=async()=>{
  setNotice(null);setError(null);
  try{
   const result=await vaultApi.refillCandles();
   setNotice(result.updated>0?`Refilled ${fmt(result.updated)} due row${result.updated===1?'':'s'}.`:'Nothing was due. Lazy timers already cover players.');
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(err instanceof Error?err.message:'Could not run the refill. Try again.');
  }
 };

 if(!data)return(
  <Panel className="text-ink/60">
   {error?<ErrorNote message={error}/>:<p className="font-bold">Loading the overview…</p>}
   {error&&<MiniBtn className="mt-4" onClick={()=>void load()}>Try again</MiniBtn>}
  </Panel>
 );

 const maxSignups=Math.max(1,...data.signups.map(row=>row.count));

 return(
  <div className="space-y-5">
   <Panel tone="night">
    <div className="flex flex-wrap items-start justify-between gap-4">
     <div>
      <p className="text-sm font-bold text-paper/60">Everyone who has signed in</p>
      <p className="mt-1 font-display text-6xl font-black leading-none tracking-tight text-lime sm:text-7xl">{fmt(data.users.total)}</p>
      <p className="mt-2 text-lg font-bold">{data.users.total===1?'player':'players'}, {fmt(data.users.profiled)} with a profile</p>
     </div>
     <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
      <div><p className="text-xs font-bold text-paper/60">Games played</p><p className="font-display text-3xl font-black tabular-nums">{fmt(data.games.total)}</p></div>
      <div><p className="text-xs font-bold text-paper/60">Answers</p><p className="font-display text-3xl font-black tabular-nums">{fmt(data.games.totalAnswers)}</p></div>
      <div><p className="text-xs font-bold text-paper/60">Accuracy</p><p className="font-display text-3xl font-black tabular-nums">{data.games.accuracy}%</p></div>
      <div><p className="text-xs font-bold text-paper/60">Best score</p><p className="font-display text-3xl font-black tabular-nums">{fmt(data.games.highestScore)}</p></div>
     </div>
    </div>
    <p className="mt-5 text-sm text-paper/50">Updated {fmtDate(data.generatedAt)}</p>
   </Panel>

   {error&&<ErrorNote message={error}/>}
   {notice&&<p role="status" className="rounded-2xl bg-lime px-4 py-3 font-bold text-night">{notice}</p>}

   <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.1fr_.9fr]">
    <div className="space-y-5">
     <Panel>
      <div className="flex items-center justify-between gap-3">
       <h2 className="font-display text-2xl font-extrabold">Signups, last 7 days</h2>
       <MiniBtn onClick={()=>void load()} disabled={busy}><RefreshCw size={15} className={busy?'animate-spin':''}/> Refresh</MiniBtn>
      </div>
      <div className="mt-5 flex h-36 items-end gap-2" role="img" aria-label="New players per day over the last seven days">
       {data.signups.map(row=>(
        <div key={row.day} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
         <span className="text-sm font-bold tabular-nums">{row.count}</span>
         <span className="w-full max-w-12 rounded-t-xl border-2 border-ink bg-lime" style={{height:`${Math.max(6,Math.round(row.count/maxSignups*96))}px`}}/>
         <span className="text-xs font-bold text-ink/60">{fmtDay(row.day)}</span>
        </div>
       ))}
      </div>
      <div className="mt-5 space-y-2">
       <h3 className="font-bold">Newest players</h3>
       {data.recentSignups.length===0?<Empty>No players yet.</Empty>:data.recentSignups.map(row=>(
        <div key={row.id} className="flex items-center gap-3 rounded-2xl bg-cream px-3 py-2">
         <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-lg" aria-hidden>{row.avatar||<Users size={16}/>}</span>
         <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{row.username||'No profile yet'}</span>
          <span className="block truncate text-sm text-ink/60">{row.email}</span>
         </span>
         <span className="shrink-0 text-xs font-bold text-ink/50">{fmtDate(row.createdAt)}</span>
        </div>
       ))}
      </div>
     </Panel>
    </div>

    <div className="space-y-5">
     <Panel>
      <h2 className="font-display text-2xl font-extrabold">Today</h2>
      <dl className="mt-3 divide-y-2 divide-ink/10">
       <div className="flex items-baseline justify-between py-2"><dt className="text-ink/65">New players</dt><dd className="font-display text-2xl font-black tabular-nums">{fmt(data.users.today)}</dd></div>
       <div className="flex items-baseline justify-between py-2"><dt className="text-ink/65">Players in a game</dt><dd className="font-display text-2xl font-black tabular-nums">{fmt(data.games.activeToday)}</dd></div>
       <div className="flex items-baseline justify-between py-2"><dt className="text-ink/65">Games finished</dt><dd className="font-display text-2xl font-black tabular-nums">{fmt(data.games.gamesToday)}</dd></div>
       <div className="flex items-baseline justify-between py-2"><dt className="text-ink/65">Points scored</dt><dd className="font-display text-2xl font-black tabular-nums">{fmt(data.games.scoreToday)}</dd></div>
       <div className="flex items-baseline justify-between py-2"><dt className="text-ink/65">This week</dt><dd className="text-right font-bold tabular-nums">{fmt(data.users.thisWeek)} new · {fmt(data.games.gamesThisWeek)} games</dd></div>
      </dl>
     </Panel>

     <Panel>
      <div className="flex items-center justify-between gap-3">
       <h2 className="font-display text-2xl font-extrabold">Candles</h2>
       <Chip>{data.candles.max} max · {Math.round(data.candles.refillSeconds/60)} min</Chip>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
       <div className="flex justify-between gap-2"><dt className="text-ink/65">Lit right now</dt><dd className="font-bold tabular-nums">{fmt(data.candles.available)}</dd></div>
       <div className="flex justify-between gap-2"><dt className="text-ink/65">Empty</dt><dd className="font-bold tabular-nums">{fmt(data.candles.empty)}</dd></div>
       <div className="flex justify-between gap-2"><dt className="text-ink/65">Full</dt><dd className="font-bold tabular-nums">{fmt(data.candles.full)}</dd></div>
       <div className="flex justify-between gap-2"><dt className="text-ink/65">Charging</dt><dd className="font-bold tabular-nums">{fmt(data.candles.charging)}</dd></div>
      </dl>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
       <p className="text-sm font-bold">{data.candles.dueNow>0?`${fmt(data.candles.dueNow)} row${data.candles.dueNow===1?'':'s'} due for a refill`:'No row waiting on the cron'}</p>
       <MiniBtn tone="lav" onClick={()=>void refill()}>Run refill now</MiniBtn>
      </div>
     </Panel>

     <Panel>
      <h2 className="font-display text-2xl font-extrabold">Question bank</h2>
      <p className="mt-1 text-ink/65">{fmt(data.questions.total)} questions, {fmt(data.questions.withImages)} with a picture.</p>
      <div className="mt-3 flex flex-wrap gap-2">
       {data.questions.byDifficulty.map(row=>(
        <Chip key={row.key} tone={row.key==='hard'?'coral':row.key==='medium'?'lav':'lime'}>{row.key} · {row.count}</Chip>
       ))}
      </div>
      {data.questions.byCategory.length>0&&(
       <div className="mt-4 space-y-1.5">
        {data.questions.byCategory.slice(0,8).map(row=>(
         <div key={row.key} className="flex items-center gap-2 text-sm">
          <span className="w-32 shrink-0 truncate font-bold">{row.key}</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-cream">
           <span className="block h-full rounded-full bg-ink" style={{width:`${Math.max(4,Math.round(row.count/Math.max(1,data.questions.total)*100))}%`}}/>
          </span>
          <span className="w-8 shrink-0 text-right tabular-nums text-ink/60">{row.count}</span>
         </div>
        ))}
       </div>
      )}
     </Panel>
    </div>
   </div>

   <Panel>
    <div className="flex items-center justify-between gap-3">
     <h2 className="font-display text-2xl font-extrabold">Top players, all time</h2>
     <Chip>Badges unlocked · {fmt(data.badges.unlocks)}</Chip>
    </div>
    <div className="mt-4 space-y-2">
     {data.topPlayers.length===0?<Empty>No games played yet.</Empty>:data.topPlayers.map((row,index)=>(
      <div key={row.userId} className="flex items-center gap-3 rounded-2xl bg-cream px-3 py-2.5">
       <span className="w-6 shrink-0 font-display text-xl font-black tabular-nums">{index+1}</span>
       <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-xl" aria-hidden>{row.avatar||<Users size={18}/>}</span>
       <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{row.username}</span>
        <span className="block text-sm text-ink/60">{fmt(row.gamesPlayed)} games · {fmt(row.questionsAnswered)} answers</span>
       </span>
       <span className="shrink-0 font-display text-2xl font-black tabular-nums">{fmt(row.score)}</span>
      </div>
     ))}
    </div>
   </Panel>
  </div>
 );
}

