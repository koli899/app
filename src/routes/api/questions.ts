import {createFileRoute} from '@tanstack/react-router';
import {questionsRoutes} from '../../server/routes/questions.routes';

// /api/questions — the question bank. Filter by category/difficulty, sample a
// random batch with ?count=, and inline base64 pictures with ?withImages=1.
export const Route=createFileRoute('/api/questions')({
 server:{
  handlers:{
   GET:({request})=>questionsRoutes.GET(request),
  },
 },
});
