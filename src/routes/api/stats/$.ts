import {createFileRoute} from '@tanstack/react-router';
import {statsRoutes} from '../../../server/routes/stats.routes';

// /api/stats/* — current match start, live answer and game finish.
export const Route=createFileRoute('/api/stats/$')({
 server:{
  handlers:{
   GET:({request})=>statsRoutes.GET(request),
   POST:({request})=>statsRoutes.POST(request),
  },
 },
});
