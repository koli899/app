import {createFileRoute} from '@tanstack/react-router';
import {badgesRoutes} from '../../../server/routes/badges.routes';

// /api/badges/:id — players read one badge; admins update or delete it.
export const Route=createFileRoute('/api/badges/$')({
 server:{
  handlers:{
   GET:({request})=>badgesRoutes.GET(request),
   POST:({request})=>badgesRoutes.POST(request),
   PATCH:({request})=>badgesRoutes.PATCH(request),
   PUT:({request})=>badgesRoutes.PUT(request),
   DELETE:({request})=>badgesRoutes.DELETE(request),
  },
 },
});
