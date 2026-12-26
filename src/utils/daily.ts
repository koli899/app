/**
 * Daily challenge rules shared by the player UI, the Vault and the server.
 * A challenge is one calendar day (server local time), holds a theme and
 * exactly seven questions, and each player gets one attempt per day.
 */
export const DAILY_QUESTION_COUNT=7;
/** The Vault schedules today plus the next seven days. */
export const DAILY_SCHEDULE_DAYS=8;
export const DAILY_PATH='/daily';
export const DAILY_PLAY_PATH='/daily/play';
export const DAILY_RESULTS_PATH='/daily/results';
export const DAILY_THEME_MIN=3;
export const DAILY_THEME_MAX=80;
/** Best possible daily score: seven questions, 1,000 points each. */
export const DAILY_MAX_SCORE=DAILY_QUESTION_COUNT*1000;

/** A local calendar key like 2026-12-26 (never UTC, so "today" matches the server clock). */
export function dateKey(date:Date):string{
 const year=date.getFullYear();
 const month=String(date.getMonth()+1).padStart(2,'0');
 const day=String(date.getDate()).padStart(2,'0');
 return `${year}-${month}-${day}`;
}

export function todayKey(now=new Date()):string{
 return dateKey(now);
}

/** Parses a key into a local midnight Date, or null when the key is not a real date. */
function parseDateKey(value:string):Date|null{
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
 if(!match)return null;
 const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
 const date=new Date(year,month-1,day);
 if(date.getFullYear()!==year||date.getMonth()!==month-1||date.getDate()!==day)return null;
 return date;
}

export function isValidDateKey(value:string):boolean{
 return parseDateKey(value)!==null;
}

export function addDays(value:string,days:number):string{
 const date=parseDateKey(value);
 if(!date)return value;
 date.setDate(date.getDate()+days);
 return dateKey(date);
}

/** Today plus the next `days-1` days, as calendar keys. */
export function dailyDateKeys(now=new Date(),days=DAILY_SCHEDULE_DAYS):string[]{
 const start=todayKey(now);
 return Array.from({length:days},(_,index)=>addDays(start,index));
}

export interface DailyWindow{from:string;to:string;keys:string[]}

export function dailyWindow(now=new Date(),days=DAILY_SCHEDULE_DAYS):DailyWindow{
 const keys=dailyDateKeys(now,days);
 return{from:keys[0],to:keys[keys.length-1],keys};
}

/** e.g. "Sat, 26 Dec". */
export function formatDateKey(value:string):string{
 const date=parseDateKey(value);
 if(!date)return value;
 return date.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});
}

/** ISO instant when the current challenge day rolls over (server local midnight). */
export function nextMidnightIso(now=new Date()):string{
 const end=new Date(now);
 end.setHours(24,0,0,0);
 return end.toISOString();
}

/** hh:mm:ss until the next midnight, for the daily challenge countdown. */
export function formatMidnightCountdown(totalSeconds:number):string{
 const seconds=Math.max(0,Math.floor(totalSeconds));
 const hours=Math.floor(seconds/3600);
 const minutes=Math.floor(seconds/60)%60;
 const rest=seconds%60;
 return `${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(rest).padStart(2,'0')}`;
}
