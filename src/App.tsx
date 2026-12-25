import {AnimatePresence,MotionConfig} from 'framer-motion';
import {Navigate,NavLink,Route,Routes,useLocation} from 'react-router-dom';
import {Home,Trophy,User} from 'lucide-react';
import {Blobs,MuteBtn} from './components/ui';
import AuthGate from './components/AuthGate';
import {useAuth} from './store/authStore';
import HomePage from './pages/Home';
import Game from './pages/Game';
import Results from './pages/Results';
import Leaderboard from './pages/Leaderboard';
import Profile from './pages/Profile';

const NAV=[['/','Home',Home],['/leaderboard','Ranks',Trophy],['/profile','Profile',User]] as const;

export default function App(){
 const loc=useLocation();
 const user=useAuth(s=>s.user);
 return(
  <MotionConfig reducedMotion="user">
   <Blobs/>
   {!user?<AuthGate/>:(<>
    <AnimatePresence mode="wait">
     <Routes location={loc} key={loc.pathname}>
      <Route path="/" element={<HomePage/>}/><Route path="/play" element={<Game/>}/><Route path="/results" element={<Results/>}/>
      <Route path="/leaderboard" element={<Leaderboard/>}/><Route path="/profile" element={<Profile/>}/><Route path="*" element={<Navigate to="/" replace/>}/>
     </Routes>
    </AnimatePresence>
    {loc.pathname!=='/play'&&(
     <nav aria-label="Main" className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-ink bg-white p-1.5 shadow-lg">
      {NAV.map(([to,label,Icon])=>(
       <NavLink key={to} to={to} end className={({isActive})=>`flex items-center gap-2 rounded-full px-4 py-3 font-bold transition ${isActive?'bg-ink text-cream':'hover:bg-cream'}`}>
        <Icon size={20}/><span className="hidden sm:inline">{label}</span>
       </NavLink>
      ))}
      <MuteBtn/>
     </nav>
    )}
   </>)}
  </MotionConfig>
 );
}
