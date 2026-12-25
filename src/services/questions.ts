/** API client for /api/questions (the question bank; read-only). */
import type {Question} from '../types';

export interface QuestionQuery{
 category?:string;
 difficulty?:string;
 /** Ask for a random sample of this many questions (1..50). */
 count?:number;
 /** Inline the base64 picture on questions that have one. */
 withImages?:boolean;
}

export interface QuestionsResponse{
 total:number;
 count:number;
 items:Question[];
}

function toQuery(query:QuestionQuery){
 const params=new URLSearchParams();
 if(query.category)params.set('category',query.category);
 if(query.difficulty)params.set('difficulty',query.difficulty);
 if(query.count!==undefined)params.set('count',String(query.count));
 if(query.withImages)params.set('withImages','1');
 const qs=params.toString();
 return qs?`?${qs}`:'';
}

async function request<T>(url:string):Promise<T>{
 let res:Response;
 try{res=await fetch(url,{credentials:'same-origin'})}
 catch{throw new Error('Questions request failed. Check your connection and try again.')}
 let data:unknown=null;
 try{data=await res.json()}catch{/* empty or non-JSON body */}
 if(!res.ok){
  const body=(data&&typeof data==='object'?data:{}) as {message?:unknown};
  throw new Error(typeof body.message==='string'?body.message:'Could not load the questions. Try again.');
 }
 return data as T;
}

export const questionsApi={
 list:(query:QuestionQuery={})=>request<QuestionsResponse>(`/api/questions${toQuery(query)}`),
};
