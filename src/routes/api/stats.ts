import {createFileRoute} from '@tanstack/react-router';
import {statsRoutes} from '../../server/routes/stats.routes';

// GET /api/stats — signed-in player's daily, weekly and all-time stats.
export const Route=createFileRoute('/api/stats')({
 server:{
  handlers:{
   GET:({request})=>statsRoutes.GET(request),
  },
 },
});
