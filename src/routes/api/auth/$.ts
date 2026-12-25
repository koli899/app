import {createFileRoute} from '@tanstack/react-router';
import {authRoutes} from '../../../server/routes/auth.routes';

// /api/auth/* — Google sign-in, session lookup, profile setup and logout.
export const Route=createFileRoute('/api/auth/$')({
 server:{
  handlers:{
   GET:({request})=>authRoutes.GET(request),
   POST:({request})=>authRoutes.POST(request),
  },
 },
});
