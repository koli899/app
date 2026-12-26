import {MAX_SCORE,QUESTIONS_PER_GAME} from './scoring';
/** Public link to the game on whatever origin serves it (localhost in dev, the deployment in production). */
export const challengeUrl=(score:number)=>{
 const base=typeof window==='undefined'?'':window.location.origin;
 return `${base}/?score=${score}`;
};
export const shareText=(score:number)=>`I scored ${score.toLocaleString()} / ${MAX_SCORE.toLocaleString()} on BrainRot ⚡ Can you beat me?`;
export async function nativeShare(text:string,url:string){
 if(!navigator.share)return false;
 try{await navigator.share({title:'BrainRot',text,url})}catch{/* user cancelled */}
 return true;
}
export const whatsapp=(text:string,url:string)=>window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,'_blank','noopener');
export const copyLink=async(url:string)=>{try{await navigator.clipboard.writeText(url);return true}catch{return false}};
/** 1080x1920 story-sized PNG result card. */
export function downloadCard(score:number,correct:number,rank:string){
 const c=document.createElement('canvas');c.width=1080;c.height=1920;
 const x=c.getContext('2d')!;
 x.fillStyle='#F5F0E6';x.fillRect(0,0,1080,1920);
 x.fillStyle='#C7F36B';x.beginPath();x.arc(920,260,330,0,7);x.fill();
 x.fillStyle='#A99BF5';x.beginPath();x.arc(80,1700,300,0,7);x.fill();
 x.fillStyle='#FF795E';x.beginPath();x.arc(930,1500,110,0,7);x.fill();
 x.fillStyle='#24251F';x.font='800 84px system-ui,sans-serif';x.fillText('BrainRot ⚡',80,190);
 x.font='700 64px system-ui,sans-serif';x.fillText(rank,80,800);
 x.font='800 250px system-ui,sans-serif';x.fillText(score.toLocaleString(),70,1050);
 x.font='600 56px system-ui,sans-serif';x.fillText(`out of ${MAX_SCORE.toLocaleString()}, ${correct}/${QUESTIONS_PER_GAME} correct`,80,1140);
 x.font='800 72px system-ui,sans-serif';x.fillText('Think you can beat me?',80,1400);
 const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download=`brainrot-${score}.png`;a.click();
}
