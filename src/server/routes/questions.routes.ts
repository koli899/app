import {questionsController} from '../controllers/questions.controller';

/**
 * Routes: /api/questions is read-only (the question bank + optional random sample).
 * The thin TanStack Start route file src/routes/api/questions.ts delegates here.
 */
export const questionsRoutes={
 GET(request:Request){
  return questionsController.list(request);
 },
};
