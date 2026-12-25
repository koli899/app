import type {LeaderboardEntry} from '../../services/leaderboard';

const TONE:Record<number,string>={1:'bg-lime',2:'bg-lav',3:'bg-white'};
const HEIGHT:Record<number,string>={1:'h-44',2:'h-32',3:'h-28'};
const ORDER:Record<number,number>={1:2,2:1,3:3};

/** The one loud moment on the board: the top three stand on a podium. */
export function Podium({entries}:{entries:LeaderboardEntry[]}){
 if(!entries.length)return null;
 return(
  <ol className="grid grid-cols-3 items-end gap-2 sm:gap-4">
   {entries.map(e=>(
    <li key={e.userId} style={{order:ORDER[e.rank]??e.rank}} className={`relative flex flex-col items-center justify-end gap-1 overflow-hidden rounded-3xl border-2 border-ink p-3 text-center ${HEIGHT[e.rank]??'h-24'} ${TONE[e.rank]??'bg-white'} ${e.isMe?'ring-4 ring-ink/30':''}`}>
     <span className={`absolute -top-2.5 grid h-8 w-8 place-items-center rounded-full border-2 border-ink font-display text-sm font-black ${e.rank===1?'bg-ink text-cream':'bg-cream'}`}>{e.rank}</span>
     <span className="mt-2 grid h-12 w-12 place-items-center rounded-2xl bg-cream text-2xl sm:h-14 sm:w-14 sm:text-3xl">{e.avatar||'🙂'}</span>
     <span className="w-full truncate font-bold">{e.username}</span>
     <span className="font-display text-lg font-black tabular-nums sm:text-xl">{e.score.toLocaleString()}</span>
    </li>
   ))}
  </ol>
 );
}
