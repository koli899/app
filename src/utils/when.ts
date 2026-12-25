const DAY=86400000;

/** Friendly timestamp for an activity row: "Today, 14:32", "Yesterday, 09:10", "12 Mar, 20:05". */
export function when(ts:number):string{
 const d=new Date(ts);
 const now=new Date();
 const startOfToday=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
 const time=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
 if(ts>=startOfToday)return `Today, ${time}`;
 if(ts>=startOfToday-DAY)return `Yesterday, ${time}`;
 return `${d.toLocaleDateString([],{day:'numeric',month:'short'})}, ${time}`;
}
