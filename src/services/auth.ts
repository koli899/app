import type {User} from '../types';

export type AuthField='username'|'avatar'|'email'|'form';
export class AuthError extends Error{
 constructor(public field:AuthField,message:string){super(message)}
}

/** API client for /api/auth/* (Google OAuth handles sign-up and login; the server owns the session cookie). */
export interface AuthApi{
 getSession():Promise<User|null>;
 completeProfile(username:string,avatar:string):Promise<User>;
 logOut():Promise<void>;
 deleteAccount():Promise<void>;
}

interface ApiUser{id:string;username:string;email:string;avatar:string}

const toUser=(u:ApiUser):User=>({id:u.id,username:u.username,email:u.email,avatar:u.avatar||undefined});

async function request<T>(url:string,init?:RequestInit):Promise<T>{
 let res:Response;
 try{res=await fetch(url,{credentials:'same-origin',...init})}
 catch{throw new AuthError('form','Something went wrong. Check your connection and try again.')}
 let data:unknown=null;
 try{data=await res.json()}catch{/* empty or non-JSON body */}
 if(!res.ok){
  const body=(data&&typeof data==='object'?data:{}) as {field?:unknown;message?:unknown};
  const field=(body.field==='username'||body.field==='avatar'||body.field==='email'||body.field==='form')?body.field:'form';
  throw new AuthError(field,typeof body.message==='string'?body.message:'Something went wrong. Try again.');
 }
 return data as T;
}

export const authApi:AuthApi={
 async getSession(){
  const data=await request<{user:ApiUser|null}>('/api/auth/me');
  return data.user?toUser(data.user):null;
 },
 async completeProfile(username,avatar){
  const data=await request<{user:ApiUser}>('/api/auth/setup',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({username,avatar}),
  });
  return toUser(data.user);
 },
 async logOut(){
  try{await fetch('/api/auth/logout',{method:'POST',credentials:'same-origin'})}catch{/* the local session is still cleared */}
 },
 async deleteAccount(){
  await request<{ok:boolean}>('/api/auth/delete',{method:'POST'});
 },
};
