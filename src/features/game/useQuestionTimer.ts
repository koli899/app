import {useEffect,useRef,useState} from 'react';
import {QUESTION_MS} from '../../utils/scoring';
/** Clock based on performance.now(); pauses while the tab is hidden. `read()` gives exact elapsed ms. */
export function useQuestionTimer(active:boolean,key:string,onTimeout:()=>void){
 const [elapsed,setElapsed]=useState(0);
 const acc=useRef(0),last=useRef(0),cb=useRef(onTimeout);
 cb.current=onTimeout;
 const read=()=>Math.min(QUESTION_MS,acc.current+(last.current?performance.now()-last.current:0));
 useEffect(()=>{
  if(!active)return;
  acc.current=0;last.current=performance.now();setElapsed(0);
  let raf=0,done=false;
  const tick=()=>{const e=read();setElapsed(e);if(e>=QUESTION_MS){if(!done){done=true;cb.current()}return}raf=requestAnimationFrame(tick)};
  const vis=()=>{if(document.hidden){acc.current=read();last.current=0;cancelAnimationFrame(raf)}else{last.current=performance.now();raf=requestAnimationFrame(tick)}};
  document.addEventListener('visibilitychange',vis);raf=requestAnimationFrame(tick);
  return()=>{done=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',vis)};
 },[active,key]);
 return{elapsed,read};
}
