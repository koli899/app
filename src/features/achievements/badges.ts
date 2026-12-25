import type {Stats} from '../../types';
const acc=(s:Stats)=>s.answered?s.correct/s.answered:0;
export const BADGES=[
 {id:'first',emoji:'⚡',name:'First blitz',desc:'Finish your first game',test:(s:Stats)=>s.games>=1},
 {id:'p7',emoji:'🏆',name:'Perfect 7',desc:'Answer all 7 correctly',test:(s:Stats)=>s.perfects>=1},
 {id:'streak',emoji:'🔥',name:'Hot streak',desc:'Get 5 correct in a row',test:(s:Stats)=>s.bestStreak>=5},
 {id:'shot',emoji:'🎯',name:'Sharpshooter',desc:'Score 5,000 or more',test:(s:Stats)=>s.best>=5000},
 {id:'reg',emoji:'🎒',name:'Regular',desc:'Play 10 games',test:(s:Stats)=>s.games>=10},
 {id:'sage',emoji:'🧠',name:'Know-it-all',desc:'80% accuracy over 3+ games',test:(s:Stats)=>s.games>=3&&acc(s)>=.8},
];
