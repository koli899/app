/** One achievement row, shared by the profile preview and the achievements page. */
export function BadgeTile({emoji,name,desc,unlocked}:{emoji:string;name:string;desc:string;unlocked:boolean}){
 return(
  <li className={`flex items-center gap-4 rounded-3xl p-4 ${unlocked?'bg-white':'bg-ink/5'}`}>
   <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-3xl ${unlocked?'bg-lime':'bg-ink/10 opacity-60 grayscale'}`} aria-hidden>{emoji}</span>
   <span className="min-w-0">
    <span className={`block font-bold ${unlocked?'':'text-ink/50'}`}>{!unlocked&&<span className="sr-only">Locked: </span>}{name}</span>
    <span className={`block text-sm ${unlocked?'text-ink/60':'text-ink/40'}`}>{desc}</span>
   </span>
  </li>
 );
}
