import {useCallback,useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {Lock,LogOut,Mail,ShieldCheck} from 'lucide-react';
import {Blobs,Btn,Logo,ThemeBtn} from '../components/ui';
import {Field} from '../components/Field';
import {useCountdown} from '../features/vault/shared';
import {
 VAULT_OTP_LENGTH,VAULT_OTP_RESEND_SECONDS,VAULT_OTP_TTL_SECONDS,
} from '../utils/vault';
import {MAIL_RE} from '../utils/profile';
import {VaultError,vaultApi} from '../services/vault';
import OverviewSection from '../features/vault/OverviewSection';
import UsersSection from '../features/vault/UsersSection';
import QuestionsSection from '../features/vault/QuestionsSection';
import CandlesSection from '../features/vault/CandlesSection';
import LeaderboardSection from '../features/vault/LeaderboardSection';
import BadgesSection from '../features/vault/BadgesSection';
import DailySection from '../features/vault/DailySection';
import MailSection from '../features/vault/MailSection';
import DeletedAccountsSection from '../features/vault/DeletedAccountsSection';
import LogsSection from '../features/vault/LogsSection';

type Tab='overview'|'players'|'questions'|'daily'|'mail'|'candles'|'leaderboard'|'badges'|'deleted'|'logs';

const TABS:[Tab,string][]=[
 ['overview','Overview'],
 ['players','Players'],
 ['questions','Questions'],
 ['daily','Daily'],
 ['mail','Mail'],
 ['candles','Candles'],
 ['leaderboard','Leaderboard'],
 ['badges','Badges'],
 ['deleted','Deleted'],
 ['logs','Logs'],
];

export default function Vault(){
 return(
  <div className="min-h-dvh bg-cream text-ink">
   <Blobs/>
   <div className="fixed right-4 top-4 z-40 rounded-full bg-cream"><ThemeBtn/></div>
   <VaultAuth/>
  </div>
 );
}

function VaultAuth(){
 const [checking,setChecking]=useState(true);
 const [authed,setAuthed]=useState(false);
 const [sessionEmail,setSessionEmail]=useState<string|null>(null);
 const [tab,setTab]=useState<Tab>('overview');

 useEffect(()=>{
  let cancelled=false;
  void vaultApi.session().then(info=>{
   if(cancelled)return;
   setAuthed(info.authed);setSessionEmail(info.email);
  }).catch(()=>undefined).finally(()=>{if(!cancelled)setChecking(false)});
  return()=>{cancelled=true};
 },[]);

 const onExpired=useCallback(()=>{
  setAuthed(false);setSessionEmail(null);
 },[]);

 const open=(email:string)=>{
  setAuthed(true);setSessionEmail(email);setTab('overview');
  window.scrollTo({top:0});
 };

 if(checking){
  return(
   <div className="grid min-h-dvh place-items-center px-5">
    <div className="w-full max-w-md rounded-[2rem] bg-white p-7 shadow-2xl">
     <Logo/>
     <p className="mt-4 font-bold text-ink/60">Checking your session…</p>
    </div>
   </div>
  );
 }

 if(!authed)return <VaultLogin onAuthed={open}/>;

 return(
  <div>
   <header className="mx-auto w-full max-w-6xl px-5 pr-14 pt-6 xl:pr-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
     <div className="flex items-center gap-2.5">
      <Logo/>
      <span className="rounded-full bg-ink px-3 py-1 font-display text-sm font-extrabold text-cream">Vault</span>
     </div>
     <div className="flex flex-wrap items-center gap-2">
      <span className="hidden max-w-56 truncate text-sm font-bold text-ink/55 sm:inline">{sessionEmail}</span>
      <button
       type="button"
       onClick={()=>{void vaultApi.logout().catch(()=>undefined);onExpired()}}
       className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 border-ink bg-white px-4 py-2 font-display text-sm font-extrabold shadow-[0_4px_0_var(--c-ink)] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_var(--c-ink)]"
      >
       <LogOut size={15}/> Log out
      </button>
     </div>
    </div>
    <nav aria-label="Control room sections" className="mt-5 flex flex-wrap gap-2 lg:justify-end">
     {TABS.map(([id,label])=>(
      <button
       key={id}
       type="button"
       aria-pressed={tab===id}
       onClick={()=>{setTab(id);window.scrollTo({top:0})}}
       className={`min-h-11 cursor-pointer rounded-full border-2 border-ink px-4 py-2 font-display text-sm font-extrabold shadow-[0_4px_0_var(--c-ink)] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_var(--c-ink)] ${tab===id?'bg-ink text-cream':'bg-white text-ink hover:bg-lime hover:text-night'}`}
      >{label}</button>
     ))}
    </nav>
   </header>
   <main className="mx-auto w-full min-w-0 max-w-6xl px-5 pb-24 pt-5">
    {tab==='overview'&&<OverviewSection onExpired={onExpired}/>}
    {tab==='players'&&<UsersSection onExpired={onExpired}/>}
    {tab==='questions'&&<QuestionsSection onExpired={onExpired}/>}
    {tab==='daily'&&<DailySection onExpired={onExpired}/>}
    {tab==='mail'&&<MailSection onExpired={onExpired}/>}
    {tab==='candles'&&<CandlesSection onExpired={onExpired}/>}
    {tab==='leaderboard'&&<LeaderboardSection onExpired={onExpired}/>}
    {tab==='badges'&&<BadgesSection onExpired={onExpired}/>}
    {tab==='deleted'&&<DeletedAccountsSection onExpired={onExpired}/>}
    {tab==='logs'&&<LogsSection onExpired={onExpired}/>}
   </main>
  </div>
 );
}

