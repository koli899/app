import {createFileRoute} from '@tanstack/react-router';
import {achievementsRoutes} from '../../server/routes/achievements.routes';

// /api/achievements — players read their own; admins grant achievements.
export const Route=createFileRoute('/api/achievements')({
 server:{
  handlers:{
   GET:({request})=>achievementsRoutes.GET(request),
   POST:({request})=>achievementsRoutes.POST(request),
  },
 },
});
