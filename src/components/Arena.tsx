import {useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';

/**
 * Ambient backdrop for the question screen that keeps a little of the game
 * playing behind the quiz: answer chips (A/B/C/D) fall down in lanes and, as
 * each reaches the answer line, it flashes lime (right) or coral (wrong) with
 * a spark burst — like an endless rapid-fire round. Drawn on a canvas, portaled
 * to <body> at z-index -10 so it sits behind the content. Decorative, hidden
 * from assistive tech, and it settles on a single still frame under reduced
 * motion.
 */

const PALETTE=['#FF1478','#FF795E','#A99BF5','#C7F36B','#A020F0','#FFD500'];
const RIGHT='#C7F36B';
const WRONG='#FF795E';
const LETTERS=['A','B','C','D'];
const TAU=Math.PI*2;
const rand=(a:number,b:number)=>a+Math.random()*(b-a);
const pick=<T,>(a:T[])=>a[(Math.random()*a.length)|0];

type Chip={x:number,y:number,size:number,letter:string,color:string,speed:number,rot:number,sway:number,phase:number,flash:number,flashColor:string};
type Spark={x:number,y:number,vx:number;vy:number,r:number,life:number,maxLife:number,color:string};
type Bolt={x:number,y:number,len:number,life:number,maxLife:number,flake:number};

function roundRect(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){
 ctx.beginPath();
 ctx.moveTo(x+r,y);
 ctx.arcTo(x+w,y,x+w,y+h,r);
 ctx.arcTo(x+w,y+h,x,y+h,r);
 ctx.arcTo(x,y+h,x,y,r);
 ctx.arcTo(x,y,x+w,y,r);
 ctx.closePath();
}

export default function Arena({hot=false}:{hot?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null);
 const hotRef=useRef(hot);
 useEffect(()=>{hotRef.current=hot},[hot]);

 useEffect(()=>{
  const canvas=ref.current;
  if(!canvas)return;
  const context=canvas.getContext('2d');
  if(!context)return;
  const ctx=context;

  const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  let w=0,h=0;

  let chips:Chip[]=[],sparks:Spark[]=[],bolts:Bolt[]=[];
  let nextBolt=1.4;

  const makeChip=(laneX:number,fromTop:boolean):Chip=>({
   x:laneX,y:fromTop?-rand(40,260):rand(0,h),
   size:rand(46,72),letter:pick(LETTERS),color:pick(PALETTE),
   speed:rand(16,34),rot:rand(-0.35,0.35),sway:rand(6,20),phase:rand(0,TAU),
   flash:-1,flashColor:RIGHT,
  });

  const seed=()=>{
   const lanes=Math.min(5,Math.max(3,Math.floor(w/260)));
   const perLane=w<h?2:2;
   const gap=w/lanes;
   chips=[];
   for(let l=0;l<lanes;l++){
    const laneX=gap*(l+0.5);
    for(let i=0;i<perLane;i++)chips.push(makeChip(laneX,false));
   }
   sparks=[];
   bolts=[];
   nextBolt=1.4;
  };

  const resize=()=>{
   w=window.innerWidth;h=window.innerHeight;
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
   canvas.style.width=w+'px';canvas.style.height=h+'px';
   ctx.setTransform(dpr,0,0,dpr,0,0);
   seed();
  };
  resize();
  window.addEventListener('resize',resize);

  const burst=(x:number,y:number,color:string,n:number)=>{
   for(let i=0;i<n;i++){
    const a=rand(0,TAU),sp=rand(40,150);
    sparks.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-40,r:rand(1.4,3),life:rand(0.45,0.8),maxLife:0.8,color});
   }
  };

  const drawChip=(c:Chip,dark:boolean)=>{
   const flashK=c.flash>0?Math.min(1,c.flash/0.45):0;
   const color=flashK>0?c.flashColor:c.color;
   const pop=1+flashK*0.18;
   const s=c.size*pop;
   ctx.save();
   ctx.translate(c.x+Math.sin(c.phase)*c.sway,c.y);
   ctx.rotate(c.rot);
   ctx.globalAlpha=(dark?0.4:0.28)+flashK*0.5;
   ctx.lineWidth=3;
   ctx.strokeStyle=color;
   roundRect(ctx,-s/2,-s/2,s,s,s*0.3);
   ctx.stroke();
   if(flashK>0){
    ctx.globalAlpha=(dark?0.22:0.16)*flashK;
    ctx.fillStyle=color;
    ctx.fill();
   }
   ctx.globalAlpha=(dark?0.6:0.4)+flashK*0.4;
   ctx.fillStyle=color;
   ctx.font=`900 ${Math.round(s*0.46)}px ui-sans-serif, system-ui, sans-serif`;
   ctx.textAlign='center';
   ctx.textBaseline='middle';
   ctx.fillText(c.letter,0,s*0.05);
   ctx.restore();
  };

  const render=(dt:number,now:number)=>{
   const dark=document.documentElement.classList.contains('dark');
   ctx.clearRect(0,0,w,h);
   const answerLine=h*0.64;

   // the answer zone: a faint line the chips flash as they reach it
   const lg=ctx.createLinearGradient(0,0,w,0);
   lg.addColorStop(0,'rgba(169,155,245,0)');
   lg.addColorStop(0.5,dark?'rgba(169,155,245,.18)':'rgba(36,37,31,.10)');
   lg.addColorStop(1,'rgba(169,155,245,0)');
   ctx.fillStyle=lg;
   ctx.fillRect(0,answerLine-1,w,2);

   // drifting sparks (fireworks from answered chips)
   sparks=sparks.filter(sp=>{
    sp.life-=dt;
    if(sp.life<=0)return false;
    sp.vy+=180*dt;
    sp.x+=sp.vx*dt;sp.y+=sp.vy*dt;
    ctx.globalAlpha=(dark?0.55:0.4)*(sp.life/sp.maxLife);
    ctx.fillStyle=sp.color;
    ctx.beginPath();ctx.arc(sp.x,sp.y,sp.r,0,TAU);ctx.fill();
    return true;
   });
   ctx.globalAlpha=1;

   // answer chips falling in lanes, flashing as they hit the answer line
   for(const c of chips){
    c.phase+=dt;
    c.y+=c.speed*dt;

    if(c.flash>0)c.flash-=dt;
    if(c.flash<0&&c.y>answerLine){
     c.flash=0.45;
     c.flashColor=Math.random()<0.5?RIGHT:WRONG;
     burst(c.x+Math.sin(c.phase)*c.sway,c.y,c.flashColor,7);
    }
    drawChip(c,dark);

    if(c.y-c.size/2>h+20){
     const laneX=c.x;
     Object.assign(c,makeChip(laneX,true));
    }
   }

   // occasional lightning zap
   nextBolt-=dt;
   if(nextBolt<=0&&bolts.length<2){
    nextBolt=rand(2.6,4.4);
    bolts.push({x:rand(w*0.12,w*0.88),y:rand(h*0.12,h*0.5),len:rand(60,110),life:0.5,maxLife:0.5,flake:rand(0,TAU)});
   }
   bolts=bolts.filter(b=>{
    b.life-=dt;
    if(b.life<=0)return false;
    const a=Math.sin((b.life/b.maxLife)*Math.PI);
    ctx.save();
    ctx.globalAlpha=(dark?0.8:0.55)*a;
    ctx.strokeStyle='#FFD500';ctx.lineWidth=3;ctx.lineJoin='round';
    ctx.shadowColor='#FFD500';ctx.shadowBlur=12;
    ctx.beginPath();
    const seg=5;let px=b.x,py=b.y;
    ctx.moveTo(px,py);
    for(let i=1;i<=seg;i++){
     const f=i/seg;
     px=b.x+Math.sin(b.flake+f*3)*14*f;
     py=b.y+b.len*f;
     ctx.lineTo(px,py);
    }
    ctx.stroke();
    ctx.restore();
    return true;
   });

   // urgency wash in the last couple of seconds
   if(hotRef.current){
    const pulse=0.5+0.5*Math.sin(now/260);
    const g=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*0.25,w/2,h/2,Math.max(w,h)*0.62);
    g.addColorStop(0,'rgba(255,121,94,0)');
    g.addColorStop(1,`rgba(255,121,94,${0.22*pulse})`);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
   }
  };

  let raf=0;
  let last=performance.now();
  const frame=(now:number)=>{
   const dt=Math.min(0.05,(now-last)/1000);
   last=now;
   render(dt,now);
   raf=requestAnimationFrame(frame);
  };

  if(reduced){
   const dark=document.documentElement.classList.contains('dark');
   ctx.clearRect(0,0,w,h);
   for(const c of chips)drawChip(c,dark);
  }else{
   raf=requestAnimationFrame(frame);
  }

  return()=>{
   cancelAnimationFrame(raf);
   window.removeEventListener('resize',resize);
  };
 },[]);

 if(typeof document==='undefined')return null;
 return createPortal(
  <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10"/>,
  document.body,
 );
}
