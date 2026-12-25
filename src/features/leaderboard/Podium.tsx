import {motion} from 'framer-motion';
import {Count} from '../../animations';
import type {LeaderboardEntry} from '../../services/leaderboard';

const ORDER:Record<number,number>={1:2,2:1,3:3};
const STEP:Record<number,{tone:string;h:string}>={
 1:{tone:'bg-lime text-night',h:'h-28 sm:h-36'},
 2:{tone:'bg-white',h:'h-20 sm:h-24'},
 3:{tone:'bg-lav text-night',h:'h-16 sm:h-20'},
};

const Avatar=({e,size}:{e:LeaderboardEntry;size:string})=>(
 <span className={`grid shrink-0 place-items-center rounded-full border-2 border-ink bg-cream ${size} ${e.isMe?'ring-4 ring-ink/30':''}`}>{e.avatar||'🙂'}</span>
);

/** The loud moment on the board: a real stepped podium with a crown for the leader. */
export function Podium({entries}:{entries:LeaderboardEntry[]}){
 if(!entries.length)return null;
 return(
  <ol className="grid grid-cols-3 items-end gap-2 sm:gap-4">
   {entries.map((e,i)=>{
    const step=STEP[e.rank]??{tone:'bg-white',h:'h-16'};
    return(
     <motion.li key={e.userId}
      initial={{opacity:0,y:30,scale:.92}} animate={{opacity:1,y:0,scale:1}}
      transition={{type:'spring',stiffness:240,damping:20,delay:0.05+i*.09}}
      style={{order:ORDER[e.rank]??e.rank}}
      className="flex flex-col items-center">
      <span className="h-6 text-2xl leading-none" aria-hidden>{e.rank===1?'👑':''}</span>
      <Avatar e={e} size="h-16 w-16 text-3xl shadow-[0_6px_0_var(--c-ink)] sm:h-20 sm:w-20 sm:text-4xl"/>
      <span className="mt-2.5 w-full truncate text-center font-bold">{e.username}{e.isMe&&' (you)'}</span>
      <div className={`mt-2 flex w-full flex-col items-center rounded-2xl border-2 border-ink pt-2 shadow-[0_8px_0_rgba(36,37,31,.12)] ${step.tone} ${step.h}`}>
       <span className="font-display text-4xl font-black leading-none tabular-nums sm:text-5xl">{e.rank}</span>
       <span className="mt-1 font-display text-sm font-black tabular-nums sm:text-base"><Count to={e.score}/></span>
      </div>
     </motion.li>
    );
   })}
  </ol>
 );
}
