/** API client for /api/leaderboard (read-only; the server cookie identifies the player). */

export type LeaderboardPeriod='daily'|'weekly'|'all_time';

export interface LeaderboardEntry{
 rank:number;userId:string;username:string;avatar:string|null;
 score:number;highestScore:number;gamesPlayed:number;bestStreak:number;accuracy:number;isMe:boolean;
}

export interface LeaderboardView{
 period:LeaderboardPeriod;limit:number;resetsAt:string|null;
 top:LeaderboardEntry[];me:LeaderboardEntry|null;
}

async function request<T>(url:string):Promise<T>{
 let res:Response;
 try{res=await fetch(url,{credentials:'same-origin'})}
 catch{throw new Error('Leaderboard request failed. Check your connection and try again.')}
 let data:unknown=null;
 try{data=await res.json()}catch{/* empty or non-JSON body */}
 if(!res.ok){
  const body=(data&&typeof data==='object'?data:{}) as {message?:unknown};
  throw new Error(typeof body.message==='string'?body.message:'Could not load the leaderboard. Try again.');
 }
 return data as T;
}

export const leaderboardApi={
 get:(period:LeaderboardPeriod)=>request<LeaderboardView>(`/api/leaderboard?period=${period}`),
};
