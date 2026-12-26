import type {UserStats} from '../db/schema';

/** Stats buckets shared by the stats and leaderboard controllers. */
export type StatsPeriod=UserStats['period'];
export const PERIODS:StatsPeriod[]=['daily','weekly','all_time'];

const KEYS:Record<string,StatsPeriod>={
 daily:'daily',weekly:'weekly',all_time:'all_time',
 d:'daily',w:'weekly',a:'all_time',
};

/** Normalises a query value ("daily", "d", ...) to a period, or null when unknown. */
export function parsePeriod(value:string|null|undefined):StatsPeriod|null{
 if(!value)return null;
 return KEYS[value.trim().toLowerCase()]??null;
}

/** Start of the current day (daily) or week (weekly, Monday 00:00) in server local time. */
export function periodStart(period:StatsPeriod,now:Date):Date|null{
 if(period==='all_time')return null;
 const d=new Date(now);
 d.setHours(0,0,0,0);
 if(period==='weekly'){
  const daysSinceMonday=(d.getDay()+6)%7;
  d.setDate(d.getDate()-daysSinceMonday);
 }
 return d;
}

/** When the current daily/weekly bucket rolls over, or null for all_time. */
export function periodEnd(period:StatsPeriod,now:Date):Date|null{
 const start=periodStart(period,now);
 if(!start)return null;
 const end=new Date(start);
 end.setDate(end.getDate()+(period==='weekly'?7:1));
 return end;
}
