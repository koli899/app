/** Candle (energy) rules shared by the server and the UI. */
export const MAX_CANDLES=3;
export const CANDLE_REFILL_SECONDS=15*60;
export const CANDLE_REFILL_MS=CANDLE_REFILL_SECONDS*1000;

/** Public candle state returned by /api/candles and /api/stats/start. */
export interface CandleState{
 candles:number;
 max:number;
 refillSeconds:number;
 /** ISO timestamp when the next candle lights, or null when all candles are full. */
 nextRefillAt:string|null;
 secondsToNext:number|null;
}

/** mm:ss countdown for the next candle (e.g. 12:34). */
export function formatCandleCountdown(totalSeconds:number){
 const seconds=Math.max(0,Math.ceil(totalSeconds));
 return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
}
