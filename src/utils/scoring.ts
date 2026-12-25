/** All scoring knobs live here. Tiers are checked in order: first with ms < maxMs wins. */
export const QUESTIONS_PER_GAME=7;
export const QUESTION_MS=5000;
export const TIERS=[{maxMs:1000,points:1000},{maxMs:2000,points:900},{maxMs:3000,points:800},{maxMs:4000,points:700},{maxMs:5000,points:500}];
export const MAX_SCORE=QUESTIONS_PER_GAME*TIERS[0].points;
export const pointsFor=(ms:number,correct:boolean)=>correct?(TIERS.find(t=>ms<t.maxMs)?.points??0):0;
export const rankFor=(s:number)=>s>=6500?'Quiz legend':s>=5000?'Brain blitzer':s>=3000?'Quick thinker':s>=1000?'Warming up':'Fresh start';
