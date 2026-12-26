import {createFileRoute} from '@tanstack/react-router';
import {dailyRoutes} from '../../server/routes/daily.routes';

// /api/daily — today's daily challenge, attempt state and its leaderboard.
export const Route=createFileRoute('/api/daily')({
 server:{
  handlers:{
   GET:({request})=>dailyRoutes.GET(request),
   POST:({request})=>dailyRoutes.POST(request),
  },
 },
});
