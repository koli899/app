import {Page} from '../components/ui';
import {Count} from '../animations';
import {BadgeTile} from '../features/achievements/BadgeTile';
import {useAchievements} from '../features/achievements/useAchievements';

export default function Achievements(){
 const all=useAchievements();
 const unlocked=all.filter(b=>b.unlocked).length;
 const total=all.length;
 const pct=total?Math.round(unlocked/total*100):0;
 // Groups keep the order they appear in the catalog.
 const groups=[...new Set(all.map(b=>b.group))];
 return(
  <Page>
   <div className="mx-auto w-full max-w-3xl">
    <h1 className="font-display text-6xl font-black tracking-tighter sm:text-7xl">Achievements</h1>
    <p className="mt-1 text-lg text-ink/60">Every badge you can rot your way to.</p>

    <div className="mt-7 rounded-3xl bg-white p-6 shadow-[0_12px_30px_-16px_rgba(36,37,31,.35)]">
     <div className="flex items-end justify-between gap-4">
      <p className="font-display text-5xl font-black tabular-nums"><Count to={unlocked}/><span className="text-ink/35"> / {total}</span></p>
      <p className="font-display text-2xl font-black text-ink/60 tabular-nums">{pct}%</p>
     </div>
     <div role="progressbar" aria-valuenow={unlocked} aria-valuemin={0} aria-valuemax={total} aria-label="Achievements unlocked"
      className="mt-4 h-3 overflow-hidden rounded-full bg-ink/10">
      <div className="h-full rounded-full bg-lime" style={{width:`${pct}%`}}/>
     </div>
    </div>

    {groups.map(g=>(
     <section key={g} className="mt-9">
      <h2 className="font-display text-2xl font-black">{g}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
       {all.filter(b=>b.group===g).map(b=><BadgeTile key={b.id} emoji={b.emoji} name={b.name} desc={b.desc} unlocked={b.unlocked}/>)}
      </ul>
     </section>
    ))}
   </div>
  </Page>
 );
}
