import {Btn,Notice,Page} from '../components/ui';
import {usePlay} from '../hooks/usePlay';
import {loadStats} from '../utils/storage';
import {when} from '../utils/when';

export default function Activity(){
 const play=usePlay();
 const s=loadStats();
 const rows=s.recent;
 const best=rows.reduce((m,r)=>Math.max(m,r.score),0);
 return(
  <Page>
   <div className="mx-auto w-full max-w-2xl">
    <h1 className="font-display text-6xl font-black tracking-tighter sm:text-7xl">Activity</h1>
    <p className="mt-1 text-lg text-ink/60">
     {rows.length?`Your last ${rows.length} rot${rows.length===1?'':'s'}`:'Every rot you play lands here'}
    </p>

    {rows.length===0
     ?<Notice emoji="🎬" title="Nothing here yet" body="Play your first rot and it shows up in this list."><Btn size="sm" onClick={play}>Play now</Btn></Notice>
     :<ol className="mt-8 space-y-2">
      {rows.map(r=>{
       const tag=r.correct===7?['Perfect','bg-lime text-night']:r.score===best&&best>0?['Best','bg-ink text-cream']:null;
       return(
        <li key={r.at} className="flex items-center gap-4 rounded-2xl bg-white px-5 py-4">
         <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl font-display text-sm font-black tabular-nums ${r.correct===7?'bg-lime text-night':'bg-ink/5'}`}>{r.correct}/7</span>
         <span className="min-w-0">
          <span className="block font-display text-xl font-black tabular-nums">{r.score.toLocaleString()}</span>
          <span className="block text-sm text-ink/55">{when(r.at)}</span>
         </span>
         {tag&&<span className={`ml-auto shrink-0 rounded-full px-3 py-1 text-sm font-black ${tag[1]}`}>{tag[0]}</span>}
        </li>
       );
      })}
     </ol>}
   </div>
  </Page>
 );
}
