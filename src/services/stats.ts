/** API client for /api/stats/* (the server cookie identifies the player). */

export interface ServerPeriodStats{
 score:number;highestScore:number;gamesPlayed:number;correctAnswers:number;questionsAnswered:number;
 bestStreak:number;perfectSevens:number;accuracy:number;averageScore:number;updatedAt:string|null;
}

export interface ServerStats{
 stats:{daily:ServerPeriodStats;weekly:ServerPeriodStats;all_time:ServerPeriodStats};
 currentMatch:{score:number;questionsAttempted:number[];correctAnswers:number[]};
 achievements:string[];
 newlyUnlocked?:string[];
}

async function request<T>(url:string,init?:RequestInit):Promise<T>{
 let res:Response;
 try{res=await fetch(url,{credentials:'same-origin',...init})}
 catch{throw new Error('Stats request failed. Check your connection and try again.')}
 let data:unknown=null;
 try{data=await res.json()}catch{/* empty or non-JSON body */}
 if(!res.ok){
  const body=(data&&typeof data==='object'?data:{}) as {message?:unknown};
  throw new Error(typeof body.message==='string'?body.message:'Could not update your stats. Try again.');
 }
 return data as T;
}

const jsonPost=<T>(url:string,body?:unknown)=>request<T>(url,{
 method:'POST',
 headers:{'Content-Type':'application/json'},
 body:body===undefined?undefined:JSON.stringify(body),
});

export const statsApi={
 getStats:()=>request<ServerStats>('/api/stats'),
 startMatch:()=>jsonPost<{ok:boolean}>('/api/stats/start'),
 recordAnswer:(questionId:string,correct:boolean,ms:number)=>
  jsonPost<{ok:boolean;points:number}>('/api/stats/answer',{questionId,correct,ms}),
 finishMatch:(bestStreak:number)=>jsonPost<ServerStats>('/api/stats/finish',{bestStreak}),
};
