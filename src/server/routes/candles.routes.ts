import {candlesController} from '../controllers/candles.controller';

/** Routes: GET /api/candles -> the signed-in player's candle energy state. */
export const candlesRoutes={
 GET(request:Request){
  return candlesController.get(request);
 },
};
