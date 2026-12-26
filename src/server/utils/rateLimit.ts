import {incrementCounter} from './cache';

export interface RateLimitResult{allowed:boolean;retryAfterSeconds:number;count:number}

/** Fixed-window limiter: at most `max` hits per `windowSeconds` for `id` in `bucket`. */
export async function rateLimit(bucket:string,id:string,max:number,windowSeconds:number):Promise<RateLimitResult>{
 const count=await incrementCounter(`gkb:v1:rl:${bucket}:${id}`,windowSeconds);
 const allowed=count<=max;
 return{allowed,retryAfterSeconds:allowed?0:windowSeconds,count};
}
