import {useNavigate} from '@tanstack/react-router';
import {useGame} from '../store/gameStore';
export function usePlay(){const nav=useNavigate();const start=useGame(s=>s.start);return()=>{start();nav({to:'/play'})}}
