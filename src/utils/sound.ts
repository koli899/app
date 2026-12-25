let ctx:AudioContext|undefined;
let muted=false;
try{muted=localStorage.getItem('gkb-muted')==='1'}catch{/* ignore */}
export const isMuted=()=>muted;
export const setMuted=(m:boolean)=>{muted=m;try{localStorage.setItem('gkb-muted',m?'1':'0')}catch{/* ignore */}};
const tone=(f:number,d=.12,at=0,type:OscillatorType='sine')=>{
 if(muted)return;
 ctx??=new AudioContext();ctx.resume();
 const t=ctx.currentTime+at,o=ctx.createOscillator(),g=ctx.createGain();
 o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
 o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+d);
};
export const sfx={
 right:()=>{tone(660,.1);tone(880,.16,.09)},
 wrong:()=>tone(160,.28,0,'sawtooth'),
 win:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.22,i*.1)),
};
