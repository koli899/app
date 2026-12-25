import type {ButtonHTMLAttributes,ReactNode} from 'react';
import {motion} from 'framer-motion';
import {Moon,Sun,Volume2,VolumeX} from 'lucide-react';
import {useGame} from '../store/gameStore';
import {toggleTheme} from '../utils/theme';

// lime, coral and lavender are bright in both themes, so their label text stays
// the fixed dark `night` colour. `ink` and `white` tones swap with the theme.
const TONES={lime:'bg-lime text-night',ink:'bg-ink text-cream',white:'bg-white text-ink',coral:'bg-coral text-night',lav:'bg-lav text-night'};
const SIZES={sm:'px-5 py-3 text-base',lg:'px-8 py-5 text-xl',xl:'px-12 py-7 text-3xl'};
type BtnProps=ButtonHTMLAttributes<HTMLButtonElement>&{tone?:keyof typeof TONES;size?:keyof typeof SIZES};
export const Btn=({tone='lime',size='lg',className='',...p}:BtnProps)=>(
 <button {...p} className={`cursor-pointer rounded-full border-2 border-ink font-display font-extrabold shadow-[0_6px_0_var(--c-ink)] transition hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_var(--c-ink)] disabled:opacity-50 ${SIZES[size]} ${TONES[tone]} ${className}`}/>
);
export const Card=({className='',children}:{className?:string;children:ReactNode})=>(
 <section className={`rounded-3xl bg-white p-6 shadow-[0_12px_30px_-16px_rgba(36,37,31,.35)] ${className}`}>{children}</section>
);
export const Page=({children}:{children:ReactNode})=>(
 <motion.main initial={{opacity:0,y:24}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-24}} transition={{duration:.28}} className="mx-auto w-full max-w-5xl px-5 pb-32 pt-6">{children}</motion.main>
);
export const Logo=()=>(
 <span className="inline-flex items-center gap-2.5 font-display text-2xl font-black tracking-tighter">
  <img src="/brainrot-icon.png" alt="" aria-hidden width={40} height={40} className="h-10 w-10 shrink-0"/>
  <span>Brain<span className="text-coral">Rot</span></span>
 </span>
);
/** The full brand lockup (badge + wordmark + tagline), for the sign-in screens. */
export const LogoLockup=({className='h-24 sm:h-28'}:{className?:string})=>(
 <img src="/brainrot-logo.webp" alt="BrainRot — Rapid Fire Quiz" width={1024} height={683}
  className={`w-auto rounded-2xl border-2 border-ink object-cover ${className}`}/>
);
/** Icon button that flips between light and dark. The icon follows the `.dark`
 *  class through CSS, so it needs no state and can't cause a hydration flash. */
export const ThemeBtn=()=>(
 <button onClick={toggleTheme} aria-label="Switch light or dark theme" className="grid h-12 w-12 cursor-pointer place-items-center rounded-full hover:bg-cream">
  <Moon size={20} className="dark:hidden"/><Sun size={20} className="hidden dark:block"/>
 </button>
);
export function MuteBtn(){
 const {muted,toggleMute}=useGame();
 return<button onClick={toggleMute} aria-label={muted?'Unmute sound':'Mute sound'} aria-pressed={muted} className="grid h-12 w-12 cursor-pointer place-items-center rounded-full hover:bg-cream">{muted?<VolumeX/>:<Volume2/>}</button>;
}
export const Blobs=()=>(
 <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
  <div className="drift absolute -right-24 -top-24 h-96 w-96 rounded-full bg-lime/70 dark:bg-lime/15"/>
  <div className="drift absolute -left-28 top-1/2 h-80 w-80 rounded-full bg-lav/50 dark:bg-lav/12" style={{animationDelay:'-5s'}}/>
  <div className="drift absolute -bottom-24 right-1/4 h-64 w-64 rounded-full bg-coral/30 dark:bg-coral/10" style={{animationDelay:'-9s'}}/>
 </div>
);
export const Notice=({emoji,title,body,children}:{emoji:string;title:string;body:string;children?:ReactNode})=>(
 <Card className="mx-auto mt-16 max-w-md text-center"><div className="text-5xl">{emoji}</div>
  <h2 className="mt-3 font-display text-3xl font-black">{title}</h2><p className="mt-2 text-ink/70">{body}</p>
  <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div></Card>
);
