import {useNavigate} from 'react-router-dom';
import {useGame} from '../store/gameStore';
export function usePlay(){const nav=useNavigate();const start=useGame(s=>s.start);return()=>{start();nav('/play')}}
