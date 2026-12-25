import type {LeaderboardEntry} from '../../services/leaderboard';

/** One ranked player (rank 4 and below, plus the pinned "your standing" row). */
export function BoardRow({e}:{e:LeaderboardEntry}){
 return(
  <li className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${e.isMe?'bg-lime ring-2 ring-ink':'bg-white'}`}>
   <span className="w-8 shrink-0 text-center font-display text-lg font-black tabular-nums">{e.rank}</span>
   <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cream text-2xl">{e.avatar||'🙂'}</span>
   <span className="min-w-0 flex-1">
    <span className="block truncate font-bold">{e.username}{e.isMe&&' (you)'}</span>
    <span className="block text-sm text-ink/60">{e.gamesPlayed} {e.gamesPlayed===1?'game':'games'} played</span>
   </span>
   <span className="font-display text-lg font-black tabular-nums">{e.score.toLocaleString()}</span>
  </li>
 );
}
