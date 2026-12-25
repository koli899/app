import type {LeaderboardEntry} from '../../services/leaderboard';

/** One ranked player (rank 4 and below, plus the pinned "your standing" row). */
export function BoardRow({e,max=0,bar=true}:{e:LeaderboardEntry;max?:number;bar?:boolean}){
 const pct=max>0?Math.max(5,Math.min(100,Math.round(e.score/max*100))):0;
 return(
  <li className={`rounded-2xl px-4 py-3 ${e.isMe?'bg-lime text-night ring-2 ring-ink':'bg-white'}`}>
   <div className="flex items-center gap-3">
    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-sm font-black tabular-nums ${e.rank<=10?'bg-ink text-cream':'bg-cream'}`}>{e.rank}</span>
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cream text-2xl">{e.avatar||'🙂'}</span>
    <span className="min-w-0 flex-1">
     <span className="block truncate font-bold">{e.username}{e.isMe&&' (you)'}</span>
     <span className={`block text-sm ${e.isMe?'text-night/60':'text-ink/60'}`}>{e.gamesPlayed} {e.gamesPlayed===1?'game':'games'} played</span>
    </span>
    <span className="font-display text-lg font-black tabular-nums">{e.score.toLocaleString()}</span>
   </div>
   {bar&&<div className={`mt-2.5 h-1.5 overflow-hidden rounded-full ${e.isMe?'bg-night/20':'bg-ink/10'}`}>
    <span className={`block h-full rounded-full ${e.isMe?'bg-night/40':'bg-lime'}`} style={{width:`${pct}%`}}/>
   </div>}
  </li>
 );
}
