import {createFileRoute} from '@tanstack/react-router';
import {dailyRoutes} from '../../../server/routes/daily.routes';

// /api/daily/* — start, answer and finish the daily challenge attempt.
export const Route=createFileRoute('/api/daily/$')({
 server:{
  handlers:{
   GET:({request})=>dailyRoutes.GET(request),
   POST:({request})=>dailyRoutes.POST(request),
  },
 },
});
