import {useEffect,useState} from 'react';
import {motion} from 'framer-motion';
import {Btn,LogoLockup,ThemeBtn} from './ui';

// Player-facing messages only; setup details stay in the server logs.
const AUTH_ERRORS:Record<string,string>={
 config:"Google sign-in isn't available right now. Try again in a little while.",
 cancelled:'Google sign-in was cancelled. Try again.',
 state:'That sign-in link expired. Try again.',
 email:"Your Google account's email isn't verified, so we can't sign you in.",
 google:'Google sign-in failed. Try again.',
};

const GoogleIcon=()=>(
 <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="currentColor">
  <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/>
 </svg>
);

/** Google-only sign-up/login gate. New Google users pick a username + avatar in ProfileSetup afterwards. */
export default function AuthGate(){
 const [error,setError]=useState<string|null>(null);
 const [redirecting,setRedirecting]=useState(false);

 // Show the reason when Google sign-in redirects back with ?authError=..., then clean the URL.
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const code=params.get('authError');
  if(!code)return;
  setError(AUTH_ERRORS[code]??AUTH_ERRORS.google);
  params.delete('authError');
  const query=params.toString();
  window.history.replaceState(null,'',`${window.location.pathname}${query?`?${query}`:''}${window.location.hash}`);
 },[]);

 const continueWithGoogle=()=>{setRedirecting(true);window.location.href='/api/auth/google'};

 return(
  <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 p-5">
   <div className="fixed right-4 top-4 z-10 rounded-full bg-cream"><ThemeBtn/></div>
   <motion.div role="dialog" aria-modal="true" aria-labelledby="auth-title" initial={{opacity:0,scale:.9,y:20}} animate={{opacity:1,scale:1,y:0}} transition={{type:'spring',damping:20,stiffness:260}} className="my-auto w-full max-w-md rounded-[2rem] bg-cream p-7 shadow-2xl">
    <LogoLockup/>
    <h1 id="auth-title" className="mt-5 font-display text-5xl font-black leading-[.95] tracking-tight">Ready to rot?</h1>
    <p className="mt-3 text-lg text-ink/70">Continue with Google to sign up or log in. New players pick a username and avatar next.</p>
    <Btn type="button" disabled={redirecting} onClick={continueWithGoogle} className="mt-6 flex w-full items-center justify-center gap-3">
     <GoogleIcon/>{redirecting?'Connecting…':'Continue with Google'}
    </Btn>
    {error&&<p role="alert" className="mt-4 rounded-2xl bg-coral/25 px-4 py-3 font-bold">{error}</p>}
   </motion.div>
  </div>
 );
}
