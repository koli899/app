import {useState} from 'react';
/** Optional picture for a question. Falls back to a placeholder if the URL fails, so the round stays playable. */
export default function QuestionImage({src,alt}:{src:string;alt:string}){
 const [bad,setBad]=useState(false);
 if(bad)return<div role="img" aria-label={alt} className="mt-5 grid h-32 place-items-center rounded-3xl bg-ink/5 font-bold text-ink/60">Image unavailable</div>;
 return<img src={src} alt={alt} onError={()=>setBad(true)} draggable={false} className="mt-5 max-h-40 w-full rounded-3xl border-2 border-ink bg-white object-contain p-2 sm:max-h-60"/>;
}
