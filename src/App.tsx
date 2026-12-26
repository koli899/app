import {useEffect,useState} from 'react';
import type {ComponentType} from 'react';
import {AnimatePresence,MotionConfig} from 'framer-motion';
import {Link,Navigate,useRouterState} from '@tanstack/react-router';
import {Home,Trophy,User} from 'lucide-react';
import {Blobs,MuteBtn,ThemeBtn} from './components/ui';
import AuthGate from './components/AuthGate';
import ProfileSetup from './components/ProfileSetup';
import {useAuth} from './store/authStore';
import HomePage from './pages/Home';
import Game from './pages/Game';
import Results from './pages/Results';
import Leaderboard from './pages/Leaderboard';
import Profile from './pages/Profile';
import Activity from './pages/Activity';
import Achievements from './pages/Achievements';
import Daily from './pages/Daily';
import DailyResults from './pages/DailyResults';
import Vault from './pages/Vault';
import {VAULT_PATH} from './utils/vault';
import {DAILY_PATH,DAILY_PLAY_PATH,DAILY_RESULTS_PATH} from './utils/daily';

const NAV=[['/','Home',Home],['/leaderboard','Ranks',Trophy],['/profile','Profile',User]] as const;

// The daily challenge reuses the shared gameplay screen, switched into daily mode.
const DailyGame=()=> <Game daily/>;

// Pages are rendered from this map instead of <Outlet/> so AnimatePresence can
// keep the outgoing page frozen while it animates out. An <Outlet/> stays
// subscribed to the router and would swap the exiting page to the new route.
const PAGES:Record<string,ComponentType>={
 '/':HomePage,'/play':Game,'/results':Results,'/leaderboard':Leaderboard,'/profile':Profile,'/activity':Activity,'/achievements':Achievements,
 [DAILY_PATH]:Daily,[DAILY_PLAY_PATH]:DailyGame,[DAILY_RESULTS_PATH]:DailyResults,
};

const NotFound=()=><Navigate to="/" replace/>;

export default function App(){
 const pathname=useRouterState({select:s=>s.location.pathname});
 const user=useAuth(s=>s.user);
 const loading=useAuth(s=>s.loading);
 const checkSession=useAuth(s=>s.checkSession);
 // Profile stats live in localStorage, so user-only UI renders after hydration.
 const [mounted,setMounted]=useState(false);
 useEffect(()=>{setMounted(true)},[]);
 // The server session cookie is the source of truth; sync it on first load.
 useEffect(()=>{void checkSession()},[checkSession]);
 const path=pathname.length>1?pathname.replace(/\/+$/,''):pathname;
 const Page=PAGES[path]??NotFound;
 const needsSetup=!!user&&!user.username;
 // The gameplay screens run full-bleed: no blobs and no bottom nav behind them.
 const immersive=path==='/play'||path===DAILY_PLAY_PATH;
 // Owner-only control room: separate OTP login, no player gate, nav or page map entry.
 if(path===VAULT_PATH)return <Vault/>;
 return(
  <MotionConfig reducedMotion="user">
   {!immersive&&<Blobs/>}
   {mounted&&(loading?null:!user?<AuthGate/>:(<>
    <AnimatePresence mode="wait">
     <Page key={path}/>
    </AnimatePresence>
    {!immersive&&(
     <nav aria-label="Main" className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-ink bg-white p-1.5 shadow-lg">
      {NAV.map(([to,label,Icon])=>(
       <Link key={to} to={to} activeOptions={{exact:true}} className="flex items-center gap-2 rounded-full px-4 py-3 font-bold transition" activeProps={{className:'bg-ink text-cream'}} inactiveProps={{className:'hover:bg-cream'}}>
        <Icon size={20}/><span className="hidden sm:inline">{label}</span>
       </Link>
      ))}
      <ThemeBtn/>
      <MuteBtn/>
     </nav>
    )}
    {needsSetup&&<ProfileSetup/>}
   </>))}
  </MotionConfig>
 );
}