function VaultLogin({onAuthed}:{onAuthed:(email:string)=>void}){
 const [step,setStep]=useState<'email'|'code'>('email');
 const [email,setEmail]=useState('');
 const [code,setCode]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<{field:string;message:string}|null>(null);
 const [resendUntil,setResendUntil]=useState(0);
 const resendLeft=useCountdown(resendUntil>Date.now()?new Date(resendUntil).toISOString():null)??0;

 const sendCode=async(target:string)=>{
  setBusy(true);setError(null);
  try{
   const result=await vaultApi.requestOtp(target);
   setResendUntil(Date.now()+Math.max(result.resendInSeconds,VAULT_OTP_RESEND_SECONDS)*1000);
   setStep('code');setCode('');
  }catch(err){
   if(err instanceof VaultError)setError({field:err.field,message:err.message});
   else setError({field:'form',message:'Something went wrong. Check your connection and try again.'});
  }finally{setBusy(false)}
 };

 const submitEmail=(e:FormEvent)=>{
  e.preventDefault();
  const target=email.trim().toLowerCase();
  if(!MAIL_RE.test(target)||target.length>254){
   setError({field:'email',message:'Enter a valid email address.'});
   return;
  }
  void sendCode(target);
 };

 const submitCode=async(e:FormEvent)=>{
  e.preventDefault();
  if(!new RegExp(`^\\d{${VAULT_OTP_LENGTH}}$`).test(code)){
   setError({field:'code',message:`Enter the ${VAULT_OTP_LENGTH}-digit code from your email.`});
   return;
  }
  setBusy(true);setError(null);
  try{
   const result=await vaultApi.verifyOtp(email.trim().toLowerCase(),code);
   onAuthed(result.email);
  }catch(err){
   if(err instanceof VaultError)setError({field:err.field,message:err.message});
   else setError({field:'form',message:'Something went wrong. Check your connection and try again.'});
  }finally{setBusy(false)}
 };

 const reset=(message?:string)=>{
  setStep('email');setCode('');setError(message?{field:'form',message}:null);
 };

 const expired=error?.field==='form'&&/session/i.test(error.message);

 return(
  <main className="relative z-10 mx-auto grid min-h-dvh w-full max-w-5xl grid-cols-1 items-center gap-8 px-5 py-16 lg:grid-cols-[1.05fr_.95fr]">
   <div>
    <Logo/>
    <h1 className="mt-6 font-display text-5xl font-black leading-[.92] tracking-tight sm:text-6xl lg:text-7xl">
     Everything behind<br/>the curtain.
    </h1>
    <p className="mt-4 max-w-md text-lg text-ink/70">
     Players, candles, questions, the leaderboard and badges. One email, one code, nobody else gets in.
    </p>
    <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold text-ink/60">
     <span className="inline-flex items-center gap-1.5"><Mail size={16}/> Email code only</span>
     <span className="inline-flex items-center gap-1.5"><ShieldCheck size={16}/> Single use, 10 minutes</span>
     <span className="inline-flex items-center gap-1.5"><Lock size={16}/> Hidden from the game</span>
    </div>
   </div>

   <section aria-labelledby="vault-login-title" className="rounded-[2rem] bg-white p-6 shadow-[0_12px_30px_-16px_rgba(36,37,31,.45)] sm:p-7">
    {step==='email'?(
     <form onSubmit={submitEmail} noValidate>
      <h2 id="vault-login-title" className="font-display text-3xl font-black tracking-tight">Log in</h2>
      <p className="mt-2 text-ink/70">Enter the owner email. We'll send a {VAULT_OTP_LENGTH}-digit code to that inbox.</p>
      {expired&&<p role="alert" className="mt-4 rounded-2xl bg-coral/25 px-4 py-3 font-bold">{error?.message}</p>}
      <div className="mt-5">
       <Field
        label="Owner email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="you@example.com"
        value={email}
        onChange={e=>{setEmail(e.target.value);setError(null)}}
        error={error?.field==='email'?error.message:undefined}
        autoFocus
       />
      </div>
      {!expired&&error?.field==='form'&&<p role="alert" className="mt-4 rounded-2xl bg-coral/25 px-4 py-3 font-bold">{error.message}</p>}
      <Btn type="submit" disabled={busy} className="mt-5 flex w-full items-center justify-center gap-2">
       <Mail size={20}/>{busy?'Sending the code…':'Send code'}
      </Btn>
     </form>
    ):(
     <form onSubmit={submitCode} noValidate>
      <h2 id="vault-login-title" className="font-display text-3xl font-black tracking-tight">Enter your code</h2>
      <p className="mt-2 break-all text-ink/70">
       If <span className="font-bold text-ink">{email.trim().toLowerCase()}</span> has access, a {VAULT_OTP_LENGTH}-digit code is on its way. It expires in {Math.round(VAULT_OTP_TTL_SECONDS/60)} minutes.
      </p>
      <div className="mt-5">
       <Field
        label={`${VAULT_OTP_LENGTH}-digit code`}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={VAULT_OTP_LENGTH}
        value={code}
        onChange={e=>{setCode(e.target.value.replace(/\D/g,'').slice(0,VAULT_OTP_LENGTH));setError(null)}}
        error={error?.field==='code'?error.message:undefined}
        autoFocus
       />
      </div>
      {error?.field==='form'&&<p role="alert" className="mt-4 rounded-2xl bg-coral/25 px-4 py-3 font-bold">{error.message}</p>}
      <Btn type="submit" disabled={busy} className="mt-5 flex w-full items-center justify-center gap-2">
       <Lock size={20}/>{busy?'Checking the code…':'Open the control room'}
      </Btn>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
       <button
        type="button"
        disabled={busy||resendLeft>0}
        onClick={()=>void sendCode(email.trim().toLowerCase())}
        className="cursor-pointer font-bold underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-50"
       >
        {resendLeft>0?`Send a new code in ${resendLeft}s`:'Send a new code'}
       </button>
       <button type="button" onClick={()=>reset()} className="cursor-pointer font-bold underline underline-offset-4">
        Use a different email
       </button>
      </div>
     </form>
    )}
    <p className="mt-5 border-t-2 border-ink/10 pt-4 text-sm text-ink/55">
     Codes are single-use, lock after a few wrong guesses, and only the owner email can receive one. Every admin call needs this session.
    </p>
   </section>
  </main>
 );
}


