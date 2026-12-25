import {createFileRoute} from '@tanstack/react-router';
import {badgesRoutes} from '../../server/routes/badges.routes';

// /api/badges — players read the badge list; admins create badges.
export const Route=createFileRoute('/api/badges')({
 server:{
  handlers:{
   GET:({request})=>badgesRoutes.GET(request),
   POST:({request})=>badgesRoutes.POST(request),
  },
 },
});
