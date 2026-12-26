import {healthController} from '../controllers/health.controller';

/**
 * Routes: map HTTP methods to controllers.
 * Thin TanStack Start route files in src/routes/api/* delegate to these.
 */
export const healthRoutes={
 GET:()=>healthController.check(),
};
