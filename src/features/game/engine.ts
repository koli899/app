import type {Question} from '../../types';
import {QUESTIONS_PER_GAME} from '../../utils/scoring';
export const shuffle=<T,>(a:T[])=>{const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b};
/** Fisher-Yates over unique ids, so a round never repeats a question. */
export const pickQuestions=(pool:Question[],n=QUESTIONS_PER_GAME)=>shuffle([...new Map(pool.map(q=>[q.id,q])).values()]).slice(0,n);
/** Warm the cache before the timer starts so slow images never eat into the 5 seconds. Failures and slow loads are ignored. */
export const preloadImages=(urls:string[],timeoutMs=4000)=>Promise.all(urls.map(u=>new Promise<void>(done=>{
 const img=new Image(),t=setTimeout(done,timeoutMs);
 img.onload=img.onerror=()=>{clearTimeout(t);done()};
 img.src=u;
})));
