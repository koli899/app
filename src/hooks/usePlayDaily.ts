import {useNavigate} from '@tanstack/react-router';
import {useGame} from '../store/gameStore';
import {DAILY_PLAY_PATH} from '../utils/daily';

/** Opens the one-attempt daily challenge and moves to the play screen. */
export function usePlayDaily(){
 const nav=useNavigate();
 const startDaily=useGame(s=>s.startDaily);
 return()=>{startDaily();nav({to:DAILY_PLAY_PATH})};
}
