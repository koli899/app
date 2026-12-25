import type {Period,Row} from './rank';
export const LbRow=({r,i,k}:{r:Row;i:number;k:Period})=>(
 <li className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${r.me?'bg-lime ring-2 ring-ink':'bg-white'}`}>
  <span className="w-6 font-display text-lg font-black tabular-nums">{i+1}</span>
  <span className="grid h-10 w-10 place-items-center rounded-full bg-cream text-2xl">{r.e}</span>
  <span className="flex-1 font-bold">{r.n}{r.me&&' (you)'}</span>
  <span className="font-display text-lg font-black tabular-nums">{r[k].toLocaleString()}</span>
 </li>
);
