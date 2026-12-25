import type {User} from '../types';
const K='gkb-session';
/** Client-side session. When the backend exists, store its token here instead. */
export const getUser=():User|null=>{try{return JSON.parse(localStorage.getItem(K)||'null')}catch{return null}};
export const setUser=(u:User|null)=>{try{if(u)localStorage.setItem(K,JSON.stringify(u));else localStorage.removeItem(K)}catch{/* storage unavailable */}};
