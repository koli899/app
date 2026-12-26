import {useEffect,useMemo,useState} from 'react';
import {animate,motion,useReducedMotion} from 'framer-motion';

export function Count({to,ms=1500}:{to:number;ms?:number}){
 const reduce=useReducedMotion();const [v,setV]=useState(0);
 useEffect(()=>{
  if(reduce){setV(to);return}
  const c=animate(0,to,{duration:ms/1000,ease:'easeOut',onUpdate:x=>setV(Math.round(x))});
  return()=>c.stop();
 },[to,ms,reduce]);
 return<>{v.toLocaleString()}</>;
}

const COLORS=['#C7F36B','#FF795E','#A99BF5','var(--c-ink)','var(--c-white)'];
export function Confetti(){
 const reduce=useReducedMotion();
 const bits=useMemo(()=>Array.from({length:70},(_,i)=>({x:Math.random()*100,d:Math.random()*.6,s:6+Math.random()*8,r:Math.random()*720,c:COLORS[i%5],t:2.2+Math.random()*1.5})),[]);
 if(reduce)return null;
 return(
  <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
   {bits.map((b,i)=><motion.span key={i} className="absolute top-0 rounded-sm" style={{left:`${b.x}%`,width:b.s,height:b.s*1.6,background:b.c}}
    initial={{y:-40,rotate:0,opacity:1}} animate={{y:'105vh',rotate:b.r,opacity:[1,1,0]}} transition={{duration:b.t,delay:b.d,ease:'easeIn'}}/>)}
  </div>
 );
}
