import {createFileRoute} from '@tanstack/react-router';
import Game from '../../pages/Game';

// The daily challenge runs on the shared gameplay screen in daily mode.
export const Route=createFileRoute('/daily/play')({
 component:()=> <Game daily/>,
});
