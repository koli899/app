import {createFileRoute} from '@tanstack/react-router';
import {achievementsRoutes} from '../../../server/routes/achievements.routes';

// /api/achievements/* — players read one; admins update or revoke.
export const Route=createFileRoute('/api/achievements/$')({
 server:{
  handlers:{
   GET:({request})=>achievementsRoutes.GET(request),
   POST:({request})=>achievementsRoutes.POST(request),
   PATCH:({request})=>achievementsRoutes.PATCH(request),
   PUT:({request})=>achievementsRoutes.PUT(request),
   DELETE:({request})=>achievementsRoutes.DELETE(request),
  },
 },
});
