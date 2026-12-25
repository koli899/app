/** API client for /api/badges (players can only read badges). */

export type BadgeMetric='games_played'|'highest_score'|'best_streak'|'perfect_sevens'|'accuracy';

export interface BadgeView{
 id:string;name:string;description:string;emoji:string;metric:BadgeMetric;
 threshold:number;minGames:number;unlocked:boolean;unlockedAt:string|null;
}

async function request<T>(url:string):Promise<T>{
 let res:Response;
 try{res=await fetch(url,{credentials:'same-origin'})}
 catch{throw new Error('Badges request failed. Check your connection and try again.')}
 let data:unknown=null;
 try{data=await res.json()}catch{/* empty or non-JSON body */}
 if(!res.ok){
  const body=(data&&typeof data==='object'?data:{}) as {message?:unknown};
  throw new Error(typeof body.message==='string'?body.message:'Could not load badges. Try again.');
 }
 return data as T;
}

export const badgesApi={
 getBadges:()=>request<{badges:BadgeView[]}>('/api/badges').then(data=>data.badges),
};
