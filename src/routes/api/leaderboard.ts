import {createFileRoute} from '@tanstack/react-router';
import {leaderboardRoutes} from '../../server/routes/leaderboard.routes';

// /api/leaderboard — top 50 per period (daily / weekly / all_time) + your standing.
export const Route=createFileRoute('/api/leaderboard')({
 server:{
  handlers:{
   GET:({request})=>leaderboardRoutes.GET(request),
  },
 },
});
