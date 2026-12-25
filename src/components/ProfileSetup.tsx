import {useState} from 'react';
import type {FormEvent} from 'react';
import {motion} from 'framer-motion';
import {Btn,LogoLockup} from './ui';
import {Field} from './Field';
import {useAuth} from '../store/authStore';
import {AVATARS,USER_RE} from '../utils/profile';

/** In-game popup shown after Google sign-up until the player has picked a username and avatar. */
export default function ProfileSetup(){
 const {user,busy,error,completeProfile,logOut,clearError}=useAuth();
 const [username,setUsername]=useState('');
 const [avatar,setAvatar]=useState('');
 const [local,setLocal]=useState<{username?:string;avatar?:string}>({});
 if(!user)return null;

 const submit=(e:FormEvent)=>{
  e.preventDefault();
  const u=username.trim(),errs:{username?:string;avatar?:string}={};
  if(!USER_RE.test(u))errs.username='Use 3 to 20 letters, numbers or underscores.';
  if(!avatar)errs.avatar='Pick an avatar to continue.';
  setLocal(errs);clearError();
  if(errs.username||errs.avatar)return;
  void completeProfile(u,avatar);
 };

 const uErr=local.username??(error?.field==='username'?error.message:undefined);
 const aErr=local.avatar??(error?.field==='avatar'?error.message:undefined);

 return(
  <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 p-5">
   <motion.div role="dialog" aria-modal="true" aria-labelledby="setup-title" initial={{opacity:0,scale:.9,y:20}} animate={{opacity:1,scale:1,y:0}} transition={{type:'spring',damping:20,stiffness:260}} className="my-auto w-full max-w-md rounded-[2rem] bg-cream p-7 shadow-2xl">
    <LogoLockup className="h-28 sm:h-32"/>
    <h1 id="setup-title" className="mt-5 font-display text-4xl font-black leading-none tracking-tight">Set up your player</h1>
    <p className="mt-2 break-all text-ink/70">Signed in as {user.email}. Pick a username and an avatar for the leaderboard.</p>
    <form onSubmit={submit} noValidate className="mt-5 space-y-4">
     <Field label="Username" value={username} onChange={e=>{setUsername(e.target.value);setLocal(l=>({...l,username:undefined}));clearError();}} autoComplete="username" autoCapitalize="none" autoFocus maxLength={20} error={uErr}/>
     <div>
      <span className="font-bold">Avatar</span>
      <div role="group" aria-label="Avatar" className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
       {AVATARS.map(a=>{
        const on=avatar===a.emoji;
        return(
         <button key={a.emoji} type="button" aria-label={`${a.name} avatar`} aria-pressed={on} onClick={()=>{setAvatar(a.emoji);setLocal(l=>({...l,avatar:undefined}));clearError();}} className={`grid aspect-square w-full min-h-12 cursor-pointer place-items-center rounded-2xl border-2 text-3xl transition ${on?'border-ink bg-lime':'border-ink/15 bg-white hover:bg-cream'}`}>{a.emoji}</button>
        );
       })}
      </div>
      {aErr&&<span role="alert" className="mt-2 inline-block rounded-lg bg-coral/25 px-2 py-1 text-sm font-bold">{aErr}</span>}
     </div>
     {error?.field==='form'&&<p role="alert" className="rounded-lg bg-coral/25 px-3 py-2 font-bold">{error.message}</p>}
     <Btn type="submit" disabled={busy} className="w-full">{busy?'Saving…':'Start playing'}</Btn>
    </form>
    <button type="button" onClick={logOut} className="mx-auto mt-4 block cursor-pointer font-bold underline underline-offset-4">Use another account</button>
   </motion.div>
  </div>
 );
}
