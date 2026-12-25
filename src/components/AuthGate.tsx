import {useState} from 'react';
import type {FormEvent,InputHTMLAttributes} from 'react';
import {motion} from 'framer-motion';
import {Btn,Logo} from './ui';
import {useAuth} from '../store/authStore';

const USER_RE=/^[A-Za-z0-9_]{3,20}$/;
const MAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
type Mode='up'|'in';

const Field=({label,error,...p}:InputHTMLAttributes<HTMLInputElement>&{label:string;error?:string})=>(
 <label className="block">
  <span className="font-bold">{label}</span>
  <input {...p} aria-invalid={!!error} className={`mt-1 w-full rounded-2xl border-2 bg-white px-4 py-4 text-lg outline-none focus:border-ink ${error?'border-coral':'border-ink/20'}`}/>
  {error&&<span role="alert" className="mt-2 inline-block rounded-lg bg-coral/25 px-2 py-1 text-sm font-bold">{error}</span>}
 </label>
);

export default function AuthGate(){
 const {busy,error,signUp,logIn,clearError}=useAuth();
 const [mode,setMode]=useState<Mode>('up');
 const [username,setUsername]=useState(''),[email,setEmail]=useState('');
 const [local,setLocal]=useState<{username?:string;email?:string}>({});
 const switchTo=(m:Mode)=>{setMode(m);setLocal({});clearError()};
 const submit=(e:FormEvent)=>{
  e.preventDefault();
  const u=username.trim(),m=email.trim().toLowerCase(),errs:{username?:string;email?:string}={};
  if(!USER_RE.test(u))errs.username='Use 3 to 20 letters, numbers or underscores.';
  if(mode==='up'&&!MAIL_RE.test(m))errs.email='Enter a valid email address.';
  setLocal(errs);clearError();
  if(errs.username||errs.email)return;
  if(mode==='up')signUp({username:u,email:m});else logIn(u);
 };
 const uErr=local.username??(error?.field==='username'?error.message:undefined);
 const eErr=local.email??(error?.field==='email'?error.message:undefined);
 return(
  <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 p-5">
   <motion.div role="dialog" aria-modal="true" aria-labelledby="auth-title" initial={{opacity:0,scale:.9,y:20}} animate={{opacity:1,scale:1,y:0}} transition={{type:'spring',damping:20,stiffness:260}} className="w-full max-w-md rounded-[2rem] bg-cream p-7 shadow-2xl">
    <Logo/>
    <h1 id="auth-title" className="mt-5 font-display text-4xl font-black leading-none tracking-tight">{mode==='up'?'Pick a username to start':'Welcome back'}</h1>
    <p className="mt-2 text-ink/70">{mode==='up'?'No phone number needed. Just a username and an email.':'Log in with the username you signed up with.'}</p>
    <div role="tablist" className="mt-5 grid grid-cols-2 rounded-full bg-white p-1.5">
     {([['up','Sign up'],['in','Log in']] as const).map(([m,l])=>(
      <button key={m} role="tab" type="button" aria-selected={mode===m} onClick={()=>switchTo(m)} className={`cursor-pointer rounded-full py-3 font-bold transition ${mode===m?'bg-ink text-cream':''}`}>{l}</button>
     ))}
    </div>
    <form onSubmit={submit} noValidate className="mt-5 space-y-4">
     <Field label="Username" value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" autoFocus maxLength={20} error={uErr}/>
     {mode==='up'&&<Field label="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" error={eErr}/>}
     {error?.field==='form'&&<p role="alert" className="rounded-lg bg-coral/25 px-3 py-2 font-bold">{error.message}</p>}
     <Btn type="submit" disabled={busy} className="w-full">{busy?'Please wait…':mode==='up'?'Create account':'Log in'}</Btn>
    </form>
   </motion.div>
  </div>
 );
}
