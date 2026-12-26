import {create} from 'zustand';
import type {User} from '../types';
import {AuthError,authApi} from '../services/auth';
import {statsApi} from '../services/stats';
import {applyServerStats,clearStatsFor} from '../utils/storage';
import {setUser as cacheUser} from '../utils/session';
import {useGame} from './gameStore';
import {useCandlesStore} from './candleStore';

interface A{
 user:User|null;loading:boolean;busy:boolean;error:{field:string;message:string}|null;
 checkSession:()=>Promise<void>;
 completeProfile:(username:string,avatar:string)=>Promise<void>;
 logOut:()=>void;
 deleteAccount:()=>Promise<void>;
 clearError:()=>void;
}

const toError=(e:unknown)=>e instanceof AuthError?{field:e.field,message:e.message}:{field:'form',message:'Something went wrong. Check your connection and try again.'};

/** Wipes the cached session and any in-progress game/candle state. */
function resetLocalSession(){
 cacheUser(null);
 useGame.setState({status:'idle',error:null,questions:[],index:0,answers:[],score:0,streak:0,bestStreak:0,prevBest:0});
 useCandlesStore.getState().reset();
}

export const useAuth=create<A>((set,get)=>({
 // `loading` stays true until the server session has been checked (see App.tsx).
 user:null,loading:true,busy:false,error:null,
 checkSession:async()=>{
  try{
   const user=await authApi.getSession();
   cacheUser(user);
   // Sync the server stats into the local cache before pages render.
   if(user){
    try{applyServerStats((await statsApi.getStats()).stats.all_time)}catch{/* keep cached stats */}
   }
   set({user,loading:false});
  }catch{set({loading:false})}
 },
 completeProfile:async(username,avatar)=>{
  set({busy:true,error:null});
  try{
   const user=await authApi.completeProfile(username,avatar);
   cacheUser(user);
   // The server is the source of truth: refresh totals so a reused username never shows stale local stats.
   try{applyServerStats((await statsApi.getStats()).stats.all_time)}catch{/* keep cached stats */}
   set({user,busy:false});
  }
  catch(e){set({busy:false,error:toError(e)})}
 },
 logOut:()=>{
  void authApi.logOut();
  resetLocalSession();
  set({user:null,error:null});
 },
 deleteAccount:async()=>{
  set({busy:true,error:null});
  try{
   await authApi.deleteAccount();
   const username=get().user?.username;
   if(username)clearStatsFor(username);
   resetLocalSession();
   set({user:null,busy:false,error:null});
  }catch(e){set({busy:false,error:toError(e)})}
 },
 clearError:()=>set({error:null}),
}));
