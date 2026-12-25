import {create} from 'zustand';
import type {User} from '../types';
import {AuthError,authApi} from '../services/auth';
import {getUser,setUser} from '../utils/session';
import {useGame} from './gameStore';

interface A{user:User|null;busy:boolean;error:{field:string;message:string}|null;
 signUp:(u:User)=>Promise<void>;logIn:(username:string)=>Promise<void>;logOut:()=>void;clearError:()=>void}

export const useAuth=create<A>(set=>{
 const run=async(fn:()=>Promise<User>)=>{
  set({busy:true,error:null});
  try{const user=await fn();setUser(user);set({user,busy:false})}
  catch(e){set({busy:false,error:e instanceof AuthError?{field:e.field,message:e.message}:{field:'form',message:'Something went wrong. Check your connection and try again.'}})}
 };
 return{
  user:getUser(),busy:false,error:null,
  signUp:u=>run(()=>authApi.signUp(u)),
  logIn:n=>run(()=>authApi.logIn(n)),
  logOut:()=>{
   authApi.logOut();setUser(null);
   useGame.setState({status:'idle',questions:[],index:0,answers:[],score:0,streak:0,bestStreak:0,prevBest:0});
   set({user:null,error:null});
  },
  clearError:()=>set({error:null}),
 };
});
