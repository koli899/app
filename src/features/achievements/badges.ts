import type {Stats} from '../../types';

/**
 * The achievement catalog. Rules are plain predicates over the player's
 * all-time stats, so a badge lights up the moment its condition is met. Ids
 * match the seeded server badges where they overlap, so the two lists merge
 * without duplicates (see pages/Profile.tsx). `group` is only used to lay the
 * achievements page out in sections.
 */

export interface BadgeDef{
 id:string;emoji:string;name:string;desc:string;group:string;test:(s:Stats)=>boolean;
}

const acc=(s:Stats)=>s.answered?s.correct/s.answered:0;
const playedLate=(s:Stats)=>s.recent.some(r=>new Date(r.at).getHours()<5);

export const BADGES:BadgeDef[]=[
 // Getting started
 {id:'first',emoji:'⚡',name:'First rot',desc:'Finish your first rot',group:'Getting started',test:s=>s.games>=1},
 {id:'trio',emoji:'🎬',name:'Warmed up',desc:'Play 3 rots',group:'Getting started',test:s=>s.games>=3},
 {id:'reg',emoji:'🎒',name:'Rot regular',desc:'Play 10 rots',group:'Getting started',test:s=>s.games>=10},
 {id:'grinder',emoji:'🛠️',name:'Grinder',desc:'Play 25 rots',group:'Getting started',test:s=>s.games>=25},
 {id:'vet',emoji:'🎖️',name:'Rot veteran',desc:'Play 50 rots',group:'Getting started',test:s=>s.games>=50},
 {id:'hall',emoji:'🏛️',name:'Century club',desc:'Play 100 rots',group:'Getting started',test:s=>s.games>=100},
 // Streaks
 {id:'spark',emoji:'✨',name:'Spark',desc:'3 correct in a row',group:'Streaks',test:s=>s.bestStreak>=3},
 {id:'streak',emoji:'🔥',name:'Hot streak',desc:'5 correct in a row',group:'Streaks',test:s=>s.bestStreak>=5},
 {id:'lucky',emoji:'🍀',name:'Lucky seven',desc:'7 correct in a row',group:'Streaks',test:s=>s.bestStreak>=7},
 {id:'flow',emoji:'🌊',name:'In the flow',desc:'10 correct in a row',group:'Streaks',test:s=>s.bestStreak>=10},
 {id:'unchained',emoji:'🧨',name:'Unchained',desc:'15 correct in a row',group:'Streaks',test:s=>s.bestStreak>=15},
 // Perfect rounds
 {id:'p7',emoji:'🏆',name:'Perfect 7',desc:'Answer all 7 correctly',group:'Perfect rounds',test:s=>s.perfects>=1},
 {id:'p3',emoji:'🥇',name:'Triple perfect',desc:'Three perfect rots',group:'Perfect rounds',test:s=>s.perfects>=3},
 {id:'p10',emoji:'💠',name:'Flawless ten',desc:'Ten perfect rots',group:'Perfect rounds',test:s=>s.perfects>=10},
 // High scores
 {id:'warm',emoji:'🧊',name:'Warming up',desc:'Score 1,000 or more',group:'High scores',test:s=>s.best>=1000},
 {id:'quick',emoji:'⏩',name:'Quick thinker',desc:'Score 3,000 or more',group:'High scores',test:s=>s.best>=3000},
 {id:'shot',emoji:'🎯',name:'Sharpshooter',desc:'Score 5,000 or more',group:'High scores',test:s=>s.best>=5000},
 {id:'legend',emoji:'👑',name:'Rot legend',desc:'Score 6,500 or more',group:'High scores',test:s=>s.best>=6500},
 {id:'maxed',emoji:'💯',name:'Maxed out',desc:'Score the full 7,000',group:'High scores',test:s=>s.best>=7000},
 // Accuracy
 {id:'ontarget',emoji:'🎈',name:'On target',desc:'60% accuracy over 3+ rots',group:'Accuracy',test:s=>s.games>=3&&acc(s)>=.6},
 {id:'steady',emoji:'✋',name:'Steady hand',desc:'75% accuracy over 3+ rots',group:'Accuracy',test:s=>s.games>=3&&acc(s)>=.75},
 {id:'sage',emoji:'🧠',name:'Brainiac',desc:'80% accuracy over 3+ rots',group:'Accuracy',test:s=>s.games>=3&&acc(s)>=.8},
 {id:'owl',emoji:'🦉',name:'Sharp eye',desc:'90% accuracy over 5+ rots',group:'Accuracy',test:s=>s.games>=5&&acc(s)>=.9},
 // Total score
 {id:'rack',emoji:'💰',name:'Racking up',desc:'Score 10,000 in total',group:'Total score',test:s=>s.totalScore>=10000},
 {id:'roller',emoji:'🏦',name:'High roller',desc:'Score 50,000 in total',group:'Total score',test:s=>s.totalScore>=50000},
 {id:'tycoon',emoji:'🤑',name:'Tycoon',desc:'Score 100,000 in total',group:'Total score',test:s=>s.totalScore>=100000},
 // Volume
 {id:'half',emoji:'✅',name:'Half century',desc:'50 correct answers',group:'Volume',test:s=>s.correct>=50},
 {id:'teacher',emoji:'🎓',name:'Sharp student',desc:'100 correct answers',group:'Volume',test:s=>s.correct>=100},
 {id:'book',emoji:'📚',name:'Bookworm',desc:'Answer 200 questions',group:'Volume',test:s=>s.answered>=200},
 // Flavour
 {id:'nightowl',emoji:'🌙',name:'Night owl',desc:'Finish a rot after midnight',group:'Flavour',test:playedLate},
];
