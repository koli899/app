import {createFileRoute} from '@tanstack/react-router';
import {healthRoutes} from '../../server/routes/health.routes';

// GET /api/health — route entry point; logic lives in server/controllers.
export const Route=createFileRoute('/api/health')({
 server:{
  handlers:{
   GET:()=>healthRoutes.GET(),
  },
 },
});
