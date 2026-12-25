import type {User} from '../types';
const K='gkb-session';
/** Cached copy of the signed-in user for leaderboard/stats helpers. The server session cookie is the source of truth. */
export const getUser=():User|null=>{try{return JSON.parse(localStorage.getItem(K)||'null')}catch{return null}};
export const setUser=(u:User|null)=>{try{if(u)localStorage.setItem(K,JSON.stringify(u));else localStorage.removeItem(K)}catch{/* storage unavailable */}};
