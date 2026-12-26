import {createFileRoute} from '@tanstack/react-router';
import {candlesRoutes} from '../../server/routes/candles.routes';

// GET /api/candles — signed-in player's candles left and next refill countdown.
export const Route=createFileRoute('/api/candles')({
 server:{
  handlers:{
   GET:({request})=>candlesRoutes.GET(request),
  },
 },
});
