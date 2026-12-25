import type {User} from '../types';
import board from '../data/leaderboard.json';

/** Implement this against your backend, then point `authApi` at it. Throw AuthError for expected failures. */
export interface AuthApi{signUp(u:User):Promise<User>;logIn(username:string):Promise<User>;logOut():Promise<void>}
export class AuthError extends Error{
 constructor(public field:'username'|'email'|'form',message:string){super(message)}
}

// Mock backend: users live in this browser's localStorage, so uniqueness is only enforced per device.
const KEY='gkb-users';
const read=():User[]=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return[]}};
const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();
const wait=()=>new Promise(r=>setTimeout(r,350));

export const localAuth:AuthApi={
 async signUp(u){
  await wait();
  const users=read();
  if(users.some(x=>same(x.username,u.username))||board.some(p=>same(p.n,u.username)))throw new AuthError('username','That username is taken. Try another one.');
  if(users.some(x=>same(x.email,u.email)))throw new AuthError('email','That email is already registered. Log in with your username instead.');
  try{localStorage.setItem(KEY,JSON.stringify([...users,u]))}catch{throw new AuthError('form','Could not save your account on this device.')}
  return u;
 },
 async logIn(username){
  await wait();
  const u=read().find(x=>same(x.username,username));
  if(!u)throw new AuthError('username','No account with that username. Sign up instead.');
  return u;
 },
 async logOut(){},
};
export const authApi:AuthApi=localAuth;
